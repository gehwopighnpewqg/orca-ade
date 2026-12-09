# ADE validation branch

This branch is for manual verification only. The development PR and main are unchanged.
The workflow checks out the pinned candidate d2dfb52e7dabf9828aed118a20fba382bada0d57, not this branch's source tree.
All inherited workflow files are absent here by design. Do not merge this branch into main or the security PR.
Keep repository Actions disabled until the default branch is deliberately switched to this branch and inherited workflow status is reviewed. Do not push or modify other refs, tags, or PRs while Actions is enabled for this isolated trial.
Only the ADE Windows validation workflow should be run. No releases, signing, deployment or installation are authorized.
After validation, disable Actions before restoring the previous default branch.
A passing targeted run is not release acceptance: full lint/typecheck and regression suite, installer isolation, binary analysis, dynamic testing, Defender resolution, and corporate approval remain separate gates.
