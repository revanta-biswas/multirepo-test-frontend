# enhancement-implement — Phase B: Implementation (Steps 9–19)

**Read by `workflows/enhancement-implement.md`** after a **yes** at the Implementation Checkpoint, or
when a run resumes a ticket whose Phase B has started. Everything at the top of
`enhancement-implement.md` applies to every step here: the non-negotiables, the load list, the audit
format and the Self-Healing Retry Policy.

# PHASE B — Implementation (same flow, after "yes")

> **Resume after a halt**: when `ticket-implement <TICKET-ID>` resumes this flow and
> `runtime-artifacts/stories/enhancement-<TICKET-ID>/state.md` `## Progress` holds a `HALTED —` record (a
> self-healing limit or a tool-installation halt), the developer is **handing the work back**: follow
> `common/self-heal-limit-guidance.md` Section 4 — check the manual change, reject forbidden shortcuts,
> keep the developer's code, fresh budget for the halted loop only — skip Steps 9–11 (already claimed,
> baselined and planned), and re-run from the first code gate (Step 13) — or from the halted gate for
> declaration-only changes — through Step 19.


## PARALLEL-SAFE STATE — THIS PHASE WRITES ONLY ITS OWN FRAGMENT (`common/parallel-work-state.md`)

The Verification Engineer works in parallel on `ve/…` branches whose PRs merge into this same enhancement branch, and
`pr-fix` may later add commits to this PR. So that none of them conflict on the framework's bookkeeping,
**Phase B never writes the shared `runtime-artifacts/audit.md` or `runtime-artifacts/aire-state.md`**:

- Every audit entry this file tells you to append to `runtime-artifacts/audit.md` goes to
  **`runtime-artifacts/stories/enhancement-<TICKET-ID>/audit.md`** (same format, plus `**Unit**: "enhancement-<TICKET-ID>"`).
- Every write to the ticket's Story Tracker row, its progress or its SH counters goes to
  **`runtime-artifacts/stories/enhancement-<TICKET-ID>/state.md`** (`## Story Tracker Row`, `## Progress`,
  `## Self-Healing Counters`).
- This overrides every mention of those two shared paths below. Reads use the resolved view
  (`common/parallel-work-state.md` Section 4); a `PR: pending` is resolved live from the branch.
- **State Isolation Check before every commit** (Step 16, and any `fix(ci)` commit): every changed
  path under `runtime-artifacts/` must be inside `runtime-artifacts/stories/enhancement-<TICKET-ID>/`; anything else is
  moved into the fragment and the shared file restored to the merge-base (Section 5.5).
- Do not push a commit only to record the PR URL — it rides the next commit (Section 4.6).

(Phase A above ran before the ve handoff, as the only writer on the enhancement branch, and wrote the
shared files; from Step 9 onward the fragment rule applies.)

## Step 9 — Ticket → In Development (automatic)

The user's "yes" IS the claim. Without asking, dispatch on `## Tracker` → `Type` per `common/tracker-sync.md` Section 4/Section 5/Section 9:
1. Story Tracker (single row): Status → `In Development`, Start + Recorded timestamps set.
2. Transition the ticket to the tracker's "In Development" state/label (non-LOCAL): JIRA — resolve the actual transition via `getTransitionsForJiraIssue` → `transitionJiraIssue` (never hardcode the state name); ADO — `az boards work-item update --state "Active"`; GITHUB — swap the status label to `status:in-development`. Verify it landed, announce it, log in runtime-artifacts/audit.md. **LOCAL**: no external call.
3. **Assign the ticket to the operator (automatic — same claim)** — then write the fragment's `## Claim` block (`common/parallel-work-state.md` Section 3.2) from the verified transition and assignment results; the guard refuses the commit without it: read the session email LIVE from the session context, then **JIRA**: resolve via `lookupJiraAccountId` + `editJiraIssue`; **ADO**: `az boards work-item update --assigned-to "<session-email>"`; **GITHUB**: the operator's GitHub username, asked once per session and never cached in a shared file (`common/tracker-sync.md` Section 5) + `gh issue edit --add-assignee`; **LOCAL**: no assignee concept, skip. Verify (non-LOCAL) by fetching the issue back. Unresolvable/ambiguous identity → leave unassigned, warn, continue (non-blocking). Announce and log in runtime-artifacts/audit.md.
4. **Add the AIRE version label/tag** `aire-v[N]` to the ticket per `common/tracker-sync.md` Section 9 (JIRA label / ADO `System.Tags` / GitHub label / LOCAL a note on the local entry), `[N]` read at runtime from the "AIRE Framework Version" line in `CLAUDE.md` — never hardcoded. Skip if already present. Verify (non-LOCAL), announce, log.
5. Skip all Parent-Epic sync steps — `## Tracker` records `Parent Epic: none`.

