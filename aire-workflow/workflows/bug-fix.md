# WORKFLOW: `bug-fix <TICKET-ID>` (Bug/Defect — Planning)

**Purpose**: Take an existing defect ticket — in whichever tracker is configured (`## Tracker` → `Type`: a Jira key, an ADO work item ID, a GitHub issue ref, or — for `Type: LOCAL` — no ID at all, described inline instead) — through a trimmed Planning + design pass, break once at the Verification Engineer handoff (Step 9 — design artifacts committed + pushed so the Verification Engineer can start `/ve-implement` in parallel), then continue into `bug-fix-implement` on the user's `yes` — no second keyword needed. The ticket may be of issue type Bug OR Story/Task — raised by anyone (not necessarily via the `raise-defect` skill).

**How the bug flow differs from the epic flow**:
- ONE branch: `bug/<TICKET-ID>-<kebab-title>` cut from the base branch, holding docs, code and the ticket's test plan. No epic branch, no story branches, no docs worktree.
- ONE story, derived from the ticket itself — no team-size question, no story generation loop, no push to the tracker (the ticket already exists, or for LOCAL never existed externally), no Dependency Graph stage.
- NO PR after Requirements approval — the single `[BUG]` PR is raised at the END by `bug-fix-implement`, after code review approval, into the branch the developer picks (the Base Branch is proposed). The test plan rides it; there is no `[TEST]` PR.
- A NEW Impact Analysis + AI-Origin Detection step replaces multi-story planning.
- The ticket is transitioned to "In Development" when `bug-fix-implement` starts and is NEVER moved to "Ready for Testing" by these workflows
- All Parent-Epic sync steps are skipped — there is no epic in this flow.

## MANDATORY: Rule Details Loading

