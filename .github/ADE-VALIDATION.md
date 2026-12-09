# ADE validation branch

This branch is for manual verification only. The development PR and main are unchanged.
The workflow checks out the pinned candidate 99afecbc5f6ab62e5d4d09ab0f87c5bccdd1bed8, not this branch's source tree.
All inherited workflow files are absent here by design. Do not merge this branch into main or the security PR.
Keep repository Actions disabled until the default branch is deliberately switched to this branch and inherited workflow status is reviewed. Do not push or modify other refs, tags, or PRs while Actions is enabled for this isolated trial.
Only the ADE Windows validation workflow should be run. No releases, signing, deployment or installation are authorized.
After validation, disable Actions before restoring the previous default branch.
A passing targeted run is not release acceptance: full lint/typecheck and regression suite, installer isolation, binary analysis, dynamic testing, Defender resolution, and corporate approval remain separate gates.

## Validation #2
Candidate fixes the unresolved `orcaBuildIdentity` references found in run 48302025048. Hidden main source maps remain enabled. Node and renderer checks use upstream's pinned Bun compiler; CLI retains the original TypeScript check. No test exclusions, reduced compiler scope, or ignored failures were added. Run 1 passed 5 files / 8 targeted tests and CLI typecheck; desktop dependency policy reported one moderate finding (`glob@7.2.3`, GHSA-c6wh-w8c3-cv3g). Run 2 revalidated the changed candidate: [48309625110](https://github.com/gehwopighnpewqg/orca-ade/actions/runs/48309625110), SUCCESS, 5 files / 8 tests, main/renderer/CLI typecheck PASS, desktop audit PASS under upstream policy with the same moderate glob finding.

## Research mode
Select mode=research for two independent jobs. Static analysis verifies the official v1.4.301 installer SHA-256, extracts the payload without executing it, fingerprints the exact detected JS, and uploads metadata only. The Windows job uses the same validated candidate and upstream release asset/packaging commands with --dir --publish never. It omits the separately qualified orcad deployment template unless produced by the upstream build itself; therefore SSH functionality is not qualified. The package is unsigned or partly signed, shares upstream identity, and is for static research only. No NSIS installer, signing, release publication, or corporate use. Signature inventory is advisory, never acceptance. The production dependency inventory is not a complete SBOM. No Defender settings or detection behavior are modified. A failure is an investigation result; do not bypass a security gate to get an artifact.
