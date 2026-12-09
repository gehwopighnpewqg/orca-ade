# Orca ADE fork — binding scope

- This is a personal Windows x64 portable SSH workspace for the existing Debian 13 amd64 `agent-dev` VM, not a new agent platform or a public distribution. Reuse upstream mechanisms and the existing VM; do not install additional services, use real credentials, or change the Windows host, network, Docker access, or VM without explicit operator authorization.
- Canonical branch: `main`. Upstream baseline: Orca v1.4.301, `0d5826289f07aabb866cca45184c65bc7121d58f`. Preserve the upstream baseline and fork history. No force pushes, unnecessary branches, upstream workflow restoration, automatic release/publish, or unreviewed upstream updates. Temporary change branches only when needed and explicitly managed; remove after review. Do not treat the superseded historical main as current product code.
- CI: only `.github/workflows/ade-validation.yml`, manual dispatch on `main`, read-only token, actions pinned to full commit SHA, exact dispatch SHA checkout. Modes and evidence are documented in [ADE validation and handoff](.github/ADE-VALIDATION.md). Keep Actions enabled after obsolete branches have been removed; do not require operator toggles for routine development. Do not add automatic triggers or broaden permissions without explicit approval.
- Security: preserve ask-by-default, Computer Use denial, external browser import denial, Windows RPC restrictions, telemetry/update restrictions and signature verification. No antivirus exclusions, quarantine restoration, signature evasion, intentional detection-changing transformations, sandbox weakening or corporate-policy bypass. Treat defaults separately from hard authorization boundaries. Use synthetic data for dynamic tests, never actual SSH keys, tokens, browser profiles, or corporate data.
- Release scope: portable only; NSIS, private signing infrastructure, other target platforms and Microsoft submission deferred. The exact Defender-detected JS remains unresolved by Microsoft. No corporate deployment or claim of malware-free status based solely on CI, hash reproduction, or a scanner result. Do not silently download or deploy an unverified remote runtime.
- Work from the recorded checkpoint. Reuse successful evidence for unchanged inputs; retest changed security boundaries and required integration gates. Report PASS/FAIL/BLOCKED/DEFERRED/NOT RUN and exact commit/run links; never invent test results. Keep this root file as the single agent policy, with operational evidence in the handoff document. Upstream rules below remain applicable except where the explicit ADE scope is narrower.

---

# Never steal focus

- Run tests and agent-launched apps with `ORCA_BACKGROUND_LAUNCH=1`. Never show, focus or activate windows on the user's desktop; use CDP screenshots of hidden renderers.

# Checks

- Gate: `pnpm check:changed` runs format, lint, typecheck and the tests your change affects. Run it once when done. Never `--no-verify`.
- **While iterating**: run only what you touched: `pnpm test <file.test.ts> --maxWorkers=2`, `pnpm tc:node|tc:web|tc:cli`, `pnpm exec oxlint <files>`, `pnpm exec oxfmt --write <files>`. Transitive tests and the full suite are CI's job ([details](.github/CONTRIBUTING.md#targeting-local-tests)).

# Repo Rules

- **Tests are the exception.** Prove a change by running it (app via CDP screenshot, CLI, script), not by committing a test. Commit one only for logic where a silent regression is costly: parsers/codecs/round-trips, security boundaries (escaping, path traversal, auth, crypto), persistence/migrations/data loss, concurrency or state-machine invariants, cross-platform paths. It must call real code with minimal mocks, hardcode its expectations, and fail if the fix is reverted; prefer one invariant over many examples. Never test UI behavior ("button does X"), wiring/IPC glue, mock calls, copy, constants, or timing. Critical user flows belong in the golden E2E journeys (`tests/e2e/golden-journeys`), not unit tests. Delete low-value tests you touch instead of updating them. Perf contracts: `*.performance.test.*` only ([rules](./docs/agents-md-refs/test-antipatterns.md#perf-contracts)); more in [anti-patterns](./docs/agents-md-refs/test-antipatterns.md).

# Design System

All UI work — layout, color, typography, spacing, component selection, UX behavior — must follow [`docs/STYLEGUIDE.md`](./docs/STYLEGUIDE.md). Use the tokens defined in `src/renderer/src/assets/main.css` (the canonical source) and the shadcn primitives in `src/renderer/src/components/ui/`. Don't invent new color values, font sizes, or shadow tiers when a documented one already covers the role.

# Electron UI Validation

- Always run tests and agent-launched apps in the background with `ORCA_BACKGROUND_LAUNCH=1`.
- Never steal monitor focus or reveal test windows: no `show()`, `showInactive()`, `bringToFront()`, `app.focus()`, or OS activation. Use CDP screenshots of hidden renderers.
- Keep native-focus and visible-window tests paused on the user's desktop; run them on an isolated display or CI.
- Rebuild modified launch-policy code before running an app (stale build wrappers are not safe).
- Use the `$electron` skill and Playwright CDP for rendered Orca UI checks. Do not use computer-use for Orca UI validation.
- Rendered UI E2E checks need an explicit, reproducible viewport and state.
- Screenshot presentational components without Electron: `pnpm fixtures:shot <id>` ([fixtures](docs/agents-md-refs/component-fixtures.md)).
- Screenshots/GIFs: dev build with seeded data, fixtures or mockups only; never real data.

# Code Style

## Avoid Comments

- Only use when code does not describe
- BE CONCISE. 1 LINE if possible (why not how)

# First Class Citizens

Every change must consider these areas:

1. Cross-Platform Support (mac/linux/windows)
   - Guard platform-specific behavior at runtime; use platform-aware shortcuts, paths, and existing process wrappers. Before changing platform-specific code, processes, shells, shortcuts, paths, or native modules, read [`docs/agents-md-refs/cross-platform-support.md`](./docs/agents-md-refs/cross-platform-support.md).
2. Remote hosts
   - Features should work locally and on remote hosts
3. Mobile
4. Folder Workspaces
   - Don't assume every workspace is a git worktree.

# Footguns

## Git / GitHub

If changing code around `git`, `gh`, source-control, or review behavior read [`docs/agents-md-refs/git-workflow.md`](./docs/agents-md-refs/git-workflow.md).
