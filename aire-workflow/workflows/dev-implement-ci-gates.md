# dev-implement — CI Gates (Section D Steps 1.5, 2.5 and 8)

**Loaded by `workflows/dev-implement.md` Section D**, only when `## CI/CD Configuration` records
`Enabled: Yes`. With `Enabled: No` these three steps are skipped and this file is never read. Each
section below is the body of the Section D step with the same number; read the one being run and carry
it out in full. `bug-fix-implement` and `enhancement-implement` use the same mechanisms.

---

## Step 1.5 — MANIFEST RECONCILIATION

Per `common/ci-pipeline-generation.md` Section 4.0f, write ONE new file,
   `tests/.evals/ci-manifest.d/story-[N.M].json`, holding the COMPLETE Section 4.0f entry for every root
   this story established or extended, filled from what Steps 4.6, 6 and 6.6 actually executed — never
   guessed. Append-only: never edit `config.json` or another unit's fragment. A tool-pin conflict with
   an earlier fragment is surfaced to the user before writing. Re-run
   `.aire-docs/tests/.evals/scripts/validate-pipeline.{sh,ps1}` and commit the fragment with the story's
   code (it is the one `tests/.evals/` path that rides the story branch).

---

## Step 2.5 — CI PREFLIGHT GATE — SH-LOOP-9

After the commit, BEFORE the push: execute `common/ci-pipeline-generation.md`
   Section 4.0i in full — P1 declaration completeness, P2 the real CI entrypoints in a clean room with
   `BASE_SHA="$(git merge-base origin/<base> HEAD)"`, P3 behavioural provisioning (cite the Step
   6.1 container evidence rather than re-running it), the 4.0i.2 failure list, and repair of the
   DECLARATION, never the gate (this story's own fragment, or the repo's own dependency declaration).
   It runs after the commit because every entrypoint is diff-scoped: uncommitted changes scope every
   root out and report a worthless `N/A`.
   - Each repair: re-run `validate-pipeline.{sh,ps1}`, commit `fix(ci): preflight — <what>` with the
     `AIRE-Version: [N]` trailer, and re-run P1–P3 from the top. A real finding or a legitimately failing
     test is not a preflight failure — it returns to SH-LOOP-1…4 on their own counters (SH-2).
   - **Loop control**: capped at 3 attempts (SH-1), each logged per SH-3. On exhaustion or an SH-5 stall,
     SH-4: HALT — no push, no PR, no tracker change — and emit the Retry-Limit Report (`CI Preflight`,
     `SH-LOOP-9`) naming each unrunnable gate, its root and the missing binary or package.
   - **On a clean preflight**: record the clean-room type (venv, or container image + digest), the
     commands run, each gate's outcome and which behavioural evidence was reused, and save the raw output
     to `reports/eval-evidence/story-[N.M]/preflight/`.

---

## Step 8 — CI ATTESTATION GATE

This is
   the one place "CI does not know about the code this workflow just wrote" is mechanically detectable —
   never skip it because the PR was "just raised and CI hasn't had time yet."
   **SCOPE — THIS GATE REPAIRS CI CONFIGURATION ONLY**, under the territory and hand-off rules of
   `common/ci-pipeline-generation.md` Section 6.6: this workflow owns the manifest fragment, dependency
   declarations, pipeline scripts and tool pins; CI self-repair owns application code and tests. Never
   push into an in-flight self-repair run (Section 6.6 rule 2), never force-push, and never revert
   self-repair's commit.
   0. **Is the pipeline on the PR's target yet?** The pipeline file is written on the epic branch and
      reaches the Base Branch with the `[EPIC]` PR (`common/directory-structure.md`, "Why nothing is
      pushed to base"). When `git cat-file -e origin/<target>:.github/workflows/agentic-eval-pipeline.yml`
      fails — a repository's first epic cycle — no run can exist: record SH-LOOP-10 `N/A — CI not on
      <target> yet; the local gates are the verification`, log it, and go to Section E.
   1. Confirm a run of `agentic-eval-pipeline.yml` exists for this PR's head SHA
      (`gh pr checks <n>` / `gh run list --commit <sha>`). **No run at all is a blocking finding, not
      a note** — it means the trigger filter, the branch, or the workflow file itself is wrong.
   2. **Watch it to conclusion** (`gh run watch <id>`); download `eval.json` from the `eval-results`
      artifact once it finishes.
   3. **Cross-check CI's `gates` block against this story's own local gate results** (the same
      `eval.json`/`static-results.json.gates` this run already produced locally). A gate that passed
      **locally** but is absent or `N/A` in CI is a manifest defect — the story's code exists in a
      place the pipeline does not know to look (most often: Step 1.5's fragment missed a `sourcePaths`
      entry the story's diff actually touches). A gate that **ERRORed in CI on a missing tool or an
      undeclared dependency** is the same class (provisioning) — and since Step 2.5's preflight is supposed
      to make it impossible, also record why preflight missed it (an ambient-environment shortcut? a
      root scoped out? a fix that never reached the fragment?), so the escape is fixed and not just the
      symptom.
   4. **Check the SH-LOOP-10 counter BEFORE starting an attempt.** If 3 attempts have already been
      spent, do not start another — go directly to item 7 (Exhaustion) below.
   5. **On a mismatch**: go back to Step 1.5, correct the fragment (extend it — never remove another
      unit's entry), re-run the Step 2.5 preflight for the affected root so the fix is proven in a
      clean room rather than on CI's clock, then commit, push, and re-verify from Step 1 of this gate.
      This is SH-LOOP-10 — capped at 3 remediation attempts (SH-1). Log each attempt per SH-3 (root
      cause, planned fix, files changed, exact command re-run, result). Every push here obeys the
      no-in-flight-repair rule in this gate's SCOPE note above.
   6. **On a clean match**: log the attestation (PR URL, run URL, gate-by-gate agreement) in
      `runtime-artifacts/audit.md` and proceed.
   7. **Exhaustion (SH-4)**: on the 3rd failed attempt, or an SH-5 stall, apply SH-4 exactly — HALT, do
      not push further, do not raise/update the PR beyond what already exists, do not change any
      tracker status, and emit the standard Retry-Limit Report with `[loop name]` = `CI Attestation`
      and `[SH-LOOP-ID]` = `SH-LOOP-10`, naming each gate CI never saw agreement on. Append the same
      content to `runtime-artifacts/audit.md` under
      `## Self-Healing Retry Limit Reached — SH-LOOP-10 (Story N.M)`.
   8. **A CI failure in the Code class** (a real finding, a failing test, a judge criterion — Section 6.4)
      is **left to CI self-repair**: record it in `runtime-artifacts/audit.md` with its triage class and
      the run URL, do not edit `src/**` or `tests/**` from here, and do not spend an attestation attempt on
      it. Attestation asks one question only — *did CI see and measure this story's code?* — never *is the
      code correct?*, which the local gates and Section A already answered before the PR existed.
   This is what makes Step 1.5 self-correcting rather than best-effort: reconciliation writes the
   manifest, Step 2.5's preflight proves it is runnable, attestation proves CI agreed with it.
