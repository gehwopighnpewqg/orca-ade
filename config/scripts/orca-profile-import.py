#!/usr/bin/env python3
"""Offline settings-only importer for Orca Candidate #5, schema 3.
Dry-run by default; never uploads the local profile or backup.
"""
import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import time
from contextlib import closing
from datetime import datetime

KEYS = {
    'agentStateRulesLiveUpdates': bool,
    'checkAgentCliUpdates': bool,
    'disabledTuiAgents': list,
    'experimentalWslHosts': bool,
    'pluginSystemEnabled': bool,
    'statusBarItems': list,
    'statusBarVisible': bool,
}
MAX_REV = 2**53 - 1


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(payload):
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()


def unique_object(items):
    result = {}
    for key, value in items:
        require(key not in result, 'Duplicate JSON member')
        result[key] = value
    return result


def parse_json(raw):
    def invalid(_):
        raise ValueError('Nonstandard JSON constant')
    return json.loads(raw, object_pairs_hook=unique_object, parse_constant=invalid)


def load_config(path):
    data = parse_json(path.read_text(encoding='utf-8-sig'))
    require(isinstance(data, dict) and set(data) == set(KEYS), 'Unexpected settings keys')
    for k, typ in KEYS.items():
        v = data[k]
        require(type(v) is typ, 'Invalid type: ' + k)
        if typ is list:
            require(all(type(s) is str and len(s) <= 80 and s.isascii() and all(c.isalnum() or c in '-_' for c in s) for s in v), 'Invalid list: ' + k)
    for key in ('agentStateRulesLiveUpdates', 'checkAgentCliUpdates', 'pluginSystemEnabled'):
        require(data[key] is False, 'Refusing to enable ' + key)
    return data


def connect(path, mode):
    return sqlite3.connect(path.resolve().as_uri() + '?mode=' + mode, uri=True, timeout=3, isolation_level=None)


def inspect(conn):
    require(conn.execute('PRAGMA user_version').fetchone()[0] == 3, 'Expected schema version 3')
    require(conn.execute('PRAGMA quick_check').fetchall() == [('ok',)], 'SQLite quick_check failed')
    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    require({'profile_state_meta','profile_state_documents'} <= tables, 'Missing profile tables')
    cols = [(r[1], r[2], r[3], r[5]) for r in conn.execute('PRAGMA table_info(profile_state_documents)')]
    require(cols == [('domain','TEXT',1,1),('payload','TEXT',1,0),('domain_version','INTEGER',1,0),('revision','INTEGER',1,0),('updated_at','INTEGER',1,0),('content_hash','TEXT',1,0)], 'Unexpected document schema')
    require(conn.execute("SELECT 1 FROM sqlite_master WHERE type='trigger' AND tbl_name IN ('profile_state_documents','profile_state_meta')").fetchone() is None, 'Unexpected write trigger')
    meta = dict(conn.execute("SELECT key,value FROM profile_state_meta WHERE key IN ('profile_id','revision')"))
    require(meta.get('profile_id') == 'local-default', 'Unexpected profile identity')
    rev = int(meta['revision'])
    require(str(rev) == meta['revision'] and 1 <= rev < MAX_REV, 'Invalid global revision')
    row = conn.execute("SELECT payload,domain_version,revision,updated_at,content_hash FROM profile_state_documents WHERE domain='settings'").fetchone()
    require(row is not None, 'Missing settings domain')
    payload, version, revision, updated, h = row
    require(version == 1 and 1 <= revision <= rev and 0 <= updated <= MAX_REV, 'Invalid settings metadata')
    require(digest(payload) == h, 'Settings content hash mismatch')
    if 'profile_state_document_parts_meta' in tables:
        require(conn.execute("SELECT 1 FROM profile_state_document_parts_meta WHERE domain='settings'").fetchone() is None, 'Split settings unsupported')
    if 'profile_state_document_parts' in tables:
        require(conn.execute("SELECT 1 FROM profile_state_document_parts WHERE domain='settings'").fetchone() is None, 'Split settings unsupported')
    for table in ('profile_state_documents','profile_state_document_parts_meta','profile_state_automation_runs','profile_state_automation_runs_meta'):
        if table in tables:
            require(conn.execute('SELECT 1 FROM '+table+' WHERE revision > ? LIMIT 1', (rev,)).fetchone() is None, 'Row exceeds global revision')
    settings = parse_json(payload)
    require(type(settings) is dict, 'Settings are not an object')
    return rev, row, settings


