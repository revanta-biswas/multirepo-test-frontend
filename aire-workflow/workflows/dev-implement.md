# WORKFLOW: `dev-implement` (Implementation Phase — Code Generation)

## READ FIRST — THE NON-NEGOTIABLES OF EVERY `dev-implement` RUN

Observed in a real run: the story shipped a PR with D3/D5/D6/D7, B1/B2 and J1/J2 never run and the
tracker claim made only locally, "disclosed" as a scope call to keep the session moving, and ended on a
free-form summary. Every one of those is forbidden:

1. **Every Gate runs.** No gate is skipped, deferred or "scoped out" to finish sooner. A gate ends only as
   `PASS`, or `N/A` for a reason on the closed list (`common/eval-framework.md` Section 2.5.1). A missing
   tool is installed through the full chain; a gate that truly cannot run is an `ERROR` that HALTS the
   run. "Not run this session", "scope call", "to keep the session moving" and every reason in Section
   2.5.2 are forbidden.
2. **The Gate Ledger is complete before the commit** (`common/work-unit-artifacts.md` Section 6). Any
   gate that is not `PASS` or a legitimate `N/A` means no commit and no PR: HALT with the Self-Heal Limit
   message.
3. **The pre-commit guard is installed and never bypassed.** Right after the story branch is cut (Step 1.5 item 4.4), run
   `sh aire-workflow/templates/hooks/check-work-unit.sh --install <unit-key>`. Right before the code commit, run
   `AIRE_DOCS_DIR=.aire-docs sh aire-workflow/templates/hooks/check-work-unit.sh <unit-key>` (the evidence
   and the fragment are in the docs worktree); the git hook runs it again on the commit. A refusal is fixed
   by doing the missing work — `git commit --no-verify` is forbidden.
4. **The claim happens on the external tracker too, before any branch or code.** For a non-LOCAL
   Tracker ID: transition to In Development AND assign the operator (`common/tracker-sync.md` Sections 4
   and 5), verify both by re-fetching, and write the results into the fragment's `## Claim` block.
   Updating only the local fragment is a defect, and the work-unit guard refuses a commit without the
   block.
5. **Disclosing a gap does not make it acceptable.** The moment you notice a gate unrun, a transition
   unmade or a file missing is the moment to do the work — or to HALT with the Self-Heal Limit message.
   Never raise a PR with "disclosed gaps", and never ask the user whether to skip.
6. **The run ends with its exact end message.** A successful run's final output is the Section F Next-Action Handoff block,
   verbatim, every placeholder substituted, and nothing else in that message — no free-form summary
   before it, no gap list, no suggestions after it. Progress lines earlier in the run are fine; the last
   message is the block. A halted run ends with the Self-Heal Limit message instead, also verbatim.

---

## THIS WORKFLOW IS FULLY AUTOMATIC — AFTER THE STORY KEY IT ASKS ONLY WHERE THE PR GOES

**Typing `dev-implement` and naming the story is the ONLY user decision before the PR; the one
question after it is which branch the PR goes into (Section D Step 3, Base Branch recommended).**
Everything else — the implementation plan, code generation, the unit-test/coverage gate, the
API & Contract Testing gate (when the story touches an API layer), the regression gates, the
automated Code Review, the remediation of any findings it reports, the
commit, the push, the PR and the PR review — happens without a single approval prompt.

- There is no plan approval. The plan is written, announced, and executed automatically.
- There is NO review decision. A review with findings is remediated automatically,
  then re-reviewed, looping until the review comes back clean — the user is never asked to choose
  between "Approve & continue" and "Remediate".
- **Never write the word "GATE" into an audit heading from this workflow.** Plan and review
  outcomes are logged as auto-approved decisions, not gated ones.
- The machine checkpoints that DO still stop the run are not approvals and remain fully in force:
  the **Doability Gate** and the **Story Branch dependency-merge check**. The Doability Gate **never
  merges a prerequisite's PR itself, not even one a human has already approved** — merging is always
  a manual action the user performs outside this workflow. It simply stops — naming the reason — for
  any prerequisite that isn't merged yet, whether it's unapproved, draft, conflicted, blocked by
  required checks, or already approved and just waiting on the user to merge it.
- A user who volunteers a correction at any point (plan, code, review finding) is an interrupt —
  apply it and continue. Never convert it into a standing gate.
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
| **SH-LOOP-7** | Behavioural B1 + B2 (Gherkin; only when the Gherkin extension is enabled) | Step 6.1 | This unit's scenarios pass with every AC tag executed, AND every other feature file in the repo stays green |
| **SH-LOOP-8** | Behavioural B3 (epic scope; only when the Gherkin extension is enabled) | Step 6.1 | On the LAST work unit only: the whole cycle suite + the `spec/behavior.feature` cross-unit journeys pass |
| **SH-LOOP-2** | API & Contract Testing | Step 6.2 | Every applicable checklist item passes on every touched endpoint |
| **SH-LOOP-12** | Test Placement Verification | Step 6.3 | Zero violations — every new/changed unit test under `tests/unit/<mirror-of-src>/`, every new/changed API test under `tests/api/`, none under `src/` |
| **SH-LOOP-3** | Full Regression | Step 6.5 | Zero NEW failures versus `baseline-regression.log` |
| **SH-LOOP-4** | Static Eval D1–D7 | Step 6.6 | Zero NEW findings above the `tests/.evals/config.json` thresholds on changed files |
| **SH-LOOP-6** | Judge Gates J1 + J2 | Section A Step 2.5 | `J1 ≥ llmJudgeArchitectureScoreMin` **and** `J2 ≥ llmJudgeSecurityScoreMin` (`N/A` passes) |
| **SH-LOOP-5** | Auto-Remediate (code review + security findings) | Section C | Review verdict clean — zero Blocker and zero High |
| **SH-LOOP-9** | CI Preflight (provisioning + manifest executability) — **N/A when `## CI/CD Configuration` `Enabled: No`** | Section D Step 2.5 | Every CI entrypoint runs in a clean room with zero missing tools, zero undeclared dependencies, zero Manifest defects, and no gate `N/A`/qualified-pass on a root this unit touched |
| **SH-LOOP-10** | CI Attestation (post-PR provisioning agreement) — **N/A when `## CI/CD Configuration` `Enabled: No`** | Section D Step 8 | CI's `gates` block agrees with this story's own local gate results on every root the diff touched — no gate the diff touched is absent, `N/A`, or provisioning-errored in CI when it passed locally |
| **SH-LOOP-16** | Artifact Completeness | Section D Step 1.2 | Every evidence file `common/work-unit-artifacts.md` Section 1 requires for this unit exists, has its set format, agrees with `eval.json` / `eval-summary.md`, and no folder exists for an `N/A` gate |

**SH-1 … SH-7** — the retry policy in `common/self-heal-limit-guidance.md` Section 0 binds every loop in
the table above, and at SH-4 the run emits that file's Section 2 message verbatim. Values for this
workflow: work unit = this story (`story-<N.M>`); branch = its story branch; audit heading label = `Story N.M`;
resume keyword = `dev-implement`. **Before emitting any halt message** — the Self-Heal Limit message,
a Retry-Limit Report, or the tool-installation message — `Read` Sections 1, 2 and 3 of that file (and
Section 5 for a tool that cannot be installed) if this run has not read them since its last compaction,
and fill the message from them.

---

## MANDATORY: Rule Details Loading

