# Code Generation - Detailed Steps

## Overview
Code Generation is per-story. It is invoked by an implement workflow (`workflows/dev-implement.md`, `bug-fix-implement.md`, `enhancement-implement.md` and the flows that reuse them), which owns story selection, the branch, the baselines, review and the PR. This file is the single home of the planning steps and of every code gate:
- **Part 1 - Planning** (Steps 1–9): the layered plan, grounded in the design artifacts and traced to REQ-IDs and ACs
- **Part 2 - Generation** (Steps 10–16): the code, then the gates in order, all in the same run — 11a unit tests and coverage, 11a.5 API and contract tests (when an API layer is touched), 11a.6 test placement, 11b full regression, 11c static evals D1–D7, 11d test plan verification (every work unit). Playwright tests are not part of code generation: the Verification Engineer writes them later with `/playwright-automate`

**Extensions**: test-mandating extensions (e.g., Property-Based Testing) apply — their required tests are included in the Unit Test & Coverage step per the extension's scope.

**Note**: For brownfield projects, "generate" means modify existing files when appropriate, not create duplicates.

**Audit entries** use the invoking workflow's audit format (for `dev-implement`, its Audit Entry Format, with the TRACKER ITEM and Epic Link fields on every entry).

**Note on design context**: The system-level design artifacts (functional/NFR/infrastructure under `spec/plans/`) apply to every story. Code for each story is written into the application structure documented in Application Design (or, if Application Design was skipped, per the structure patterns in Critical Rules below).

## Prerequisites
The invoking workflow has already selected the story (Doability Gate passed), claimed it, cut its branch after the dependency-merge check (an epic story: from the refreshed Base Branch, `common/branching-strategy.md` Section 3; a bug or enhancement: the cycle branch, Section 6), and captured the baselines. Code generation never starts before all of these.

**Epic-cycle story runs — docs worktree**: every `spec/`, `runtime-artifacts/`, `reports/` and `tests/.evals/` path in this file (except `tests/.evals/ci-manifest.d/`) resolves into `.aire-docs/` (`common/branching-strategy.md` Section 4 item 2); code and tests stay in the main working tree on the story branch. Bug and enhancement cycles keep everything on their one cycle branch.

---

# PART 1: PLANNING

## Step 0: The Selected Story
- [ ] The invoking workflow has already resolved the story (`dev-implement` through `implementation/story-selection.md`). Carry it — ID, title, acceptance criteria, Tracker ID/link — into the planning steps below.

## Step 1: Analyze Story & Design Context
- [ ] Read the selected story and its acceptance criteria from `spec/plans/stories.md`
- [ ] **Read `spec/plans/requirements.md` and resolve the story's `Covers` REQ-IDs** — the requirement text itself (not just the story's AC restatement) is MANDATORY planning input; an AC set that understates its requirement never caps the plan (`common/requirements-traceability.md` Rule 5)
- [ ] **Fallback coverage verification**: if `runtime-artifacts/aire-state.md` carries NO `Requirements coverage verified post-design` record, run `common/requirements-traceability.md` Rule 4 now (silent, blocking) before planning proceeds — the thread must never reach code generation unverified
- [ ] Read the system-level design artifacts (functional-design, nfr-design, infrastructure-design under `spec/plans/`)
- [ ] Read the `New References` fields of `## Context Project` in `runtime-artifacts/aire-state.md`. IF `New References: Yes`, load all listed reference paths — UX wireframes/mockups dictate the exact UI to build (layouts, controls, interactions); API specs dictate the exact endpoints and data shapes. When generating code, implement what the references show — they are authoritative for visual/structural fidelity alongside the acceptance criteria.
- [ ] Identify the story's dependencies and interfaces (from the Dependency Graph `requires`/`enables`)

### Step 1.5: RE-CONSULT the Design References (MANDATORY — automatic, ask the user nothing)

**Applies when** `## Design References` in `runtime-artifacts/aire-state.md` lists at least one
reference. Otherwise state `Design references: N/A — none registered` in the plan; every component the
plan creates or changes then reads `Design reference: none covers this component — built from ACs only`
(below).

**When it applies, `Read` `implementation/design-grounding-steps.md` Step 1.5 and carry it out in
full** — it loads `common/design-reference-grounding.md`, reads the Reconciliations table first, and
re-opens every reference that governs a component this story builds or modifies. It adds NO question,
NO gate and NO checkpoint.

**The plan (Step 2) states, for EVERY component it creates or changes, exactly one of:**

```
Design reference: <path>/<file> — grounded (<what the reference actually specifies>)
Design reference: none covers this component — built from ACs only
```

This is your own self-check while writing the plan — satisfy it yourself before announcing the plan.

### Step 1.6: Apply the UI/UX design standards (only when UI/UX Mockups ran — automatic, ask the user nothing)

**Applies when** `## Extension Configuration` records `UI/UX Mockups` = Yes and this unit's plan
has a Frontend Components Generation step (Step 2). Otherwise it is N/A: state
`UI/UX design standards: N/A — <UI/UX Mockups not enabled | no UI touched by this unit>` in the plan
and continue.

