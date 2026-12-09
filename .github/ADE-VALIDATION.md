# ADE validation branch

This branch is for manual verification only. The development PR and main are unchanged.
The workflow checks out the pinned candidate 99afecbc5f6ab62e5d4d09ab0f87c5bccdd1bed8, not this branch's source tree.
All inherited workflow files are absent here by design. Do not merge this branch into main or the security PR.
Keep repository Actions disabled until the default branch is deliberately switched to this branch and inherited workflow status is reviewed. Do not push or modify other refs, tags, or PRs while Actions is enabled for this isolated trial.
Only the ADE Windows validation workflow should be run. No releases, signing, deployment or installation are authorized.
After validation, disable Actions before restoring the previous default branch.
A passing targeted run is not release acceptance: full lint/typecheck and regression suite, installer isolation, binary analysis, dynamic testing, Defender resolution, and corporate approval remain separate gates.

## Validation #2
Candidate fixes the unresolved `orcaBuildIdentity` references found in run 48302025048. Hidden main source maps remain enabled. Node and renderer checks use upstream's pinned Bun compiler; CLI retains the original TypeScript check. No test exclusions, reduced compiler scope, or ignored failures were added. Run 1 passed 5 files / 8 targeted tests and CLI typecheck; desktop dependency policy reported one moderate finding (`glob@7.2.3`, GHSA-c6wh-w8c3-cv3g). Run 2 must revalidate the changed candidate. The renderer check is new.