This workflow may be invoked standalone (the user just types `dev-implement`, possibly in a fresh session). Before doing anything else, resolve the rule details directory (check `aire-workflow/`) and load:
- `implementation/story-selection.md` (Step 2) and, from `common/branching-strategy.md`, these headings
  by name: "The Model", Sections 3, 4 and 5, "Rules", and 7.1 and 7.3 (the branch layout, the story
  branch, the docs worktree, the story PR, the branching rules, where test plans are and how they are
  read). Read 7.2 too only when Step 6.7 must backfill a missing test plan; Section 1 only when no epic
  branch exists (Step 1 item 0).
- `implementation/code-generation.md` — the single home of every planning and gate step this workflow
  runs (Steps 1–11d), including where application code and tests go. Follow its Generation Phase Rules
  for any generated code.
- `common/parallel-work-state.md` (this story's state fragment) and `common/behavior-spec.md` (Steps 4.5
  and 6.1). **Gherkin switch** (`extensions/testing/gherkin-behavior/gherkin-behavior.md` Section 2):
  once Step 1 item 1 has read the state, check `## Extension Configuration` for the row
  `Gherkin Behaviour Tests`. `No` → do NOT load `common/behavior-spec.md`; Steps 4.5 and 6.1 take their
  disabled branch, and nothing is written under `tests/behavior/`. A missing row means Yes. Log the
  result once.
- The REQ-ID thread rules from `common/requirements-traceability.md` (plan-level trace + fallback coverage verification)
- The eval rules from `common/eval-framework.md` (the Static Eval Gate D1–D7 at Step 1.5 Item 4.6 + Step 6.6, and the J1/J2 judge scores inside Section A)
- `common/work-unit-artifacts.md` — the complete evidence set this run must leave behind and the Artifact Completeness Check before the commit
- From `common/self-heal-limit-guidance.md`: its opening section, Section 0 (the retry policy SH-1 … SH-7)
  and Section 6 (Rules). Sections 1, 2, 3 and 5 (the state left at a halt, the Self-Heal Limit message,
  the manual-fix playbook, the tool-installation message) are read when a halt happens (Self-Healing
  Retry Policy above); Section 4 (the resume protocol) when Step 1.8 resumes a halted story.
- `workflows/code-review.md` (Section A) and `workflows/remediate.md` (Section C)
- **Enabled extensions** — once Step 1 item 1 has read the state, read `## Extension Configuration` and
  load the full rule file (the `.md` beside its `.opt-in.md`) of every extension recorded `Enabled: Yes`,
  for example `extensions/resiliency/baseline/resiliency-baseline.md` and
  `extensions/testing/property-based/property-based-testing.md`. Their rules bind this story's code and
  tests (`code-generation.md` "Extensions"). Three are loaded elsewhere and not here: the Security
  Baseline (already loaded with `CLAUDE.md`'s `dev-implement` set), Gherkin Behaviour Tests (its rules
  are `common/behavior-spec.md`, loaded above when enabled) and UI/UX Mockups (`code-generation.md`
  Steps 1.5–1.7 read what they need). Log which rule files were loaded.
- **Load only when needed**: `common/session-continuity.md` when Step 1.8 resumes a halted
  story; `common/directory-structure.md` only to place an artifact whose path no step here or in
  `code-generation.md` fixes.