**When it applies, `Read` `implementation/design-grounding-steps.md` Step 1.6 and carry it out in
full**, including the line the plan states under the Frontend Components Generation step.

### Step 1.7: Build exact-match Figma designs 100% (only for `Figma design (exact match)` rows — automatic, ask the user nothing)

**Applies when** `## Design References` has a `Figma design (exact match)` row whose `Governs` covers a
component this unit creates or changes. Otherwise state
`Figma exact match: N/A — <no exact-match Figma design | none governs this unit>` in the plan and
continue. The rules are `common/design-reference-grounding.md` DR-9. This step carries them out:

**When it applies, `Read` `implementation/design-grounding-steps.md` Step 1.7 and carry it out in
full**, including the blocking fidelity check and the line the plan states.

## Step 2: Create Detailed Story Code Generation Plan
- [ ] Read workspace root and project type from `runtime-artifacts/aire-state.md`
- [ ] Determine code location (see Critical Rules for structure patterns)
- [ ] **Brownfield only**: Review reverse engineering code-structure.md for existing files to modify
- [ ] Document exact paths (never spec/)
- [ ] Create explicit steps for implementing this story:
  - Project Structure Setup (greenfield only)
  - Business Logic Generation
  - Business Logic Summary
  - API Layer Generation
  - API Layer Summary
  - Repository Layer Generation
  - Repository Layer Summary
  - Frontend Components Generation (if applicable) — **the ONE place a work unit is declared frontend**: include it whenever the unit adds or changes anything the browser renders or runs (components, screens, pages, client-side routing, styles, UI state). When UI/UX Mockups ran, this step also carries the Step 1.6 standards line. When an exact-match Figma design governs the unit, it also carries the Step 1.7 line and ends with the Step 1.7 fidelity check.
  - Frontend Components Summary (if applicable)
  - Database Migration Scripts (if data models exist)
  - **Unit Test & Coverage** — generate unit tests for ALL new/changed code, run them, measure coverage, and iterate until ≥90% (Step 11a — MANDATORY, always the step after implementation)
  - **API & Contract Testing Gate** — when this story adds/changes an API endpoint (i.e. the plan includes an API Layer Generation step above), generate automated tests against the actual endpoints, run them, and iterate until every applicable checklist item passes (Step 11a.5 — MANDATORY WHEN APPLICABLE, always the step after Step 11a; N/A when no API layer is touched)
  - **Full Regression vs Baseline** — re-run the ENTIRE repo suite (including any API & Contract tests from Step 11a.5) and diff against the baseline captured at the Story Branch checkpoint; any NEW failure is fixed in the same run (Step 11b — MANDATORY, always the step after Step 11a / Step 11a.5)
  - **Static Eval Gate (D1–D7)** — lint, type check, SAST, dependency vulnerabilities, licences, complexity, secrets; diffed against the static baseline captured at the Story Branch checkpoint; any NEW finding is fixed in the same run (Step 11c — MANDATORY, always the step after Step 11b)
  - Documentation Generation (API docs, README updates)
  - Deployment Artifacts Generation
- [ ] Number each step sequentially
- [ ] Include story mapping references
- [ ] **Tag EVERY implementation step with the REQ-ID(s) and acceptance criteria it implements** — e.g., `Step 3: Order validation service (REQ-F-03, AC-1, AC-2)` (`common/requirements-traceability.md` Rule 5)
- [ ] Add checkboxes [ ] for each step

## Step 3: Include Story Implementation Context
- [ ] For this story, include:
  - The story's acceptance criteria and the intake brief context (`epic-brief.md`, if present)
  - Dependencies on other stories (`requires`/`enables` from the Dependency Graph)
  - Expected interfaces and contracts (from Application Design, if it ran)
  - Database entities this story owns or touches
  - Service/component boundaries and responsibilities (from Application Design)

## Step 4: Create Story Plan Document
- [ ] Save complete plan as `spec/spec-generation/story-N.M-code-generation.md`
- [ ] Include step numbering (Step 1, Step 2, etc.)
- [ ] Include story context and dependencies
- [ ] Include story traceability
- [ ] **Trace completeness self-check (MANDATORY — automatic, blocking, BEFORE the plan is announced)**: verify every REQ-ID in the story's `Covers` AND every acceptance criterion appears in ≥1 tagged plan step. A REQ/AC with no plan step is a blocking gap — extend the plan and re-check (no user prompt). Include the trace summary (REQ/AC → plan steps) in the plan document (`common/requirements-traceability.md` Rule 5)
- [ ] Ensure plan is executable step-by-step
- [ ] Emphasize that this plan is the single source of truth for Code Generation

## Step 5: Announce the Plan
- [ ] Summarise the plan for the user — the approach, the step sequence, the story coverage and the step count
- [ ] Then proceed straight to Part 2 — do NOT wait for a response