This workflow may be invoked standalone in a fresh session. Resolve the rule details directory (`aire-workflow/`) and load:
- `common/process-overview.md`, `common/session-continuity.md`, `common/content-validation.md`, `common/question-format-guide.md`
- `common/branching-strategy.md` — Section 6 (Bug and Enhancement Branch Model) and Section 7.4 (the ticket's test plan)
- `planning/workspace-detection.md`, `planning/reverse-engineering.md` (if RE runs), `planning/requirements-analysis.md`, `planning/workflow-planning.md`
- `agents/defect-provenance-analyst.md` — loaded at Step 5b (line-level AI-origin detection)
- Extensions per CLAUDE.md's Extensions Loading rules (Security Baseline is ALWAYS mandatory)

**Loaded on demand (not at start):** `common/behavior-spec.md`, `implementation/architecture-doc.md`,
`common/ci-pipeline-generation.md`, `common/eval-framework.md` — all four loaded together at Step 8.5
(the STOP CHECKPOINT), exactly like the epic flow loads them at its own STOP CHECKPOINT.

Display the welcome message (`common/welcome-message.md`) once at start. All CLAUDE.md audit-logging rules apply: log EVERY user input verbatim in `runtime-artifacts/audit.md` (append-only, ISO 8601 timestamps).

## MANDATORY: Audit Entry Format — TRACKER ITEM on EVERY entry

Every runtime-artifacts/audit.md entry written during this workflow MUST include the `**User Email**:` field (current session email) and the `**TRACKER ITEM**:` field with the defect ticket as a clickable link (JIRA/ADO/GITHUB) or the local ID (LOCAL):

```markdown
## [Stage Name or Interaction Type]
**Timestamp**: [ISO timestamp]
**User Email**: [current session email — read live from the session context]
**User Input**: "[Complete raw user input - never summarized]"
**TRACKER ITEM**: "[The defect ticket, as a tracker hyperlink, or the local BUG-LOCAL-N ID]"
**AI Response**: "[AI's response or action taken]"
**Context**: [Stage, action, or decision made]

---
```

## Approval Gates — there are NONE, in this file or downstream

The bug flow has no numbered approval gates at all. `bug-fix-implement` was made fully automatic:
its fix plan is announced and executed (the former GATE 2 is removed), and its automated Code
Review routes on its own verdict — findings are **remediated automatically and re-reviewed until
clean** (the former **GATE 3** is removed). There is no GATE 1 either; that was the epic flow's
story-set approval, which no longer exists anywhere in the framework.

The remaining approvals inside THIS file (requirements at Step 4, the single story at Step 6) are
**stage approvals, NOT numbered gates**. **Impact Analysis (Step 5) and Workflow Planning (Step 7)
are NOT gated at all** — they are announced and the flow proceeds automatically. The Step 9 yes/no
is deliberately unnumbered flow control. **Never put "GATE" in any audit heading written by this
workflow or by `bug-fix-implement`.**

---

## Step 1 — Ticket Capture

1. **Resume check first**: if `runtime-artifacts/aire-state.md` exists, read it. If `## Tracker` records a DIFFERENT ticket/epic, ask the user which to keep — NEVER silently overwrite. If it records this same ticket with `Workflow Type: bug`, resume from the recorded stage per `common/session-continuity.md`. If `## Tracker` doesn't exist yet (standalone invocation before any aire workflow ran), ask the Tracker Selection question (`common/tracker-sync.md` Section 1) first.
2. Dispatch on `## Tracker` → `Type`, per `common/tracker-sync.md` Section 8:
   - **JIRA/ADO/GITHUB**: parse the `<TICKET-ID>` from the invocation (key/ID/number or URL). If missing, ask for it and wait. Fetch the ticket (`getJiraIssue` / `az boards work-item show` / `gh issue view`) — accept issue type Bug or Story/Task. Save summary, description, severity, steps to reproduce, environment, and acceptance criteria (if any) to `spec/plans/bug-brief.md`.
   - **LOCAL**: no ID expected. Ask `Describe the bug (what's broken, steps to reproduce, environment, expected vs actual behavior):`, capture the answer, and mint a local ID `BUG-LOCAL-N` (next unused N found by scanning `runtime-artifacts/aire-state.md`) to use as `<TICKET-ID>` for the rest of this flow. Write the captured description directly to `spec/plans/bug-brief.md`.
   The bug-brief is the intake brief: it defines WHAT to fix and is the primary input to every later stage.
3. Record in `runtime-artifacts/aire-state.md`:
   ```markdown
   ## Tracker
   - Type: JIRA
   - Workflow Type: bug
   - Parent Ticket: PROJ-123        (the defect being fixed — issue type: [Bug/Story]; or BUG-LOCAL-N for LOCAL)
   - Ticket URL: https://<site>.atlassian.net/browse/PROJ-123   (— for LOCAL)
   - Project Key / Repo / Org: PROJ (derived from the key — confirm before first use; — for LOCAL)
   - Parent Epic: none              (bug flow — all Parent-Epic sync steps are skipped)
   ```
   `Workflow Type: bug` is the marker every resumed session reads FIRST — it routes execution to this workflow's rules, not the epic flow's.
4. **MANDATORY**: Log the invocation (complete raw input) and the ticket fetch/capture in runtime-artifacts/audit.md.

## Step 2 — Workspace Detection + Bug Branch

1. Execute `planning/workspace-detection.md` Steps 1–4 as written (workspace scan, brownfield/greenfield, RE-artifact search anywhere in the repo, state file creation). A bug fix is expected to be brownfield; if the workspace is empty, STOP and tell the user there is no code to fix.
2. **Step 4.5 replacement — create the BUG branch (automatic)** instead of an epic branch. Execute `common/branching-strategy.md` Section 6:
   - Record the base branch (`git branch --show-current` — never assume `main`).
   - Create `bug/<TICKET-ID>-<kebab-case-ticket-title>` (whole name ≤ 60 chars; working tree must be clean, else show `git status` and ask).
   - Record in `runtime-artifacts/aire-state.md`:
     ```markdown
     ## Branching
     - Base Branch: main
     - Bug Branch: bug/PROJ-123-login-timeout
     - Test Plan Folder: test-plans/PROJ-123-login-timeout/   (rides the [BUG] PR — branching-strategy.md Section 7)
     - Bug PR: (pending — raised by bug-fix-implement after code review approval)
     ```
     The Test Plan Folder is the branch name without `bug/` (`-2`, `-3`, … when the Base Branch already holds that folder from an earlier cycle — Section 7.1).
   - **ALL work — docs, code and the test plan — happens on this ONE branch.** No story branches and no docs worktree in the bug flow.
3. Log the branch creation (name, base) in runtime-artifacts/audit.md, then run the Atlas Artifact Sync Opt-In (`common/atlas-artifact-sync.md` Section 2 — chat-only, skipped when `## Atlas Artifact Sync` is already recorded); present the Workspace Detection completion message and proceed automatically.

## Step 3 — Reverse Engineering (CONDITIONAL — as-is)

Exactly per the epic flow: if RE artifacts exist anywhere in the repo (or restorable from `aire-archives/epics/` or `aire-archives/bugs/` — workspace-detection Step 3 covers this), reuse them and skip. Otherwise run `planning/reverse-engineering.md` in full, with its approval gate. Log everything in runtime-artifacts/audit.md.

## Step 4 — Requirements Analysis (as-is, bug-scoped)

1. Execute `planning/requirements-analysis.md` with `spec/plans/bug-brief.md` as the primary input. Depth will usually be minimal (the ticket defines the defect); use standard/comprehensive only if the fix is genuinely complex or high-risk. Its Step 1.5 reads the `## Context Project` answer captured by `ticket-implement` (Step 3.5) and, if `Existing Knowledge: Yes`, uses only the recorded path as background context about the existing system — do NOT re-ask.
2. Extension opt-ins are presented as usual; Security Baseline is always enforced.
3. **Wait for explicit approval** of requirements.md.
4. On approval: commit the planning artifacts on the bug branch. Do NOT raise a PR here — unlike the epic flow's Step 10, the bug flow raises its single `[BUG]` PR at the end, inside `bug-fix-implement`.
5. **MANDATORY**: Log the user's response verbatim in runtime-artifacts/audit.md.

## Step 5 — Impact Analysis + AI-Origin Detection

**Purpose**: Find WHERE the fix must be made (better planning), and determine whether the defective code was AI-generated (defect attribution).

### 5a. Impact Analysis
1. Using the RE artifacts, the bug-brief, and code search (grep/glob/read), identify the **affected files/components**: where the defect lives, the likely root cause, and the blast radius (callers, consumers, shared files). The Root-Cause Hypothesis MUST cite explicit `file:line-range` evidence per affected file — 5b's line-level provenance tracing consumes these exact ranges.
2. Write `spec/plans/impact-analysis.md`:
   ```markdown
   # Impact Analysis — [TICKET-ID]
   ## Root-Cause Hypothesis
   [What is wrong and why, with file:line evidence]
   ## Affected Files
   | File | Why it must change | Defect-line origin (5b) | Originating ticket (5b) |
   |------|--------------------|-------------------------|-------------------------|
   ## Blast Radius
   [Callers/consumers/tests that could be impacted by the fix]
   ```
3. This document is the primary planning input for `bug-fix-implement`'s fix plan.

### 5b. AI-Origin Detection (line-level, via the Defect Provenance Analyst agent)
1. Load `agents/defect-provenance-analyst.md` and execute its procedure with 5a's root-cause `file:line-range` findings as input. It traces each defective line (not the file's last change) to the commit that introduced the defective logic (`git blame -w -M -C -L`, walking past cosmetic commits via `git log -L`; omission bugs attribute to the enclosing block's introducing commit), resolves that commit's PR, resolves the originating tracker item that shipped the line, and returns a Provenance Verdict table — verdict AI-generated / human / undetermined, each row with concrete evidence (SHA, PR number, which marker) plus the originating item and which source it came from.
2. Record each verdict (with introducing commit + evidence) in the impact-analysis table's Defect-line origin (5b) column, and include the full Provenance Verdict table in `spec/plans/impact-analysis.md`. Label only on positive evidence (per the agent's marker rules) — NEVER guess; "undetermined" gets no label.
3. **If ANY defective line's introducing change is AI-generated — apply the label AUTOMATICALLY (no confirmation)**, exactly like the 5c causal links and for the same reason: the analyst labels only on positive, verified evidence (an "ai-generated" PR label, a Claude co-author trailer, or an `AIRE-Version:` trailer), and "undetermined" is never labeled — so there is no judgement call left for the user to make.
   - Apply the label/tag `ai-generated-defect` to the ticket, dispatching on `## Tracker` → `Type` per `common/tracker-sync.md` Section 9 (JIRA: `editJiraIssue`; ADO: add to `System.Tags` via `az boards work-item update`; GITHUB: `gh issue edit --add-label`; LOCAL: note it directly on the local bug entry — no external call), verify it landed (non-LOCAL), and announce it (not a question):
     ```
     Labeled [TICKET-ID] `ai-generated-defect` — defective line(s) [file:line(s)] were introduced by
        AI-generated code (evidence: [PR #N "ai-generated" label / Claude co-author on <sha> / AIRE-Version trailer]).
     ```
   - Log the complete evidence (file:line, introducing commit SHA, PR number, which marker) in runtime-artifacts/audit.md. If the label already exists, skip silently. If the tracker call fails, report the failure and continue — labeling is non-blocking.