def plan(conn, config):
    rev, row, old = inspect(conn)
    changes = [k for k,v in config.items() if k not in old or type(old[k]) is not type(v) or old[k] != v]
    for k in config:
        print(k + ': ' + ('CHANGE' if k in changes else 'MATCH'))
    if not changes:
        return rev, row, None
    args = []
    expr = 'json_set(?' + ', ?, json(?)' * len(changes) + ')'
    for k in changes:
        args.extend(('$.'+k, json.dumps(config[k], ensure_ascii=True, separators=(',',':'))))
    payload = conn.execute('SELECT '+expr, (row[0], *args)).fetchone()[0]
    expected = dict(old, **config)
    require(parse_json(payload) == expected, 'Unexpected JSON mutation')
    return rev, row, payload


def assert_stopped():
    require(os.name == 'nt', 'Live import supported only on Windows')
    output = subprocess.check_output(['tasklist.exe','/FO','CSV','/NH'], encoding='oem', errors='replace')
    rows = list(csv.reader(io.StringIO(output)))
    require(any(len(r) >= 5 and r[1].isdigit() for r in rows), 'Cannot verify process list')
    require(not any(r and r[0].lower().startswith(('orca','orcad')) for r in rows), 'Orca process detected; close it first')


def apply(conn, rev, row, payload):
    conn.execute('BEGIN IMMEDIATE')
    try:
        current_rev, current_row, _ = inspect(conn)
        require((current_rev,current_row) == (rev,row), 'Profile changed since backup')
        next_rev = rev+1
        cursor = conn.execute("UPDATE profile_state_documents SET payload=?,revision=?,updated_at=?,content_hash=? WHERE domain='settings' AND revision=? AND content_hash=?",(payload,next_rev,time.time_ns()//1_000_000,digest(payload),row[2],row[4]))
        require(cursor.rowcount == 1, 'Settings CAS failed')
        cursor = conn.execute("UPDATE profile_state_meta SET value=? WHERE key='revision' AND value=?",(str(next_rev),str(rev)))
        require(cursor.rowcount == 1, 'Revision CAS failed')
        check_rev, check_row, _ = inspect(conn)
        require(check_rev == next_rev and check_row[0] == payload, 'Post-write validation failed')
        conn.commit()
    except BaseException:
        conn.rollback()
        raise


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--config', required=True, type=Path)
    p.add_argument('--apply', action='store_true', help='Write only after explicit approval and all Orca runtimes are stopped')
    opts = p.parse_args()
    db = Path(os.environ['APPDATA'])/'orca-ade'/'profiles'/'local-default'/'profile-state.db'
    require(db.is_file(), 'Database not found')
    config = load_config(opts.config)
    with closing(connect(db,'ro')) as reader:
        reader.execute('BEGIN')
        rev,row,payload = plan(reader,config)
        reader.rollback()
    if payload is None:
        print('NO CHANGES REQUIRED')
        return
    if not opts.apply:
        print('DRY RUN ONLY: no writes')
        return
    assert_stopped()
    # This is a local backup of the full DB, potentially containing secrets.
    backupdir = db.parent/'local-import-backups'/datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    backupdir.mkdir(parents=True,exist_ok=False)
    backup = backupdir/'profile-state.db'
    with closing(connect(db,'ro')) as reader, closing(sqlite3.connect(backup)) as target:
        reader.backup(target)
        backrev, backrow, _ = inspect(target)
        require((backrev,backrow) == (rev,row), 'Profile changed during backup; refusing import')
    print('Local backup (do not upload): '+str(backup))
    assert_stopped()
    with closing(connect(db,'rw')) as writer:
        apply(writer,rev,row,payload)
    print('IMPORT PASS: settings and global revision updated')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError, sqlite3.Error, subprocess.SubprocessError) as exc:
        # Avoid echoing raw JSON or provider credentials in errors.
        if isinstance(exc, json.JSONDecodeError):
            print('ERROR: Invalid JSON',file=sys.stderr)
        elif isinstance(exc, (sqlite3.Error, KeyError, OSError, subprocess.SubprocessError)):
            print('ERROR: '+type(exc).__name__+'; import stopped',file=sys.stderr)
        else:
            print('ERROR: '+str(exc),file=sys.stderr)
        sys.exit(1)