## Step 10 — BASELINE Regression Run (BEFORE any change)

Same as the bug flow: discover and run the entire repo's unit test suite with no code changes yet; save the raw output to `reports/unit-test-evidence/enhancement-<TICKET-ID>/baseline-regression.log` (`common/work-unit-artifacts.md` E1) and record the baseline (commands, results, pre-existing failures) in `reports/ticket-summary/enhancement-<TICKET-ID>-summary.md`; pre-existing failures are logged, not fixed. Log in runtime-artifacts/audit.md. If the repo has no test suite, record that explicitly.

**BASELINE STATIC EVAL RUN (MANDATORY, AUTOMATIC — same moment, before any change)**: also run the Static Eval Gate checks D1–D7 per `common/eval-framework.md` Section 2 (lint, type check, SAST, dependency vulnerabilities, licences, complexity, secrets) and save the raw output to `reports/eval-evidence/enhancement-<TICKET-ID>/static/baseline/`. Exactly like the regression baseline: every finding is pre-existing debt, not this enhancement's — logged, not fixed, never blocking; it exists only so Step 14.5 can tell this change's findings apart.

**BOOTSTRAP FIRST (eval-framework.md Section 2.3, MANDATORY — same step, immediately BEFORE the baseline run)**: for every check with **no config in the repo**, create the minimal *recommended* config (eslint/ruff/golangci, tsconfig/mypy, `.gitleaks.toml`, the linter's complexity rule at the `tests/.evals/config.json` threshold) so the check is actually runnable. **A check whose config exists is used AS-IS** — the repo's own standards win, never overridden. Announce every file created and log it (`bootstrap` block of `eval.json`) — it adds files to the user's repo, so it is never silent; those files commit with the enhancement. **AND INSTALL THE TOOLS — retried, never skipped (Section 2.4.1)**: for every gate, work the chain *already present → package manager → alternative installer → **OCI image via Podman***, 3 attempts per rung, verifying each install with a version command. Recording a gate `N/A` for a missing tool **before the Podman rung has been tried** is a bootstrap failure, not an `N/A`. If the whole chain is exhausted, **HALT with the per-rung report** — never continue with an unmeasured gate, and never phrase deferred setup as `N/A` ("not wired yet", "not installed", "not enabled yet" — all ERROR, Section 2.5.2).

**A MISSING TOOL IS NEVER A QUESTION.** Observed in a real run: the workflow reached D1/D5/D6 with no linter, licence scanner or complexity tool configured for the stack, and asked the user *"How should I handle the remaining static-eval gaps?"* with a recommended option. That is a double violation — this workflow asks nothing after the story key, and a tooling gap already has a defined answer: run the Section 2.4.1 bootstrap chain (already present -> package manager -> alternative installer -> OCI image via Podman), 3 attempts per rung. If the whole chain is exhausted, HALT with the per-rung report — which is a halt, not a question, and never a proposal to skip the gate. Emit it as the "A check can't run" message in `common/self-heal-limit-guidance.md` Section 5 (what was tried per rung, the install command to run by hand, how to hand the work back) and record the halt in `## Progress` so the resume protocol picks it up. Never ask the user to choose between closing a gate and deferring it; deferring is not on the menu (Section 2.5.2).
- **ORDER MATTERS**: bootstrap → baseline → implement → Step 14.5 → diff. A config created AFTER the baseline would make both runs measure under different rules, blaming this change for findings on pre-existing code.
- Recommended presets, never strict/all, and never a config that pre-suppresses findings.
- A check is recorded `N/A` only after the full Section 2.4.1 install chain — including the Podman image rung — has been attempted and recorded, and only for a reason on the Section 2.5.1 closed list (inapplicable to this stack / to this work unit / no such tool exists). If the chain is exhausted, that is an ERROR: HALT with the per-rung report — never `N/A`, never silently skipped, and never phrased as deferred work ("not wired yet", "not installed", "not enabled yet").

## Step 11 — Implementation Plan (announced, not gated)

1. Build the plan from `spec/plans/impact-analysis.md` + the design artifacts, using `code-generation.md`'s Part 1 planning format (checkboxed steps), including its Step 1.6 UI/UX design standards when UI/UX Mockups is enabled and the enhancement touches the interface, ending with the mandatory Unit Test & Coverage step, the API & Contract Testing Gate (Step 13.5, when the enhancement touches an API endpoint), and the Full Regression Gate (Step 14). GROUND THE PLAN in the previously generated docs — every step MUST trace back to the ticket's acceptance criteria, `spec/plans/enhancement-brief.md`, `requirements.md`, the impact analysis, and any design artifacts; never invent scope, files, or behavior not backed by them. **REQ-ID THREAD**: tag every plan step with the REQ-ID(s)/AC(s) it implements and self-check that every REQ-ID from `requirements.md` and every AC of the single story appears in ≥1 step before presenting the plan (`common/requirements-traceability.md` Rules 5 & 7).
2. **Re-validate the impact analysis against current code.** If the plan must touch files NOT in the impact analysis, add them to `spec/plans/impact-analysis.md` first .
3. **Announce the plan and proceed — NO approval gate**:
   1. **Log the finalized plan** in `runtime-artifacts/audit.md` (ISO 8601 timestamp) under a plain heading — e.g. `## Implementation Plan — Finalized (auto-approved, no gate) (Enhancement [TICKET-ID])` — with the plan path, the step count and the REQ/AC trace summary. The word "GATE" must NOT appear in the heading.
   2. Present the plan as an announcement (NOT a question):
      ```
      Implementation plan ready for Enhancement [TICKET-ID] — [N] steps.
      Plan: spec/spec-generation/enhancement-generation.md
      Generating the enhancement now (Step 12).
      ```
   3. **Do NOT wait for a response** — go straight to Step 12. If the user volunteers a change to the plan, apply it, update the plan document, announce the revision, log it, and continue (an interrupt, not a gate).

## Step 11.5 — Verify the Behaviour Spec (MANDATORY — before any code)

**Gherkin disabled** (`## Extension Configuration` row `Gherkin Behaviour Tests | No`;
`extensions/testing/gherkin-behavior/gherkin-behavior.md`) → there is no `.feature` contract and none is
ever backfilled: announce `Behaviour contract: N/A — Gherkin Behaviour Tests disabled (Extension Configuration: No)`, log it, and continue at
Step 12. A missing row means Yes.

`spec/behavior/enhancement-<TICKET-ID>.feature` was already written and approved at Step 8.5 Item 4.5 (`implementation/specs-and-test-plans.md`) and is already committed on the enhancement branch. This step READS it — it does not author it. Confirm the file exists, parses, and carries one `@AC-n`-tagged scenario per acceptance criterion.

**Backfill only if genuinely absent** (legacy project, or a ticket that skipped the checkpoint): write it now per `common/behavior-spec.md` Section 2 and announce the backfill explicitly (`Behaviour spec for <TICKET-ID> was missing from the approved set — generated now at spec/behavior/enhancement-<TICKET-ID>.feature`).

**NEVER rewrite an approved scenario to match the code you are about to generate** — the spec is the contract, and code that cannot satisfy it is the thing that changes. A genuine spec defect is raised with the user, amended and logged; it is never silently edited.

**That is still the ONLY spec file this work unit gets.** No per-unit requirements, architecture, constraints or deep-dive document. The agent reads the tracker item for acceptance criteria, `requirements.md` for the covered REQ-IDs, `spec/plans/architecture.md` for design constraints, and `tests/.evals/config.json` for thresholds — copying any of that per unit only creates something that can drift.

Announce the file path and the scenario/AC counts. Log the verification (or backfill) in runtime-artifacts/audit.md.

## Step 12 — Generate the Enhancement

Execute the approved plan step by step on the enhancement branch, marking each checkbox `[x]` in the same interaction it completes. All application code goes into `src/` (or the recorded `## Code Root` — `common/directory-structure.md`) and nothing into `spec/`. **TESTS GO IN THE REPO-ROOT `tests/` TREE — NEVER UNDER `src/` AND NEVER UNDER THE CODE ROOT**: unit tests -> `tests/unit/`, Gherkin step definitions -> `tests/behavior/steps/` (the tree `tests/.evals/behavior/run.sh` executes inside Podman). `tests/e2e/` is written only by `/playwright-automate`; this enhancement's diff never adds or changes a path under it. The `## Code Root` remapping above applies to application code ONLY — a brownfield repo whose code lives in `app/` or `packages/api/src` still writes its tests to the repo-root `tests/`, never `app/tests/` or `packages/api/src/tests/`. This is also what the manifest's `testPaths` records (`common/eval-framework.md` Section 1.1) and what the Podman mount and the coverage gate look at, so a test written anywhere else is invisible to both gates. **PLAN FIDELITY**: implement EXACTLY the announced plan — no unplanned files, features, refactors, or scope drift. If a deviation is genuinely needed, revise the plan document (Step 11), announce the revision (what changed and why) in your output and in runtime-artifacts/audit.md, and continue — never applied silently, and never via an approval prompt. Write code to the workspace root per the existing project structure. Log progress in runtime-artifacts/audit.md.

## Step 13 — Unit Tests + Coverage Gate (threshold from `tests/.evals/config.json`)

1. Write unit tests covering all new/changed code, exercising the enhancement's acceptance criteria.
2. RUN them; fix failures; measure coverage on the new/changed code; iterate in the SAME run until ≥90%. (SH-LOOP-1; never proceed below the threshold.)
3. Capture evidence (tests X/X passing + measured %) in `enhancement-<TICKET-ID>-summary.md` and runtime-artifacts/audit.md, with the machine-readable coverage report per dev-implement's evidence rules (`reports/unit-test-evidence/enhancement-<TICKET-ID>/` — `unit-test-run.log`, `coverage/` with the tool's machine-readable report plus `changed-lines-coverage.json`, and `evidence-manifest.md`, exactly as `common/work-unit-artifacts.md` E1 defines).

