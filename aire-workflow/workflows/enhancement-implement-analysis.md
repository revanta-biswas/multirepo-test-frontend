# enhancement-implement — Phase A: Analysis (Steps 1–8.5)

**Read by `workflows/enhancement-implement.md`** for a new enhancement ticket, or to resume an analysis
that has not yet reached the Implementation Checkpoint. Everything at the top of that file applies to
every step here — the non-negotiables, the load list, the audit format and the Self-Healing Retry
Policy. Load this phase's rule files with it: `planning/workspace-detection.md`,
`planning/reverse-engineering.md` (if RE runs), `planning/requirements-analysis.md` and
`planning/workflow-planning.md`; at Step 8.5, the STOP CHECKPOINT files listed in `enhancement-implement.md`.
When Step 8.5 is done, return to `enhancement-implement.md` for the Verification Engineer handoff break
and the Implementation Checkpoint.

# PHASE A — Analysis (trimmed Planning + design)

## Step 1 — Ticket Capture

1. **Resume check first**: if `runtime-artifacts/aire-state.md` exists, read it. If `## Tracker` records a DIFFERENT ticket/epic, ask the user which to keep — NEVER silently overwrite. If it records this same ticket with `Workflow Type: enhancement`, resume from the recorded stage per `common/session-continuity.md`. If `## Tracker` doesn't exist yet, ask the Tracker Selection question (`common/tracker-sync.md` Section 1) first.
2. Dispatch on `## Tracker` → `Type`, per `common/tracker-sync.md` Section 8:
   - **JIRA/ADO/GITHUB**: parse the `<TICKET-ID>` from the invocation (key/ID/number or URL). If missing, ask for it and wait. Fetch the ticket (`getJiraIssue` / `az boards work-item show` / `gh issue view`) — issue type Story or Task (a Bug should go through `bug-fix` instead — warn if it's a Bug and confirm before continuing). Save summary, description, and acceptance criteria to `spec/plans/enhancement-brief.md`.
   - **LOCAL**: no ID expected. Ask `Describe the enhancement (what should change, and why):`, capture the answer, and mint a local ID `ENH-LOCAL-N` (next unused N found by scanning `runtime-artifacts/aire-state.md`) to use as `<TICKET-ID>` for the rest of this flow. Write the captured description directly to `spec/plans/enhancement-brief.md`.
   The enhancement-brief is the intake brief: it defines WHAT to enhance and is the primary input to every later stage.
3. Record in `runtime-artifacts/aire-state.md`:
   ```markdown
   ## Tracker
   - Type: JIRA
   - Workflow Type: enhancement
   - Parent Ticket: PROJ-456        (the enhancement being built — issue type: [Story/Task]; or ENH-LOCAL-N for LOCAL)
   - Ticket URL: https://<site>.atlassian.net/browse/PROJ-456   (— for LOCAL)
   - Project Key / Repo / Org: PROJ (derived from the key — confirm before first use; — for LOCAL)
   - Parent Epic: none              (enhancement flow — all Parent-Epic sync steps are skipped)
   ```
   `Workflow Type: enhancement` is the marker every resumed session reads FIRST — it routes execution to this workflow's rules.
4. **MANDATORY**: Log the invocation (complete raw input) and the ticket fetch/capture in runtime-artifacts/audit.md.

## Step 2 — Workspace Detection + Enhancement Branch (branch FIRST, before requirements)

1. Execute `planning/workspace-detection.md` Steps 1–4 as written (workspace scan, brownfield/greenfield, RE-artifact search anywhere in the repo, state file creation). An enhancement is expected to be brownfield; if the workspace is empty, STOP and suggest the full epic flow instead.
2. **Create the ENHANCEMENT branch (automatic)** — same single-branch model as the bug flow (`common/branching-strategy.md` Section 6), with the `enhancement/` prefix:
   - Record the base branch (`git branch --show-current` — never assume `main`).
   - Create `enhancement/<TICKET-ID>-<kebab-case-ticket-title>` (whole name ≤ 60 chars; working tree must be clean, else show `git status` and ask).
   - Record in `runtime-artifacts/aire-state.md`:
     ```markdown
     ## Branching
     - Base Branch: main
     - Enhancement Branch: enhancement/PROJ-456-export-to-csv
     - Test Plan Folder: test-plans/PROJ-456-export-to-csv/   (rides the [ENH] PR — branching-strategy.md Section 7)
     - Enhancement PR: (pending — raised at the end after code review approval)
     ```
     The Test Plan Folder is the branch name without `enhancement/` (`-2`, `-3`, … when the Base Branch already holds that folder from an earlier cycle — Section 7.1).
   - **ALL work — docs, code and the test plan — happens on this ONE branch.** No story branches and no docs worktree are ever used.
3. Log the branch creation (name, base) in runtime-artifacts/audit.md, then run the Atlas Artifact Sync Opt-In (`common/atlas-artifact-sync.md` Section 2 — chat-only, skipped when `## Atlas Artifact Sync` is already recorded); present the Workspace Detection completion message and proceed automatically.

## Step 3 — Reverse Engineering (CONDITIONAL — as-is)

Exactly per the epic flow: if RE artifacts exist anywhere in the repo (or restorable from `aire-archives/`), reuse them and skip. Otherwise run `planning/reverse-engineering.md` in full, with its approval gate. Log everything in runtime-artifacts/audit.md.

## Step 4 — Requirements Analysis (as-is, enhancement-scoped)

1. Execute `planning/requirements-analysis.md` with `spec/plans/enhancement-brief.md` as the primary input. Depth will usually be minimal/standard (the ticket defines the enhancement); use comprehensive only if it is genuinely complex or high-risk. Its Step 1.5 reads the `## Context Project` answer captured by `ticket-implement` (Step 3.5) and, if `Existing Knowledge: Yes`, uses only the recorded path as background context about the existing system — do NOT re-ask.
2. Extension opt-ins are presented as usual; Security Baseline is always enforced.
3. **Wait for explicit approval** of requirements.md.
4. On approval: commit the planning artifacts on the enhancement branch. Do NOT raise a PR here — the single `[ENH]` PR is raised at the end, after code review approval.
5. **MANDATORY**: Log the user's response verbatim in runtime-artifacts/audit.md.

## Step 5 — Impact Analysis (NO AI-Origin Detection)

**Purpose**: Find WHERE the enhancement lands — the files/components to change and the blast radius — for an accurate implementation plan.

1. Using the RE artifacts, the enhancement-brief, and code search (grep/glob/read), identify the **affected files/components**: where the new behavior plugs in, what must change, and the blast radius (callers, consumers, shared files, tests). Cite explicit `file:line-range` evidence per touch point.
2. Write `spec/plans/impact-analysis.md`:
   ```markdown
   # Impact Analysis — [TICKET-ID]
   ## Change Approach
   [Where the enhancement plugs in and why, with file:line evidence]
   ## Affected Files
   | File | Why it must change |
   |------|--------------------|
   ## Blast Radius
   [Callers/consumers/tests that could be impacted by the change]
   ```
3. **AUTOMATIC — no approval gate.** Present the Impact Analysis summary as an announcement and proceed straight to Step 6 — do NOT ask for approval and do NOT block. The analysis is evidence-based (`file:line` citations), is re-validated against current code at Step 11.2, and is re-surfaced inside the announced implementation plan (Step 11). Log in runtime-artifacts/audit.md that it was completed and auto-approved, with the affected-file list. If the user volunteers a correction, update `spec/plans/impact-analysis.md`, re-announce, and continue (an interrupt, not a gate). This document is the primary planning input for the implementation phase.

## Step 6 — Single Story (replaces User Stories + Dependency Graph)

1. Write exactly ONE story to `spec/plans/stories.md`, derived from the ticket + requirements + impact analysis: story ID `1.1`, title = the enhancement, acceptance criteria from the ticket (plus regression-safe), and a `**Covers**: REQ-F-xx, …` line naming the REQ-IDs assigned in the enhancement-scoped `requirements.md` (`common/requirements-traceability.md` Rules 2 & 7) — coverage must be complete: every REQ-ID from that requirements.md maps to this one story. Do NOT ask team size, do NOT generate extra personas, do NOT ask about pushing to the tracker (the ticket already exists, or for LOCAL never existed externally — no new issue is ever created), do NOT create `dependency-graph.yml`.
2. Populate the Story Tracker in `runtime-artifacts/aire-state.md` with the single row (Tracker ID column = the existing enhancement ticket — the Tracker Sync Rule applies to it at every status change):
   | Story | Title | Requires | Tracker ID | Status | Start | End | Recorded |
   |-------|-------|----------|------------|--------|-------|-----|----------|
   | 1.1 | [Enhancement title] | none | PROJ-456 (or ENH-LOCAL-N for LOCAL) | Ready for Development | | | [timestamp] |
3. **Wait for explicit approval** of the story; log the response verbatim.

## Step 7 — Workflow Planning (as-is)

Execute `planning/workflow-planning.md`: determine which Implementation design stages EXECUTE/SKIP for this enhancement (small enhancements skip most design stages), generate the execution plan + visualization (validate Mermaid), announce it, and proceed automatically — that file's Step 9/10 are an announcement, not an approval gate. Each design stage the plan selects still runs its own approval when it executes.

## Step 8 — Implementation Design Stages (CONDITIONAL, as-is)

Run the system-level design stages the plan selected (Functional Design → NFR Requirements → NFR Design → Infrastructure Design), each per its rule file with its standardized 2-option completion message and approval gate. Scope each to the enhancement-brief + impact analysis.

**Rubric derivation, `architecture.md`, and CI pipeline generation now happen at Step 8.5 (STOP CHECKPOINT), immediately below, once the last design stage completes (or all were skipped).**

## Step 8.5 — STOP CHECKPOINT: `architecture.md`, `behavior.feature`, rubrics, the enhancement's behaviour spec + manual test plan, CI Pipeline (CONDITIONAL)

**Purpose**: this enhancement gets the SAME project-level bootstrap the epic flow gets at its own STOP
CHECKPOINT (`common/planning-and-design-flow.md`) — scoped to ONE enhancement instead of a whole epic. CI setup is now conditional on
`## CI Setup Status` (detected, and — when missing — asked, at `ticket-implement` Step 1.5):

- **If CI Setup EXISTS** (established AIRE project): Skip full CI setup + smoke test (Section 5 below). Architecture and rubrics proceed normally.
- **If CI Setup MISSING** (new repo, user opted IN at the Step 1.5 question): Run full CI setup with smoke test (current behavior).
- **If CI Setup DECLINED** (new repo, user opted OUT at the Step 1.5 question): Skip full CI setup + smoke test — same as EXISTS, but announced as declined. Architecture and rubrics still proceed normally. `## CI/CD Configuration` records `Enabled: No`, which this workflow also reads to skip its own CI Preflight and CI Attestation gates.

**Gherkin switch** (`extensions/testing/gherkin-behavior/gherkin-behavior.md` Section 2): if
`## Extension Configuration` records `Gherkin Behaviour Tests | No` (answered at Step 4), do NOT
load `common/behavior-spec.md`, skip Item 2 and Item 4.5(a) below, generate no
`tests/.evals/behavior/` files, set `"behavior": { "enabled": false }` in `tests/.evals/config.json`,
and run the Item 4.5 coverage check on test cases only. A missing row means Yes.

**Load `common/behavior-spec.md` (Gherkin enabled only), `implementation/architecture-doc.md`, `implementation/specs-and-test-plans.md`.** Load `common/ci-pipeline-generation.md`
**only if `## CI Setup Status` is "missing"** (i.e. the user opted in) — never for `exists` or `declined`.

Every artifact below is create-if-missing, never regenerate (`common/directory-structure.md`
Artifact Ownership): if it already exists in the repo — inherited from a prior epic/bug/enhancement
cycle — reuse it AS-IS and say so; only a genuinely absent artifact gets created here.

1. **MANDATORY**: Log reaching this checkpoint in audit.md.
2. **`spec/behavior.feature`** (Gherkin enabled only — disabled: log `N/A — Gherkin Behaviour Tests disabled (Extension Configuration: No)`) — if absent, create it per `common/behavior-spec.md` Section 3 (the
   cross-story journeys that belong to no single unit, tagged `@REQ-<id>`). This enhancement's OWN
   behaviour contract is the separate `spec/behavior/enhancement-<TICKET-ID>.feature` written at Item 4.5
   below — never conflate the two. A single-work-unit cycle will typically have no genuine cross-unit journey
   yet; record that explicitly rather than leaving the file empty or copying this enhancement's own
   scenario into it.
3. ** `spec/plans/architecture.md`** — if absent, write it per `implementation/architecture-doc.md`,
   consolidating whichever Step 8 design stages ran (small enhancements skip most of them — say so
   explicitly, never invent a decision) plus the reverse-engineering/Atlas artifacts as the
   existing-system baseline. Section 10 Verifiable Constraints is mandatory: 3–8 constraints, weights
   summing to 1.0, each traceable to an approved design artifact or Atlas truth. Version it and log it
   in audit.md.
4. **Rubrics** — derive `tests/.evals/rubrics/architecture-rubric.json` **mechanically from
   `architecture.md` Section 10** (one constraint, one criterion, `rubricVersion` equal to the
   `architecture.md` version) per `implementation/architecture-doc.md` Section 4 and
   `common/eval-framework.md` Section 3. Only when Section 10 ends up genuinely empty (no design stage
   ran and no Atlas truth exists) does the Section 3 fallback chain apply (the latest
   archived rubric → the reverse-engineering artifacts → J1 recorded `N/A`) — record which link was
   used. Never hand-write a generic rubric, never score J1 against a borrowed/unrelated one. Create
   `tests/.evals/rubrics/security-rubric.json` (OWASP-based, `implementation/architecture-doc.md` Section
   4.1) and `tests/.evals/config.json` (eval-framework.md Section 1 template) if absent. Log in runtime-artifacts/audit.md.

4.5. ** THE ENHANCEMENT'S BEHAVIOUR SPEC + MANUAL TEST PLAN (MANDATORY — ONE approval gate, before any
   code)** per `implementation/specs-and-test-plans.md`. These are the LAST design artifacts of the
   cycle and the last thing written before any code exists. For this one ticket:
   - **(a)** (Gherkin enabled only — disabled: no `.feature` file) `spec/behavior/enhancement-<TICKET-ID>.feature` per `common/behavior-spec.md` Section 2 — one
     Gherkin scenario per acceptance criterion, `@AC-n` tagged, failure paths included. Authored
     BEFORE the implementation because it is the contract, not a description of what was built.
     That is the ONLY spec file this work unit gets.
   - **(b)** the manual test plan, written into the Test Plan Folder `test-plans/<TICKET-ID>-<title>/`
     on the enhancement branch (`common/branching-strategy.md` Section 7.4), by **invoking the
     `ve-implement` skill in WORKFLOW MODE** with this ticket (`agents/ve-implement-agent.md` Mode
     Detection — no story-picker, no `ve/…` branch, no approval checkpoint, no push/PR). Never
     re-implement its steps inline. The generated files ride the ve HANDOFF BREAK commit (Item 1
     there), and later the `[ENH]` PR into the Base Branch — no `[TEST]` PR.
   - **Blocking coverage check**: every acceptance criterion has ≥ 1 Gherkin scenario AND ≥ 1 manual
     test case (Gherkin disabled: ≥ 1 manual test case). A gap is fixed here, not deferred.
   - **Then present the standardized 2-option completion message and WAIT** for `Request Changes` /
     `Continue to Next Stage` — DO NOT proceed to Section 5 or the ve HANDOFF BREAK until the user
     confirms. Log the prompt and the complete raw response in runtime-artifacts/audit.md.
   This is scope derivation, NOT the Verification Engineer's sign-off — the Verification Engineer still
   runs `/ve-implement` and `ve-list-work` independently (a refresh goes through a `ve/…` PR into the
   enhancement branch), and only `ve-list-work` can approve a test plan or move the ticket to Ready for
   Testing.