4. If no defective line is AI-generated: log "human-origin (or undetermined) — no label applied" in runtime-artifacts/audit.md with the per-line evidence.

### 5c. Link the Bug to its Originating Ticket(s) — AUTOMATIC (no confirmation)

Establishes the relationship `[Bug] --"is caused by"--> [Originating Story / Bug / Enhancement]` so the causal chain is queryable where the configured tracker supports it. This runs automatically — there is no confirm-first gate — because the analyst reports an item only on positive, verified evidence. Dispatch on `## Tracker` → `Type` per `common/tracker-sync.md` Section 7. The steps below (2 through 3b) are the JIRA mechanics — read them in full when `Type: JIRA`. For ADO, GITHUB, and LOCAL, skip straight to step 3c after step 1.

1. Take the analyst's deduplicated list of resolved originating tracker items (5b). Drop any item equal to the bug's own `Parent Ticket` (self-link guard). If the list is empty (all rows `—` or `undetermined`), skip silently and log "no originating item resolvable — no link created" in runtime-artifacts/audit.md with the per-line evidence.

**JIRA mechanics (steps 2–3b):**

2. **Resolve the link type at runtime** via `getIssueLinkTypes` — never hardcode a type name. Every Jira link type has an *outward* description (how A relates to B) and an *inward* description (how B relates to A); match on the inward one.

   **Selection rule** — exactly one type qualifies:
   - A type whose inward description is exactly "is caused by". Use it (step 3a).
   - **Nothing else qualifies.** No near-matches, no "close enough" custom types, no semantic judgement. If no type has the inward description "is caused by", skip step 3a and take the fallback in step 3b.

   **Never substitute another type.** `Blocks`, `Duplicates`, `caused` and `Clones` mean specific, different things and must never stand in for causation. `Relates` is used only on the fallback path in 3b, and only alongside the comment that records the actual direction.