## Step 13.2 — Behavioural Test Gate (Gherkin — three tiers)

**Gherkin disabled** (as Step 11.5) → run no tier and write no step definitions: record `behaviorB1`,
`behaviorB2` and `behaviorB3` as `N/A` with the reason `Gherkin Behaviour Tests disabled (Extension Configuration: No)`, create no
`reports/behavior-test-evidence/enhancement-<TICKET-ID>/` folder, never enter SH-LOOP-7/8, and continue
at Step 13.5. Otherwise:

Execute the tiered behavioural gate defined in `common/behavior-spec.md` Section 4.4. Implement the step definitions in `tests/behavior/steps/`, bound to the application's public surface (endpoint / service method / CLI) — never to internals — then run the tiers **in order**:

1. **B1 — Unit scope**: this work unit's own `spec/behavior/enhancement-<TICKET-ID>.feature`. **Verification**: every scenario passes AND every `@AC-n` tag is executed.
2. **B2 — Cumulative scope**: every other feature file already in the repo — earlier work units in this cycle plus everything from prior cycles. **Verification**: all green. A B2 failure is THIS unit's problem — it turned that scenario red, so it fixes it. "That scenario belongs to another story" is not a defence.
3. **B3 — Epic scope** (last work unit of the cycle ONLY): B1 ∪ B2 plus the cross-unit journeys in `spec/behavior.feature`, tagged `@REQ-<id>`. Detect "last" from PR MERGE STATE, never the tracker status label (`common/behavior-spec.md` Section 6.1): for every OTHER work unit read its PR from the Story Tracker and verify live with `gh pr view <n> --json state`. All others merged → this is the last unit → RUN B3 — including the normal case where those units are still `In Development` awaiting Verification Engineer sign-off, because the label lags the merge. Defer ONLY when a unit has no merged PR, recording `B3: N/A — not the last work unit: <n> units with unmerged PRs (<list with PR state>)`. Never defer on a status label alone, and never report a deferred B3 as a pass.