- **Read at the step that needs them, never at the start** — each step below says when:
  `workflows/dev-implement-ci-gates.md` (Section D Steps 1.5, 2.5 and 8, `Enabled: Yes` only) and
  `workflows/dev-implement-next-action.md` (Section F, always — the run's final message); through
  `code-generation.md`, `implementation/design-grounding-steps.md` (Steps 1.5–1.7, when that step
  applies) and `implementation/api-contract-gate.md` (Step 11a.5, API stories only).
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
- **CI/CD is opt-in** — before any CI-specific step, read `## CI/CD Configuration` in
  `runtime-artifacts/aire-state.md` (recorded at MANDATORY STOP Step 1.2, `common/planning-and-design-flow.md`).
  `Enabled: No` skips Section D Steps 1.5, 2.5 and 8 and never loads `common/ci-pipeline-generation.md`
  or `workflows/dev-implement-ci-gates.md`. With
  `Enabled: Yes`, read ONLY these sections of that file, at the latest when Section D is reached (locate
  each by its heading; do not read the rest of the file): 4.0d (working directory is a manifest fact),
  4.0f (manifest reconciliation, Section D Step 1.5), 4.0i (CI Preflight, Section D Step 2.5) and 6.6
  (which repair agent owns which failure once the PR exists, Section D Step 8).
- **Do NOT pre-load** `implementation/test-plan.md` — Step 6.7 reaches it through the `ve-implement`
  skill.

**GUARDRAIL — `code-review` and `remediate` are WORKFLOW RULE FILES, NOT Claude skills.** Whenever this workflow "runs Code Review" or "runs Remediate", you MUST follow `workflows/code-review.md` / `workflows/remediate.md` (which pull their detailed steps from `implementation/code-review.md` / `implementation/remediate.md`) as instructions. `Read` them at the first review pass and at the first remediation round of this run; later passes and rounds of the same run reuse that copy. If the conversation has been compacted since they were read, `Read` them again before the next pass or round. There is NO Claude skill named `code-review` or `remediate` — NEVER invoke one via the Skill tool.

**The converse guardrail — these three ARE real Claude skills, and are INVOKED via the Skill tool, never re-implemented inline**: `ve-implement` (Step 6.7, in WORKFLOW MODE with the story passed in), `pr-generator` (Section D, workflow mode — always pass the Base Branch as the proposed target; it asks which branch the PR goes into, Base Branch recommended, and skips its Phase 5 confirmation) and `pr-review` (Section E, AUTO MODE, comment-only). Never edit these skills, and never copy their steps into this workflow — that forks the mechanics and lets the manual and automatic paths drift apart.

All paths below are relative to the resolved rule details directory.

## DOCS WORKTREE — CODE ON THE STORY BRANCH, DOCUMENTS ON THE EPIC BRANCH

The story branch merges into the Base Branch, so it carries only code and tests. The cycle's documents
stay on the epic branch, checked out at `.aire-docs/` (`common/branching-strategy.md` Section 4). For
the whole run:

- **Path rule**: every path under `spec/`, `runtime-artifacts/`, `reports/` or `tests/.evals/` (except
  `tests/.evals/ci-manifest.d/`) in this file, and in every rule file, agent, skill and script this run
  loads, means the same path under `.aire-docs/`. Code (`src/` or `## Code Root`), `tests/unit/`,
  `tests/api/`, `tests/behavior/` and this story's `tests/.evals/ci-manifest.d/` file stay
  in the main working tree. Runners that read documents get `AIRE_DOCS_DIR=.aire-docs`.
- **Docs commits** go through the worktree (Section 4 item 3: commit, `pull --rebase`, push) — after the
  claim (`implementation/story-selection.md` Step 6), at Section D Steps 2 and 5, and at Section F. They
  never change the PR's head.
- **Docs Isolation Check** (Section 4 item 4) before every story-branch commit, `fix(ci)` and merge
  commits included.
- **Test plans** are read per Section 7.3 and written only through the cycle's `[TEST]` PR (Section 7.2)
  — never on the story branch or the epic branch.
- **Close it whenever the run ends** (Section 4 item 6): at Section F, and on every halt or early stop
  (Doability Gate, Case B, SH-4, a tool-install halt) — first commit
  and push the run's documents, its `HALTED —` record included, then close, then emit the
  final message. The next run, or the resume, opens it again.

---

## MANDATORY: Audit Entry Format for this Workflow — TRACKER ITEM on EVERY entry

**EVERY runtime-artifacts/audit.md entry written during a `dev-implement` run — from Story Selection to the Section F handoff, including every entry `code-generation.md`, Code Review and Remediate ask for — MUST include the `**User Email**:`, `**TRACKER ITEM**:`, `**Epic Link**:` and `**AIRE VERSION**:` fields.** No dev-implement audit entry may omit them; the steps below do not repeat this.

```markdown
## [Stage Name or Interaction Type]
**Timestamp**: [ISO timestamp]
**User Email**: [current session email — read live from the session context]
**User Input**: "[Complete raw user input - never summarized]"
**TRACKER ITEM**: "[Complete tracker item (Jira ticket / ADO work item / GitHub issue / local Story ID) that was implemented]"
**Epic Link**: "[Full Parent Epic URL as a clickable link, from ## Tracker in runtime-artifacts/aire-state.md — or "none"]"
**AIRE VERSION**: "[Framework version [N] read from the "AIRE Framework Version" line in CLAUDE.md — do not hardcode]"
**AI Response**: "[AI's response or action taken]"
**Context**: [Stage, action, or decision made]

---
```

- **AIRE VERSION**: read at runtime from the canonical "AIRE Framework Version" line in `CLAUDE.md` — this records which framework version the work unit was developed with. Never omit it and never hardcode a literal version.
- **Epic Link**: the FULL Parent Epic URL read from `## Tracker` in `runtime-artifacts/aire-state.md` (Epic URL line), written as a clickable Markdown link `[EPIC-ID](<site-base-url>/browse/EPIC-ID)` for JIRA/ADO/GITHUB. If `## Tracker` records `Parent Epic: none` (or `Type: LOCAL` with no Epic), write `none` — the field itself is never dropped.
- For a tracker-linked story, write the item as a clickable Markdown link (`[PROJ-XXX](<site-base-url>/browse/PROJ-XXX)` for JIRA, the work-item/issue URL for ADO/GITHUB) — never bare text.
- For local-only stories (`Tracker ID = —`/`LOCAL`), put the local Story ID (e.g., `Story 1.2 (local — no external tracker)`) in the same field — the field itself is never dropped.

## PARALLEL-SAFE STATE — THIS STORY WRITES ONLY ITS OWN FRAGMENT (`common/parallel-work-state.md`)

Several developers run `dev-implement` on different stories at once, each on its own story branch, all
pushing documents to the same epic branch. So that they never conflict on the framework's bookkeeping,
**this workflow never writes the shared `runtime-artifacts/audit.md` or `runtime-artifacts/aire-state.md`**
(both paths are in `.aire-docs/`, per the path rule above):

- **Every audit entry this file tells you to append to `runtime-artifacts/audit.md` goes to
  `runtime-artifacts/stories/story-<N.M>/audit.md`** (same entry format, plus `**Unit**: "story-<N.M>"`).
  Entries logged before the story is chosen (the selection prompt) are held and written there, with
  their original timestamps, as soon as the story is known.
- **Every write this file makes to this story's `## Story Tracker` row, its progress or its SH counters
  goes to `runtime-artifacts/stories/story-<N.M>/state.md`** — the claim (`Ready for Development → In Development`, Start, assignee),
  the PR URL, `Merged = no`, `Recorded`.
- This overrides every mention of those two shared paths below. Reads (Doability Gate, "last unit"
  detection, the Epic "first story" check, resume) use the resolved view — shared files plus every
  fragment on the epic branch, pulled into `.aire-docs/` (`common/parallel-work-state.md` Section 4).
- **State Isolation Check before every docs commit**, run inside `.aire-docs/`: every changed path
  under `runtime-artifacts/` must be inside `runtime-artifacts/stories/story-<N.M>/`; anything else is
  moved into the fragment and the shared file restored to the merge-base
  (`common/parallel-work-state.md` Section 5.5).

---

## Step 1 — Keyword Behavior (on invocation)

0. **Open the docs worktree FIRST — before anything reads a document** (after Step 1.7's fork check,
   which changes nothing). Resolve the epic branch: the main tree's current `epic/…` branch, otherwise the
   open cycle on origin (`common/branching-strategy.md` Section 4 item 5, "Find the cycle on origin"; several →
   ask which). Then execute Section 4 item 1 (a leftover `.aire-docs/` is removed automatically first).
   No epic branch exists at all → run Section 1 first and push it.
1. **Read `## Branching`** from `.aire-docs/runtime-artifacts/aire-state.md` (Base Branch, Epic Branch, Test Plan Folder).
1.5. **No bulk status reconciliation (by design)**: dev-implement never promotes any story to `Ready for Testing` (only `ve-list-work` does, after the merge) and never merges a PR (always the user's manual action). Dependency readiness is checked live, per prerequisite, by the Doability Gate in Step 2 (`implementation/story-selection.md` Step 4).
1.7. **SINGLE-SESSION EXECUTION (MANDATORY — on EVERY invocation, before Story Selection)**: `dev-implement` runs from start to finish in the session where the user typed it. It never forks itself and never delegates any part of the run to another execution context.
   - **Never delegate** the workflow or any step of it — story selection, branching, baselines, planning, code generation, any gate, the Code Review pass, the J1/J2 judging, remediation, manifest reconciliation, the commit, the preflight, the push, the PR, the attestation or the PR review — to an Agent-tool fork, a general-purpose / Explore / Plan subagent, the Workflow tool, a background or remote agent, a second Claude Code session, or a `claude -p` subprocess. Every one of those steps is performed by this session's own tool calls.
   - The `agents/*.md` files this workflow loads (`code-security-review-agent.md`, `ve-implement-agent.md`) are procedures executed inline in this session, never spawned as subagents. The Code Review pass (Section A) is kept read-only by discipline — no `Edit`/`Write` on `src/**` or `tests/**` during that pass — never by spawning a read-only subagent. The skills this workflow invokes (`ve-implement`, `pr-generator`, `pr-review`) run inline via the Skill tool.
   - Long-running suites run through this session's own shell. A command may run in the background only if this session waits for it to finish and reads its result before advancing — no gate ever advances on a result it has not read.
   - **No Agent-tool use at all**: nothing in the run is handed to the Agent tool.
   - **If this run is itself executing inside a fork or a subagent** (its own instructions say it is a fork or a subagent, tell it to "execute directly" / not to spawn agents, or the Agent tool is unavailable to it) → HALT NOW, before Story Selection, for every story — backend-only included. Change nothing (no tracker move, no branch, no baseline) and output:
     ```
      dev-implement MUST RUN IN YOUR OWN SESSION
        This run is executing inside a [fork | subagent]. dev-implement never runs delegated —
        every step, from story selection to the PR, happens in the session you typed it in.
        Nothing was changed: no story was claimed, no branch was created, nothing was committed.
     Type dev-implement in your main Claude Code session.
     ```
     No document is written — the docs worktree is not open yet.
1.75. **Sequential-development banner (MANDATORY — show on EVERY invocation, before Story Selection)**: display this note to the user verbatim, then continue:
   ```
   Note: stories are NOT to be developed in parallel in this session — dev-implement builds ONE story at a time, sequentially (each story branch is cut from the base branch).
   To develop stories in parallel, open a NEW folder/clone of this same repo, check the Dependency Graph, and run dev-implement there on an INDEPENDENT story.
   Build each story in its own session: when this story's PR is raised, open a NEW terminal (a new Claude Code session) and type dev-implement there for the next story.
   ```
1.8. **RESUME AFTER A HALT (MANDATORY — before Story Selection)**: if a story has a `HALTED —` record in its `## Progress` (`.aire-docs/runtime-artifacts/stories/story-<N.M>/state.md`, pushed by the halted run) — a self-healing limit (SH-4 / SH-5) or a tool-installation halt from an earlier run — and its story branch is checked out (or it is the only halted story whose story branch exists in this clone; the epic branch also holds other developers' fragments), this invocation is the developer **handing the work back**: follow the resume protocol in `common/self-heal-limit-guidance.md` Section 4 — announce the resume, check what the developer changed (nothing changed → re-show the Self-Heal Limit message and stop; a forbidden shortcut → list it and stop; otherwise continue), skip Story Selection, branch creation and the baselines, grant the halted loop a fresh 3-attempt budget, never revert the developer's changes, and re-run from the first code gate (Step 6) — or from the halted gate for declaration-only changes — through every later gate to Section F. More than one such halted story and none checked out → list them and ask which one to resume (a halt, not a gate). No halted story → continue to Step 2.
2. **Story Selection + Doability Gate**: execute `implementation/story-selection.md` in full — the story prompt, the Doability Gate, and the automatic claim (In Development on the tracker and the fragment, assignee set, both verified, `## Claim` written, then committed and pushed through `.aire-docs/`). Do NOT re-implement the prompt or the gate here. In a multi-repo project the same file's Step 3.6 loads the cross-repo context (epic context doc and the other repos' `cross-repo/<repo>.md`); Code Generation treats its contracts as binding. If the chosen story is already `In Development`, warn that another developer may have claimed it.
3. **Story Branch checkpoint**: in the SAME interaction, create the story branch per Step 1.5 below.
4. Only once the story branch is active and the Step 1.5 baselines are captured, proceed with Code Generation.

---

## Step 1.5 — Story Branch checkpoint (MANDATORY)

Runs after Story Selection resolves the story (Doability Gate passed, story marked `In Development` on BOTH the external tracker and the fragment, assignee set, and the fragment's `## Claim` block written from the verified calls — `implementation/story-selection.md` Steps 5–6; no `## Claim` block, no branch) and before Code Generation Part 1. Execute `common/branching-strategy.md` Section 3 — Story Branch Creation in full. Summary (the strategy file is authoritative):

1. **Log the prompt** in `runtime-artifacts/audit.md` (ISO 8601 timestamp) before asking anything.
2. Derive the branch name automatically — `story/<N.M>-<kebab-case-story-title>` (Tracker ID prefixed when present and non-LOCAL) — and create it without asking. **No confirmation, no override prompt**: the name is fully determined by the story ID + title. Announce it (`Story branch: <name> (cut from <base>)`). On a name collision, append a short disambiguating suffix automatically and announce that too.
3. **Refresh** (`git fetch origin`), then run the dependency-merge check on the story's `requires`:
   - Every prerequisite's code in the Base Branch (or none) → cut the story branch from `origin/<base>` (never from the epic branch, never from a dependency's branch).
   - Any prerequisite's code NOT in the Base Branch → WARN AND STOP with the Case B message from branching-strategy.md Section 3: tell the user to get the prerequisite's PR merged into the Base Branch first, do NOT create a story branch (there is no alternative base), revert the story to `Ready for Development` (external tracker, verified), record the revert in the fragment and push it through `.aire-docs/` (the claim was already pushed), close the docs worktree, and END this `dev-implement` run — the user re-invokes it after the merge.
4. **Record in runtime-artifacts/audit.md**: the story branch name, the base it was cut from, and the user's raw responses.
4.4. **Install the work-unit guard (MANDATORY, automatic)** on the freshly cut story branch: `sh aire-workflow/templates/hooks/check-work-unit.sh --install story-[N.M]` (`common/work-unit-artifacts.md` Section 6.2). Log the result.

**Baselines (Items 4.5–4.6) — MANDATORY, automatic, on the freshly cut story branch, BEFORE any code is
generated.** Each is a pre-change photograph: failures and findings in it are pre-existing (from earlier
merged stories), so they are logged and never fixed and never block. They exist only so the matching
post-change gate can tell this story's breakage apart. No user prompt.

4.5. **Baseline regression**: run the ENTIRE repo test suite and save the raw output to
   `reports/unit-test-evidence/story-[N.M]/baseline-regression.log`; record the pass/fail counts and the
   failing tests in the audit trail. A repo with no test suite is recorded as such (Step 6.5 then covers
   only this story's new tests).
4.6. **Baseline static eval D1–D7** per `common/eval-framework.md` Section 2, raw output to
   `reports/eval-evidence/story-[N.M]/static/baseline/`. **Order is load-bearing: bootstrap → baseline →
   generate code → Step 6.6 → diff** — a config created after the baseline would blame pre-existing code
   on this story.
   - **Bootstrap first** (Section 2.3): for every check with no config in the repo, create the minimal
     recommended config (never strict/all, never one that pre-suppresses findings); a config that exists
     is used as-is. Announce and log every file created (`bootstrap` block of `eval.json`); they commit
     with this story.
   - **Install every tool** through the Section 2.4.1 chain — already present → package manager →
     alternative installer → OCI image via Podman, 3 attempts per rung, each verified with a version
     command. `N/A` is allowed only after the whole chain, and only for a Section 2.5.1 reason.
   - **A missing tool is never a question** (observed in a real run: the workflow asked the user how to
     handle static-eval gaps). If the chain is exhausted, HALT with the "A check can't run" message
     (`common/self-heal-limit-guidance.md` Section 5) and record the halt in `## Progress`. Never phrase
     deferred setup as `N/A` ("not wired yet", "not installed", "not enabled yet" are all ERROR, Section 2.5.2).
5. Carry the story branch forward — the code commit, the push and the PR's head after review. Do NOT proceed to Code Generation until the branch is created and confirmed active (`git branch --show-current` matches).

---

# Code Generation (per-story)

**Runs once per story selected via `dev-implement`: Part 1 Planning, then Part 2 Generation and the gates.**

**Working directory is a manifest fact** for every install, build, lint, test and coverage command in
this run, the Step 1.5 baselines included: follow the rule in `code-generation.md` Step 11a (resolve
the root from `ci.roots[]`, `cd` to it fresh, verify its `markerFile`; a missing root is a Manifest
defect).

**Execution** (Story Selection and the story branch are already done — Steps 2 and 1.5 above):
1. **MANDATORY**: Log any user input during this stage in runtime-artifacts/audit.md.
4. **PART 1 - Planning**: execute `code-generation.md` Steps 1–7 — design-reference grounding (Step 1.5,
   DR-5/DR-6/DR-8), UI/UX standards and exact-match Figma (Steps 1.6–1.7), the layered plan with every
   step tagged by REQ-ID/AC (Step 2), the trace completeness self-check (Step 4) — all automatic, no
   question. Every plan step traces to the story's ACs, `epic-brief.md`, `requirements.md` and the design
   artifacts; never invent scope.
4.1. **Write the plan to disk** at `spec/spec-generation/story-N.M-code-generation.md`
   (`code-generation.md` Step 4) and `Read` it back before 4.2. A plan that exists only in chat or in the
   audit trail does not count.
4.2. **Announce the plan and execute it immediately** (`code-generation.md` Steps 5–6), logged under a
   plain heading such as `## Code Generation Part 1 — Plan Finalized (auto-approved, no gate)`.
4.5. **VERIFY THE STORY'S BEHAVIOUR SPEC (MANDATORY — before any code; Gherkin enabled only)**: **Gherkin
   disabled** → there is no `.feature` contract and none is ever backfilled: announce `Behaviour contract:
   N/A — Gherkin Behaviour Tests disabled (Extension Configuration: No)`, log it, and continue at Step 5. Otherwise: `.aire-docs/spec/behavior/story-[N.M].feature` (a document — it stays on the epic branch and never rides the story branch) was already written and approved at the STOP CHECKPOINT (`common/planning-and-design-flow.md` MANDATORY STOP Step 1.7 / `implementation/specs-and-test-plans.md`) — this step READS it, it does not author it. Confirm the file exists, parses, and carries one `@AC-n`-tagged scenario per acceptance criterion of this story. **Present → backfill only if genuinely absent**: if the file is missing (legacy project, or a story added after the checkpoint), write it now per `common/behavior-spec.md` Section 2 and announce the backfill explicitly (`Behaviour spec for Story [N.M] was missing from the approved set — generated now at spec/behavior/story-[N.M].feature`) and commit it through the docs worktree. NEVER rewrite an approved scenario to match the code you are about to generate — the spec is the contract, and code that cannot satisfy it is the thing that changes. A genuine spec defect is raised with the user, amended, and logged; it is never silently edited. It is the ONLY spec file this story gets — no per-story requirements, architecture or constraints document. Announce the file path and the scenario/AC counts; log the verification (or backfill) in runtime-artifacts/audit.md.
5. **PART 2 - Generation**: execute `code-generation.md` Steps 10–11 — application code into `src/` (or
   the recorded `## Code Root`), every test into the repo-root `tests/` tree, never `spec/` (Step 11
   "Write to correct locations"). **Plan fidelity**: implement exactly the plan. A needed change is made
   to the plan document first, then announced and logged, never asked.
6. **UNIT TEST & COVERAGE GATE**: execute `code-generation.md` Step 11a for this story (evidence key
   `story-[N.M]`, `reports/unit-test-evidence/story-[N.M]/`). (SH-LOOP-1; never proceed below
   `unitTestCoverageMin`.)
6.1. **BEHAVIOURAL TEST GATE — B1, B2, B3** (Gherkin enabled only). **Gherkin disabled** → do not run
   any tier and write no step definitions: record `behaviorB1`, `behaviorB2` and `behaviorB3` as `N/A`
   with the reason `Gherkin Behaviour Tests disabled (Extension Configuration: No)` (eval-framework Section 2.5.1 reason 5),
   create no `reports/behavior-test-evidence/story-[N.M]/` folder, never enter SH-LOOP-7/8, and continue
   at Step 6.2. Otherwise execute the gate in `common/behavior-spec.md` Section 6 (the
   tiers, which feature files are active, last-unit detection by PR merge state, Podman execution,
   evidence and N/A rules). Step definitions go in `tests/behavior/steps/`, bound to the public surface.
   Export `AIRE_STORY_KEY=story-<N.M>` and `AIRE_DOCS_DIR=.aire-docs` for every tier (`podman run -e
   AIRE_STORY_KEY=<key> -e AIRE_DOCS_DIR=.aire-docs …`): the first names the unit under test (without it
   B1 refuses to guess), the second is where the `.feature` contracts are, since they stay on the epic
   branch. Before B2, resolve `AIRE_MERGED_UNITS` live (behavior-spec.md Section 6.0: each other
   started unit whose PR is merged AND whose merge commit is an ancestor of `HEAD`) and pass it with
   `-e` too — without it, B2 excludes every started unit that wrote no CI manifest fragment. Evidence:
   `reports/behavior-test-evidence/story-[N.M]/<b1|b2|b3>/`. Fix the code, never the scenario (SH-6).
   (SH-LOOP-7 for B1/B2; SH-LOOP-8 for B3, with its own budget.)
6.2. **API & CONTRACT TESTING GATE** (when the plan has an API Layer Generation step): execute
   `code-generation.md` Step 11a.5 (tests in `tests/api/`, the endpoint checklist, evidence in
   `reports/api-contract-test-evidence/story-[N.M]/`). With no such step, record `N/A` with the reason.
   It does not replace the Verification Engineer's manual API test steps. (SH-LOOP-2.)
6.3. **TEST PLACEMENT VERIFICATION GATE**: execute `code-generation.md` Step 11a.6; log to
   `reports/unit-test-evidence/story-[N.M]/test-placement-check.log`. (SH-LOOP-12.)
6.5. **FULL REGRESSION GATE**: execute `code-generation.md` Step 11b — the whole suite, diffed against
   Item 4.5's `baseline-regression.log`; only new failures block, each fixed by its cause. Output:
   `reports/unit-test-evidence/story-[N.M]/full-regression.log`. (SH-LOOP-3.)
6.6. **STATIC EVAL GATE — D1–D7**: execute `code-generation.md` Step 11c, diffed against Item 4.6's
   baseline in `reports/eval-evidence/story-[N.M]/static/`; never suppress a finding (SH-6). Writes
   `eval.json` and `eval-summary.md`. (SH-LOOP-4.)
6.7. **TEST PLAN VERIFICATION**: execute `code-generation.md` Step 11d for every story: verify the
   manual test plan approved at the STOP CHECKPOINT at `test-plans/<cycle>/<TICKET-ID>-<title>/`, read
   per `common/branching-strategy.md` Section 7.3, and invoke `ve-implement` in WORKFLOW mode only to
   backfill a missing one, published through the cycle's `[TEST]` PR (Section 7.2). Playwright tests for
   the story are written later by the Verification Engineer with `/playwright-automate`.
7. **Status stays `In Development`** through Sections A–F; this workflow never changes it again (see
   Tracker and status at the end of this file). Record the developed ticket as a clickable tracker link
   in the audit entry for this implementation (JIRA: resolve the site base URL with
   `getAccessibleAtlassianResources` or reuse one already recorded; ADO/GITHUB: the item URL; LOCAL: the
   local Story ID).
8. Present the completion announcement from `code-generation.md` Step 14, then go straight into
   Section A — Code Review is automatic; the user is not asked.
9. **MANDATORY**: Log every user response in this stage in runtime-artifacts/audit.md with complete raw input.

---

# Post-Code-Generation Automation — Auto Code Review → (Remediate) → Commit / Push / PR

**Runs automatically once Code Generation Part 2 completes for the story. The user is NOT asked whether to review — Code Review is triggered automatically.** The code is committed and pushed on the story branch from Step 1.5; documents go through `.aire-docs/`.

## A. Auto Code Review (MANDATORY, automatic)
1. **Log** in runtime-artifacts/audit.md that automated Code Review is starting for Story [N.M] (ISO 8601 timestamp).
2. **Run Code Review for this story**: load and execute `workflows/code-review.md` scoped to this specific story (target = "story [N.M]"), as a read-only review (it MUST NOT edit source). It runs inline in this session (Step 1.7) — read-only is enforced by making no `Edit`/`Write` calls on `src/**` or `tests/**` during the pass, never by spawning a read-only subagent, and the J1/J2 scores in Step 2.5 are judged by this session itself, never by a subprocess or subagent. It produces the versioned report at `reports/reviews/story-[N.M]-code-review-v[X].md`. Code Review does NOT change the tracker status — the story stays `In Development`.
   - **NO TEST RE-RUN**: Steps 6–6.7 already ran every test gate in this run and saved their evidence
     under `reports/*/story-[N.M]/`. Code Review never re-executes tests or re-measures coverage; it verifies
     test existence and AC coverage statically and cites the stored evidence files instead of restating
     numbers.
2.3. **CROSS-REPO CONTRACT CHECK (multi-repo stories with `External Requires` / `Consumed By` only)**: the review compares every call this story makes to, or serves for, another repo against the `## Contracts` block of `spec/plans/cross-repo-context.md` and the other repo's `cross-repo/<repo>.md` (method, path, fields, types, status codes, errors, auth). A difference is a blocking finding.
2.4. **AUTOMATED SECURITY REVIEW (MANDATORY, automatic — inside this review pass)**: the review's Phase 2.5 runs the `agents/code-security-review-agent.md` procedure against this story's diff, checking all 16 Security Baseline rules on the changed files and the attack surface they reach, and writes `reports/code-security-reviews/story-[N.M]-security-review-v[X].md` (keyed by this work unit and the review version — never the dated name, which parallel stories would collide on). Its Critical / High findings on the changed surface become real `SEC-ISS-XXX` findings in the review's issue list — so they route through Section B exactly like AC findings and are auto-remediated by Section C (SH-LOOP-5) until clean, within its 3-round budget. Medium/Low findings and any pre-existing violation on lines this story didn't touch are advisory only (reported, never remediated here, recommend `/raise-defect`). Never suppress a finding instead of fixing it; never let the security pass go repo-wide.
2.5. **JUDGE GATES J1 + J2 — BLOCKING (MANDATORY, automatic — computed HERE and nowhere else)**: as part of this review pass, compute the two judge scores per `common/eval-framework.md` Section 4 — J1 Architecture conformance against `tests/.evals/rubrics/architecture-rubric.json` (derived mechanically from `spec/plans/architecture.md` Section 10; apply the Section 3 fallback chain, `N/A` if it bottoms out) and J2 Security (OWASP) against `security-rubric.json` — from this story's diff. Write them with their per-criterion breakdown to `reports/eval-evidence/story-[N.M]/judge/`, merge them into the `gates` block of `eval.json`, refresh `eval-summary.md`, and report both in the review report.
   - **Scoring discipline** (eval-framework.md Section 4.1): score once per review pass — never re-roll for a better number; score each criterion independently then weight; every criterion below 1.0 MUST cite `file:line` and say what violates it; score only what the diff shows; a criterion this diff cannot exercise is `N/A` and is excluded with the remaining weights renormalised to 1.0 — never scored 0.
   - **Gate**: `J1 ≥ llmJudgeArchitectureScoreMin` and `J2 ≥ llmJudgeSecurityScoreMin`, both read from `tests/.evals/config.json`. A `J1` of `N/A` passes. **Below minimum → SH-LOOP-6**: remediate the specific criteria that scored below 1.0, worst weighted-loss first, using their citations; re-run whatever gates the fix touched; re-score on the next review pass. Capped at 3 attempts (SH-1); on exhaustion apply SH-4 — HALT and emit the Retry-Limit Report naming each failing criterion, its weight, its citation, and what the three attempts changed.
   - **Forbidden ways to pass this gate** (SH-6 violations, all of them): editing `spec/plans/architecture.md` Section 10 to weaken or delete a constraint; editing the rubric JSON directly; lowering either minimum in `tests/.evals/config.json`; re-scoring until a run clears the bar; marking an applicable criterion `N/A`. The architecture document changes only when the design decision changed — never because a score did not clear.
   - Record the pinned judge model and the `rubricVersion` alongside every score.
3. **MANDATORY — audit the complete review log**: the report path, the verdict and the complete list of findings by severity (Blocker / High — the only severities). Do not summarize away findings.
4. Proceed to B. Review Verdict Routing.

## B. Review Verdict Routing (AUTOMATIC — no question, no gate)

The review's own verdict decides what happens next. **Do NOT present an A/B choice and do NOT wait
for the user.** Announce the verdict, then route:

```
Automated Code Review complete for Story [N.M].
   Report: reports/reviews/story-[N.M]-code-review-v[X].md
   Verdict: [clean — all ACs Met / findings: Blocker X, High Y]
[Proceeding to commit + PR. | Findings found — remediating them automatically now (round [n]).]
```

1. **Verdict clean — zero Blocker, zero High, AND both judge gates PASS (or J1 `N/A`)** → go straight to D. Commit, Push & Raise PR.
1.5. **Judge gate below minimum** → handled by SH-LOOP-6 inside Section A Step 2.5 before this routing is reached. A run never arrives at Section D with a failing J1 or J2.
2. **Any Blocker or High finding** → go to C. Auto-Remediate Loop (SH-LOOP-5). The framework
   fixes its own findings within a budget of 3 remediation rounds; it hands them back to the user
   only when that budget is exhausted (SH-4), and then it HALTS instead of raising the PR.
3. **MANDATORY**: log the routing decision in runtime-artifacts/audit.md under a plain heading
   (`## Review Verdict — Clean, Proceeding to PR (Story N.M)` or
   `## Review Verdict — Findings, Auto-Remediating (Story N.M)`), with the full findings list by
   severity. No "GATE" in the heading, and no user response to record.

## C. Auto-Remediate Loop — SH-LOOP-5 (AUTOMATIC — max 3 rounds)

**Entered whenever the review verdict reports findings. Every round is automatic — no prompts at any
point. The loop is bounded by the Self-Healing Retry Policy: one round = one attempt, maximum 3.**

1. **Check the SH-LOOP-5 counter BEFORE starting a round.** If 3 attempts have already been spent,
   do not start another — go directly to Step 8 (Exhaustion) below.
2. **Log** in `runtime-artifacts/audit.md` that automatic remediation round `[n] of 3` is starting for Story [N.M],
   naming the review report being remediated, the findings in scope, and the identified root cause of
   each (SH-3, SH-7).
3. **Run Remediate**: load and execute `workflows/remediate.md` scoped to this story's review
   report (`story-[N.M]-code-review-v[X].md`). It fixes findings (fix → unit test → green, running
   ONLY this story's unit tests) and annotates the report in place. **Its scope-confirmation prompt
   is SKIPPED in this mode** — every Blocker and High finding is in scope by definition, and nothing is
   deferred. Remediate does NOT change the tracker status — the story stays `In Development`
   throughout.
4. **Re-run the FULL regression** (Step 6.5's diff vs `baseline-regression.log`) if the remediation
   touched non-test code, fixing any NEW failure in the same round. If the remediation touched
   API-layer code that Step 6.2 covered, also re-run the affected endpoint(s)' API & Contract tests
   and keep them green. Per SH-2, this re-entry continues the SH-LOOP-3 / SH-LOOP-2 counters — it
   does not reset them.
5. **MANDATORY — audit the complete remediate log**: the round number (`[n] of 3`), which findings were
   fixed (by severity), the files changed, unit-test evidence and the regression comparison — the
   complete log, not a summary.
6. **Re-review automatically**: return to A. Auto Code Review, producing the next report version
   `v[X+1]`, then B. Review Verdict Routing again.
7. **Loop control**:
   - **Verdict clean** → the loop exits successfully → D. Commit, Push & Raise PR.
   - **Findings remain AND attempts spent < 3** → increment the counter and return to step 1.
   - **Findings remain AND attempts spent = 3** → exhausted → step 8.
   - **Stall (SH-5)** — a round produced no code change at all AND the next review returned an
     **identical** finding set → the loop cannot progress. Treat as exhausted immediately, regardless
     of attempts remaining → step 8, noting the early end.
8. **Exhaustion (SH-4) — HALT, do not raise a PR.** When the budget is exhausted (3 rounds, or an
   SH-5 stall):
   - Do not run a 4th round, do not commit or push code, do not raise a PR, and do
     **not** change the local Story Tracker or the external tracker. The story stays
     `In Development` and the remediation work stays in the working tree. Its documents (the
     `HALTED —` record, the audit, the reports) are pushed and the docs worktree closed before the
     report is emitted (Docs Worktree section).
   - Emit the Retry-Limit Report (Self-Healing Retry Policy, above) with `[loop name]` =
     `Auto-Remediate (code review + security findings)` and `[SH-LOOP-ID]` = `SH-LOOP-5`, listing every
     unresolved finding with its ID, severity, file:line, and the reason automatic remediation failed
     on it.
   - Append the same content to `runtime-artifacts/audit.md` under
     `## Self-Healing Retry Limit Reached — SH-LOOP-5 (Story N.M)`.
   - **HALT and wait for the developer to fix it manually and hand it back.** Never silence a finding by deleting it from the
     report, never weaken the review scope to manufacture a clean verdict, and never let an exhausted
     loop pass unreported.

## D. Commit, Push & Raise PR (on a clean review verdict) — FULLY AUTOMATIC

**A clean review verdict is the ONLY thing that triggers this section.** An exhausted SH-LOOP-5
(Section C.8) does NOT reach it — that path HALTS at the gate and waits for the user.
Everything below — the commit, the branch push, the PR creation, the labels, the tracker update,
and the auto PR review (Section E) — runs automatically, with no prompts of any kind.
Do NOT ask about pushing, opening the PR, the PR title/body, or the labels. Announce what you
are doing; never ask whether to do it.

1. **Log** in runtime-artifacts/audit.md that the review verdict came back clean and the commit/push/PR step is starting, naming the story branch and the proposed PR target (the Base Branch). If SH-LOOP-5 was exhausted instead (Section C.8), this section is NOT reached — the run has already halted.
1.2. **ARTIFACT COMPLETENESS CHECK — SH-LOOP-16 (MANDATORY, AUTOMATIC — after the clean review verdict, BEFORE manifest reconciliation and the commit)**: run `common/work-unit-artifacts.md` Section 5 for `story-[N.M]`. Build the expected evidence list from Section 1 (the always-required files plus the folders of every gate that ran, read from `eval.json`), then verify each file exists, is non-empty, has its set format (the Section 2 `evidence-manifest.md` skeleton; `eval.json` / `eval-summary.md` per `common/eval-framework.md` Section 6; the review and security report templates) and agrees with the others (Section 4) — including that no folder exists for an `N/A` gate (so `b3/` only on the last unit). A file whose underlying output exists is written or reformatted from that real output; a missing underlying output means the gate never produced evidence, so that gate's step is re-run — never hand-written. Record the result in `reports/eval-evidence/story-[N.M]/artifact-check.md`. Capped at 3 attempts; on exhaustion HALT with the Self-Heal Limit message. Nothing is committed until this check is clean.
1.5. **MANIFEST RECONCILIATION — only when `## CI/CD Configuration` `Enabled: Yes`** (otherwise skip to
   Step 2): `Read` `workflows/dev-implement-ci-gates.md` Step 1.5 and carry it out in full.
2. **Commit — code to the story branch, documents to the epic branch**:
   - Verify the active branch is the story branch from Step 1.5 (`git branch --show-current`). If it is not, switch to it automatically and announce the switch (no confirmation — the branch was determined by this run).
   - **Code commit (story branch)**: stage the generated/remediated application code and tests (`tests/unit/`, `tests/api/`, and — when Gherkin is enabled — everything this story added under `tests/behavior/`: step definitions, support files and runner modules), the Step 1.5 manifest fragment (`tests/.evals/ci-manifest.d/story-[N.M].json`, if one was written) and any lint/tool config bootstrapped at Step 1.5 Item 4.6 — do NOT commit unrelated changes. Run the **Docs Isolation Check** (`common/branching-strategy.md` Section 4 item 4) on the staged set and commit only when it prints nothing. The commit message MUST carry an `AIRE-Version:` trailer as the framework signature, where `[N]` is read at runtime from the "AIRE Framework Version" line in `CLAUDE.md` (do not hardcode a number). Use a clear message, e.g.:
     ```
     git add <code and test files>
     AIRE_DOCS_DIR=.aire-docs sh aire-workflow/templates/hooks/check-work-unit.sh story-[N.M]
     git commit -m "[Story N.M / TRACKER-ID] <concise summary of the implemented story>" -m "AIRE-Version: [N]"
     ```
     The guard must print `every gate PASS or legitimate N/A, evidence complete` before `git commit` runs
     (and the hook repeats it on the commit). A refusal means a gate or its evidence is missing: go back
     and run it (Section D Step 1.2's loop). Never `--no-verify`.
   - **Docs commit (`.aire-docs/`, epic branch)**: stage the evidence under `reports/` (`*/story-[N.M]/`, the review and security reports), the plan `spec/spec-generation/story-N.M-code-generation.md` and this story's fragment `runtime-artifacts/stories/story-[N.M]/` — **never the shared `runtime-artifacts/audit.md` / `aire-state.md`**: run the State Isolation Check (`common/parallel-work-state.md` Section 5.5) first. Commit with the same trailer and push per branching-strategy.md Section 4 item 3.
   - Record both commit hashes in this story's audit fragment.
2.2. **PULL THE BASE BRANCH BEFORE PUSHING (AUTOMATIC)**. Another story may have merged into the Base
   Branch since this branch was cut, and may have touched the same files even when the dependency graph
   marks the two as independent. (`pr-generator` re-runs this step against another target when the
   developer chooses one at Step 3.)
   1. Run `git fetch origin <base>`. If the branch already contains it
      (`git merge-base --is-ancestor origin/<base> HEAD`), go straight to Step 2.5.
   2. Otherwise run `git merge --no-ff origin/<base>`. Never rebase, never force-push.
   3. **On a conflict, keep both functionalities.** The other story's code and tests and this story's
      changes must all survive, for example both routes, both config entries, and both stories' tests.
      Never take one side wholesale, and never delete or weaken the other story's code or tests. If the
      two genuinely cannot be combined, run `git merge --abort` and continue with Step 2.5 as normal.
   4. When the merge completed, run the full test suite once on the merged result. A new failure is fixed under the existing
      full-regression loop (SH-LOOP-3, on its current counter).
   5. Commit the merge (and any fix) through the Docs Isolation Check and the guard, with the
      `AIRE-Version: [N]` trailer. Log the merged commits and how each conflict was combined in this
      story's audit fragment.
2.5. **CI PREFLIGHT GATE — SH-LOOP-9 — only when `## CI/CD Configuration` `Enabled: Yes`** (otherwise
   skip to Step 3). After the commit, BEFORE the push: `Read` `workflows/dev-implement-ci-gates.md`
   Step 2.5 and carry it out in full.
3. **Push & raise the PR via the `pr-generator` skill** in WORKFLOW mode, passing the Base Branch from
   `## Branching` as the proposed target. It asks the developer which branch the PR goes into (its Phase 1
   Step 2, Base Branch recommended — never the epic branch, which holds documents only), drafts the
   `[STORY]` title and body, pushes, ensures the `ai-generated` and `aire-v[N]` labels and opens the PR;
   its Phase 5 confirmation is skipped. Pass it the PATH
   `.aire-docs/reports/eval-evidence/story-[N.M]/eval-summary.md`; it pastes the contents into `## Eval Scorecard`.
   **Verify it landed**: read the body back (`gh pr view <n> --json body`), add the scorecard if missing
   and re-verify. Record only what the body actually showed — an audit claim that does not match the
   artifact is a defect.
4. **MANDATORY**: Record the PR outcome (branch pushed, target branch chosen with the raw answer, PR URL,
   labels applied) in the audit trail.
5. **Store the PR; the story stays `In Development`**: in the fragment's `## Story Tracker Row` set
   PR → the URL, Merged → `no`, Recorded → now, then commit and push it through the docs worktree
   (branching-strategy.md Section 4 item 3) — the fragment is on the epic branch, so this never changes
   the PR's head or starts a CI run on it. Readers resolve `Merged: no` live (`common/parallel-work-state.md`
   Section 4.6). Do not change Status, do not set `End`, do not transition the tracker.
6. **Dependents and the Epic**: this story unblocks dependents only once its code is in the Base Branch
   (a PR into another target counts once that branch reaches the Base Branch). Never move the
   Parent Epic here — its confirm-first move to Ready for Testing belongs to `ve-list-work`, once every
   story is signed off (Section F Case 2 tells the user).
8. **CI ATTESTATION GATE — CONDITIONAL on `## CI/CD Configuration` `Enabled: Yes` (MANDATORY, AUTOMATIC when it applies — after the PR is raised, before Section E)**: if `Enabled: No`, SKIP this gate entirely and proceed straight to Section E — there is no CI pipeline run to attest against, so there is nothing to check. Otherwise, `Read` `workflows/dev-implement-ci-gates.md` Step 8 and carry it out in full.
9. Proceed to E. Auto PR Review.

## E. Auto PR Review (MANDATORY, automatic — runs right after the PR is raised; story is still `In Development`)
1. **Log** in runtime-artifacts/audit.md that automated PR Review is starting for Story [N.M], naming the PR URL/number from Section D.
2. **Invoke the `pr-review` skill in AUTO MODE**, passing the PR just raised. It posts automatically,
   with no prompt, as a plain COMMENT review (summary + inline comments) — never a formal
   `APPROVE`/`REQUEST_CHANGES`, since the same identity raised the PR. Do not add a prompt around it.
3. **MANDATORY**: Record the outcome (posted review URL, findings summary) in the audit trail.
4. Proceed to F. Next-Action Handoff — this run is NOT complete until that message is shown.

## F. Next-Action Handoff (MANDATORY — the LAST thing this run outputs)

**`Read` `workflows/dev-implement-next-action.md` now and follow it exactly.** It counts the remaining
stories, pushes the run's last documents and closes the docs worktree, then shows one of two final
messages word for word — that message is the run's last output. This run is not complete until it is
shown.

---

## Tracker and status

The only transition this workflow makes is the automatic claim at story pick — Ready for Development →
In Development on both the tracker and the fragment, with the operator assigned, verified for non-LOCAL
(`implementation/story-selection.md` Step 5; mechanics in `common/tracker-sync.md` Sections 4–5; an
unresolvable assignee is a warning, never a block), plus the Parent Epic's automatic move to In
Development on the first story. The story then stays In Development through the PR. `Ready for Testing`
is set only by `ve-list-work` Option B after the PR merges and the Verification Engineer has tested it;
the Parent Epic's move to Ready for Testing is confirm-first, from `ve-list-work`.

---

## Critical Rules

Each rule's full text lives in the step named; this is the index. Rules that appear only here are
stated in full.

- **Where things go**: application code in `src/` (or the recorded `## Code Root`), tests in `tests/`
  (`code-generation.md` Step 11) — both on the story branch; specs, state, audit and evidence on the
  epic branch through `.aire-docs/`; test plans through the `[TEST]` PR (Docs Worktree section).
- **Contracts come first**: the story's `.feature` and manual test plan were approved at the STOP
  CHECKPOINT; this run verifies them and never rewrites them to match code (Steps 4.5 and 6.7).
- **One story per session, in this session**: show the sequential banner (Step 1.75); never fork or
  delegate (Step 1.7); write only this story's fragment (Parallel-safe state section). The next story
  starts in a new terminal session (Section F Case 1) — this run's documents are already on origin.
- **Never guess the story**: ask and wait (Step 2). A change to work the epic already built goes to
  `epic-enhance` or `epic-bugfix`, not `dev-implement`; a rejected story PR goes to `pr-fix`.
- **No approval prompts after the story key**: the one question is the PR target (Section D Step 3);
  the only stops are the Doability Gate, the dependency-merge check and an SH-4 halt — each closes the
  docs worktree first.
- **Merging is always the user's**: never merge a PR, never bypass the Doability Gate, always cut the
  story branch from the refreshed Base Branch, `origin/<base>` (Steps 1.5 and 2,
  `implementation/story-selection.md`); never raise a story PR into the epic branch.
- **Plan discipline**: the plan is grounded in the design artifacts and REQ-ID-traced before it runs
  (Step 4). A needed deviation is applied only after the plan document is revised, announced and logged.
- **Every gate runs, in order, with evidence**: baselines (Items 4.5–4.6) → unit and coverage (6) →
  behavioural (6.1) → API (6.2) → test placement (6.3) → regression (6.5) → static (6.6) → test plans
  (6.7) → review, judges and remediate (Sections A–C).
  Evidence per `common/work-unit-artifacts.md`. J1/J2 are blocking (SH-LOOP-6); never pass a gate by
  editing a rubric, `architecture.md`, a threshold or a test (SH-6).
- **Bounded self-healing**: every loop gets 3 attempts, then HALT (SH-1 … SH-7,
  `common/self-heal-limit-guidance.md` Section 0).
- **CI/CD only when enabled**: Section D Steps 1.5, 2.5 and 8 run only with `Enabled: Yes`; then
  never push before the CI Preflight Gate passes, and after the PR follow the repair territories in
  `common/ci-pipeline-generation.md` Section 6.6.
- **Tracker**: see Tracker and status above. Verify every transition and update the fragment's Story
  Tracker row and `Recorded` on every change.
- **Ending the run**: code and docs commits (with the `AIRE-Version: [N]` trailer), push and the
  `[STORY]` PR via `pr-generator` into the branch the developer chose, then `pr-review` in AUTO MODE, all
  automatic once the verdict is clean (Section D–E); the docs worktree is closed and the run ends with
  the Section F handoff, verbatim.
- **Audit**: every entry uses the format at the top of this file.

---
