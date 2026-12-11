#!/usr/bin/env python3
"""Offline Orca Candidate #5 schema-3 profile importer. Dry-run by default."""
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

DOMAINS = {
    'settings': {
        'agentStateRulesLiveUpdates': bool,
        'checkAgentCliUpdates': bool,
        'disabledTuiAgents': list,
        'experimentalWslHosts': bool,
        'pluginSystemEnabled': bool,
    },
    'ui': {'statusBarItems': list, 'statusBarVisible': bool},
}
KEYS = {k: t for fields in DOMAINS.values() for k,t in fields.items()}
MAX_REV = 2**53 - 1


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(payload):
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()


def unique_object(items):
    out = {}
    for key, value in items:
        require(key not in out, 'Duplicate JSON member')
        out[key] = value
    return out


def parse_json(raw):
    def invalid(_):
        raise ValueError('Nonstandard JSON constant')
    return json.loads(raw, object_pairs_hook=unique_object, parse_constant=invalid)


def load_config(path):
    data = parse_json(path.read_text(encoding='utf-8-sig'))
    require(type(data) is dict and set(data) == set(KEYS), 'Unexpected settings keys')
    for k,t in KEYS.items():
        v = data[k]
        require(type(v) is t, 'Invalid type: '+k)
        if t is list:
            require(all(type(s) is str and 0 < len(s) <= 80 and s.isascii() and all(c.isalnum() or c in '-_' for c in s) for s in v), 'Invalid list: '+k)
    for k in ('agentStateRulesLiveUpdates','checkAgentCliUpdates','pluginSystemEnabled'):
        require(data[k] is False, 'Refusing to enable '+k)
    return data


def connect(path, mode):
    return sqlite3.connect(path.resolve().as_uri()+'?mode='+mode, uri=True, timeout=3, isolation_level=None)


def inspect(conn):
    require(conn.execute('PRAGMA user_version').fetchone()[0] == 3, 'Expected schema version 3')
    require(conn.execute('PRAGMA quick_check').fetchall() == [('ok',)], 'SQLite quick_check failed')
    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    require({'profile_state_meta','profile_state_documents'} <= tables, 'Missing profile tables')
    cols = [(r[1],r[2],r[3],r[5]) for r in conn.execute('PRAGMA table_info(profile_state_documents)')]
    require(cols == [('domain','TEXT',1,1),('payload','TEXT',1,0),('domain_version','INTEGER',1,0),('revision','INTEGER',1,0),('updated_at','INTEGER',1,0),('content_hash','TEXT',1,0)], 'Unexpected document schema')
    require(conn.execute("SELECT 1 FROM sqlite_master WHERE type='trigger' AND tbl_name IN ('profile_state_documents','profile_state_meta')").fetchone() is None, 'Unexpected write trigger')
    meta = dict(conn.execute("SELECT key,value FROM profile_state_meta WHERE key IN ('profile_id','revision')"))
    require(meta.get('profile_id') == 'local-default', 'Unexpected profile identity')
    rev = int(meta['revision'])
    require(str(rev) == meta['revision'] and 1 <= rev < MAX_REV, 'Invalid global revision')
    rows, docs = {}, {}
    for domain in DOMAINS:
        row = conn.execute('SELECT payload,domain_version,revision,updated_at,content_hash FROM profile_state_documents WHERE domain=?',(domain,)).fetchone()
        require(row is not None, 'Missing domain: '+domain)
        payload, version, revision, updated, h = row
        require(version == 1 and 1 <= revision <= rev and 0 <= updated <= MAX_REV, 'Unsupported metadata: '+domain)
        require(digest(payload) == h, 'Content hash mismatch: '+domain)
        for table in ('profile_state_document_parts_meta','profile_state_document_parts'):
            if table in tables:
                require(conn.execute('SELECT 1 FROM '+table+' WHERE domain=?',(domain,)).fetchone() is None, 'Split domain unsupported: '+domain)
        doc = parse_json(payload)
        require(type(doc) is dict, 'Invalid domain document: '+domain)
        rows[domain],docs[domain] = row,doc
    for table in ('profile_state_documents','profile_state_document_parts_meta','profile_state_automation_runs','profile_state_automation_runs_meta'):
        if table in tables:
            require(conn.execute('SELECT 1 FROM '+table+' WHERE revision > ? LIMIT 1',(rev,)).fetchone() is None, 'Row exceeds global revision')
    for domain,fields in DOMAINS.items():
        for key in fields:
            hits = conn.execute('SELECT d.domain FROM profile_state_documents AS d, json_each(d.payload) AS j WHERE j.key=?',(key,)).fetchall()
            require(hits in ([],[(domain,)]), 'Unexpected/duplicate domain for '+key)
    return rev,rows,docs