## Step 6: Log the Finalized Plan (no approval prompt)
- [ ] **There is NO plan-approval gate.** Never ask "Approve this plan?".
- [ ] Log the finalized plan under a plain heading — e.g. `## Code Generation Part 1 — Plan Finalized (auto-approved, no gate) (Story N.M)` — never with the word "GATE" — with the plan path, the step count and the REQ/AC trace summary.

## Step 7: Volunteered Changes
- [ ] A plan change the user volunteers (now or mid-generation) is an interrupt, not a gate: update the plan document, announce the revision, log it with the user's complete raw input, and continue.

## Step 8: (merged into Steps 5–7)

## Step 9: Update Progress
- [ ] Mark Code Generation Part 1 (Planning) complete in the work unit's own state fragment (`runtime-artifacts/stories/<key>/state.md`, `common/parallel-work-state.md`) — never the shared `aire-state.md`

---

# PART 2: GENERATION

## Step 10: Load Story Code Generation Plan
- [ ] **HARD CHECKPOINT — the plan file must exist on disk before ANY code is generated.** `Read` `spec/spec-generation/story-N.M-code-generation.md`. If it does not exist (was only narrated in chat/audit.md and never written), this is a process violation — STOP, write the file now per Step 4 in full (numbered steps, checkboxes, story context/dependencies, REQ/AC trace summary), log the correction in `runtime-artifacts/audit.md`, and only then proceed. Never generate code against a plan that exists only in the conversation.
- [ ] Read the complete plan from `spec/spec-generation/story-N.M-code-generation.md`
- [ ] Identify the next uncompleted step (first [ ] checkbox)
- [ ] Load the context for that step (story, dependencies, design artifacts)