3a. Primary path — an "is caused by" link type EXISTS. For each remaining key, call `createIssueLink` using the type resolved in step 2, with:

   | Parameter | Issue |
   |---|---|
   | `inwardIssue` | **the originating ticket** `<originating key>` |
   | `outwardIssue` | **the bug** |

   **The bug is the `outwardIssue`. NEVER the `inwardIssue`.** Jira renders a link as `inwardIssue <type.outward> outwardIssue` — so `inwardIssue` is the issue that performs the type's outward description ("causes"). The MCP tool states this itself: *"A is blocked by B" → inwardIssue: B, outwardIssue: A* (B is the blocker). Putting the bug in `inwardIssue` produces `bug causes <originating key>` — the exact inverse. Note that step 2 matched the *type* on its inward description; that says NOTHING about which issue goes in `inwardIssue`. Conflating the two is the single known failure of this step.

   **The only acceptable end state is that the BUG ticket shows the originating ticket under "is caused by".** Not "causes".  Not "blocks", "duplicates" or any other description. If the bug's Linked issues panel reads anything other than "is caused by", the step has FAILED regardless of whether a link was created.

   **Verify the DIRECTION, not the existence of a link.** Re-read the bug (`getJiraIssue` including `issuelinks`) and assert ALL THREE:
   1. a link of the resolved type is present on the bug, AND
   2. on that link the originating key sits in `inwardIssue` (if it sits in `outwardIssue`, the link is backwards), AND
   3. the description rendered on the bug's side is literally "is caused by".

   If any assertion fails, delete the link (`deleteIssueLink`, or raw REST `DELETE /rest/api/3/issueLink/{linkId}`), recreate it per the table above, and re-verify. Never leave a reversed link in place, and never report success on assertion 1 alone — a link that exists is not a link that is correct.

   In runtime-artifacts/audit.md, log the direction in **parameter terms plus the verified read-back**: `inwardIssue=<originating key> --causes--> outwardIssue=<bug>; verified: <bug> shows <originating key> under "is caused by" (link id N)`. A bare phrase like "linked <bug> is caused by <key>" is NOT sufficient — it reads identically whether or not the call was made backwards, so it cannot detect this defect after the fact.

   This is the ONLY path taken whenever "is caused by" is available: no `Relates` link is created and no explanatory comment is posted.