### 8.5 Section 5 — CI Pipeline Setup (CONDITIONAL on CI Setup Status)

**IF `## CI Setup Status` = "missing"** (new repo, no AIRE-Helix CI yet, user opted IN):

Run the full CI setup with smoke test:

**No scope question before or during this generation.** Load and generate per
`common/ci-pipeline-generation.md` exactly as it specifies, unconditionally — never pause to ask the
user to characterize this as "minimal"/"full"/"defer" or present any menu/confirmation about it. The
job's size (many files, a long template, many checks) is not a reason to gate it. The only
sanctioned halt in this entire step is the Section 4.1.2 SonarQube setup gate below, presented
verbatim — nothing else in Item 5/6 blocks on the user.

5. **CI Pipeline** — if `.github/workflows/agentic-eval-pipeline.yml` is absent, generate it per
   `common/ci-pipeline-generation.md`: every command from the repo's real build files, every threshold
   from `tests/.evals/config.json`. **VALIDATE BEFORE COMMITTING (Section 4.0)**: YAML parses, `actionlint`
   clean, every referenced script exists. An invalid workflow is NEVER committed. **SonarQube**:
   generate `sonar-project.properties`, present the Section 4.1.2 setup gate, and **HALT for `proceed`
   or `skip`** — never write a token into any file. Also generate (if absent)
   `tests/.evals/scripts/run-static-evals.*`, `run-evals.*`, `auto-fix-agent.*`, `validate-pipeline.*`,
   `smoke-test-epic.*`, and — Gherkin enabled only — `tests/.evals/behavior/{Containerfile,run.sh}`. Everything commits on the
   **enhancement branch** — never pushed to base, never a separate `[CI]` PR; it reaches base when the
   `[ENH]` PR merges.
6. **Run the pre-handoff smoke test** per `common/ci-pipeline-generation.md` Section 4.0.6 (automatic, with auto-merge).

**IF `## CI Setup Status` = "exists"** (established AIRE project with CI already set up):

Skip Section 5 entirely. Announce: "CI infrastructure already exists — skipping full setup. Proceeding with analysis + design artifacts only."

**IF `## CI Setup Status` = "declined"** (user opted out of CI/CD at the `ticket-implement` Step 1.5 question):

Skip Section 5 entirely. Announce: "CI/CD setup was declined for this ticket — skipping pipeline generation. Proceeding with analysis + design artifacts only." No `.github/workflows/agentic-eval-pipeline.yml`, `sonar-project.properties`, or `tests/.evals/scripts/*` are generated.
