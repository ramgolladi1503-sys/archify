# Local architecture atlas

This fork-only pilot orchestrates Archify's existing static analyzer. It does not modify the upstream renderer or install a live skill. The public fork must never contain target source, report outputs, logs, credentials, private paths or research data.

## Prerequisites and safety gate

- Node 18+ and Git; use a reviewed, pinned checkout of this fork.
- Run the upstream CLI doctor (`node archify/bin/archify.mjs doctor`) and the Python and JS/TS fixture commands in [the language reference](../../archify/modules/code-analysis/docs/LANGUAGE-REFERENCE.md). Review the code and dependencies before running against confidential projects. Do not assume a successful fixture proves safety or full coverage.
- Use isolated, detached, clean source checkouts at explicit commit SHAs. Do not use a running project's worktree. Inspect tracked files for secrets and sensitive datasets before analysis: the wrapper's cleanliness check is not a secret scanner. Do not use a source checkout with symlinks or submodules.
- Use an isolated local environment without broker keys or other credentials and deny outbound network access during confidential analysis. Disable optional update checks (the wrapper sets both update flags). Other network behavior has not been audited.
- Use a private output location outside every repository. Reports and logs can contain source excerpts. Do not upload them to this public fork or publish them.

## Run

From this fork's root, using illustrative paths (replace with your isolated snapshots and a new output directory whose parent already exists):

```sh
node aixion/atlas/run-atlas.mjs "$HOME/private-atlas/run-001" \
  project-a-py "$HOME/snapshots/project-a" py \
  project-b-py "$HOME/snapshots/project-b" py \
  project-c-ts "$HOME/snapshots/project-c" ts
```

For mixed-language repositories, use another label for another adapter run on the same snapshot. Each run uses exactly one adapter. This wrapper supports Python and JS/TS only; review actual source-language counts first and handle other languages separately.

Open the generated index.html and the individual analysis/repo.analysis.html files offline. The manifest records analyzer revision, source commits, language and execution status. An incomplete batch exits nonzero; use a new output path to retry. Logs remain private. No automated Git pushes, target application execution or source changes are intended.

## Acceptance gates

1. Run CLI doctor and smoke fixtures before handling confidential code.
2. Inspect coverage, excluded files, parse errors, unresolved imports and captured source evidence.
3. Test the HTML offline, 3D view, radial map, source navigation and finding filters.
4. Sample imports and functions against the pinned commit. Do not equate static dependencies with runtime execution.
5. Separately author source-backed system architecture, dataflow and sequences via the native Archify typed IR and validate/finalize them. This runner does not generate those authored diagrams.
6. Record independent review and security checks before any release or sharing.

## Pilot status

Wrapper and runbook added on the dedicated fork branch. Real analyzer execution, end-to-end tests, security audit and target reports are NOT RUN. The generated status is intentionally GENERATED_UNREVIEWED, not PASS.
