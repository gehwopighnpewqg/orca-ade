# Orca ADE — validation and handoff

## Canonical repository

- Work on `main`. Its new working tree is deliberately based on the verified v1.4.301 candidate, not on the newer divergent former main.
- Original upstream baseline: `0d5826289f07aabb866cca45184c65bc7121d58f` (v1.4.301).
- Former main preserved in the first-parent history: `eafcc147bd1fb97f3217b030a1a9f475655772b8`.
- Security candidate tested in runs 2 and 3: `99afecbc5f6ab62e5d4d09ab0f87c5bccdd1bed8`.
- Former validation branch head retained as the second parent: `345fdbf44e86ea52b193c88d44d1e46bb1a07c93`.
- [PR #1](https://github.com/gehwopighnpewqg/orca-ade/pull/1) records the historical hardening changes. Consolidation is not a conventional source merge and is not release acceptance.

## CI and operator workflow

Exactly one active workflow on main: `.github/workflows/ade-validation.yml`. It accepts manual dispatch only on main in this repository, with read-only contents access, full-SHA action references and checkout of the exact dispatch commit (`github.sha`). No signing, installer, release, or publishing. `verify` runs targeted source verification; `research` builds the non-installable Windows research directory and independently fingerprints the original upstream file. A research run is not a substitute for verification of modified code.

One-time migration: keep Actions disabled until main becomes default, the obsolete branches ade/base-v1.4.301, ade/security-hardening and ade/validation are removed, and the sole workflow on main is confirmed. Their commits remain reachable in main's history. Then enable Actions with full-length SHA requirement. Subsequent ordinary changes need no Actions toggling. Do not re-enable inherited workflows or dispatch historical workflows.

## Recorded evidence

| Run | Candidate | Result |
| --- | --- | --- |
| [1](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48302025048) | d2dfb52 | FAIL: stale orcaBuildIdentity references. CLI and 8 targeted tests passed. |
| [2](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48309625110) | 99afecb | PASS: main, renderer, CLI typecheck; 5 test files / 8 tests; dependency policy passed with moderate glob@7.2.3 finding (GHSA-c6wh-w8c3-cv3g). |
| [3](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48311954733) | 99afecb | PASS: upstream static fingerprint and Windows x64 research build. 45 of 51 Windows binaries did not meet trusted-signature policy. No SSH template. |

Run 3: official installer SHA256 3d27efe0fcd169711205ba91e1b25f17181a9989a957e0d2a23aa7a52e75d6a9; exact detected renderer file wasm-4KdTHw0F.js, 211962 bytes, SHA256 43079c110c363079e09b6702590a17a33efef9843910746a797ed51216056c49 reproduced in locally built renderer. This is provenance/reproduction evidence, not a semantic malware verdict. Microsoft submission deferred by operator. Reports: [upstream](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48311954733/artifacts/16290240959), [Windows](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48311954733/artifacts/16291621670). Artifacts expire; retain exact run IDs and hashes. The dependency inventory is not a complete SBOM.

## Remaining gates

1. Windows portable identity and data/daemon/IPC/CLI/hooks separation; no NSIS installer. Inventory all shared paths and deny unapproved writes to existing profiles. Namespace separation is not a security sandbox.
2. Package an audited linux-x64-glibc orcad template using upstream build/verification, without bypassing full-template validation or importing unverified release binaries. Verify the remote deployment path, no unexpected ports/permissions/downloads, synthetic SSH test before real agent-dev. Existing VM and agent CLI tools remain unchanged without explicit approval.
3. Continue semantic JS/WASM, dependency and privilege/network review. Investigate moderate glob finding. Verify remaining RPC/IPC/credential/relay paths; preserve explicit authorization checks.
4. Dynamic security and functional tests in an authorized isolated environment, with synthetic credentials and Defender active. Full applicable regression and release gates remain NOT RUN. No application execution on corporate Windows until approval. Microsoft verdict, separate signing infrastructure and NSIS deferred; detector and corporate policy may still block use.

No release or deployment is approved. A passing build is not permission to install or run the application. Do not alter the detected file or packaging to evade Defender. The first research package lacks orcad and complete identity isolation.

## Windows profile isolation — source increment, not acceptance

The packaged Windows desktop selects `%APPDATA%\\orca-ade` before ordinary profile initialization; the Windows CLI uses the same default directory. Existing explicit profile arguments remain supported. Automatic registration of the upstream `orca://` handler is removed from desktop startup. These changes protect the default namespace and avoid taking over that handler; they do not rename the executable, alter the detected JS/WASM, or establish a security sandbox.

Read-only findings: Electron's single-instance/profile locks and main persistence derive from userData; daemon state is under userData/daemon, and the relocated Windows daemon mirror is keyed by a hash of the profile path. Explicit profile selection, inherited CLI overrides, profile recovery, global CLI/hook installation, Windows named pipes, remaining desktop integrations, and remote orcad state/install paths still need end-to-end review. Do not run this candidate on an existing user profile. The targeted default-profile regression test is added to the existing manual verify workflow; typechecking, test execution and dynamic isolation are NOT RUN for this increment. Existing release and Defender blockers are unchanged.

## Shared user integration findings — source increment, not acceptance

The default for managed agent status hooks is now off. Startup reconciliation checks that setting before installing hooks, and upstream explicitly documents that hook entries are user-global. This is a safe default for a fresh ADE profile, not a hard authorization boundary: explicit opt-in, absent-setting fallbacks, migrations, remote/per-launch hook paths and removal still require review. The existing default-settings regression test covers the new default; execution is NOT RUN.

Read-only source findings: packaged Windows still uses the upstream AppUserModelID `com.stablyai.orca`; the bundled CLI command remains `orca`, and CLI registration can write the Windows user PATH. The explicit `ORCA_USER_DATA_PATH` and recovery request can select another profile. SSH runtime context still uses `.orca` and the shared install root `.orca-remote`, including ownership claims and version directories. Separate both remote namespaces consistently, including probes, activation, locking, cleanup and runtime-side defaults, before attempting SSH deployment. Do not treat these findings as evidence of actual writes on either host. No change to detected JS/WASM, signatures, or permissions; existing blockers remain.

## Remote namespace separation — source increment, not acceptance

The managed-server shared install-root constant now selects `.orca-ade-remote` for both orcad and relay version slots and its consumers (activation, locks, runtime store and GC). Managed context defaults, machine-home ownership probes and machine-specific data roots select `.orca-ade` (or its machine-key suffix); headless orcad defaults use the same dot-directory or `$XDG_DATA_HOME/orca-ade`. Explicit `ORCA_USER_DATA` remains supported. No migration or deletion of original Orca directories is requested. This is namespace separation, not a sandbox or proof of isolation; inherited overrides, symlink aliases, other hardcoded consumers, socket length, and remaining Windows/remote integration paths still require review.

Added a targeted namespace regression test (including synthetic upstream ownership decoys on Linux) to the existing manual verify workflow. Two existing shell-test fixtures follow the new default roots. Typecheck, test execution, whole-repository literal inventory, full regression, runtime packaging and dynamic acceptance remain NOT RUN. The GitHub code index returned no matches even for verified existing symbols; source inspection was limited to the directly fetched files. No real host changes or CI dispatch performed. Existing Defender and corporate-authorization blockers remain unchanged.

## Windows integration separation — source increment, not acceptance

The packaged ADE desktop and builder use the distinct AppUserModelID `io.orcaade.workspace`; executable names and detected renderer JS/WASM are unchanged. The relocated Windows daemon mirror is rooted under `%LOCALAPPDATA%\\orca-ade` with the existing profile hash and unchanged liveness/integrity checks. Its prune no longer enumerates the original Orca root. Packaged Windows local CLI registration is unavailable (including explicit command path overrides); its bundled CLI remains present for internal use. The original CLI command and Windows user PATH are not migrated or removed. New negative registration and daemon-prune isolation checks are included in the existing manual verify workflow. Other platforms remain outside ADE release scope.

This increment is not a security sandbox. Explicit profile selection/recovery, IPC and named pipes, WSL integration and hook removal, remaining global consumers and symlink aliases still require review. The upstream template builder accepts a partial target list only for test qualification; the desktop verifier still requires the complete template and has not been weakened. Full checkout, typecheck, lint, test execution, packaging and dynamic acceptance are NOT RUN here. GitHub Actions settings remain unchanged; no real host changes or release approval. The unresolved Defender detection and signature/corporate acceptance blockers remain.

## Fail-closed hook fallback and installer-only commands — source increment, not acceptance

The shared agent-status hook setting now returns enabled only for an explicit true value. Missing/null settings no longer activate the upstream shared-hook fallback; explicit opt-in remains supported. The existing default-settings regression test now covers missing, null, false and true inputs. Packaged Windows ADE exits with failure for the upstream NSIS hook-cleanup and WSL-holder/server-cleanup flags before those preflights select upstream userData or mutate shared state. Ordinary launch paths and the non-Windows upstream routines are unchanged. This does not yet isolate every explicit or per-launch hook operation, prove endpoint isolation or authorize execution. Regression/typecheck and dynamic negative installer-flag tests are NOT RUN. No Defender-related changes, real host mutations or Actions setting changes.

## Combined candidate build — source increment, not acceptance

The existing manual workflow adds `candidate`: Windows source checks and an upstream Linux x64 Node-mode orcad template build run first; a server-only archive smoke on the Linux runner must pass before packaging. The Windows job then downloads only the template artifact from the same workflow run and verifies it again after packaging. No automatic triggers, release, installer, publishing, or permissions changes. The ADE-only Windows packaging contract explicitly expects exactly `linux-x64-glibc` with no aliases (Debian amd64 scope), while the default upstream complete-target contract remains unchanged. The exact inventory, native format checks, manifest and digests are retained before and after compaction. Missing template fails candidate packaging. The pinned Node runtime and existing SSH materialization mechanism remain upstream; no new service or unverified runtime is introduced.

This mode is an unexecuted build path, not a passed qualification. It does not resolve profile override, hook and IPC admission or certify the detected renderer file; the Windows artifact remains labeled NOT-FOR-INSTALL, with signature, Defender, dynamic SSH and corporate acceptance outstanding. The earlier research mode remains available solely for static evidence. Do not dispatch repeat research runs merely to reproduce the unchanged upstream fingerprint. The candidate mode avoids repeating the upstream static job.

## Explicit Windows profile admission and RPC namespace — source increment, not acceptance

Packaged Windows desktop rejects an explicit foreign profile and checks the ADE root for junction/redirection before profile initialization. Recovery requests must name the same root. Packaged Windows E2E profile overrides are disabled; the bundled CLI path under app.asar.unpacked checks inherited profile selection and launch paths. The Windows runtime RPC pipe uses the `orca-ade-` prefix. Added negative profile/junction and RPC naming tests to the existing targeted test file. These are narrow path checks, not a sandbox or an exhaustive audit of nested links, all CLI entry points, daemon IPC, or global/per-launch hooks. Dev and non-Windows paths retain prior behavior apart from the Windows RPC prefix. No build or test run has been executed for this increment; Defender and corporate acceptance remain blocked.

## Candidate build checkpoint — 2026-12-09

This checkpoint supersedes earlier NOT RUN statements for the specific build and targeted checks below, not for untested security boundaries.

- [Run 4](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48342087882), `ccda90d1247299301323d24d61d0d8df7d87d31d`: FAIL, Node composite typecheck TS6307 (CLI profile metadata omitted from project include); Linux runtime and targeted tests passed.
- [Run 5](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48343244209), `54e8b52161b7b04d6ed7886cd7cd644b9b0b85fb`: PASS, candidate mode. Node/main, renderer and CLI typechecks; 9 targeted test files, 49 passed and 3 skipped; dependency security policy; Linux x64 glibc Node template build, server archive smoke on Ubuntu runner, same-run template integration into Windows x64 directory and packaged template verification. No full regression or Debian 13 SSH deployment test claimed.
- [Windows candidate ZIP](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48343244209/artifacts/16305546912): 783888712 bytes, GitHub artifact SHA-256 `844d8fb0639925f5a6e0e42db9d229f87331783b974385a5ae22eecafabd1f1f`, expires 2026-12-12 16:08:51 UTC. NOT FOR INSTALL OR EXECUTION; static inspection only.
- [Candidate evidence](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48343244209/artifacts/16305986496) and [dependency audit](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48343244209/artifacts/16303223947) expire 2026-12-16. [Linux template](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48343244209/artifacts/16304407088) expires 2026-12-12.
- Run 5 logs reproduce `assets/wasm-4KdTHw0F.js`, 211962 bytes, SHA-256 `43079c110c363079e09b6702590a17a33efef9843910746a797ed51216056c49`. Signature inventory: 45 of 51 Windows binaries lack trusted signatures. Signature acceptance NOT PASSED; Defender acceptance NOT RUN; installation isolation NOT VERIFIED. No malware verdict or corporate authorization inferred.
- Build qualification PASS; release/operation BLOCKED. Remaining scope: semantic security review and authorized isolated acceptance using synthetic data, active Defender, and synthetic SSH before actual agent-dev. If applicable policies prevent execution, stop and retain evidence; no evasion or exclusions. No new infrastructure or repeated build for this documentation-only checkpoint.