## Step 11: Execute Current Step
- [ ] Verify target directory from plan — code goes to the resolved code root, never to `spec/`
- [ ] **Brownfield only**: Check if target file exists
- [ ] If this step is the Unit Test & Coverage step, execute Step 11a in full (mandatory — tests are generated, RUN, and iterated to `unitTestCoverageMin` coverage in this same run, never deferred to the Verification Engineer or a later session).
- [ ] If this step is the Behavioural Test Gate (present only when the Gherkin Behaviour Tests extension is enabled — with `Gherkin Behaviour Tests | No` in `## Extension Configuration` the plan has no such step and nothing is written under `tests/behavior/`), execute the Gherkin gate in full per `common/behavior-spec.md` Section 6 — implement the step definitions in `tests/behavior/steps/` against the app's public surface, RUN every scenario in this unit's `<work-unit>.feature`, and iterate (max 3 attempts) until all pass and every `@AC` tag is executed. Fix the code, never the scenario.
- [ ] If this step is the API & Contract Testing Gate, execute Step 11a.5 in full (mandatory WHEN this story's plan includes an API Layer Generation step — tests are generated, RUN, and iterated until every applicable checklist item passes in this same run, never deferred to the Verification Engineer or a later session).
- [ ] Generate exactly what the current step describes:
  - **If file exists**: Modify it in-place (never create `ClassName_modified.java`, `ClassName_new.java`, etc.)
  - **If file doesn't exist**: Create new file
- [ ] Write to correct locations:
  - **Application Code**: the resolved code root (`src/` by default) per project structure
  - **Unit tests (including UI/component tests — RTL, jsdom, Enzyme, etc.)**: repo-root
    `tests/unit/`, mirroring the area of `src/` they cover (e.g. a components baseline/guard suite →
    `tests/unit/components/`) · **API & Contract Testing Gate tests (Step 11a.5)**: repo-root
    `tests/api/` · **Gherkin step definitions** (Gherkin extension enabled only): repo-root `tests/behavior/steps/`
    **Never `tests/e2e/`**: it is written only by `/playwright-automate`. A work unit's diff never adds
    or changes a path under it; if one does, revert it.
    **HARD RULE, no exceptions**: EVERY unit test — including a grouped/baseline UI-component test
    suite that covers many `src/` modules at once — goes under `tests/unit/`. Never create a sibling
    top-level folder (e.g. `tests/components/`) for it, even when the suite doesn't mirror `src/` 1:1.
    **API & Contract tests (Step 11a.5) go ONLY in `tests/api/`** — never in `tests/unit/`, never
    colocated with the endpoint's own unit tests. There is no ambiguity to resolve at generation
    time — dispatch purely on test type: unit (incl. component) → `tests/unit/`; real-endpoint
    API/contract → `tests/api/`.
    The `tests/` tree is ALWAYS at the repository root, never nested under `src/` and never
    under a brownfield `## Code Root`. The Code Root remapping is for application code only.
    `tests/.evals/behavior/run.sh` mounts and runs `tests/behavior/` inside Podman (in an epic-cycle
    story run with `AIRE_DOCS_DIR=.aire-docs`, which is where it finds the `.feature` contracts), and the
    coverage gate reads the manifest's `testPaths` — a test written elsewhere is invisible to both.
  - **Documentation / specs**: `spec/` (markdown only — e.g. the `.feature` contract under `spec/behavior/`) — in an epic-cycle story run under `.aire-docs/`, committed to the epic branch, never the story branch
  - **Generated evidence**: `reports/` (unit / behavior / api-contract / eval evidence — never under `spec/`) — likewise under `.aire-docs/` in an epic-cycle story run
  - **Build/Config Files**: workspace root (they belong there by tooling convention)
  - **Never** a source file under `spec/`
- [ ] Follow the story's acceptance criteria
- [ ] Respect dependencies and interfaces

## Step 11a: Unit Test & Coverage Step (MANDATORY — after implementation, the `unitTestCoverageMin` threshold, same run)
Runs ONCE per story, immediately after all implementation steps are complete (business logic, API, repository, frontend):

**Working directory is a manifest fact for EVERY command in Steps 11a/11a.5/11b/11c below, and in the
invoking workflow's baseline runs, on a monorepo or not** — before running the test runner, the API-test runner, the full-suite re-run, or any
D1–D7 tool, resolve that command's owning entry in `tests/.evals/config.json`'s `ci.roots[]`, `cd` into
`"$(git rev-parse --show-toplevel)/<root>"` (resolved fresh, never cached), and verify the declared
`markerFile` is present before running the bare command (`common/ci-pipeline-generation.md` Section
4.0d, `common/eval-framework.md` Section 1.1). A single-root repo does this as a no-op `cd "."` plus a
marker check; skipping it on a monorepo is exactly what lets a local run and CI's later re-run of the
SAME manifest command disagree on which directory they actually ran in. A missing/mismatched root is a
**Manifest defect** — fix `ci.roots[]`, never invent a different path around it.

- [ ] **Generate unit tests** covering ALL of the story's new/changed code — happy paths, edge cases, error scenarios, per acceptance criterion
- [ ] **RUN the tests** with the project's test runner; fix any failures (whether in the tests or defects they expose in the implementation) until 100% of tests pass
- [ ] **Measure coverage** on the story's new/changed code using the stack's standard coverage tool (e.g., jest `--coverage`, pytest-cov, JaCoCo)
- [ ] **Iterate until the threshold is met**: if coverage is below `unitTestCoverageMin` (`tests/.evals/config.json`), identify the uncovered lines/branches, add or adjust tests, and re-run — repeat WITHIN THIS SAME RUN until coverage is ≥90%. Do not defer the gap to the Verification Engineer or a later session
- [ ] If the threshold is genuinely unreachable (e.g., untestable generated boilerplate), surface the gap to the user with the measured %, the uncovered code, and the reason — never silently accept below-target coverage
- [ ] **Capture PROOF artifacts (MANDATORY — durable, verifiable evidence, not just a text claim)**: from the FINAL passing test run, save the actual tool output to `reports/unit-test-evidence/story-[N.M]/`:
  - [ ] **`unit-test-run.log`** — the raw, unedited stdout/stderr of the final test-runner invocation (the run that shows X/X passing). Do NOT hand-transcribe or summarize it — capture the real output (e.g., `npm test -- --coverage > unit-test-run.log 2>&1`, `pytest --cov ... | tee unit-test-run.log`)
  - [ ] **`coverage-report.*`** — the coverage tool's own machine-readable report from the same run, stored in `reports/unit-test-evidence/story-[N.M]/coverage/` together with `coverage/changed-lines-coverage.json` (the changed-lines measurement that is the gate metric — format in `common/work-unit-artifacts.md` Section 2.2). This file is MANDATORY, not best-effort. You MUST invoke the runner with the flags that emit a real report file — do NOT rely on the terminal summary alone:
    - **Node/JS (jest, nyc, vitest)**: enable coverage reporters so `coverage/lcov.info` (and/or `coverage-final.json`, HTML) is produced — e.g., `jest --coverage --coverageReporters=lcov --coverageReporters=json-summary`
    - **Python (pytest-cov)**: `pytest --cov=<pkg> --cov-report=xml --cov-report=html` → `coverage.xml` (+ `htmlcov/`)
    - **Java (JaCoCo)**: the `jacoco.xml`/HTML report from the build
    - **Any other stack**: use that stack's standard coverage-report flag to emit a machine-readable file (lcov / xml / json / HTML)
    Copy the emitted report into the evidence folder so it survives independent of the build workspace. GATE FAILURE — if the stack HAS coverage-report tooling but no report file is produced and stored, the Unit Test & Coverage gate is NOT satisfied: STOP and surface it to the user (the terminal summary in `unit-test-run.log` alone is NOT sufficient proof).
    - **Narrow exception — only when the stack has NO coverage-report tooling at all**: if the language/test stack genuinely provides no way to emit a machine-readable coverage report (after actually checking for the standard tool), this is a documented, surfaced exception — NOT a silent skip. Record in `evidence-manifest.md` which coverage tool(s) were checked and why none is available, keep the mandatory `unit-test-run.log`, and explicitly surface the exception to the user for acknowledgment. This exception NEVER applies when a coverage tool exists for the stack (Python/pytest-cov, JS/jest·nyc·vitest, Java/JaCoCo, Go `-coverprofile`, .NET coverlet, etc.) — there the report file remains strictly mandatory.
  - [ ] **`evidence-manifest.md`** — a short manifest recording: the exact command(s) run, the test runner + coverage tool used, tests passing (X/X), the measured coverage % on the story's new/changed code, and a relative-path link to each artifact above
- [ ] **Cite the proof, not just the numbers**: in the story summary and runtime-artifacts/audit.md, record tests passing (X/X) and the measured coverage %, AND link the evidence folder path `reports/unit-test-evidence/story-[N.M]/`. The numbers reported downstream (completion message, Code Review, PR/tracker comment) MUST match these saved artifacts

## Step 11a.5: API & Contract Testing Gate (MANDATORY WHEN APPLICABLE — after Step 11a, same run)

**Purpose**: the Unit Test & Coverage gate (Step 11a) proves the story's code paths are exercised, but it does not prove the story's API is *callable correctly from the outside* — right status codes, right auth semantics, right error shape, right request/response schema. This step closes that gap with automated, dev-executed API tests plus schema/contract validation for every endpoint this story adds or changes.

### Applicability (automatic — no question asked)
- **Applies** to this story IF its code-generation plan (Step 2) includes an API Layer Generation step — i.e., the story adds or changes an API-visible endpoint/route/controller/handler.
- **N/A** if the plan has no API Layer Generation step. State this explicitly — `API & Contract Testing: N/A — no API layer touched by this story` — in the plan and in `evidence-manifest.md` (see below), and skip straight to Step 11b.
- Applicability is decided at the STORY level (does *this story* touch the API layer), not the whole application.

### Scope and mechanics

**When it applies, `Read` `implementation/api-contract-gate.md` and carry it out in full** — the
six-item checklist for every new or changed endpoint, the run-and-iterate mechanics, and the mandatory
evidence (`api-contract-test-run.log`, the machine-readable report and `evidence-manifest.md`). Write no
API test before reading it.

## Step 11a.6: Test Placement Verification Gate (MANDATORY — after Step 11a and Step 11a.5, same run)

**Purpose**: Steps 11a/11a.5 and `common/directory-structure.md` rules 4a/4b state WHERE tests must go
(`tests/unit/<mirror-of-src>/`, `tests/api/`), but a narrated rule is only as reliable as the run that
remembers it. This step is a deterministic, zero-token mechanical check — not a re-reading of the
rule — that catches drift before it reaches Code Review, the same way D1–D7 catch lint/type drift.
This gate is separate from and additional to D1–D7; it is never satisfied by a clean D1–D7 run.

- [ ] **Diff scope**: `git diff --name-only --diff-filter=ACMR <baseline-sha>...HEAD` (the same baseline
  SHA captured at Step 1.5 Item 4.5/4.6) — only files this story's own run added or modified.
- [ ] **Run the check script** (when the project has it — otherwise apply the same rules to the diff yourself and write the same log, `common/work-unit-artifacts.md` Section 2.3; the check is never skipped because the script is missing) (`tests/.evals/scripts/check-test-placement.*` — a project-added script; the framework ships none,
  `common/ci-pipeline-generation.md` Section 4.0.7) against that diff. The
  script classifies each changed path as `application`, `unit-test`, `api-test`, or `other` by filename
  pattern (`*.test.*`, `*.spec.*`, `test_*.py`, `*_test.py`, `*Test.java`, `*Tests.cs`, `*_test.go`
  unless the file is Go/Rust's own co-location convention, plus the stack's own convention from
  `tests/.evals/config.json`) and flags a violation when:
  1. A `unit-test`/`api-test` file lives under the resolved code root (`src/` or `## Code Root`) —
     unless the stack's own co-location convention applies (Go `_test.go`, Rust `#[cfg(test)]`), in
     which case it is not a violation.
  2. A `unit-test` file lives under `tests/` but outside `tests/unit/` (e.g. a new top-level
     `tests/components/`, `tests/services/`, or a file directly at `tests/` root).
  3. An `api-test` file (identified by calling a real endpoint — imports/uses supertest, httpx,
     RestAssured, MockMvc, or spins up a test server) lives under `tests/unit/` instead of `tests/api/`.
  4. `tests/unit/` gained a new top-level subfolder this run that has no corresponding top-level
     folder under `src/` (i.e., the mirrored-path rule was skipped rather than followed) — flagged as a
     warning requiring an explicit one-line justification in `evidence-manifest.md` (a legitimate
     grouped/baseline suite per rule 4a is not itself a violation, but it must be traceable to a real
     `src/` area, not an invented one).
  5. Any path under `tests/e2e/` — that tree is written only by `/playwright-automate`, never by a
     work unit's run.
- [ ] **Zero violations required to pass.** On any violation: **move the file to its correct mirrored
  path** (`tests/unit/<area>/` or `tests/api/`), fix its relative imports, re-run it to confirm it still
  passes, then re-run the check script. A `tests/e2e/` path is not moved but reverted to its
  merge-base content (or deleted when the run added it). **This is SH-LOOP-12 — capped at 3 remediation attempts (SH-1).
  On exhaustion apply SH-4: HALT and emit the Retry-Limit Report.** Never leave a misplaced file in place
  and never rename/relax the check to make it pass.
- [ ] **Capture PROOF artifacts** to `reports/unit-test-evidence/story-[N.M]/test-placement-check.log`
  (the script's raw output — files scanned, classification, verdict) and record the pass/fail + any
  moved-file list in `evidence-manifest.md`.
- [ ] **N/A** only when this story changed no test files at all (a pure config/docs step) — state that
  explicitly; a story with any new/changed test file is never N/A.

## Step 11b: Full Regression checkpoint (MANDATORY — after Step 11a, Step 11a.5 and Step 11a.6, same run)
The coverage gate in Step 11a is scoped to the story's NEW/changed code. It cannot detect assertions this story invalidated in pre-existing shared test files — that is what this step is for. Where Step 11a.5 applied, its new API & Contract tests are now part of the repo suite and are included in this regression run going forward.
- [ ] **Re-run the ENTIRE repo test suite** (all pre-existing tests + this story's new tests) and save the raw output to `reports/unit-test-evidence/story-[N.M]/full-regression.log`
- [ ] **Diff against `baseline-regression.log`** captured on the story branch before any code was generated (`workflows/dev-implement.md` Step 1.5 Item 4.5)
- [ ] **NEW failures (green at baseline, red now)** — this story broke them, so this story fixes them. Fix them within THIS SAME run (no user prompt), then re-run and re-diff, iterating until the diff is clean. Fix each according to what actually broke:
  - **Obsolete expectation** — behaviour legitimately changed, the assertion encodes the old contract → update the assertion (keep the test; it still guards real behaviour)
  - **Genuinely dead** — exercises a code path this story removed → delete it after confirming the new tests cover the replacement path
  - **Real regression** — the test is correct and the implementation broke it → fix the implementation, never the test
- [ ] **NEVER delete, skip, or weaken a failing test merely to turn the suite green** — that discards the guard and hides real regressions while the coverage gate still reports ≥90% on new code
- [ ] **Failures already red at baseline** → not this story's doing. They are already logged in `baseline-regression.log`; ignore them and do not block/fix on them.
- [ ] **Record in `evidence-manifest.md`**: baseline vs post-change pass/fail counts, and each NEW failure with what broke and how it was fixed
- [ ] Proceed to Code Review only once the diff is clean (zero NEW failures, ignore the old failures from baseline run)

## Step 11c: Static Eval Gate — D1–D7 (MANDATORY — after Step 11b, same run)

The test gates prove the code behaves correctly. They say nothing about whether it lints, type-checks, imports safely, or is licence-clean. This step closes that gap with deterministic, zero-token checks, gated on the delta against the baseline captured before generation.

- [ ] Run D1–D7 per `common/eval-framework.md` Section 2 — lint, type check, SAST, dependency vulnerabilities, licences, cyclomatic complexity on changed functions, secret scan of the diff — using whatever tooling the repo already has (Section 2.2 covers detection and the `N/A` exception)
- [ ] Save the raw output to `reports/eval-evidence/story-[N.M]/static/`
- [ ] **Diff against the baseline** captured before any code was generated (`workflows/dev-implement.md` Step 1.5 Item 4.6, in `static/baseline/`)
- [ ] **NEW findings above the `tests/.evals/config.json` thresholds, on files this story changed** → this story introduced them, so this story fixes them in THIS SAME run (no user prompt), then re-run and re-diff until the diff is clean
- [ ] **NEVER suppress a finding to pass the gate** — no blanket `eslint-disable`, no `# nosec`, no `# type: ignore`, no ignore-list entry, no widening `disallowedLicenses`. That is the exact analogue of deleting a failing test to make the suite green and is equally forbidden. Fix the code.
- [ ] **Findings already present at baseline** → pre-existing debt, not this story's. Logged under `static/baseline/`; ignore them and do not block on them
- [ ] Write `eval.json` + `eval-summary.md` per `common/eval-framework.md` Section 6 — `verdict` is `PASS` only if every entry under `gates` is `PASS` or `N/A`
- [ ] Proceed to Step 11d only once the diff is clean

## Step 11d: Test Plan Verification (MANDATORY — after Step 11c, before Code Review, same run)

**Purpose**: the story ships with its own manual test plan (its folder under `test-plans/`, `common/branching-strategy.md` Section 7.1) — normally the one already written and approved at the STOP CHECKPOINT (`common/planning-and-design-flow.md` MANDATORY STOP Step 1.7 / `implementation/specs-and-test-plans.md`), which this step only verifies is present; a genuinely absent plan is backfilled here. Either way the Verification Engineer can simply execute it once the story PR merges rather than having to generate it first.

### Applicability (automatic — no question asked)
- **ALWAYS applies — every story, UI or not.** A backend-only story still gets its integration / API / contract / security / performance plans.
- Playwright browser automation is not part of this step or of code generation. The Verification Engineer automates the story's test plan later with `/playwright-automate`.

### How it runs — the EXISTING `ve-implement` SKILL, invoked in WORKFLOW MODE

**This step re-implements NOTHING. It INVOKES the existing `ve-implement` skill via the Skill tool, in
WORKFLOW MODE, only when the plan is missing.** That is the same pattern `pr-generator` and `pr-review`
already use: the invoking workflow's own authorization replaces the skill's internal confirmations, so
the skill's mechanics stay in ONE place and cannot drift between the manual and automatic paths.
WORKFLOW MODE is a mode of that skill, not a copy of it; its full contract lives in
`agents/ve-implement-agent.md` (Mode Detection).

### Verify first, invoke `ve-implement` only to backfill (checked for every story)
- [ ] **Already present? — this is the NORMAL case.** The story's folder — epic cycle:
  `test-plans/<cycle>/<TICKET-ID>-<title>/`; bug or enhancement cycle: `test-plans/<TICKET-ID>-<title>/`
  (`common/branching-strategy.md` Section 7.1) — was written and approved at the STOP CHECKPOINT
  (`common/planning-and-design-flow.md` MANDATORY STOP Step 1.7 / `implementation/specs-and-test-plans.md`) before any code existed. Read it per
  Section 7.3 — epic cycle: the cycle's open `[TEST]` PR branch, else `origin/<base>`, never the epic
  branch; bug or enhancement cycle: the cycle branch. If the folder holds this story's manual test
  steps — from that checkpoint, or from the Verification Engineer's own earlier `/ve-implement` run, in ANY state (approval
  status is irrelevant here, only content matters) — reuse it as-is, record `Manual test plan: present
  (approved at STOP CHECKPOINT)`, and continue to Step 12. Never regenerate or overwrite an
  approved plan to match the code you just generated.
- [ ] **Otherwise — genuinely absent (legacy project, or a story added after the checkpoint) — invoke the
  `ve-implement` skill** (Skill tool) to backfill it, announcing the backfill explicitly, passing this
  work unit's story/ticket
  and `mode: workflow`. In WORKFLOW MODE that skill:
  - takes the story as given — its story-picker is never presented,
  - **does NOT cut a `ve/…` branch and raises no `ve/…` PR** — epic cycle: the files are published
    through the cycle's `[TEST]` PR (Section 7.2), never on the story branch or the epic branch; bug or
    enhancement cycle: they ride this work unit's own commit on the cycle branch (Section 7.4),
  - auto-confirms `test-plan.md` Step 2's applicability table and **skips its Step 6
    Approve/Request-Changes checkpoint**,
  - still writes the story's test-plan folder and its `runtime-artifacts/audit.md` entry exactly as usual,
    stamped `Mode: workflow (invoked by <workflow>) — no Verification Engineer approval, no Verification Engineer branch, no Verification Engineer PR`.
- [ ] This is scope derivation, not the Verification Engineer's sign-off. Their own `/ve-implement` run
  remains the authoritative, independently-scheduled track; if they run it later it finds the folder
  populated and applies its normal refresh-or-stop convention. Never present this content as approved
  by the Verification Engineer.

## Step 12: Update Progress
- [ ] Mark the completed step as [x] in the code generation plan
- [ ] Update `Recorded` and the progress in the work unit's own state fragment (`runtime-artifacts/stories/<key>/state.md`) — never the shared `aire-state.md`
- [ ] **Brownfield only**: Verify no duplicate files created (e.g., no `ClassName_modified.java` alongside `ClassName.java`)
- [ ] Save all generated artifacts

## Step 13: Continue or Complete Generation
- [ ] If more steps remain, return to Step 10
- [ ] If all steps complete, proceed to present completion message

## Step 14: Present Completion Message
- Present completion message in this structure:
     1. **Completion Announcement** (mandatory): Always start with this:

```markdown
# Code Generation Complete - Story [N.M]
```

     2. **AI Summary** (optional): Provide structured bullet-point summary
        - **Brownfield**: Distinguish modified vs created files (e.g., "• Modified: `src/services/user-service.ts`", "• Created: `src/services/auth-service.ts`")
        - **Greenfield**: List created files with paths (e.g., "• Created: `src/services/user-service.ts`")
        - List tests, documentation, deployment artifacts with paths
        - Keep factual, no workflow instructions
     3. **Formatted Workflow Message** (mandatory): Always end with this exact format:

```markdown
> **<u>**REVIEW REQUIRED:**</u>**  
> Please examine the generated code at:
> - **Application Code**: `[actual-workspace-path]`
> - **Evidence**: `reports/*/[work-unit-key]/`



> **<u>**WHAT'S NEXT?**</u>**
>
> Code generation is complete. An **automated Code Review now runs for this story** — you are not
> asked for anything. If it reports findings they are **remediated automatically** and re-reviewed
> until the verdict is clean; then the commit, push and PR happen on their own.

---
```

## Step 15: Hand Off to Automated Code Review (no user gate here)

- **Invoked by an implement workflow** (the normal path): do NOT stop for a choice — hand control straight back to that workflow's automatic Code Review.
- **Invoked standalone** (code generation only): present the completion announcement and wait for the user to request changes or confirm; do not auto-run downstream workflows.

## Step 16: Story Status
Code generation never changes the story status: it stays `In Development` through review, remediation
and the PR, and only `ve-list-work` moves it to `Ready for Testing` after the PR merges.

---

## Critical Rules

### Code Location Rules — `src/` IS THE ONLY CODE ROOT

Where every file type goes is fixed in Step 11 ("Write to correct locations"); the full layout is
`common/directory-structure.md`.

- **Read the code root from `runtime-artifacts/aire-state.md` `## Code Root`** before generating. If the block is
  absent, the root is `src/`.
- **Never write application code outside the resolved code root**, and never into `spec/`.

**Structure patterns by project type** (all *inside* the code root):
- **Greenfield (default)**: `src/` for code, `tests/` for tests, `config/` for configuration
- **Greenfield, multiple services (per Application Design)**: `src/{service-name}/`, `tests/unit/{service-name}/`
- **Greenfield, modular monolith (per Application Design)**: `src/{module-name}/`, `tests/unit/{module-name}/`
- **Brownfield**: use the EXISTING structure under the recorded code root (e.g. `src/main/java/`,
  `packages/api/src/`). Never mass-move an existing tree into `src/` — that produces an
  unreviewable diff and breaks every import. Record the real root once and treat it as `src/` for the
  whole cycle (`common/directory-structure.md` — Brownfield reconciliation).
- **Brownfield with no discernible code root** (files loose at the repo root): create `src/`, put
  **only new** code there, record it, and leave the existing files alone.

### Brownfield File Modification Rules
- Check if file exists before generating
- If exists: Modify in-place (never create copies like `ClassName_modified.java`)
- If doesn't exist: Create new file
- Verify no duplicate files after generation (Step 12)

### Planning Phase Rules
- Explicit, numbered plan steps, each tagged with the REQ-ID(s)/AC(s) it implements, passing the trace completeness self-check before the plan is announced (Steps 2 and 4; `common/requirements-traceability.md` Rule 5)
- NO approval before generation — the plan is announced and executed (Steps 5–6)

### Generation Phase Rules
- **NO HARDCODED LOGIC**: Only execute what's written in the story plan
- **FOLLOW PLAN EXACTLY**: Do not deviate from the step sequence
- **UPDATE CHECKBOXES**: Mark [x] immediately after completing each step
- **STORY TRACEABILITY**: Mark the story's plan steps [x] when functionality is implemented
- **RESPECT DEPENDENCIES**: Only implement when every `requires` dependency's code is in the Base Branch (Doability Gate)
- **SQL RESERVED-WORD GUARDRAIL**: when generating any SQL (queries, migrations, stored procedures), never use a target-dialect reserved keyword (e.g., in T-SQL: `key`, `order`, `date`, `user`, `identity`, `year`, `percent`, `session`, `open`, `close`) as an unquoted column/table alias or identifier. Always bracket/quote any alias that could collide (`AS [Order]` in T-SQL, backticks in MySQL, double quotes in Postgres), or simply pick a non-colliding alias name.
- **ANGULAR/JS ASYNC SCOPE GUARDRAIL**: when generating Angular (or any JS/TS) code with async callbacks, always use arrow functions for `.subscribe()`, `.then()`, `.pipe()` operator, and other async callbacks inside a class, so `this` correctly resolves to the enclosing component/service/directive instance — never a plain `function() {...}` callback in that position. Always unsubscribe from long-lived Observables in `ngOnDestroy` (`Subscription.unsubscribe()`, `takeUntil(this.destroy$)`, or the `async` pipe) so a callback never fires against a destroyed component instance. Never shadow an outer-scope variable name inside a nested/chained API-call callback — give inner-scope variables from chained calls distinct names.

### Gate rules
Each gate's rules live in its step: 11a (unit tests and coverage), 11a.5 (API and contract tests),
11a.6 (test placement), 11b (full regression), 11c (static evals) and 11d (test plan verification).
The API and contract gate does not replace the
Verification Engineer's manual API and contract test steps.

### Automation Friendly Code Rules
When generating UI code (web, mobile, desktop), ensure elements are automation-friendly, so the
Verification Engineer's later `/playwright-automate` run can locate them:
- Add `data-testid` attributes to interactive elements (buttons, inputs, links, forms)
- Use consistent naming: `{component}-{element-role}` (e.g., `login-form-submit-button`, `user-list-search-input`)
- Avoid dynamic or auto-generated IDs that change between renders
- Keep `data-testid` values stable across code changes (only change when element purpose changes)

## Completion Criteria
- Every step of the story's plan is marked `[x]` and the code follows the announced plan.
- Every gate in Steps 11a–11d passed, or is `N/A` for its one stated reason, with its evidence saved.
- The story is still `In Development`, and control has passed to the invoking workflow's Code Review.