**Execution** — every tier runs in a Podman pod (`common/behavior-spec.md` Section 5): the image built from `tests/.evals/behavior/Containerfile`, plus a fresh ephemeral test database where the repo needs one, invoked through `tests/.evals/behavior/run.sh <tier>` with `AIRE_STORY_KEY` exported to THIS work unit's key (e.g. `story-1.10`, the stem of its own `spec/behavior/<key>.feature`) — `podman run -e AIRE_STORY_KEY=<key> …`. Without it B1 cannot identify which unit is under test and refuses to guess; it used to take the lexicographically last feature file, which returns `story-1.9` when `story-1.10` is the unit being built — passing B1 without ever testing it — the same image and command a developer runs locally, so a CI-only failure is impossible by construction. The ONLY permitted native run is Podman not being installed (proven by `command -v podman`), recorded as `"containerised": false, "reason": "podman not installed"`. "No browser needed", "backend only", "no new dependency" and "faster natively" are forbidden justifications — a tier recorded that way is a gate violation, not a pass. Never fall back to the Docker CLI. A tier runs only once the previous is green.

**Evidence** — per tier that runs, to `reports/behavior-test-evidence/enhancement-<TICKET-ID>/<b1|b2|b3>/` (`b3/` is created only on the last work unit, when B3 actually runs; a deferred B3 creates no folder — its `N/A` and reason live only in `eval.json` / `eval-summary.md`, `common/work-unit-artifacts.md` Section 1.1): `behavior-test-run.log`, the mandatory machine-readable `behavior-test-report.*`, and an `evidence-manifest.md` recording the image ref + digest, the exact command, whether it ran containerised, the tier's feature-file set, and every scenario with its tag and result. A raw log alone does NOT satisfy the gate.

**Self-healing** — B1/B2 failures → SH-LOOP-7; B3 failures → SH-LOOP-8, its own separate 3-attempt budget (an epic-scope failure is usually an integration gap between units, not a bug inside one, so arriving at the epic gate with the story budget already spent must not halt the cycle). Both capped at 3 attempts; on exhaustion apply SH-4 — HALT and emit the Retry-Limit Report.

