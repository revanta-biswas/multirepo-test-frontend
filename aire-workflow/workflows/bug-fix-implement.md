# WORKFLOW: `bug-fix-implement` (Bug/Defect — Code Fix)

**Purpose**: Implement the fix for the defect prepared by `bug-fix`. Normally entered from `bug-fix` Step 9's Verification Engineer Handoff Break — the user answers `yes` there and this workflow runs in the same session (the keyword is only typed to resume a session that answered `no` or ended after analysis). Sibling of `dev-implement`, but: it works directly on the existing bug branch (no story selection, no doability gate, no story branch), it runs a baseline regression pass before touching code, a full-repo regression gate after the fix, and its `[BUG]` PR proposes the base branch (the developer picks the target) and carries the ticket's test plan — after which the operator runs the cycle archive manually (Step 12).

## READ FIRST — THE NON-NEGOTIABLES OF EVERY `bug-fix-implement` RUN

Observed in a real run: the story shipped a PR with D3/D5/D6/D7, B1/B2 and J1/J2 never run and the
tracker claim made only locally, "disclosed" as a scope call to keep the session moving, and ended on a
free-form summary. Every one of those is forbidden:

1. **Every gate runs.** No gate is skipped, deferred or "scoped out" to finish sooner. A gate ends only as
   `PASS`, or `N/A` for a reason on the closed list (`common/eval-framework.md` Section 2.5.1). A missing
   tool is installed through the full chain; a gate that truly cannot run is an `ERROR` that HALTS the
   run. "Not run this session", "scope call", "to keep the session moving" and every reason in Section
   2.5.2 are forbidden.
2. **The Gate Ledger is complete before the commit** (`common/work-unit-artifacts.md` Section 6). Any
   gate that is not `PASS` or a legitimate `N/A` means no commit and no PR: HALT with the Self-Heal Limit
   message.
3. **The pre-commit guard is installed and never bypassed.** At the start of the fix, on the bug branch (unit key `bug-<TICKET-ID>`), run
   `sh aire-workflow/templates/hooks/check-work-unit.sh --install <unit-key>`. Right before the commit, run
   `sh aire-workflow/templates/hooks/check-work-unit.sh <unit-key>`; the git hook runs it again on the
   commit. A refusal is fixed by doing the missing work — `git commit --no-verify` is forbidden.
4. **The claim happens on the external tracker too, before any branch or code.** For a non-LOCAL
   Tracker ID: transition to In Development AND assign the operator (`common/tracker-sync.md` Sections 4
   and 5), verify both by re-fetching, and write the results into the fragment's `## Claim` block.
   Updating only the local fragment is a defect, and the work-unit guard refuses a commit without the
   block.
5. **Disclosing a gap does not make it acceptable.** The moment you notice a gate unrun, a transition
   unmade or a file missing is the moment to do the work — or to HALT with the Self-Heal Limit message.
   Never raise a PR with "disclosed gaps", and never ask the user whether to skip.
6. **The run ends with its exact end message.** A successful run's final output is the Step 12 Archive Handoff block,
   verbatim, every placeholder substituted, and nothing else in that message — no free-form summary
   before it, no gap list, no suggestions after it. Progress lines earlier in the run are fine; the last
   message is the block. A halted run ends with the Self-Heal Limit message instead, also verbatim.

---

## MANDATORY: Rule Details Loading

May be invoked standalone in a fresh session. Resolve `aire-workflow/` and load:
- `common/session-continuity.md`, `common/content-validation.md` (`common/process-overview.md` only
  when the user asks for an overview of the whole flow — `CLAUDE.md` "Loaded on demand")
- `common/parallel-work-state.md` (this ticket's state fragment), `common/behavior-spec.md` (Steps 4.5
  and 6.2 — only when the Gherkin Behaviour Tests extension is enabled; **Gherkin switch**:
  `## Extension Configuration` row `Gherkin Behaviour Tests | No` → never load it, Steps 4.5 and 6.2 take
  their disabled branch, nothing is written under `tests/behavior/`; a missing row means Yes); `common/directory-structure.md` only to place an artifact whose path no step here or in
  `code-generation.md` fixes — `code-generation.md` carries the code-root and test-placement rules and
  its Test Placement gate (Step 11a.6) enforces them, as in `dev-implement`