def plan(conn, config, verbose=True):
    rev, rows, docs = inspect(conn)
    payloads = {}
    for domain,fields in DOMAINS.items():
        old = docs[domain]
        changes = [k for k in fields if k not in old or type(old[k]) is not type(config[k]) or old[k] != config[k]]
        if verbose:
            for k in fields:
                print(f'{domain}.{k}: '+('CHANGE' if k in changes else 'MATCH'))
        if not changes:
            continue
        args = []
        for k in changes:
            args.extend(('$.'+k,json.dumps(config[k],ensure_ascii=True,separators=(',',':'))))
        expr = 'json_set(?'+', ?, json(?)'*len(changes)+')'
        payload = conn.execute('SELECT '+expr,(rows[domain][0],*args)).fetchone()[0]
        expected = dict(old,**{k:config[k] for k in fields})
        require(parse_json(payload) == expected, 'Unexpected JSON mutation: '+domain)
        payloads[domain] = payload
    return rev, rows, payloads


def assert_stopped():
    require(os.name == 'nt', 'Live import supported only on Windows')
    output = subprocess.check_output(['tasklist.exe','/FO','CSV','/NH'],encoding='oem',errors='replace')
    rows = list(csv.reader(io.StringIO(output)))
    require(any(len(r)>=5 and r[1].isdigit() for r in rows), 'Cannot verify process list')
    require(not any(r and r[0].lower().startswith(('orca','orcad')) for r in rows), 'Orca process detected; close it first')


def apply(conn, rev, rows, payloads, guard=lambda: None):
    require(bool(payloads) and set(payloads)<=set(DOMAINS), 'Invalid write plan')
    conn.execute('BEGIN IMMEDIATE')
    try:
        current_rev,current_rows,_ = inspect(conn)
        require((current_rev,current_rows)==(rev,rows), 'Profile changed since backup')
        next_rev = rev+1
        require(next_rev<MAX_REV, 'Revision limit reached')
        guard()
        stamp = time.time_ns()//1_000_000
        for domain,payload in payloads.items():
            row = rows[domain]
            cursor = conn.execute('UPDATE profile_state_documents SET payload=?,revision=?,updated_at=?,content_hash=? WHERE domain=? AND revision=? AND content_hash=?',(payload,next_rev,stamp,digest(payload),domain,row[2],row[4]))
            require(cursor.rowcount==1,'Document CAS failed: '+domain)
        cursor = conn.execute("UPDATE profile_state_meta SET value=? WHERE key='revision' AND value=?",(str(next_rev),str(rev)))
        require(cursor.rowcount==1,'Revision CAS failed')
        check_rev,check_rows,_ = inspect(conn)
        require(check_rev==next_rev,'Post-write revision mismatch')
        for domain in DOMAINS:
            if domain in payloads:
                require(check_rows[domain]==(payloads[domain],rows[domain][1],next_rev,stamp,digest(payloads[domain])),'Post-write validation failed: '+domain)
            else:
                require(check_rows[domain]==rows[domain], 'Unexpected change: '+domain)
        guard()
        conn.commit()
    except BaseException:
        conn.rollback()
        raise


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--config',required=True,type=Path)
    p.add_argument('--apply',action='store_true',help='Write only after explicit approval and all Orca runtimes are stopped')
    opts=p.parse_args()
    root=Path(os.environ['APPDATA'])/'orca-ade'
    index=parse_json((root/'orca-profile-index.json').read_text(encoding='utf-8-sig'))
    require(index.get('activeProfileId')=='local-default','Unexpected active profile')
    db=root/'profiles'/'local-default'/'profile-state.db'
    require(db.is_file(),'Database not found')
    config=load_config(opts.config)
    with closing(connect(db,'ro')) as reader:
        reader.execute('BEGIN')
        rev,rows,payloads=plan(reader,config)
        reader.rollback()
    if not payloads:
        print('NO CHANGES REQUIRED')
        return
    if not opts.apply:
        print('DRY RUN ONLY: no writes')
        return
    assert_stopped()
    backupdir=db.parent/'local-import-backups'/datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    backupdir.mkdir(parents=True,exist_ok=False)
    backup=backupdir/'profile-state.db'
    with closing(connect(db,'ro')) as reader,closing(sqlite3.connect(backup)) as target:
        reader.backup(target)
        backrev,backrows,_=inspect(target)
        require((backrev,backrows)==(rev,rows),'Profile changed during backup; refusing import')
    print('Local backup (do not upload): '+str(backup))
    assert_stopped()
    with closing(connect(db,'rw')) as writer:
        apply(writer,rev,rows,payloads,assert_stopped)
    print('IMPORT PASS: changed domains and global revision updated')


if __name__=='__main__':
    try:
        main()
    except (ValueError,KeyError,OSError,sqlite3.Error,subprocess.SubprocessError) as exc:
        if isinstance(exc,json.JSONDecodeError):
            print('ERROR: Invalid JSON',file=sys.stderr)
        elif isinstance(exc,(sqlite3.Error,KeyError,OSError,subprocess.SubprocessError)):
            print('ERROR: '+type(exc).__name__+'; import stopped',file=sys.stderr)
        else:
            print('ERROR: '+str(exc),file=sys.stderr)
        sys.exit(1)