**Fix the code, never the scenario.** A scenario changes only when the AC or requirement it encodes genuinely changed — and then the AC, `requirements.md` and the tracker item are amended together and the reconciliation is logged. Deleting, skipping or `@ignore`-ing a scenario to go green is forbidden (SH-6).

**N/A** — B1 is N/A only for a work unit with no externally observable behaviour (pure build-config or docs change); a unit with acceptance criteria is never N/A. B2 is N/A only when the repo genuinely contains no other feature file. Record the reason explicitly.

## Step 13.5 — API & Contract Testing Gate (MANDATORY WHEN APPLICABLE)

**Applicability (automatic, no question asked)**: applies when the implementation plan (Step 11) adds or changes an API endpoint/route/controller/handler. If the plan touches no API layer, this gate is N/A — record that explicitly in `enhancement-<TICKET-ID>-summary.md` and proceed to Step 14.

**When it applies, `Read` `workflows/enhancement-implement-api-gate.md` and carry it out in full** — the
API tests for every new or changed endpoint (the six-item checklist), the run-and-iterate loop
(SH-LOOP-2) and the mandatory evidence.

## Step 14 — FULL Regression Gate (after the change)

Re-run the entire repo's unit test suite (including any new API & Contract tests from Step 13.5) and compare against the Step 10 baseline — exactly as the bug flow: new failures (passing at baseline, failing now) are BLOCKING (fix and re-run until zero); pre-existing failures are listed, not blocking. Save the raw output to `reports/unit-test-evidence/enhancement-<TICKET-ID>/full-regression.log` and add the baseline vs post-change counts to that folder's `evidence-manifest.md` (E1). (SH-LOOP-3.) Append the complete outcome to `enhancement-<TICKET-ID>-summary.md` and log the comparison in runtime-artifacts/audit.md.

## Step 14.5 — STATIC EVAL GATE — D1–D7 (MANDATORY, AUTOMATIC — after Step 14, before Code Review)

Re-run D1–D7 per `common/eval-framework.md` Section 2, save to `reports/eval-evidence/enhancement-<TICKET-ID>/static/`, and diff against the Step 10 baseline. Only findings NEW versus the baseline, on files this enhancement changed, count. No user prompt — fix and continue.

1. **NEW findings above the `tests/.evals/config.json` thresholds** → introduced by this change, so this change resolves them in THIS SAME run, then re-run and re-diff until the diff is clean. BLOCKING. (SH-LOOP-4.)
2. **NEVER suppress a finding to pass the gate** — no blanket `eslint-disable`, no `# nosec`, no `# type: ignore`, no ignore-list entry, no widening `disallowedLicenses`. That is the exact analogue of deleting a failing test to go green and is equally forbidden. Fix the code.
3. **Findings already present at baseline** → pre-existing, listed not blocking.
4. Write `eval.json` + `eval-summary.md` (eval-framework.md Section 6) and append the gate outcome to `enhancement-<TICKET-ID>-summary.md`. Log in runtime-artifacts/audit.md. Do NOT proceed with new findings outstanding.

## Step 14.7 — Test Plan Verification (ALWAYS)

Runs for every enhancement, so the Verification Engineer can simply execute the plan on the enhancement branch instead of generating it first. **This step INVOKES the existing `ve-implement` skill via the Skill tool, in WORKFLOW MODE, only to backfill — it never re-implements it.** Full mechanics: `implementation/code-generation.md` Step 11d. Playwright tests for the ticket are written later by the Verification Engineer with `/playwright-automate`.

1. **Manual test plan — VERIFY FIRST, invoke `ve-implement` only to backfill.** The Test Plan Folder `test-plans/<TICKET-ID>-<title>/` (recorded in `## Branching`, `common/branching-strategy.md` Section 7.4) was already generated and approved at Step 8.5 Item 4.5 and is already committed on the enhancement branch, so the normal case here is a **check, not a run**: confirm the folder exists and covers this ticket's ACs, record `Manual test plan: present (approved at STOP CHECKPOINT)`. Only if it is genuinely absent invoke the skill with this ticket and `mode: workflow` — per `agents/ve-implement-agent.md` Mode Detection it skips its story-picker, its `ve/…` branch, its Approve/Request-Changes checkpoint and its push/PR, and the generated `test-plans/<TICKET-ID>-<title>/` files stay in the working tree to ride THIS enhancement's commit and the `[ENH]` PR — and announce the backfill explicitly. Never regenerate or overwrite an approved test plan to match the code. Either way this is scope derivation, not the Verification Engineer's sign-off — their own standalone `/ve-implement` run (a `ve/…` PR into the enhancement branch) remains the only sign-off path.