3b. Fallback when no "is caused by" link type exists — generic link on `Relates to` + comment, BOTH, AUTOMATIC (no prompt). Do NOT stop and do NOT ask the user to link manually. Do both of the following, in this order:

   **1 Link generically** — `createIssueLink` using the instance's general-association type (`Relates to` only). This makes the originating ticket visible and navigable from the bug's Linked issues panel, which a comment alone cannot do. `Relates` is symmetric — it carries no direction, so on its own it does NOT express "is caused by". It is a navigation aid only; is what records the actual relationship.

   **2 Comment the real relationship** — `addCommentToJiraIssue` on the bug. This comment is the authoritative record of causation whenever the step 1 link is a generic `Relates to` link. Keep it exactly this plain — formal, no emoji, no decoration:

   ```markdown
   **Is caused by**: [PROJ-102](<site-base-url>/browse/PROJ-102), [PROJ-456](<site-base-url>/browse/PROJ-456)

   The "is caused by" link type is not available on this Jira instance, so this defect has
   been linked to the above work item(s) as "relates to" instead. The direction of causation
   is recorded here: this defect is caused by the work item(s) listed above.

   Traced from the commit that introduced the defective line(s).
   ```

   Verify BOTH the link and the comment landed. In runtime-artifacts/audit.md, log that the fallback path was used, which generic type was chosen, the full list of link types the instance actually returned (so an admin can see what's missing), and the same evidence chain as a real causal link.

   The generic link is only ever created on this fallback path, and never without the comment — a bare `Relates` link would silently lose the direction of causation. If the comment fails to post, remove the generic link (or, if removal fails, log the inconsistency prominently). If the instance has no general-association type either, post the comment alone.

   In the Step 5 summary, tell the user that adding an "is caused by" link type to the instance (Jira admin → Issues → Issue linking) would make the relationship queryable in JQL (`issueLinkType = "is caused by"`) — which the fallback path cannot provide.

**3c. ADO / GITHUB / LOCAL mechanics** (per `common/tracker-sync.md` Section 7 — no typed "is caused by" relation exists on these platforms, so a comment is always the authoritative record):
- **ADO**: best-effort `az boards work-item relation add --relation-type "System.LinkTypes.Related"` (the closest native type — carries no direction/semantics on its own) PLUS a mandatory discussion comment on the bug work item stating the causation explicitly (`az boards work-item update --discussion "Caused by work item #[ORIGIN-ID] — <one-line reason>"`). The comment is authoritative; the `Related` link is metadata only.
- **GITHUB**: no typed relation is reachable via `gh` — record causation as a plain comment on the bug issue (`gh issue comment [BUG-NUMBER] --body "Caused by #[ORIGIN-NUMBER] — <one-line reason>"`; GitHub auto-links the `#N` reference). This comment IS the record.
- **LOCAL**: write the causation directly into the bug's entry in `stories.md` / `spec/plans/impact-analysis.md` as a plain note (`Caused by: Story 1.3` or `Caused by: BUG-LOCAL-2`) — no external call.
4. Log every created link in runtime-artifacts/audit.md with the complete evidence chain: `file:line` → introducing commit SHA → PR → matched source (`pr-title` / `commit-subject` / `branch`) → originating item → link/comment mechanism used. Log failures and skips with the same detail.
5. Announce the created links in the Step 5 completion summary.

### 5d. Announcement (AUTOMATIC — no approval gate)

Present the Impact Analysis summary (including the Provenance Verdict table, any `ai-generated-defect` label applied in 5b, and any links created in 5c) as an announcement, then proceed straight to Step 6 — do NOT ask for approval and do NOT block.

The impact analysis is evidence-based (`file:line` citations, git-traced provenance) and is not the last word: it is re-validated against the current code at `bug-fix-implement` Step 4.2, and its conclusions are re-surfaced inside the announced fix plan (`bug-fix-implement` Step 4). Gating it here would present the same content twice.

Log in runtime-artifacts/audit.md that the impact analysis was completed and auto-approved, with the affected-file list and the provenance verdicts. If the user volunteers a correction ("you missed file X", "that's not the root cause"), update `spec/plans/impact-analysis.md`, re-announce, and continue — that is an interrupt, not a gate.

## Step 6 — Single Story (replaces User Stories + Dependency Graph)

1. Write exactly ONE story to `spec/plans/stories.md`, derived from the ticket + requirements + impact analysis: story ID `1.1`, title = the fix, acceptance criteria = defect resolved + regression-safe (from the ticket's expected behavior). Do NOT ask team size, do NOT generate personas beyond what the ticket implies, do NOT ask about pushing to the tracker (the ticket already exists, or for LOCAL never existed externally — no new issue is ever created), do NOT create `dependency-graph.yml`.
2. Populate the Story Tracker in `runtime-artifacts/aire-state.md` with the single row:
   | Story | Title | Requires | Tracker ID | Status | Start | End | Recorded |
   |-------|-------|----------|------------|--------|-------|-----|----------|
   | 1.1 | [Fix title] | none | PROJ-123 (or BUG-LOCAL-N for LOCAL) | Ready for Development | | | [timestamp] |
   The Tracker ID column is the existing defect ticket — the Tracker Sync Rule applies to it at every status change.
3. **Wait for explicit approval** of the story; log the response verbatim.

## Step 7 — Workflow Planning (as-is)

Execute `planning/workflow-planning.md`: determine which Implementation design stages EXECUTE/SKIP for this fix (most bugs skip most design stages), generate the execution plan + visualization (validate Mermaid), announce it, and proceed automatically — that file's Step 9/10 are an announcement, not an approval gate. Each design stage the plan selects still runs its own approval when it executes.

## Step 8 — Implementation Design Stages (CONDITIONAL, as-is)

Run the system-level design stages the plan selected (Functional Design → NFR Requirements → NFR Design → Infrastructure Design), each per its rule file with its standardized 2-option completion message and approval gate. Scope each to the bug-brief + impact analysis.

**Rubric derivation, `architecture.md`, and CI pipeline generation now happen at Step 8.5 (STOP CHECKPOINT), immediately below, once the last design stage completes (or all were skipped).**

## Step 8.5 — STOP CHECKPOINT: `architecture.md`, `behavior.feature`, rubrics, the fix's behaviour spec + manual test plan, CI Pipeline (CONDITIONAL)

**Purpose**: this bug fix gets the SAME project-level bootstrap the epic flow gets at its own STOP
CHECKPOINT (`common/planning-and-design-flow.md`) — scoped to ONE fix instead of a whole epic. CI setup is now conditional on
`## CI Setup Status` (detected, and — when missing — asked, at `ticket-implement` Step 1.5):

- **If CI Setup EXISTS** (established AIRE project): Skip full CI setup + smoke test (Section 5 below). Architecture and rubrics proceed normally.
- **If CI Setup MISSING** (new repo, user opted IN at the Step 1.5 question): Run full CI setup with smoke test (current behavior).
- **If CI Setup DECLINED** (new repo, user opted OUT at the Step 1.5 question): Skip full CI setup + smoke test — same as EXISTS, but announced as declined. Architecture and rubrics still proceed normally. `## CI/CD Configuration` records `Enabled: No`, which `bug-fix-implement.md` also reads to skip the CI Preflight and CI Attestation gates.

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
   cross-story journeys that belong to no single unit, tagged `@REQ-<id>`). This fix's OWN behaviour
   contract is the separate `spec/behavior/bug-<TICKET-ID>.feature` written at Item 4.5 below —
   never conflate the two. A single-work-unit cycle will typically have no genuine
   cross-unit journey yet; record that explicitly rather than leaving the file empty or copying this
   fix's own scenario into it.
3. ** `spec/plans/architecture.md`** — if absent, write it per `implementation/architecture-doc.md`,
   consolidating whichever Step 8 design stages ran (most bugs skip most of them — say so explicitly,
   never invent a decision) plus the reverse-engineering/Atlas artifacts as the existing-system
   baseline. Section 10 Verifiable Constraints is mandatory: 3–8 constraints, weights summing to 1.0,
   each traceable to an approved design artifact or Atlas truth. Version it and log it in audit.md.
4. **Rubrics** — derive `tests/.evals/rubrics/architecture-rubric.json` **mechanically from
   `architecture.md` Section 10** (one constraint, one criterion, `rubricVersion` equal to the
   `architecture.md` version) per `implementation/architecture-doc.md` Section 4 and
   `common/eval-framework.md` Section 3. Only when Section 10 ends up genuinely empty (no design stage
   ran and no Atlas truth exists) does the Section 3 fallback chain apply (the latest
   archived rubric → the reverse-engineering artifacts → J1 recorded `N/A`) — record which link was
   used. Never hand-write a generic rubric, never score J1 against a borrowed/unrelated one. Create
   `tests/.evals/rubrics/security-rubric.json` (OWASP-based, `implementation/architecture-doc.md` Section
   4.1) and `tests/.evals/config.json` (eval-framework.md Section 1 template) if absent. Log in runtime-artifacts/audit.md.

4.5. **THE FIX'S BEHAVIOUR SPEC + MANUAL TEST PLAN (MANDATORY — ONE approval gate, before any code)**
   per `implementation/specs-and-test-plans.md`. These are the LAST design artifacts of the cycle and
   the last thing written before any code exists. For this one ticket:
   - **(a)** (Gherkin enabled only — disabled: no `.feature` file) `spec/behavior/bug-<TICKET-ID>.feature` per `common/behavior-spec.md` Section 2 — one
     Gherkin scenario per acceptance criterion, `@AC-n` tagged, failure paths included, **and the
     scenario that reproduces the defect**. Authored BEFORE the fix because it is the contract, not a
     description of what was built. That is the ONLY spec file this work unit gets.
   - **(b)** the manual test plan, written into the Test Plan Folder `test-plans/<TICKET-ID>-<title>/`
     on the bug branch (`common/branching-strategy.md` Section 7.4), by **invoking the `ve-implement`
     skill in WORKFLOW MODE** with this ticket (`agents/ve-implement-agent.md` Mode Detection — no
     story-picker, no `ve/…` branch, no approval checkpoint, no push/PR). Never re-implement its steps
     inline. The generated files ride Step 9 Item 1's commit, and later the `[BUG]` PR into the Base
     Branch — no `[TEST]` PR.
   - **Blocking coverage check**: every acceptance criterion has ≥ 1 Gherkin scenario AND ≥ 1 manual
     test case (Gherkin disabled: ≥ 1 manual test case). A gap is fixed here, not deferred.
   - **Then present the standardized 2-option completion message and WAIT** for `Request Changes` /
     `Continue to Next Stage` — DO NOT proceed to Section 5 or Step 9 until the user confirms. Log the
     prompt and the complete raw response in runtime-artifacts/audit.md.
   This is scope derivation, NOT the Verification Engineer's sign-off — the Verification Engineer still
   runs `/ve-implement` and `ve-list-work` independently (a refresh goes through a `ve/…` PR into the
   bug branch), and only `ve-list-work` can approve a test plan or move the ticket to Ready for Testing.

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
   **bug branch** — never pushed to base, never a separate `[CI]` PR; it reaches base when the
   `[BUG]` PR merges.
6. **Run the pre-handoff smoke test** per `common/ci-pipeline-generation.md` Section 4.0.6 (automatic, with auto-merge).

**IF `## CI Setup Status` = "exists"** (established AIRE project with CI already set up):

Skip Section 5 entirely. Announce: "CI infrastructure already exists — skipping full setup. Proceeding with analysis + design artifacts only."

**IF `## CI Setup Status` = "declined"** (user opted out of CI/CD at the `ticket-implement` Step 1.5 question):

Skip Section 5 entirely. Announce: "CI/CD setup was declined for this ticket — skipping pipeline generation. Proceeding with analysis + design artifacts only." No `.github/workflows/agentic-eval-pipeline.yml`, `sonar-project.properties`, or `tests/.evals/scripts/*` are generated.

## Step 9 — ve HANDOFF BREAK → then continue into `bug-fix-implement`

After the design stages complete (or are all skipped), mark in `runtime-artifacts/aire-state.md`: `Design complete — awaiting bug-fix-implement`. Log in runtime-artifacts/audit.md.

**This is a deliberate BREAK in the flow.** The analysis + design artifacts are everything the ve needs, and the ve must not have to wait for the fix. So before the fix is built:

1. **Commit + push the analysis, design and STOP CHECKPOINT artifacts on the bug branch (automatic — this is what unblocks the Verification Engineer)**: stage `spec/**` (bug-brief, requirements, impact analysis, the single story, `architecture.md`, `behavior.feature`, Item 4.5's `spec/behavior/bug-<TICKET-ID>.feature`), `spec/plans/**`, Item 4.5's Test Plan Folder `test-plans/<TICKET-ID>-<title>/`, `tests/.evals/**` (rubrics, config, scripts, `behavior/`), PLUS `.github/workflows/agentic-eval-pipeline.yml` and `sonar-project.properties` only when `## CI Setup Status` is `exists` or `missing` (opted in) — never when `declined`, since neither file exists — the updated `runtime-artifacts/aire-state.md` and `runtime-artifacts/audit.md`; commit on the bug branch with an `AIRE-Version: [N]` trailer (`[N]` read live from `CLAUDE.md`); push to origin. Announce the commit hash + pushed branch and log both in audit.md. If the push fails, say so explicitly and tell the user to push manually — the Verification Engineer cannot start until this branch is on origin. Still no `[BUG]` PR here. This step ALWAYS runs, regardless of `## CI Setup Status` — it is what unblocks the Verification Engineer and is unrelated to whether CI infrastructure already exists.
2. **Pre-handoff smoke test — CONDITIONAL on `## CI Setup Status` (recorded by `ticket-implement` Step 1.5 / `common/ci-setup-detection.md`)**:
   - **IF `## CI Setup Status` = "missing"** (automatic; HARD HALT on exhaustion): per `common/ci-pipeline-generation.md` Section 4.0.6, run `tests/.evals/scripts/smoke-test-epic.{sh,ps1}` against the bug branch + `[TICKET-ID]` just pushed (the script takes any integration branch and ticket ID — "epic" is just its filename). This proves the environment is viable (installs cleanly, the existing test suite runs, self-repair itself works) via a zero-diff scratch PR — it is NOT proof this fix's own gates are correct, only that the environment they run in is. On a pass, the scratch PR merges and deletes automatically, logged in audit.md. On exhaustion, the scratch PR is left open and the break message below does NOT get presented until the user resolves it — report with the standard Retry-Limit Report format. This runs exactly once per bug cycle, here — never again for this ticket.
   - **IF `## CI Setup Status` = "exists"** (established AIRE project — CI infrastructure, including `smoke-test-epic.*` itself, was already validated in a prior cycle): SKIP this smoke test entirely — do not run it, do not ask about it. Announce: "CI infrastructure already exists — skipping the pre-handoff smoke test." Log the skip (with the CI Setup Status detection timestamp/files it was based on) in audit.md, and proceed straight to the break message. Skipping the smoke test does NOT skip or shortcut anything else in Step 8.5 or Step 9 — `architecture.md`, `behavior.feature`, the rubrics, and this step's own commit/push (Item 1) still happen exactly as written.
   - **IF `## CI Setup Status` = "declined"** (user opted out at the Step 1.5 question): SKIP this smoke test entirely — there is no pipeline to validate. Announce: "No CI/CD pipeline for this cycle (declined) — skipping the pre-handoff smoke test." Log the skip in audit.md and proceed straight to the break message. `architecture.md`, `behavior.feature`, the rubrics, and Item 1's commit/push still happen exactly as written.
3. Present the break message below and block on its yes/no.

```markdown
# Bug Analysis Done — Design Artifacts Pushed

**Ticket**: [TICKET-ID] — [title]  ([ai-generated-defect label applied / human-origin / undetermined])
**Caused by**: [PROJ-102, PROJ-456 — linked/commented per the configured tracker / none resolvable]
 **Impact**: [N] files identified in spec/plans/impact-analysis.md
Design stages: [list which ran vs were skipped]
 Behaviour spec + manual test plan: `spec/behavior/bug-[TICKET-ID].feature` and `test-plans/[TICKET-ID]-[title]/`,
   approved at this checkpoint, so the contract and the test plan exist before a line of the code does.
Branch: bug/[TICKET-ID]-[title] (cut from [base branch]) — analysis + design **committed and pushed** ([commit hash])

> **<u>Verification Engineer — the manual test plan is already on the bug branch.</u>**
> `test-plans/[TICKET-ID]-[title]/` was generated and approved at this checkpoint; it reaches
> [base branch] with the `[BUG]` PR. Once the fix code is generated and on the bug branch, verify it
> by executing this test plan, then use `ve-list-work` to approve or reject the ticket. A refresh of
> the plan goes through a `ve/…` PR into the bug branch.

> **<u>**DEV — continue to the fix implementation**</u>**
> **Continue to bug fix implementation now? (yes / no)**
> **yes** → everything below runs automatically; the only question left is which branch the `[BUG]`
> PR goes into: baseline regression → fix plan (announced) → fix + unit tests (≥90% coverage) → FULL
> regression → auto code review, with any findings auto-remediated and re-reviewed until clean →
> `[BUG]` PR (target asked, [base branch] recommended) → auto PR review → then STOP (the cycle archive is MANUAL — you run `archive-epic`
> after the Verification Engineer has signed the fix off on the bug branch).
> **no**→ I halt here; the state is saved. Resume any time with `ticket-implement [TICKET-ID]`
> (or `bug-fix-implement`) and it picks up at the fix.

Use the keywords EXACTLY as shown — do not describe what you want in your own words. Any other
   phrasing is not a framework trigger and the workflow will not advance.
```

4. **Block until the user answers.** Log the raw answer in audit.md.
   - On no — halt here. The break is the end of the run; say nothing further.
   - On yes — read `workflows/bug-fix-implement.md` and follow it exactly from its Step 1, in the same session, as if the user had typed `bug-fix-implement`. That workflow is fully automatic — it asks only which branch the `[BUG]` PR goes into: the fix plan is announced and executed, and any code-review finding is auto-remediated and re-reviewed until the verdict is clean, after which the `[BUG]` PR is raised on its own.

Substitute every placeholder (`[TICKET-ID]`, `[base branch]`, `[commit hash]`) with real values — never ship a placeholder to the user.

---

## Critical Rules
- EVERY audit entry carries the `**TRACKER ITEM**:` field.
- Step 8.5 (STOP CHECKPOINT) gives this ONE-fix cycle the SAME project-level bootstrap the epic flow gets: `architecture.md`, the cycle's `behavior.feature`, the rubrics. CI setup is now CONDITIONAL on `## CI Setup Status` (detected, and — when missing — asked, at `ticket-implement` Step 1.5):
  - **CI exists** → skip full CI setup + smoke test; proceed with architecture/rubrics/behavior artifacts only.
  - **CI missing** (opted in) → run full CI setup + smoke test (current behavior).
  - **CI declined** (opted out) → skip full CI setup + smoke test, same as "exists" but announced as a decline; `bug-fix-implement.md` also skips its CI Preflight and CI Attestation gates for this ticket.
  Every artifact is **create-if-missing, never regenerate**: a repo that already has them (from a prior epic/bug/enhancement cycle) reuses them AS-IS. Never skip Step 8.5 on the reasoning that "this is only a bug fix."
- Step 9 is a **BREAK, not a stop-and-wait-for-a-keyword**: ALWAYS commit + push the analysis/design/STOP-CHECKPOINT artifacts on the bug branch FIRST (the Verification Engineer's `/ve-implement` needs them on origin), run the pre-handoff smoke test only if `## CI Setup Status` = "missing" (skip it, announced, when "exists" or "declined"), present the Verification Engineer handoff, then ask the yes/no. On yes continuation into `bug-fix-implement` happens in the same session — no second keyword. On no, halt with state saved. The yes/no is flow control, deliberately unnumbered — never write "GATE" into its audit heading. It is the LAST approval of the entire bug cycle: `bug-fix-implement` has no gates, and its only question is the `[BUG]` PR's target branch.
- The Step 9 break NEVER blocks the Verification Engineer on the dev: their `/ve-implement [TICKET-ID]` run is independent of the yes/no answer and of the fix existing at all.
- This workflow owns NO numbered gate, and neither does `bug-fix-implement` — the framework has no numbered gates left. Its own approvals (requirements, story) are stage approvals; NEVER write "GATE" into an audit heading from this file.
- ONE branch (`bug/...`), ONE story, NO dependency graph, NO new Jira issues, NO epic branch, NO docs worktree, NO Parent-Epic sync.
- NO PR at requirements approval — the single `[BUG]` PR is raised by `bug-fix-implement` after review approval, proposing the Base Branch (the developer picks the target).
- The ticket's manual test plan lives in its Test Plan Folder `test-plans/<TICKET-ID>-<title>/` on the bug branch and reaches the Base Branch with the `[BUG]` PR — never `spec/test-plans/`, never a `[TEST]` PR. `archive-epic` never archives or removes it (`common/branching-strategy.md` Section 7.5).
- AI-origin labeling is evidence-based, line-level (introducing commit of the defective line(s), per `agents/defect-provenance-analyst.md`) and **AUTOMATIC — never confirm-first**: on positive evidence ("ai-generated" PR label OR Claude co-author trailer OR `AIRE-Version:` trailer) apply `ai-generated-defect`, verify, announce, log the full evidence chain. "Undetermined" is never labeled — which is exactly why no confirmation is needed.
- Impact Analysis (Step 5d) is announced, never gated — it is re-validated at `bug-fix-implement` Step 4.2 and re-surfaced inside the announced fix plan.
- The "is caused by" link to the originating ticket (Step 5c) is created automatically — no confirmation — for every originating key the analyst resolves on positive evidence, whether the defective line was AI-generated or human-written. The originating ticket may be a story, a bug, or an enhancement (all three producers stamp their Jira key on the commit subject, PR title, and branch). Never link on a guessed key, never self-link, and never guess the Jira link type — resolve it via `getIssueLinkTypes` at runtime. If the instance has no causal ("is caused by") type, fall back automatically to a generic `Relates` link plus a comment recording the direction — both, never the bare link alone.
- The defect ticket is NEVER transitioned to "Ready for Testing" by this flow 
- Security Baseline extension always applies; other extensions per their recorded opt-ins.