- `common/branching-strategy.md` — Section 6 (Bug and Enhancement Branch Model) and Section 7.4 (the ticket's test plan)
- `common/work-unit-artifacts.md` — the complete evidence set this run must leave behind (paths, the `evidence-manifest.md` format, the N/A-means-no-folder rule, keyed security-review names) and the Artifact Completeness Check before the commit
- From `common/self-heal-limit-guidance.md`: its opening section, Section 0 (the retry policy SH-1 … SH-7)
  and Section 6 (Rules). Sections 1, 2, 3 and 5 are read when a halt happens (Self-Healing Retry Policy
  below); Section 4 (the resume protocol) when Step 1 item 5 resumes a halted fix.
- `implementation/code-generation.md` (planning/generation/coverage mechanics — story selection and story-branch steps do NOT apply here). Follow the Guardrail defined there (Generation Phase Rules) for any generated code.
- **Read at the step that needs them, never at the start**: `workflows/bug-fix-implement-api-gate.md`
  (Step 6.5, API fixes only), `workflows/bug-fix-implement-ci-gates.md` (Steps 8.5, 9 item 1.5 and 10.5, `## CI/CD
  Configuration` `Enabled: Yes` only) and `workflows/bug-fix-implement-archive-handoff.md` (Step 12,
  always — the run's final message).
- **Batch the loads: one message, parallel calls.** Load this list's always-load files together in
  ONE message at the start. At each later step, load every file that step always needs together in
  ONE message as well, alongside the step's first command when that command does not depend on them.
  A file needed only on a branch the run has not reached stays unloaded until then. Load each rule
  file in the smallest form this list or the step names, at any step of the run:
  - **Named by section** (only some sections are named): print exactly those sections with one
    heading-anchored command, for example `sed -n '/^## 6\./,/^## 7\./p'`. NEVER `Read` the whole
    file: every section you load stays in the context and is re-sent on every later call of the run.
  - **Named without sections**: one `Read` of the whole file.
  - Never spend a call sizing a file first (`wc -l`, `grep -n "^## "`, `head`); a heading anchor needs
    no line numbers.
  Append each audit entry in the same message as the next tool call that does not depend on it. By
  mid-run each call re-sends the whole context (100K–500K tokens), so the run pays for both: every
  extra call and every extra token loaded.
- **Do NOT pre-load** `implementation/test-plan.md` — Step 7.7 reaches it by invoking the `ve-implement` skill in WORKFLOW MODE, and the skill loads its own rule files.
- `workflows/code-review.md` (auto-run after the fix) and `workflows/remediate.md` (on the Remediate path)
- `common/eval-framework.md` — the Static Eval Gate D1–D7 (baseline at Step 3, gate at Step 7.5) and the J1/J2 judge scores (Step 8a). Evidence key for this flow: `bug-[TICKET-ID]`

**GUARDRAIL — `code-review` and `remediate` are WORKFLOW RULE FILES, NOT Claude skills.** Whenever this workflow "runs Code Review" or "runs Remediate", you MUST follow `workflows/code-review.md` / `workflows/remediate.md` (which pull their detailed steps from `implementation/code-review.md` / `implementation/remediate.md`) as instructions. `Read` them at the first review pass and at the first remediation round of this run; later passes and rounds of the same run reuse that copy. If the conversation has been compacted since they were read, `Read` them again before the next pass or round. There is NO Claude skill named `code-review` or `remediate` — NEVER invoke one via the Skill tool.

**The converse guardrail — these ARE real Claude skills, INVOKED via the Skill tool, never re-implemented inline**: `ve-implement` (Step 7.7, in WORKFLOW MODE with the ticket passed in), `pr-generator` (Step 9, workflow mode), and `pr-review` (Step 11, AUTO MODE).

Skills used **as-is — NEVER edit them**: `pr-generator` (pass the Base Branch as the proposed target — it asks which branch the PR goes into; PR type `[BUG]`), `pr-review` (AUTO MODE after the PR), and `archive-epic` in bug mode (NEVER auto-invoked by this workflow — the operator runs it manually after all ve work has landed on the bug branch; see Step 12).

## MANDATORY: Audit Entry Format

Every runtime-artifacts/audit.md entry in this workflow carries the `**TRACKER ITEM**:` field (the defect ticket as a tracker hyperlink, or the local ID for LOCAL) — same format as `bug-fix.md` — AND the `**AIRE VERSION**:` field, exactly as `dev-implement` does:

```markdown
**AIRE VERSION**: "[Framework version [N] read from the "AIRE Framework Version" line in CLAUDE.md — do not hardcode]"
```

The version is read at runtime from the canonical "AIRE Framework Version" line in `CLAUDE.md` — it records which framework version the bug fix was developed with. Never omit it and never hardcode a literal number. Append-only, ISO 8601 timestamps, complete raw user input.

## PARALLEL-SAFE STATE — THIS WORKFLOW WRITES ONLY ITS OWN FRAGMENT (`common/parallel-work-state.md`)

The Verification Engineer works in parallel on `ve/…` branches whose PRs merge into this same bug branch, and
`pr-fix` may later add commits to this PR. So that none of them conflict on the framework's bookkeeping,
**this workflow never writes the shared `runtime-artifacts/audit.md` or `runtime-artifacts/aire-state.md`**:

- Every audit entry this file tells you to append to `runtime-artifacts/audit.md` goes to
  **`runtime-artifacts/stories/bug-<TICKET-ID>/audit.md`** (same format, plus `**Unit**: "bug-<TICKET-ID>"`).
- Every write to the ticket's Story Tracker row, its progress or its SH counters goes to
  **`runtime-artifacts/stories/bug-<TICKET-ID>/state.md`** (`## Story Tracker Row`, `## Progress`,
  `## Self-Healing Counters`).
- This overrides every mention of those two shared paths below. Reads use the resolved view
  (`common/parallel-work-state.md` Section 4); a `PR: pending` is resolved live from the branch.
- **State Isolation Check before every commit** (Step 9, and any `fix(ci)` commit): every changed
  path under `runtime-artifacts/` must be inside `runtime-artifacts/stories/bug-<TICKET-ID>/`; anything else is
  moved into the fragment and the shared file restored to the merge-base (Section 5.5).
- Do not push a commit only to record the PR URL — it rides the next commit (Section 4.6).

## THIS WORKFLOW IS FULLY AUTOMATIC — IT HAS NO APPROVAL GATES

**Entering this workflow (the `yes` at `bug-fix` Step 9's ve Handoff Break, or typing
`bug-fix-implement` to resume) is the ONLY user decision; the one question after it is which branch
the `[BUG]` PR goes into (Step 9).** Everything after it — the fix plan, the
code, the unit-test/coverage gate, the regression gates, the automated Code Review, **the
remediation of any findings it reports**, the commit, the push, the `[BUG]` PR and the PR review —
runs without a single approval prompt.

- There is NO GATE 2 (fix-plan approval). The plan is built, announced and executed.
- There is NO GATE 3 (review decision). A review with findings is remediated automatically,
  then re-reviewed, looping until the verdict is clean — never an Approve/Remediate question.
- There is NO GATE 1 either — that was the epic flow's story-set approval, which no longer
  exists anywhere in the framework.
- **Never write the word "GATE" into an audit heading from this workflow.** Plan and review
  outcomes are logged as auto-approved decisions under plain headings.
- The stage approvals inside `bug-fix.md` (requirements, the single story) belong to that file and
  are unchanged.
- **Automatic does not mean unbounded.** Every self-healing loop in this workflow is capped at
  **3 remediation attempts** by the Self-Healing Retry Policy (SH-1 … SH-7) below. When a loop
  exhausts its budget the run HALTS at that gate, emits the Self-Heal Limit message
  (`common/self-heal-limit-guidance.md`) and waits for the developer's manual fix. A failing gate is never passed, skipped, weakened, or carried forward.

---

## SELF-HEALING RETRY POLICY (SH-1 … SH-7) — BINDING ON EVERY AUTOMATIC LOOP IN THIS WORKFLOW

Any gate in this workflow that detects a failure and fixes it without user input is a **self-healing
loop. Every such loop is bounded by the rules below. These rules override any wording elsewhere in
this file that describes a loop as uncapped, unbounded, or repeating "until clean" with no limit.**

**Governed loops — each has its own independent attempt counter:**

| ID | Loop | Defined in | Verification that must pass to exit the loop |
|---|---|---|---|
| **SH-LOOP-1** | Unit Test & Coverage | Step 6 | All unit tests green **and** coverage on new/changed code ≥ 90% |
| **SH-LOOP-7** | Behavioural B1 + B2 (Gherkin; enabled only) | Step 6.2 | The fix's scenarios pass with every AC tag executed, AND the entire existing behaviour suite stays green |
| **SH-LOOP-8** | Behavioural B3 (epic scope; Gherkin enabled only) | Step 6.2 | The full suite + the ticket's end-to-end journey pass |
| **SH-LOOP-2** | API & Contract Testing | Step 6.5 | Every applicable checklist item passes on every touched endpoint |
| **SH-LOOP-3** | Full Regression | Step 7 | Zero NEW failures versus the Step 3 baseline |
| **SH-LOOP-4** | Static Eval D1–D7 | Step 7.5 | Zero NEW findings above the `tests/.evals/config.json` thresholds on changed files |
| **SH-LOOP-6** | Judge Gates J1 + J2 | Step 8a Item 2.5 | `J1 ≥ llmJudgeArchitectureScoreMin` **and** `J2 ≥ llmJudgeSecurityScoreMin` (`N/A` passes) |
| **SH-LOOP-5** | Auto-Remediate (code review + security findings) | Step 8c | Review verdict clean — zero Blocker and zero High |
| **SH-LOOP-9** | CI Preflight (provisioning + manifest executability) — **N/A when `## CI/CD Configuration` `Enabled: No`** | Step 9 Item 1.5 | Every CI entrypoint runs in a clean room with zero missing tools, zero undeclared dependencies, zero Manifest defects, and no gate `N/A`/qualified pass on a root this fix touched |
| **SH-LOOP-10** | CI Attestation (post-PR provisioning agreement) — **N/A when `## CI/CD Configuration` `Enabled: No`** | Step 10.5 | CI's `gates` block agrees with this fix's own local gate results on every root the diff touched — no gate the diff touched is absent, `N/A`, or provisioning-errored in CI when it passed locally |
| **SH-LOOP-16** | Artifact Completeness | Step 8.4 | Every evidence file `common/work-unit-artifacts.md` Section 1 requires for this unit exists, has its set format, agrees with `eval.json` / `eval-summary.md`, and no folder exists for an `N/A` gate |

**SH-1 … SH-7** — the retry policy in `common/self-heal-limit-guidance.md` Section 0 binds every loop in
the table above, and at SH-4 the run emits that file's Section 2 message verbatim. Values for this
workflow: work unit = this ticket (`bug-<TICKET-ID>`); branch = its bug branch; audit heading label = `Bug [TICKET-ID]`;
resume keyword = `bug-fix-implement`. **Before emitting any halt message** — the Self-Heal Limit message,
a Retry-Limit Report, or the tool-installation message — `Read` Sections 1, 2 and 3 of that file (and
Section 5 for a tool that cannot be installed) if this run has not read them since its last compaction,
and fill the message from them.

---

## Step 1 — Preconditions

1. Read `runtime-artifacts/aire-state.md`. Require `## Tracker` with `Workflow Type: bug` + `Parent Ticket`, and `## Branching` with `Bug Branch`. If missing, STOP: tell the user to run `ticket-implement <TICKET-ID>` first — this workflow only implements a prepared fix.
2. Verify the state records `Design complete — awaiting bug-fix-implement` (or later). If Planning is incomplete, STOP and say which stage is pending.
3. **Switch to the bug branch**: `git fetch origin`, checkout the recorded Bug Branch, `git pull --ff-only` if it has an upstream. Confirm with `git branch --show-current`. All work happens on this ONE branch — never cut another branch.
4. Read `spec/plans/impact-analysis.md` and `spec/plans/bug-brief.md` — they drive the plan.
5. **Resume after a halt**: if `runtime-artifacts/stories/bug-<TICKET-ID>/state.md` `## Progress` holds a `HALTED —` record (a self-healing limit or a tool-installation halt from an earlier run), this invocation is the developer handing the work back — follow `common/self-heal-limit-guidance.md` Section 4 (check the manual change, reject forbidden shortcuts, keep the developer's code, fresh budget for the halted loop only), skip Steps 2–4 (the ticket is already claimed, the baselines and the fix plan already exist), and re-run from the first code gate (Step 6) — or from the halted gate for declaration-only changes — through Step 12.

## Step 2 — Ticket → In Development (automatic)

Running `bug-fix-implement` IS the claim. Without asking, dispatch on `## Tracker` → `Type` per `common/tracker-sync.md` Section 4/Section 5/Section 9:
1. Story Tracker (single row): Status → `In Development`, Start + Recorded timestamps set.
2. Transition the ticket to the tracker's "In Development" state/label (non-LOCAL): JIRA — resolve the actual transition via `getTransitionsForJiraIssue` → `transitionJiraIssue` (Bug and Story issue types can have different workflows; never hardcode the state name); ADO — `az boards work-item update --state "Active"`; GITHUB — swap the status label to `status:in-development`. Verify it landed, announce it, log in runtime-artifacts/audit.md. **LOCAL**: no external call — this step is a no-op beyond the Story Tracker update above.
2.2. **Assign the ticket to the operator (automatic — same claim)** — then write the fragment's `## Claim` block (`common/parallel-work-state.md` Section 3.2) from the verified transition and assignment results; the guard refuses the commit without it: the developer who typed `bug-fix-implement` claims the fix, so set them as the assignee without asking, per `common/tracker-sync.md` Section 5 — read the session email LIVE from the session context (the same one stamped as `**User Email**:` in runtime-artifacts/audit.md), then **JIRA**: resolve via `lookupJiraAccountId` + `editJiraIssue`; **ADO**: `az boards work-item update --assigned-to "<session-email>"` directly; **GITHUB**: the operator's GitHub username, asked once per session and never cached in a shared file (`common/tracker-sync.md` Section 5) + `gh issue edit --add-assignee`; **LOCAL**: no assignee concept, skip. Verify (non-LOCAL) by fetching the issue back. If the identity resolves to no (or ambiguous) account, leave the assignee unchanged, warn the user, and continue — assignment failure is NON-blocking. Announce and log in runtime-artifacts/audit.md.
2.5. **Add the AIRE version label to the ticket** (mirrors dev-implement's version stamping — the defect ticket was raised by ve, not by the framework, so it doesn't carry the label yet), dispatching on `## Tracker` → `Type` per `common/tracker-sync.md` Section 9: JIRA — label `aire-v[N]` via the Atlassian MCP; ADO — add `aire-v[N]` to `System.Tags`; GITHUB — `gh issue edit --add-label aire-v[N]`; LOCAL — note the version directly on the local bug entry, no external call. `[N]` is the FULL framework version (including the minor, e.g. `1.0` → `aire-v1.0` — never the major only, never `aire-v1`), read at runtime from the "AIRE Framework Version" line in `CLAUDE.md` (never hardcoded). If the label is already present, skip. Verify (non-LOCAL), announce, log in runtime-artifacts/audit.md.
3. Skip all Parent-Epic sync steps — `## Tracker` records `Parent Epic: none` in the bug flow.

## Step 3 — BASELINE Regression Run (BEFORE any change)

**Purpose**: know what was already broken so post-fix failures are attributed correctly — a fix must never be blamed for (or silently hide) pre-existing failures.

1. Discover and run the entire repo's unit test suite (all modules) with no code changes made yet.
2. Save the raw runner output to `reports/unit-test-evidence/bug-<TICKET-ID>/baseline-regression.log` (`common/work-unit-artifacts.md` E1), and record the baseline in `reports/ticket-summary/bug-<TICKET-ID>-summary.md`:
   ```markdown
   ## Baseline Regression (pre-fix)
   - Command(s): [exact commands]
   - Result: [X passed / Y failed / Z skipped]
   - Pre-existing failures: [list each failing test, or "none"]
   ```
3. Pre-existing failures are logged, not fixed — they are out of scope UNLESS a failing test is itself the defect under fix (note it if so). Log the baseline in runtime-artifacts/audit.md.
4. If the repo has no test suite at all, record that explicitly — the post-fix regression gate then covers only the new tests.
5. **BASELINE STATIC EVAL RUN (MANDATORY, AUTOMATIC — same moment, before any change)**: run the Static Eval Gate checks D1–D7 per `common/eval-framework.md` Section 2 (lint, type check, SAST, dependency vulnerabilities, licences, complexity, secrets) and save the raw output to `reports/eval-evidence/bug-<TICKET-ID>/static/baseline/`. Exactly like the regression baseline: every finding is pre-existing debt, not this fix's — logged, not fixed, never blocking. It exists only so Step 7.5 can tell this fix's findings apart. Log the baseline in runtime-artifacts/audit.md.
   - **BOOTSTRAP FIRST (eval-framework.md Section 2.3, MANDATORY — same step, immediately BEFORE the baseline run)**: for every check with **no config in the repo**, create the minimal *recommended* config (eslint/ruff/golangci, tsconfig/mypy, `.gitleaks.toml`, the linter's complexity rule at the `tests/.evals/config.json` threshold) so the check is actually runnable. **A check whose config exists is used AS-IS** — the repo's own standards win, never overridden. Announce every file created and log it (`bootstrap` block of `eval.json`) — it adds files to the user's repo, so it is never silent; those files commit with the fix. **AND INSTALL THE TOOLS — retried, never skipped (Section 2.4.1)**: for every gate, work the chain *already present → package manager → alternative installer → **OCI image via Podman***, 3 attempts per rung, verifying each install with a version command. Recording a gate `N/A` for a missing tool **before the Podman rung has been tried** is a bootstrap failure, not an `N/A`. If the whole chain is exhausted, **HALT with the per-rung report** — never continue with an unmeasured gate, and never phrase deferred setup as `N/A` ("not wired yet", "not installed", "not enabled yet" — all ERROR, Section 2.5.2).

**A MISSING TOOL IS NEVER A QUESTION.** Observed in a real run: the workflow reached D1/D5/D6 with no linter, licence scanner or complexity tool configured for the stack, and asked the user *"How should I handle the remaining static-eval gaps?"* with a recommended option. That is a double violation — this workflow asks nothing after the story key, and a tooling gap already has a defined answer: run the Section 2.4.1 bootstrap chain (already present -> package manager -> alternative installer -> OCI image via Podman), 3 attempts per rung. If the whole chain is exhausted, HALT with the per-rung report — which is a halt, not a question, and never a proposal to skip the gate. Emit it as the "A check can't run" message in `common/self-heal-limit-guidance.md` Section 5 (what was tried per rung, the install command to run by hand, how to hand the work back) and record the halt in `## Progress` so the resume protocol picks it up. Never ask the user to choose between closing a gate and deferring it; deferring is not on the menu (Section 2.5.2).
     - **ORDER MATTERS**: bootstrap → baseline → fix → Step 7.5 → diff. A config created AFTER the baseline would make both runs measure under different rules, blaming this fix for findings on pre-existing code.
     - Recommended presets, never strict/all, and never a config that pre-suppresses findings.
   - A check is recorded `N/A` only after the full Section 2.4.1 install chain — including the Podman image rung — has been attempted and recorded, and only for a reason on the Section 2.5.1 closed list (inapplicable to this stack / to this work unit / no such tool exists). If the chain is exhausted, that is an ERROR: HALT with the per-rung report — never `N/A`, never silently skipped, and never phrased as deferred work ("not wired yet", "not installed", "not enabled yet").

## Step 4 — Fix Plan (announced, not gated)

1. Build the fix plan from `spec/plans/impact-analysis.md` + the design artifacts, using `code-generation.md`'s Part 1 planning format (checkboxed steps), including its Step 1.6 UI/UX design standards when UI/UX Mockups is enabled and the fix touches the interface, ending with the mandatory Unit Test & Coverage step, the API & Contract Testing Gate (Step 6.5, when the fix touches an API endpoint), and the Full Regression Gate (Step 7). **TRACE THREAD (bug variant, `common/requirements-traceability.md` Rule 7)**: tag every plan step with the `spec/plans/bug-brief.md` expected-behavior statement(s) and `spec/plans/impact-analysis.md` entry it addresses, and self-check that every expected-behavior statement and every impact-analysis touch point appears in ≥1 step before presenting the plan.
2. **Re-validate the impact analysis against current code.** If the plan must touch files NOT in the impact analysis: add them to `spec/plans/impact-analysis.md` and re-run the Defect Provenance Analyst (`agents/defect-provenance-analyst.md`, per bug-fix Step 5b) on the newly implicated defective lines — same line-level procedure (trace each defective line to its introducing commit); if any is AI-generated and the ticket isn't labeled yet, apply the `ai-generated-defect` label automatically, exactly as bug-fix Step 5b does (positive evidence only, verified, announced, logged). Also run bug-fix Step 5c on any newly resolved originating ticket keys — create the "is caused by" link automatically (no confirmation), skipping keys already linked, verified and logged.
3. **Announce the plan and proceed — NO approval gate**:
   1. **Log the finalized plan** in `runtime-artifacts/audit.md` (ISO 8601 timestamp) under a plain heading — e.g. `## Fix Plan — Finalized (auto-approved, no gate) (Bug [JIRA-ID])` — with the plan path, the step count and the trace summary. The word "GATE" must NOT appear in the heading.
   2. Present the plan as an announcement (NOT a question):
      ```
      Fix plan ready for Bug [JIRA-ID] — [N] steps.
      Plan: spec/spec-generation/Bug-generation.md
      Generating the fix now (Step 5).
      ```
   3. **Do NOT wait for a response** — go straight to Step 5. If the user volunteers a change to the plan, apply it, update the plan document, announce the revision, log it, and continue (an interrupt, not a gate).

## Step 4.5 — Verify the Behaviour Spec (MANDATORY — before any code)

**Gherkin disabled** (the switch above) → there is no `.feature` contract and none is ever backfilled:
announce `Behaviour contract: N/A — Gherkin Behaviour Tests disabled (Extension Configuration: No)`, log it, and continue at Step 5.

`spec/behavior/bug-<TICKET-ID>.feature` was already written and approved at `bug-fix.md` Step 8.5 Item 4.5 (`implementation/specs-and-test-plans.md`) and is already committed on the bug branch. This step READS it — it does not author it. Confirm the file exists, parses, and carries one `@AC-n`-tagged scenario per acceptance criterion plus the scenario that reproduces the defect.

**Backfill only if genuinely absent** (legacy project, or a ticket that skipped the checkpoint): write it now per `common/behavior-spec.md` Section 2 and announce the backfill explicitly (`Behaviour spec for <TICKET-ID> was missing from the approved set — generated now at spec/behavior/bug-<TICKET-ID>.feature`).

**NEVER rewrite an approved scenario to match the fix you are about to generate** — the spec is the contract, and code that cannot satisfy it is the thing that changes. A genuine spec defect is raised with the user, amended and logged; it is never silently edited.

**That is still the ONLY spec file this work unit gets.** No per-unit requirements, architecture, constraints or deep-dive document. The agent reads the tracker item for acceptance criteria, `requirements.md` for the covered REQ-IDs, `spec/plans/architecture.md` for design constraints, and `tests/.evals/config.json` for thresholds — copying any of that per unit only creates something that can drift.

Announce the file path and the scenario/AC counts. Log the verification (or backfill) in runtime-artifacts/audit.md.

## Step 5 — Generate the Fix

Execute the announced plan step by step on the bug branch, marking each checkbox `[x]` in the same interaction it completes. All application code goes into `src/` (or the recorded `## Code Root` — `common/directory-structure.md`) and nothing into `spec/`. **TESTS GO IN THE REPO-ROOT `tests/` TREE — NEVER UNDER `src/` AND NEVER UNDER THE CODE ROOT**: unit tests -> `tests/unit/`, Gherkin step definitions -> `tests/behavior/steps/` (the tree `tests/.evals/behavior/run.sh` executes inside Podman). `tests/e2e/` is written only by `/playwright-automate`; this fix's diff never adds or changes a path under it. The `## Code Root` remapping above applies to application code ONLY — a brownfield repo whose code lives in `app/` or `packages/api/src` still writes its tests to the repo-root `tests/`, never `app/tests/` or `packages/api/src/tests/`. This is also what the manifest's `testPaths` records (`common/eval-framework.md` Section 1.1) and what the Podman mount and the coverage gate look at, so a test written anywhere else is invisible to both gates. **PLAN FIDELITY**: implement EXACTLY the announced plan — no unplanned files, features, refactors, or scope drift; keep the fix consistent with the impact analysis and design docs the plan was grounded in. If mid-coding you discover the plan must change, revise the plan document, announce the revision (what changed and why) in your output and in runtime-artifacts/audit.md, and continue — never apply a deviation silently, and never ask for approval. Write code to the workspace root per the existing project structure. Log progress in runtime-artifacts/audit.md.

## Step 6 — Unit Tests + Coverage Gate (threshold from `tests/.evals/config.json`)

1. Write unit test(s) that reproduce the defect — they must exercise the exact failure scenario from the bug-brief (ideally shown to fail against the pre-fix logic) — plus tests covering all new/changed code.
2. RUN them; fix failures; measure coverage on the new/changed code; iterate in the SAME run until ≥90%. (SH-LOOP-1; never proceed below the threshold.)
3. Capture the evidence in `reports/unit-test-evidence/bug-<TICKET-ID>/` exactly as `common/work-unit-artifacts.md` E1 defines — `unit-test-run.log`, `coverage/` (the tool's machine-readable report plus `changed-lines-coverage.json`) and `evidence-manifest.md` — and record tests X/X passing + the measured changed-lines coverage in `bug-<TICKET-ID>-summary.md` and the audit trail.

## Step 6.2 — Behavioural Test Gate (Gherkin — three tiers)

**Gherkin disabled** (the switch above) → run no tier and write no step definitions: record
`behaviorB1`, `behaviorB2` and `behaviorB3` as `N/A` with the reason `Gherkin Behaviour Tests disabled (Extension Configuration: No)`,
create no `reports/behavior-test-evidence/bug-<TICKET-ID>/` folder, never enter SH-LOOP-7/8, and continue
at Step 6.5. Otherwise:

Execute the tiered behavioural gate defined in `common/behavior-spec.md` Section 4.4. Implement the step definitions in `tests/behavior/steps/`, bound to the application's public surface (endpoint / service method / CLI) — never to internals — then run the tiers **in order**:

1. **B1 — Unit scope**: this work unit's own `spec/behavior/bug-<TICKET-ID>.feature`. **Verification**: every scenario passes AND every `@AC-n` tag is executed.
2. **B2 — Cumulative scope**: every other feature file already in the repo — earlier work units in this cycle plus everything from prior cycles. **Verification**: all green. A B2 failure is THIS unit's problem — it turned that scenario red, so it fixes it. "That scenario belongs to another story" is not a defence.
3. **B3 — Epic scope** (last work unit of the cycle ONLY): B1 ∪ B2 plus the cross-unit journeys in `spec/behavior.feature`, tagged `@REQ-<id>`. Detect "last" from PR MERGE STATE, never the tracker status label (`common/behavior-spec.md` Section 6.1): for every OTHER work unit read its PR from the Story Tracker and verify live with `gh pr view <n> --json state`. All others merged → this is the last unit → RUN B3 — including the normal case where those units are still `In Development` awaiting Verification Engineer sign-off, because the label lags the merge. Defer ONLY when a unit has no merged PR, recording `B3: N/A — not the last work unit: <n> units with unmerged PRs (<list with PR state>)`. Never defer on a status label alone, and never report a deferred B3 as a pass.

**Execution** — every tier runs in a Podman pod (`common/behavior-spec.md` Section 5): the image built from `tests/.evals/behavior/Containerfile`, plus a fresh ephemeral test database where the repo needs one, invoked through `tests/.evals/behavior/run.sh <tier>` with `AIRE_STORY_KEY` exported to THIS work unit's key (e.g. `story-1.10`, the stem of its own `spec/behavior/<key>.feature`) — `podman run -e AIRE_STORY_KEY=<key> …`. Without it B1 cannot identify which unit is under test and refuses to guess; it used to take the lexicographically last feature file, which returns `story-1.9` when `story-1.10` is the unit being built — passing B1 without ever testing it — the same image and command a developer runs locally, so a CI-only failure is impossible by construction. The ONLY permitted native run is Podman not being installed (proven by `command -v podman`), recorded as `"containerised": false, "reason": "podman not installed"`. "No browser needed", "backend only", "no new dependency" and "faster natively" are forbidden justifications — a tier recorded that way is a gate violation, not a pass. Never fall back to the Docker CLI. A tier runs only once the previous is green.

**Evidence** — per tier that runs, to `reports/behavior-test-evidence/bug-<TICKET-ID>/<b1|b2|b3>/` (`b3/` is created only on the last work unit, when B3 actually runs; a deferred B3 creates no folder — its `N/A` and reason live only in `eval.json` / `eval-summary.md`, `common/work-unit-artifacts.md` Section 1.1): `behavior-test-run.log`, the mandatory machine-readable `behavior-test-report.*`, and an `evidence-manifest.md` recording the image ref + digest, the exact command, whether it ran containerised, the tier's feature-file set, and every scenario with its tag and result. A raw log alone does NOT satisfy the gate.

**Self-healing** — B1/B2 failures → SH-LOOP-7; B3 failures → SH-LOOP-8, its own separate 3-attempt budget (an epic-scope failure is usually an integration gap between units, not a bug inside one, so arriving at the epic gate with the story budget already spent must not halt the cycle). Both capped at 3 attempts; on exhaustion apply SH-4 — HALT and emit the Retry-Limit Report.

**Fix the code, never the scenario.** A scenario changes only when the AC or requirement it encodes genuinely changed — and then the AC, `requirements.md` and the tracker item are amended together and the reconciliation is logged. Deleting, skipping or `@ignore`-ing a scenario to go green is forbidden (SH-6).

**N/A** — B1 is N/A only for a work unit with no externally observable behaviour (pure build-config or docs change); a unit with acceptance criteria is never N/A. B2 is N/A only when the repo genuinely contains no other feature file. Record the reason explicitly.

## Step 6.5 — API & Contract Testing Gate (MANDATORY WHEN APPLICABLE)

**Applicability (automatic, no question asked)**: applies when the fix plan (Step 4) touches an API endpoint/route/controller/handler — i.e. the defect is in, or the fix changes, API-visible behavior. If the fix plan touches no API layer, this gate is N/A — record that explicitly in `bug-<TICKET-ID>-summary.md` and proceed to Step 7.

**When it applies, `Read` `workflows/bug-fix-implement-api-gate.md` and carry it out in full** — the API
tests for every endpoint the fix touches (the six-item checklist), the run-and-iterate loop (SH-LOOP-2)
and the mandatory evidence.

## Step 7 — FULL Regression Gate (after the fix)

1. Re-run the entire repo's unit test suite (all existing tests + the new bug tests, including any new API & Contract tests from Step 6.5).
2. **Compare against the Step 3 baseline**:
   - **New failures** (passing at baseline, failing now) → caused by the fix. BLOCKING: fix them and re-run until zero new failures. (SH-LOOP-3.)
   - **Pre-existing failures** (already failing at baseline) → not blocking; list them as pre-existing.
3. Save the raw output to `reports/unit-test-evidence/bug-<TICKET-ID>/full-regression.log` and add the baseline vs post-change counts to that folder's `evidence-manifest.md` (E1); append the complete outcome to `bug-<TICKET-ID>-summary.md`:
   ```markdown
   ## Full Regression (post-fix)
   - Command(s): [exact commands]
   - Result: [X passed / Y failed / Z skipped]
   - New failures caused by the fix: [none — required to proceed]
   - Pre-existing failures (unchanged from baseline): [list or "none"]
   - New bug tests: [N] — all passing | Coverage on changed code: [NN]%
   ```
4. Log the full comparison in runtime-artifacts/audit.md. Do NOT proceed with new failures outstanding.

## Step 7.5 — STATIC EVAL GATE — D1–D7 (MANDATORY, AUTOMATIC — after Step 7, before Code Review)

Re-run D1–D7 per `common/eval-framework.md` Section 2, save to `reports/eval-evidence/bug-<TICKET-ID>/static/`, and diff against the Step 3 Item 5 baseline. Only findings NEW versus the baseline, on files this fix changed, count. No user prompt — fix and continue.

1. **NEW findings above the `tests/.evals/config.json` thresholds** → caused by this fix, so this fix resolves them in THIS SAME run, then re-run and re-diff until the diff is clean. BLOCKING. (SH-LOOP-4.)
2. **NEVER suppress a finding to pass the gate** — no blanket `eslint-disable`, no `# nosec`, no `# type: ignore`, no ignore-list entry, no widening `disallowedLicenses`. That is the exact analogue of deleting a failing test to go green and is equally forbidden. Fix the code.
3. **Findings already present at baseline** → pre-existing, listed not blocking.
4. Write `eval.json` + `eval-summary.md` (eval-framework.md Section 6) and append the gate outcome to `bug-<TICKET-ID>-summary.md`. Log in runtime-artifacts/audit.md. Do NOT proceed with new findings outstanding.

## Step 7.7 — Test Plan Verification (ALWAYS)

Runs for every fix, so the Verification Engineer can simply execute the plan on the bug branch instead of generating it first. **This step INVOKES the existing `ve-implement` skill via the Skill tool, in WORKFLOW MODE, only to backfill — it never re-implements it.** Full mechanics: `implementation/code-generation.md` Step 11d. Playwright tests for the ticket are written later by the Verification Engineer with `/playwright-automate`.

1. **Manual test plan — VERIFY FIRST, invoke `ve-implement` only to backfill.** The Test Plan Folder `test-plans/<TICKET-ID>-<title>/` (recorded in `## Branching`, `common/branching-strategy.md` Section 7.4) was already generated and approved at `bug-fix.md` Step 8.5 Item 4.5 and is already committed on the bug branch, so the normal case here is a **check, not a run**: confirm the folder exists and covers this ticket's ACs, record `Manual test plan: present (approved at STOP CHECKPOINT)`. Only if it is genuinely absent invoke the skill with this ticket and `mode: workflow` — per `agents/ve-implement-agent.md` Mode Detection it skips its story-picker, its `ve/…` branch, its Approve/Request-Changes checkpoint and its push/PR, and the generated `test-plans/<TICKET-ID>-<title>/` files stay in the working tree to ride THIS fix's commit and the `[BUG]` PR — and announce the backfill explicitly. Never regenerate or overwrite an approved test plan to match the code. Either way this is scope derivation, not the Verification Engineer's sign-off — their own standalone `/ve-implement` run (a `ve/…` PR into the bug branch) remains the only sign-off path.

## Step 8 — AUTO Code Review → Verdict Routing + Auto-Remediate Loop

Mirrors dev-implement Sections A–C, bug-scoped. The Code Review runs automatically, and so does everything that follows from it — the user is asked nothing.

### 8a. AUTO Code Review (MANDATORY, automatic)
1. **Log** in runtime-artifacts/audit.md that automated Code Review is starting for Bug [TICKET-ID] (ISO 8601 timestamp).
2. Auto-run `workflows/code-review.md` scoped to this fix (read-only — it MUST NOT edit source) → versioned report `reports/reviews/bug-<TICKET-ID>-code-review-v[X].md`. Pass in the Step 6/7/7.5/7.7 evidence — the review MUST NOT re-run the tests, re-measure coverage, or re-run the D1–D7 checks; it cites the stored evidence.
2.4. **AUTOMATED SECURITY REVIEW (MANDATORY, automatic — inside this review pass)**: the review's Phase 2.5 runs the `agents/code-security-review-agent.md` procedure against this fix's diff (all 16 Security Baseline rules, scoped to the changed files + the attack surface they reach) and writes `reports/code-security-reviews/bug-<TICKET-ID>-security-review-v[X].md` (keyed by this work unit and the review version — never the dated name, which parallel stories would collide on). Its Blocker/High findings on the changed surface become real `SEC-ISS-XXX` findings — routed by 8b and auto-remediated by 8c (SH-LOOP-5) until clean, within its 3-round budget, exactly like AC findings. Medium/Low and pre-existing violations on untouched lines are advisory only (`/raise-defect` for those). Never suppress instead of fixing; never widen the scan to the whole repo.
2.5. **JUDGE GATES J1 + J2 — BLOCKING (MANDATORY, automatic — computed HERE and nowhere else)**: compute the two judge scores per `common/eval-framework.md` Section 4 from this work unit's diff — J1 against `tests/.evals/rubrics/architecture-rubric.json` (derived from `spec/plans/architecture.md` Section 10; apply the Section 3 **fallback chain**: this cycle's rubric → a prior cycle's committed rubric → derived from Atlas / the reverse-engineering artifacts → `N/A` with the reason; this flow skips most design stages, so `N/A` is a normal outcome and is never scored against a borrowed rubric) and J2 against `security-rubric.json`. Write them with their per-criterion breakdown to `reports/eval-evidence/bug-<TICKET-ID>/judge/`, merge into the `gates` block of `eval.json`, refresh `eval-summary.md`, report both in the review report.
   - **Scoring discipline** (Section 4.1): score once per review pass — never re-roll for a better number; every criterion below 1.0 MUST cite `file:line`; score only what the diff shows; a criterion this diff cannot exercise is `N/A`, excluded, remaining weights renormalised to 1.0 — never scored 0.
   - **Gate**: `J1 ≥ llmJudgeArchitectureScoreMin` and `J2 ≥ llmJudgeSecurityScoreMin` from `tests/.evals/config.json`. `J1 = N/A` passes. **Below minimum → SH-LOOP-6**: remediate the cited criteria worst-weighted-loss first, re-run whatever gates the fix touched, re-score on the next review pass. Capped at 3 attempts; on exhaustion apply SH-4 — HALT and emit the Retry-Limit Report.
   - **Forbidden ways to pass** (SH-6): editing `architecture.md` Section 10, editing the rubric JSON, lowering either minimum, re-scoring until it clears, or marking an applicable criterion `N/A`.
3. **MANDATORY — audit the complete review log**: the `**TRACKER ITEM**:` field, report path, verdict, and the complete list of findings by severity (Blocker / High). Do not summarize away findings.
4. Proceed to 8b.

### 8b. Review Verdict Routing (AUTOMATIC — no question, no gate)

The review's own verdict decides what happens next. Do NOT present an A/B choice and do NOT wait for the user. Announce the verdict, then route:
   ```
   Automated Code Review complete for Bug [JIRA-ID].
      Report: reports/reviews/bug-[JIRA-ID]-code-review-v[X].md
      Verdict: [clean — all ACs Met / findings: Blocker X, High Y]
   [Proceeding to commit + [BUG] PR. | Findings found — remediating them automatically now (round [n]).]
   ```
1. **Verdict clean (zero Blocker and zero High)** → go to Step 8.5 (Manifest Reconciliation), then Step 9.
2. **Any Blocker or High finding** → go to 8c (SH-LOOP-5). The framework fixes its own findings within a budget of 3 remediation rounds; it hands them back to the user only when that budget is exhausted (SH-4), and then it HALTS instead of raising the `[BUG]` PR.
3. **MANDATORY**: log the routing decision in runtime-artifacts/audit.md under a plain heading (`## Review Verdict — Clean, Proceeding to PR (Bug [JIRA-ID])` or `## Review Verdict — Findings, Auto-Remediating (Bug [JIRA-ID])`) with the full findings list by severity. No "GATE" in the heading, and no user response to record.

### 8c. Auto-Remediate Loop — SH-LOOP-5 (AUTOMATIC — max 3 rounds)

**Entered whenever the review verdict reports findings. Every round is automatic — no prompts at any point. The loop is bounded by the Self-Healing Retry Policy: one round = one attempt, maximum 3.**
1. **Check the SH-LOOP-5 counter BEFORE starting a round.** If 3 attempts have already been spent, do not start another — go directly to step 7 (Exhaustion).
2. **Log** in runtime-artifacts/audit.md that automatic remediation round `[n] of 3` is starting for Bug [TICKET-ID], naming the review report being remediated, the findings in scope, and the identified root cause of each (SH-3, SH-7).
3. Run `workflows/remediate.md` scoped to that report (fix → unit test → green). Its scope-confirmation prompt is SKIPPED — every Blocker/High finding is in scope and nothing is deferred. Re-run the FULL repo suite if the remediation touched non-test code, comparing against the Step 3 baseline again — only NEW failures block, and they are fixed in the same round. If the remediation touched API-layer code that Step 6.5 covered, also re-run the affected endpoint(s)' API & Contract tests and keep them green. Per SH-2, these re-entries continue the SH-LOOP-3 / SH-LOOP-2 counters — they do not reset them.
4. **MANDATORY — audit the complete remediate log**: the round number (`[n] of 3`), which findings were fixed (by severity), files changed, unit-test evidence, regression comparison. Record the complete log, not a summary.
5. **Re-review automatically**: return to 8a (produces the next report version `v[X+1]`), then 8b again.
6. **Loop control**:
   - **Verdict clean** → the loop exits successfully → Step 8.5 (Manifest Reconciliation), then Step 9.
   - **Findings remain AND attempts spent < 3** → increment the counter and return to step 1.
   - **Findings remain AND attempts spent = 3** → exhausted → step 7.
   - **Stall (SH-5)** — a round produced no code change at all AND the next review returned an identical finding set → the loop cannot progress. Treat as exhausted immediately, regardless of attempts remaining → step 7, noting the early end.
7. **Exhaustion (SH-4) — HALT, do not raise the `[BUG]` PR.** When the budget is exhausted (3 rounds, or an SH-5 stall):
   - Do not run a 4th round, do not commit, do not push, do not raise a PR, and do not change the local Story Tracker or the external tracker. The ticket stays `In Development` and the remediation work stays in the working tree.
   - Emit the Retry-Limit Report (Self-Healing Retry Policy, above) with `[loop name]` = `Auto-Remediate (code review + security findings)` and `[SH-LOOP-ID]` = `SH-LOOP-5`, listing every unresolved finding with its ID, severity, file:line, and the reason automatic remediation failed on it.
   - Append the same content to runtime-artifacts/audit.md under `## Self-Healing Retry Limit Reached — SH-LOOP-5 (Bug [TICKET-ID])`.
   - **HALT and wait for the developer to fix it manually and hand it back.** Never silence a finding by deleting it from the report, never weaken the review scope to manufacture a clean verdict, and never let an exhausted loop pass unreported.

### 8d. Status
The ticket stays `In Development` throughout review and remediation.

## Step 8.4 — Artifact Completeness Check (MANDATORY)

**ARTIFACT COMPLETENESS CHECK — SH-LOOP-16 (MANDATORY, AUTOMATIC — after the clean review verdict, BEFORE Step 8.5 and the Step 9 commit)**: run `common/work-unit-artifacts.md` Section 5 for `bug-<TICKET-ID>`. Build the expected evidence list from Section 1 (the always-required files plus the folders of every gate that ran, read from `eval.json`), then verify each file exists, is non-empty, has its set format (the Section 2 `evidence-manifest.md` skeleton; `eval.json` / `eval-summary.md` per `common/eval-framework.md` Section 6; the review and security report templates) and agrees with the others (Section 4) — including that no folder exists for an `N/A` gate (so `b3/` only on the last unit). A file whose underlying output exists is written or reformatted from that real output; a missing underlying output means the gate never produced evidence, so that gate's step is re-run — never hand-written. Record the result in `reports/eval-evidence/bug-<TICKET-ID>/artifact-check.md`. Capped at 3 attempts; on exhaustion HALT with the Self-Heal Limit message. Nothing is committed until this check is clean.

## Step 8.5 — Manifest Reconciliation — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after local gates pass, BEFORE the commit)

**If `## CI/CD Configuration` records `Enabled: No` (`## CI Setup Status` = "declined"), SKIP this step entirely** — there is no CI manifest to reconcile without a pipeline — and go straight to Step 9. Otherwise:

`Read` `workflows/bug-fix-implement-ci-gates.md` Step 8.5 and carry it out in full.

## Step 9 — Commit, Push & Raise the `[BUG]` PR — FULLY AUTOMATIC

**A clean review verdict is the ONLY thing that triggers this step.** An exhausted SH-LOOP-5 (8c.7) does NOT reach it — that path HALTS at the gate and waits for the user. The commit, push,
PR creation, labels, tracker update (Step 10) and auto PR review (Step 11) run **automatically with
no prompts**. Announce each action; never ask whether to do it.

1. Verify the active branch is the Bug Branch (switch automatically and announce if not). Run the State Isolation Check (`common/parallel-work-state.md` Section 5.5), then stage and commit — together with the fragment `runtime-artifacts/stories/bug-<TICKET-ID>/` and never the shared `audit.md` / `aire-state.md` — the fix (code + tests + updated docs), any Step 7.7 change under the Test Plan Folder `test-plans/<TICKET-ID>-<title>/` (a backfilled plan), plus the Step 8.5 manifest fragment, if one was written. The commit message MUST carry an `AIRE-Version:` trailer as the framework signature — exactly as dev-implement Section D does — where `[N]` is read at runtime from the "AIRE Framework Version" line in `CLAUDE.md` (do not hardcode a number):
   ```
   git add <fix files>
   git commit -m "[BUG][TICKET-ID] <concise fix summary>" -m "AIRE-Version: [N]"
   ```
   The `AIRE-Version: [N]` trailer goes on its own line at the end of the message body (alongside any existing trailers). Record the hash in the fragment `runtime-artifacts/stories/bug-<TICKET-ID>/audit.md`.
1.5. **CI PREFLIGHT GATE — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after this commit, BEFORE the push)**: if `Enabled: No`, SKIP this gate entirely — there is no CI pipeline to preflight — and go straight to Step 2 (invoke `pr-generator`). Otherwise, `Read` `workflows/bug-fix-implement-ci-gates.md` Step 9 item 1.5 and carry it out in full.
2. Invoke `pr-generator` (as-is) in WORKFLOW mode, passing the Base Branch from `## Branching` as the proposed target; it asks the developer which branch the PR goes into (the Base Branch recommended) and raises it there. The PR title carries the `[BUG]` prefix; the skill applies the `ai-generated` and `aire-v[N]` labels (plus the `AIRE Framework: v[N]` line in the PR body). Its Phase 5 confirmation is SKIPPED — this workflow has no gates; invoking it is the authorization. After the target answer it announces the draft and raises the PR without asking anything more. Never re-ask about pushing or opening the `[BUG]` PR.
3. Record the PR URL and its target branch in the ticket's state fragment (`runtime-artifacts/stories/bug-<TICKET-ID>/state.md`, `## Story Tracker Row` → PR — never the shared `## Branching`; readers resolve it from there or live from the bug branch) and the full outcome in the audit trail — including the developer's raw target answer and the labels applied (`ai-generated` + `aire-v[N]`).

## Step 10 — Tracker Update (NO Ready-for-Testing transition)

1. Story Tracker: keep Status = `In Development`; set End = today and Recorded = now; note the PR URL.
2. **Do NOT transition the ticket to "Ready for Testing"** (or any further state) — the ticket stays In Development after the PR. Add a comment on the ticket (automatic) linking the PR with evidence (tests passing, coverage %, regression clean vs baseline), dispatching on `## Tracker` → `Type` per `common/tracker-sync.md` Section 10: JIRA `addCommentToJiraIssue`, ADO `az boards work-item update --discussion`, GITHUB `gh issue comment`, LOCAL a note appended to the local bug entry (no external call).
3. Log in runtime-artifacts/audit.md (with the TRACKER ITEM field).

## Step 10.5 — CI Attestation Gate — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after the PR is raised, before Step 11)

**If `## CI/CD Configuration` records `Enabled: No`, SKIP this gate entirely and proceed straight to Step 11** — there is no CI pipeline run to attest against. Otherwise, `Read` `workflows/bug-fix-implement-ci-gates.md` Step 10.5 and carry it out in full.

## Step 11 — AUTO PR Review

Invoke the `pr-review` skill (as-is) in AUTO MODE against the just-raised PR: it posts a plain COMMENT review (summary + inline comments) automatically — no prompt, never a formal APPROVE/REQUEST_CHANGES. Record the outcome in runtime-artifacts/audit.md.

## Step 12 — Archive Handoff (MANUAL)

**RE-READ FIRST.** Before writing any part of this step's output, `Read`
`workflows/bug-fix-implement-archive-handoff.md` and follow it exactly — the ordering invariant, the
banned output and the message to emit verbatim. Do NOT reconstruct it from memory or from earlier in this
session's context.

---

## Critical Rules

Each rule's full text lives in the step named; this is the index. Rules that appear only here are
stated in full.

- **One branch**: work only on the recorded Bug Branch; never create story branches or a docs
  worktree; never commit to the base branch.
- **One PR**: the `[BUG]` PR via `pr-generator` (Step 9), proposing the Base Branch; the developer's
  target answer is the run's only question. The ticket's test plan lives in the Test Plan Folder
  `test-plans/<TICKET-ID>-<title>/` and rides this PR — no `[TEST]` PR, and `archive-epic` never
  removes it.
- **No approval prompts**: the fix plan is announced and executed (Step 4) and the review verdict
  routes the run (Step 8b). The only halt is SH-4.
- **Plan discipline**: a mid-coding deviation is applied only after the plan document is revised,
  announced and logged.
- **The fix is proven**: unit tests include at least one test that reproduces the defect, with
  coverage on new/changed code at `unitTestCoverageMin` (Step 6).
- **Every gate runs, in order, with evidence**: baselines (Step 3) → unit and coverage (6) →
  behavioural (6.2) → API (6.5) → regression (7) → static (7.5) → test plans (7.7) →
  review, judges and remediate (8a–8c). J1/J2 are blocking (SH-LOOP-6).
  Never commit, push or raise the PR while the verdict is unclean.
- **Bounded self-healing**: every loop gets 3 attempts, then HALT (SH-1 … SH-7,
  `common/self-heal-limit-guidance.md` Section 0).
- **Versioning and audit**: the `aire-v[N]` label (Step 2.5), the `AIRE-Version: [N]` commit trailer
  (Step 9) and the audit fields defined at the top of this file.
- **Tracker**: claim and assign at Step 2. The ticket stays `In Development` after the PR; only
  `ve-list-work` moves it to Ready for Testing. Test-plan sign-off belongs to the Verification
  Engineer alone.
- **A rejected `[BUG]` PR** is fixed with `pr-fix`, never by re-running this workflow.
- **After the PR**: `pr-review` in AUTO MODE, then STOP. Never invoke `archive-epic`; emit the
  Step 12 handoff verbatim, which carries the archive-before-merge, stitch-after-merge order.