## Step 15 — AUTO Code Review → Verdict Routing + Auto-Remediate Loop

Mirrors dev-implement Sections A–C, enhancement-scoped. The Code Review runs automatically, and so does everything that follows from it — the user is asked nothing.

### 15a. AUTO Code Review (MANDATORY, automatic)
1. **Log** in runtime-artifacts/audit.md that automated Code Review is starting for Enhancement [TICKET-ID] (ISO 8601 timestamp).
2. Auto-run `workflows/code-review.md` scoped to this change (read-only — it MUST NOT edit source) → versioned report `reports/reviews/enhancement-<TICKET-ID>-code-review-v[X].md`. Pass in the Step 13/14/14.5/14.7 evidence — the review MUST NOT re-run the tests, re-measure coverage, or re-run the D1–D7 checks; it cites the stored evidence.
2.4. **AUTOMATED SECURITY REVIEW (MANDATORY, automatic — inside this review pass)**: the review's Phase 2.5 runs the `agents/code-security-review-agent.md` procedure against this change's diff (all 16 Security Baseline rules, scoped to the changed files + the attack surface they reach) and writes `reports/code-security-reviews/enhancement-<TICKET-ID>-security-review-v[X].md` (keyed by this work unit and the review version — never the dated name, which parallel stories would collide on). Its Blocker/High findings on the changed surface become real `SEC-ISS-XXX` findings — routed by 15b and auto-remediated by 15c (SH-LOOP-5) until clean, within its 3-round budget, exactly like AC findings. Medium/Low and pre-existing violations on untouched lines are advisory only (`/raise-defect` for those). Never suppress instead of fixing; never widen the scan to the whole repo.
2.5. **JUDGE GATES J1 + J2 — BLOCKING (MANDATORY, automatic — computed HERE and nowhere else)**: compute the two judge scores per `common/eval-framework.md` Section 4 from this work unit's diff — J1 against `tests/.evals/rubrics/architecture-rubric.json` (derived from `spec/plans/architecture.md` Section 10; apply the Section 3 **fallback chain**: this cycle's rubric → a prior cycle's committed rubric → derived from Atlas / the reverse-engineering artifacts → `N/A` with the reason; this flow skips most design stages, so `N/A` is a normal outcome and is never scored against a borrowed rubric) and J2 against `security-rubric.json`. Write them with their per-criterion breakdown to `reports/eval-evidence/enhancement-<TICKET-ID>/judge/`, merge into the `gates` block of `eval.json`, refresh `eval-summary.md`, report both in the review report.
   - **Scoring discipline** (Section 4.1): score once per review pass — never re-roll for a better number; every criterion below 1.0 MUST cite `file:line`; score only what the diff shows; a criterion this diff cannot exercise is `N/A`, excluded, remaining weights renormalised to 1.0 — never scored 0.
   - **Gate**: `J1 ≥ llmJudgeArchitectureScoreMin` and `J2 ≥ llmJudgeSecurityScoreMin` from `tests/.evals/config.json`. `J1 = N/A` passes. **Below minimum → SH-LOOP-6**: remediate the cited criteria worst-weighted-loss first, re-run whatever gates the fix touched, re-score on the next review pass. Capped at 3 attempts; on exhaustion apply SH-4 — HALT and emit the Retry-Limit Report.
   - **Forbidden ways to pass** (SH-6): editing `architecture.md` Section 10, editing the rubric JSON, lowering either minimum, re-scoring until it clears, or marking an applicable criterion `N/A`.
3. **MANDATORY — audit the complete review log**: the `**TRACKER ITEM**:` field, report path, verdict, and the complete list of findings by severity (Blocker / High). Do not summarize away findings.
4. Proceed to 15b.

### 15b. Review Verdict Routing (AUTOMATIC — no question, no gate)

The review's own verdict decides what happens next. Do NOT present an A/B choice and do NOT wait for the user. Announce the verdict, then route:
   ```
   Automated Code Review complete for Enhancement [TICKET-ID].
      Report: reports/reviews/enhancement-[TICKET-ID]-code-review-v[X].md
      Verdict: [clean — all ACs Met / findings: Blocker X, High Y]
   [Proceeding to commit + [ENH] PR. | Findings found — remediating them automatically now (round [n]).]
   ```
1. **Verdict clean (zero Blocker and zero High)** → go to Step 15.5 (Manifest Reconciliation), then Step 16.
2. **Any Blocker or High finding** → go to 15c (SH-LOOP-5). The framework fixes its own findings within a budget of 3 remediation rounds; it hands them back to the user only when that budget is exhausted (SH-4), and then it HALTS instead of raising the `[ENH]` PR.
3. **MANDATORY**: log the routing decision in runtime-artifacts/audit.md under a plain heading (`## Review Verdict — Clean, Proceeding to PR (Enhancement [TICKET-ID])` or `## Review Verdict — Findings, Auto-Remediating (Enhancement [TICKET-ID])`) with the full findings list by severity. No "GATE" in the heading, and no user response to record.

