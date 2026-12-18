# enhancement-implement — CI Gates (Steps 15.5, 16 item 1.5 and 17.5)

**Loaded by `workflows/enhancement-implement-build.md`**, only when `## CI/CD Configuration` records
`Enabled: Yes`. With `Enabled: No` these steps are skipped and this file is never read. Each section
below is the body of the step with the same number; read the one being run and carry it out in full.

---

## Step 15.5 — Manifest Reconciliation

Identical mechanism to `dev-implement.md` Section D Step 1.5 (`workflows/dev-implement-ci-gates.md`) — see `common/ci-pipeline-generation.md`
Section 4.0f for the full contract. Write ONE NEW file, `tests/.evals/ci-manifest.d/enhancement-[TICKET-ID].json`,
from what Steps 13/13.5/14.5 already executed for real for every root this enhancement touched —
never re-derived, never guessed. Append-only; never edit `tests/.evals/config.json` or another work
unit's fragment. Re-run `validate-pipeline.{sh,ps1}` and confirm it passes before proceeding to Step 16.
Include the fragment in the same commit as the change. Write the COMPLETE entry per Section 4.0f's field table — including `runtimeVersion`,
`coverageReportPath`/`coverageFormat`, `noTestsExitCode`, `dependsOn`, `toolchainSetup`, and `tools`
**paired with** `toolInstallCommands`. A name in `tools` with no matching `toolInstallCommands` entry is a
hard Manifest defect, and an omitted `dependsOn` silently disables monorepo diff-scoping.

---

## Step 16 item 1.5 — CI Preflight Gate (SH-LOOP-9)

Identical
   mechanism to `dev-implement.md` Section D Step 2.5 (`workflows/dev-implement-ci-gates.md`); `common/ci-pipeline-generation.md` Section 4.0i
   is the contract. In a clean room (fresh venv / empty `node_modules` / throwaway Podman container —
   never this agent's ambient shell, never an install the manifest does not declare), against the
   **committed** change with `BASE_SHA="$(git merge-base origin/<base-branch> HEAD)"`, run CI's own
   entrypoints — `ci-manifest-runner.sh install` → `build` → `run-static-evals.sh` →
   `ci-manifest-runner.sh coverage` — plus the P1 declaration check over the merged manifest. FAIL on a
   missing tool, an undeclared dependency (`ModuleNotFoundError` / `requires the <pkg> package`), a
   Manifest defect, or a gate reporting `N/A`/a qualified pass on a root this diff touched. Fix the
   **declaration** (this enhancement's own fragment for `tools`+`toolInstallCommands`; the repo's own
   dependency declaration for a test/runtime package) — never the gate, never a bare install inside CI
   YAML. This is SH-LOOP-9, capped at 3 attempts (SH-1); on exhaustion apply SH-4 — HALT with the
   Retry-Limit Report, no push and no PR. Reuse Step 13.2's containerised behavioural evidence rather than
   re-running it.

---

## Step 17.5 — CI Attestation Gate (SH-LOOP-10)

Identical mechanism to `dev-implement.md` Section D Step 8 (`workflows/dev-implement-ci-gates.md`). Confirm a run of
`agentic-eval-pipeline.yml` exists for this PR's head SHA, watch it to conclusion, download `eval.json`,
and cross-check CI's `gates` block against this enhancement's own local gate results.

**Check the SH-LOOP-10 counter BEFORE starting an attempt.** If 3 attempts have already been spent, do
not start another — go directly to Exhaustion below.

A gate that passed locally but is absent/`N/A` in CI is a manifest defect — go back to Step 15.5,
extend the fragment (never remove another unit's entry), re-run the Step 16.1.5 preflight for that root,
commit, push, re-verify. This is SH-LOOP-10 — capped at 3 remediation attempts (SH-1). Log each
attempt per SH-3 (root cause, planned fix, files changed, exact command re-run, result).

**Exhaustion (SH-4)**: on the 3rd failed attempt, or an SH-5 stall, apply SH-4 exactly — HALT, do not
push further, do not raise/update the PR beyond what already exists, do not change any tracker status,
and emit the standard Retry-Limit Report with `[loop name]` = `CI Attestation` and `[SH-LOOP-ID]` =
`SH-LOOP-10`, naming each gate CI never saw agreement on. Append the same content to
`runtime-artifacts/audit.md` under `## Self-Healing Retry Limit Reached — SH-LOOP-10 (Enhancement [TICKET-ID])`.

On a clean match, log the attestation and proceed.

**SCOPE — this gate repairs CI configuration only** (`common/ci-pipeline-generation.md` Section 6.6):
this workflow owns the manifest fragment, the repo's dependency declarations, the pipeline scripts and
tool pins; CI self-repair owns application code and tests. A Code-class CI failure (Section 6.4) is
recorded here and left to self-repair — never fixed from this gate and never charged to an attestation
attempt. Never push into an in-flight self-repair run: wait for it, fetch, rebase onto its commit, re-read;
never force-push and never revert its commit.