### 15c. Auto-Remediate Loop — SH-LOOP-5 (AUTOMATIC — max 3 rounds)

**Entered whenever the review verdict reports findings. Every round is automatic — no prompts at any point. The loop is bounded by the Self-Healing Retry Policy: one round = one attempt, maximum 3.**
1. **Check the SH-LOOP-5 counter BEFORE starting a round.** If 3 attempts have already been spent, do not start another — go directly to step 7 (Exhaustion).
2. **Log** in runtime-artifacts/audit.md that automatic remediation round `[n] of 3` is starting for Enhancement [TICKET-ID], naming the review report being remediated, the findings in scope, and the identified root cause of each (SH-3, SH-7).
3. Run `workflows/remediate.md` scoped to that report (fix → unit test → green). Its scope-confirmation prompt is SKIPPED — every Blocker/High finding is in scope and nothing is deferred. Re-run the FULL repo suite if the remediation touched non-test code, comparing against the Step 10 baseline again — only NEW failures block, and they are fixed in the same round. If the remediation touched API-layer code that Step 13.5 covered, also re-run the affected endpoint(s)' API & Contract tests and keep them green. Per SH-2, these re-entries continue the SH-LOOP-3 / SH-LOOP-2 counters — they do not reset them.
4. **MANDATORY — audit the complete remediate log**: the round number (`[n] of 3`), which findings were fixed (by severity), files changed, unit-test evidence, regression comparison. Record the complete log, not a summary.
5. **Re-review automatically**: return to 15a (produces the next report version `v[X+1]`), then 15b again.
6. **Loop control**:
   - **Verdict clean** → the loop exits successfully → Step 15.5 (Manifest Reconciliation), then Step 16.
   - **Findings remain AND attempts spent < 3** → increment the counter and return to step 1.
   - **Findings remain AND attempts spent = 3** → exhausted → step 7.
   - **Stall (SH-5)** — a round produced no code change at all AND the next review returned an identical finding set → the loop cannot progress. Treat as exhausted immediately, regardless of attempts remaining → step 7, noting the early end.
7. **Exhaustion (SH-4) — HALT, do not raise the `[ENH]` PR.** When the budget is exhausted (3 rounds, or an SH-5 stall):
   - Do not run a 4th round, do not commit, do not push, do not raise a PR, and do not change the local Story Tracker or the external tracker. The ticket stays `In Development` and the remediation work stays in the working tree.
   - Emit the Retry-Limit Report (Self-Healing Retry Policy, above) with `[loop name]` = `Auto-Remediate (code review + security findings)` and `[SH-LOOP-ID]` = `SH-LOOP-5`, listing every unresolved finding with its ID, severity, file:line, and the reason automatic remediation failed on it.
   - Append the same content to runtime-artifacts/audit.md under `## Self-Healing Retry Limit Reached — SH-LOOP-5 (Enhancement [TICKET-ID])`.
   - **HALT and wait for the developer to fix it manually and hand it back.** Never silence a finding by deleting it from the report, never weaken the review scope to manufacture a clean verdict, and never let an exhausted loop pass unreported.

### 15d. Status
The ticket stays `In Development` throughout review and remediation.

## Step 15.4 — Artifact Completeness Check (MANDATORY)

**ARTIFACT COMPLETENESS CHECK — SH-LOOP-16 (MANDATORY, AUTOMATIC — after the clean review verdict, BEFORE Step 15.5 and the Step 16 commit)**: run `common/work-unit-artifacts.md` Section 5 for `enhancement-<TICKET-ID>`. Build the expected evidence list from Section 1 (the always-required files plus the folders of every gate that ran, read from `eval.json`), then verify each file exists, is non-empty, has its set format (the Section 2 `evidence-manifest.md` skeleton; `eval.json` / `eval-summary.md` per `common/eval-framework.md` Section 6; the review and security report templates) and agrees with the others (Section 4) — including that no folder exists for an `N/A` gate (so `b3/` only on the last unit). A file whose underlying output exists is written or reformatted from that real output; a missing underlying output means the gate never produced evidence, so that gate's step is re-run — never hand-written. Record the result in `reports/eval-evidence/enhancement-<TICKET-ID>/artifact-check.md`. Capped at 3 attempts; on exhaustion HALT with the Self-Heal Limit message. Nothing is committed until this check is clean.

## Step 15.5 — Manifest Reconciliation — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after local gates pass, BEFORE the commit)

**If `## CI/CD Configuration` records `Enabled: No` (`## CI Setup Status` = "declined"), SKIP this step entirely** — there is no CI manifest to reconcile without a pipeline — and go straight to Step 16. Otherwise:

`Read` `workflows/enhancement-implement-ci-gates.md` Step 15.5 and carry it out in full.

## Step 16 — Commit, Push & Raise the `[ENH]` PR — FULLY AUTOMATIC

**A clean review verdict is the ONLY thing that triggers this step.** An exhausted SH-LOOP-5 (15c.7) does NOT reach it — that path HALTS at the gate and waits for the user. The commit, push,
PR creation, labels, tracker update (Step 17) and auto PR review (Step 18) run **automatically with
no prompts**. Announce each action; never ask whether to do it.

1. Verify the active branch is the Enhancement Branch (switch automatically and announce if not). Run the State Isolation Check (`common/parallel-work-state.md` Section 5.5), then stage and commit — together with the fragment `runtime-artifacts/stories/enhancement-<TICKET-ID>/` and never the shared `audit.md` / `aire-state.md` — (code + tests + updated docs, any Step 14.7 change under the Test Plan Folder `test-plans/<TICKET-ID>-<title>/` (a backfilled plan), plus the Step 15.5 manifest fragment if one was written) with the framework signature trailer, `[N]` read live from CLAUDE.md:
   ```
   git add <files>
   git commit -m "[ENH][TICKET-ID] <concise enhancement summary>" -m "AIRE-Version: [N]"
   ```
   Record the hash in runtime-artifacts/audit.md.
1.5. **CI PREFLIGHT GATE — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after this commit, BEFORE the push)**: if `Enabled: No`, SKIP this gate entirely — there is no CI pipeline to preflight — and go straight to Step 2 (invoke `pr-generator`). Otherwise, `Read` `workflows/enhancement-implement-ci-gates.md` Step 16 item 1.5 and carry it out in full.
2. Invoke `pr-generator` (as-is) in WORKFLOW mode, passing the Base Branch from `## Branching` as the proposed target; it asks the developer which branch the PR goes into (the Base Branch recommended) and raises it there. The PR title carries the `[ENH]` prefix; the skill applies the `ai-generated` and `aire-v[N]` labels (plus the `AIRE Framework: v[N]` line in the PR body). Its Phase 5 confirmation is SKIPPED — this workflow has no gates; the Implementation Checkpoint authorized the whole of Phase B. After the target answer it announces the draft and raises the PR without asking anything more.
3. Record the PR URL and its target branch in the ticket's state fragment (`runtime-artifacts/stories/enhancement-<TICKET-ID>/state.md`, `## Story Tracker Row` → PR — never the shared `## Branching`; readers resolve it from there or live from the enhancement branch) and the full outcome in the audit trail, including the developer's raw target answer.

## Step 17 — Tracker Update (NO Ready-for-Testing transition)

1. Story Tracker: keep Status = `In Development`; set End = today and Recorded = now; note the PR URL.
2. **Do NOT transition the tracker ticket to "Ready for Testing"** — the ticket stays In Development after the PR. Promotion is ve's, via `ve-list-work` Option B, run on `<enhancement-branch>` while the `[ENH]` PR is still OPEN — never post-merge on the base branch (see Step 19). Add a comment on the ticket (automatic — part of the prompt-free post-review sequence, same as the bug flow), dispatched per `common/tracker-sync.md` Section 10 (LOCAL: note on the local entry), linking the PR with evidence (tests passing, coverage %, regression clean vs baseline).
3. Log in runtime-artifacts/audit.md (with the TRACKER ITEM field).

## Step 17.5 — CI Attestation Gate — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after the PR is raised, before Step 18)

**If `## CI/CD Configuration` records `Enabled: No`, SKIP this gate entirely and proceed straight to Step 18** — there is no CI pipeline run to attest against. Otherwise, `Read` `workflows/enhancement-implement-ci-gates.md` Step 17.5 and carry it out in full.

## Step 18 — AUTO PR Review

Invoke the `pr-review` skill (as-is) in AUTO MODE against the just-raised PR: it posts a plain COMMENT review (summary + inline comments) automatically — no prompt, never a formal APPROVE/REQUEST_CHANGES. Record the outcome in runtime-artifacts/audit.md.

## Step 19 — Archive Handoff (MANUAL)

**RE-READ FIRST.** Before writing any part of this step's output, `Read`
`workflows/enhancement-implement-archive-handoff.md` and follow it exactly — the ordering invariant, the
banned output and the message to emit verbatim. Do NOT reconstruct it from memory or from earlier in this
session's context.
