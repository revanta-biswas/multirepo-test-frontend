# Behaviour Specs & Test Plans (STOP CHECKPOINT — every work unit, before any code)

**Purpose**: author the behavioural contract (`spec/behavior/<work-unit>.feature`, on the cycle
branch) and the **manual test plan** (`test-plans/<cycle>/<TICKET-ID>-<title>/`, published to the Base
Branch — `common/branching-strategy.md` Section 7) for EVERY work unit of the cycle
while the design is still on the table — before a single line of code is generated — and put both
in front of the user for review in ONE pass, exactly like every other design-phase artifact.

**When it runs** — at the STOP CHECKPOINT, after `architecture.md` + the rubrics (and the CI pipeline,
when enabled), before the design commit, the smoke test and the Development Handoff:

| Cycle | Invoked from | Scope |
|---|---|---|
| Epic | `common/planning-and-design-flow.md` MANDATORY STOP **Step 1.7** | EVERY story in the `## Story Tracker` |
| Bug | `workflows/bug-fix.md` **Step 8.5 Item 4.5** | the single ticket (`bug-<TICKET-ID>`) |
| Enhancement | `workflows/enhancement-implement.md` **Step 8.5 Item 4.5** | the single ticket (`enhancement-<TICKET-ID>`) |

**Load this file when**: executing that step, or when an implement workflow needs the backfill rule
(Section 5) because an artifact this stage owns is missing.

**Gherkin switch** (`extensions/testing/gherkin-behavior/gherkin-behavior.md` Section 2): if `## Extension Configuration` records `Gherkin Behaviour Tests | No`, **Part A does not run**: no `.feature` file is
written for any unit, Part B runs unchanged, the coverage check counts test cases only (Section 4.1),
and the completion message and state record drop their behaviour-contract lines. A missing row means
Yes — Part A runs as written.

---

## 0. Before Part A — UI/UX Mockups (only when enabled)

If `## Extension Configuration` records `UI/UX Mockups` = Yes, run
`extensions/design/ui-ux/ui-ux-mockups.md` in full now, before writing any `.feature` file or test
plan, and continue with Part A only after that stage has returned. In `generate` and `figma` modes, that
means after the user has approved the mockups or the Figma design page. A missing row, or `No`, means
skip this section silently. Log the skip.

This order lets the behaviour specs and test plans use the screen names, labels and messages in the
approved mockups. The mockups under `spec/plans/ui-ux/` (or, in the Figma modes, `ui-ux-design.md`
with its frame links) ride the same design commit as everything else this file produces.

---

## 1. Why the contract is written here, not inside the implement workflows

The `.feature` file is the contract the code is measured against, and the manual test plan is
**what the ve executes** once the work merges. Both are derived from the acceptance criteria and the
approved design — never from the implementation. So both are knowable the moment the design stages
close, and neither has any dependency on code existing.

Writing them here buys three things the per-unit placement could not:

1. **A human reviews the contract before the code is written**, in the same 2-option pattern as every
   other design artifact — not after the fact, when changing it means re-running gates.
2. **The Verification Engineer starts from a reviewed plan.** The approved plans are pushed right
   after the design commit (Section 7), so `/ve-implement` opens an existing, approved plan to refine
   rather than authoring one from a blank page.
3. **One coherent pass over the whole cycle.** Cross-unit gaps in the acceptance criteria surface
   while every story is in view, instead of one story at a time.

**This stage is NOT ve sign-off.** The plans it writes are the ones the ve executes once each work
unit's code is on its branch; `ve-list-work` Option B remains the only sign-off path. `/ve-implement`
stays available for optional rework of a plan, on the ve's own schedule — nothing requires it.

---

## 2. Part A — the behaviour specs

**Only when the Gherkin Behaviour Tests extension is enabled** (the switch above). Disabled → skip to
Part B, and log `Part A: N/A — Gherkin Behaviour Tests disabled`.

For every work unit in scope, write its single `.feature` file per `common/behavior-spec.md`
Section 2 — that file is the authority for content, tagging and style; nothing is restated here:

| Cycle | File |
|---|---|
| Epic | `spec/behavior/story-<N.M>.feature`, one per story |
| Bug | `spec/behavior/bug-<TICKET-ID>.feature` |
| Enhancement | `spec/behavior/enhancement-<TICKET-ID>.feature` |

- One `Scenario` per acceptance criterion, minimum; every scenario tagged `@AC-<n>`; failure paths
  covered; steps stated as business behaviour with concrete, checkable values.
- **One `.feature` per work unit is still the ONLY per-unit spec file.** No per-story requirements,
  architecture, constraints or deep-dive document (`common/behavior-spec.md` Section 1).
- `spec/behavior.feature` (the cycle-level cross-unit journeys) is not written here — it is
  written earlier in the STOP CHECKPOINT and is a different artifact. Never conflate the two, and
  never copy a per-unit scenario into it.

**Inputs**: the tracker item and `spec/plans/stories.md` for acceptance criteria,
`spec/plans/requirements.md` for the `Covers` REQ-IDs, `spec/plans/architecture.md` for design
constraints, and the approved design artifacts under `spec/plans/`. When Section 0 ran, also use the
approved mockups (`spec/plans/ui-ux-design.md` and the screen files) for screen names, labels and
messages.

---

## 3. Part B — the manual test plans

**INVOKE the `ve-implement` skill in WORKFLOW MODE — never re-implement it.** Same rule as every
other skill this framework reaches for: the mechanics live in ONE place
(`agents/ve-implement-agent.md` + `implementation/test-plan.md`), so the manual and automatic paths
cannot drift.

**Epic cycle — open the test-plan worktree first** (`common/branching-strategy.md` Section 7.2 items
1–2), before the first plan is written, so every plan and every Request Changes edit lands in
`.aire-test-plans/test-plans/<cycle>/`. Bug and enhancement cycles write on the cycle branch itself.

For each work unit in scope, invoke the skill (Skill tool) with that story/ticket and
**`mode: workflow`**. Per its Mode Detection table that run:

- takes the work unit as given — its story-picker is never presented,
- **cuts no `ve/…` branch, pushes nothing, raises no PR** — the generated files stay where they
  were written and are published by this stage (Section 7),
- auto-confirms `implementation/test-plan.md` Step 2's applicability table (announced, not asked) and
  **skips its Step 6 Approve/Request-Changes checkpoint** — this stage's own approval (Section 4)
  covers the whole set instead,
- still writes the story's test-plan folder (`common/branching-strategy.md` Section 7.1) and its
  `runtime-artifacts/audit.md` entry exactly as usual, stamped
  `Mode: workflow (invoked by the STOP CHECKPOINT specs & test-plans stage) — no Verification Engineer approval, no Verification Engineer branch, no Verification Engineer PR`.

**Already present** → reuse as-is and say so; never overwrite a folder ve already produced.

Every rule of `implementation/test-plan.md` still binds — black-box derivation from acceptance
criteria, the `TC-[PLAN]-[nn]` format, the System Under Test precondition block, and the blocking
AC-coverage check. Skipping an approval never skips a check.

---

## 4. The approval — ONE gate for the whole set

Present the standardized 2-option completion message below, then WAIT. Do not invent a
3-option menu, and do not proceed on silence.

```markdown
# Behaviour Specs & Test Plans Complete

 Behaviour contracts: [N] file(s) in `spec/behavior/` — [S] scenarios across [A] acceptance criteria
 Manual test plans:   [N] folder(s) in `[Test Plan Folder]` — [T] test cases
 AC coverage: [A]/[A] acceptance criteria have at least one scenario AND at least one test case

[One line per work unit: unit — scenarios/ACs — test plans generated, plans marked N/A with reasons]

Gherkin disabled: drop the `Behaviour contracts` lines (here and under REVIEW REQUIRED), and the AC
coverage line reads `[A]/[A] acceptance criteria have at least one test case`.

> **<u>REVIEW REQUIRED:</u>**  
> Behaviour contracts: `spec/behavior/`
> Manual test plans:   `[Test Plan Folder]` (epic: in `.aire-test-plans/` until published)

> ** <u>**WHAT'S NEXT?**</u>**
>
> **You may:**
>
> **Request Changes** - Ask for modifications to any scenario, test case, or coverage gap  
> **Continue to Next Stage** - Approve and proceed to the Development Handoff

---
```

- **Request Changes** → apply the change to the named `.feature` file(s) and/or test-plan file(s),
  re-run the coverage check below, re-present this message, and return to this gate. Repeat until the
  user approves.
- **Continue to Next Stage** → record the approval and proceed with the STOP CHECKPOINT.
- Log the prompt before presenting it and the user's complete raw response after receiving it,
  per `common/audit-logging.md`.

### 4.1 Blocking coverage check — runs BEFORE the message is presented

Silent, automatic, and blocking — no user prompt:

1. **Every acceptance criterion of every in-scope work unit has ≥1 `@AC-<n>`-tagged scenario.** A
   missing scenario is a gap: write it, then re-check.
2. **Every acceptance criterion has ≥1 manual test case tracing to it** (`implementation/test-plan.md`
   Step 5's coverage table). A gap is fixed by extending the plan, then re-checking.
3. **Every work unit in scope has a `.feature` file** and a test-plan folder, or an
   explicitly recorded reason it does not (`common/behavior-spec.md`'s `N/A` rule for a unit with no
   externally observable behaviour — a unit with acceptance criteria is never `N/A`).

Do not present the Section 4 message until all three hold. With Gherkin disabled, checks 1 and 3 apply
to test cases and test-plan folders only — no `.feature` file is expected for any unit.

---

## 5. Downstream contract — the implement workflows VERIFY, they do not author

`dev-implement`, `bug-fix-implement` and `enhancement-implement` read these artifacts; they no
longer create them on the happy path.

**At the point each workflow used to write the spec** (`dev-implement` Step 4.5,
`bug-fix-implement` Step 4.5, `enhancement-implement` Step 11.5) and at its test-plans step
(`dev-implement` Step 6.7 part 1, `bug-fix-implement` Step 7.7 part 1,
`enhancement-implement` Step 14.7 part 1), the workflow instead:

1. **Verifies the artifact exists** for this work unit, and announces it —
   `Behaviour contract: spec/behavior/<key>.feature ([n] scenarios, [n] ACs) — written and approved at the STOP CHECKPOINT.`
   On an epic cycle the contract is read through `.aire-docs/` (`common/branching-strategy.md`
   Section 4) and the test plan per Section 7.3 of that file.
2. **Reads it as the contract** and implements against it. Never rewrite it to match the code. A
   scenario changes only when the AC or requirement it encodes genuinely changed — and then the AC,
   `requirements.md` and the tracker item are amended together and the reconciliation is logged
   (`common/behavior-spec.md` Section 6.3, SH-6).
3. **BACKFILL — only when the artifact is genuinely absent** (a project that predates this stage, a
   work unit added after the STOP CHECKPOINT, or an interrupted run): create it now, following
   Section 2 / Section 3 of this file — on an epic cycle the `.feature` in `.aire-docs/`, and the plan
   inside the test-plan worktree, published with `common/branching-strategy.md` Section 7.2 — announce
   the backfill explicitly, log it in
   `runtime-artifacts/audit.md` with the reason, and continue. A backfilled artifact gets no
   approval gate inside the implement workflow — those workflows have no approval gates, and adding
   one here would reintroduce a gate the framework deliberately removed.

**A missing artifact is never a reason to halt a work unit**, and never a reason to skip its gate:
the behavioural gate (B1) and the ve's test plan both still apply, backfilled or not.

**Gherkin disabled** (the switch above): there is no `.feature` contract to verify or backfill — never
create one. Item 1 announces `Behaviour contract: N/A — Gherkin Behaviour Tests disabled`, and the
unit's B1/B2/B3 are recorded `N/A` with the canonical reason. The test-plan half of this section applies
unchanged.

---

## 6. Tier activation — what this stage changes about B2/B3

**Before this stage existed, `spec/behavior/` only ever contained feature files for units that were
already built**, so "every OTHER feature file" (B2) was, by construction, a set of scenarios that had
passing step definitions behind them. Authoring every unit's contract up front breaks that
assumption: while story 1.1 is built, `spec/behavior/` (on the epic branch, read through `.aire-docs/`)
also holds 1.2 … 1.N, whose code does not exist yet.

Started is not enough either: a story branch is cut from the Base Branch, so another unit's code is on
it only once that unit's PR has merged and the merge is in `HEAD`. **So a feature file is only ACTIVE
for B2/B3 once its work unit's code is on the branch under test**, resolved by
`tests/.evals/behavior/run.sh` (full rule: `common/behavior-spec.md` Section 6.0) from the `## Story
Tracker` section of `runtime-artifacts/aire-state.md` plus the `## Story Tracker Row` section of every
`runtime-artifacts/stories/*/state.md` fragment (`common/parallel-work-state.md` Section 4) — never
any other table in those files — and from the on-branch proof (the unit's `ci-manifest.d` fragment in
the working tree, or `AIRE_MERGED_UNITS`, resolved live by the workflow):

| State of that unit | In B2/B3? |
|---|---|
| `Ready for Development` (not started) | **No** — excluded, and named in the run's output |
| Started, code not on this branch (PR open, not raised, or merged after the branch was cut) | **No** — excluded and named; B3 refuses to run until it is |
| Started, code on this branch | Yes |
| No row in the shared table or any fragment, or no state file at all | Yes (conservative — preserves legacy behaviour) |

- **B1 is unaffected** — it runs THIS unit's own contract, named by `AIRE_STORY_KEY`, which is always
  active (and therefore in B3), and never part of B2.
- **An empty active set is an earned `N/A`** (exit 3), not a failure: correct for the first story of a
  cycle, and for any story built while every other started unit's PR is still open.
- **A branch that is not a work unit** — a `ci/**` infrastructure branch (the epic pre-handoff smoke
  PR), a `ve/**` test-docs branch or a `test-plans/**` branch — has no contract of its own, so every
  tier is `N/A` there.
  This is what keeps the zero-diff smoke test honest now that feature files exist before any story:
  `common/ci-pipeline-generation.md` Section 4.0.6 already states the smoke test does not validate
  the behaviour tiers.

The rule lives in `run.sh` once, so the developer's local gate and CI resolve the identical
tier membership — never duplicated in YAML, and never re-derived by a workflow.

---

## 7. Where the artifacts go, and when they are committed

- **Behaviour contracts (Part A)** are documents: written on the cycle branch and committed with the
  rest of the STOP CHECKPOINT artifacts in the design commit — `common/planning-and-design-flow.md` MANDATORY STOP Step 3,
  `bug-fix.md` Step 9 Item 1, `enhancement-implement.md`'s ve Handoff Break Item 1. On an epic cycle
  they stay on the epic branch and never reach the Base Branch.
- **Test plans (Part B)** live in the cycle's Test Plan Folder (`common/branching-strategy.md`
  Section 7), never on the epic branch:
  - **Epic cycle** — after the design commit, publish the whole set from the test-plan worktree with
    Section 7.2 items 4–6: one `[TEST]` PR into the Base Branch carrying only `test-plans/<cycle>/`.
    The Verification Engineer reads the plans from that PR's branch until it merges (Section 7.3).
  - **Bug or enhancement cycle** — committed on the cycle branch in the design commit, reaching the
    Base Branch with the `[BUG]`/`[ENH]` PR (Section 7.4).

Those pushes are what unblock the Verification Engineer (`common/directory-structure.md` — Artifact
Ownership).

```text
spec/                             # cycle branch (epic: the epic branch)
├── behavior.feature              # cycle-level cross-unit journeys — written EARLIER in the checkpoint
└── behavior/                     # THIS stage, Part A — one file per work unit
    ├── story-1.1.feature
    └── story-1.2.feature
test-plans/                       # epic: the [TEST] PR into the Base Branch; bug/enh: the cycle branch
└── PROJ-50-payment-portal/       # THIS stage, Part B — the cycle's Test Plan Folder
    └── PROJ-101-user-can-reset-password/
        ├── test-plan-summary.md
        └── <plan>-test-steps.md
```

---

## 8. State and audit

Record in `runtime-artifacts/aire-state.md`:

```markdown
## Behaviour Specs & Test Plans
- **Work units covered**: [N]
- **Behaviour contracts**: spec/behavior/ — [N] file(s), [S] scenarios (Gherkin disabled: `N/A — Gherkin Behaviour Tests disabled`)
- **Manual test plans**: [Test Plan Folder] — [N] folder(s), [T] test cases
- **Test Plan PR**: [URL] (epic cycle; bug/enh: rides the [BUG]/[ENH] PR)
- **AC coverage**: [A]/[A] (scenarios) · [A]/[A] (test cases)
- **Approved**: [ISO 8601 timestamp]
```

Log in `runtime-artifacts/audit.md`, per `common/audit-logging.md`: the stage entry, every
`ve-implement` WORKFLOW MODE invocation, the coverage-check outcome, the approval prompt (before
presenting) and the user's complete raw response (after receiving).

---

## Critical Rules

- **Every work unit gets BOTH artifacts, before any code** — the `.feature` contract and the manual
  test plan. A unit with acceptance criteria is never `N/A` for either. **Exception**: with the Gherkin
  Behaviour Tests extension disabled, no unit gets a `.feature` contract; the test plan is still mandatory.
- **UI/UX Mockups run first when enabled** (Section 0). Part A never starts while generated mockups
  are still awaiting approval.
- **ONE approval for the whole set**, in the standardized 2-option format. Never a 3-option menu,
  never per-unit approvals, never silent completion.
- **Part B INVOKES the `ve-implement` skill in WORKFLOW MODE** — never re-implemented inline, and
  never presented afterwards as ve sign-off.
- **The implement workflows VERIFY these artifacts; they never regenerate them** and never rewrite a
  scenario to match code that was written later. Backfill only a genuinely absent artifact, announced
  and logged.
- **A feature file is ACTIVE for B2/B3 only once its unit's code is on the branch under test**
  (Section 6). An empty
  active set, a `ci/**` branch and a `ve/**` branch are all earned `N/A`, never a failure.
- **The `.feature` files are committed on the cycle branch with the design artifacts; the test plans
  go to the Base Branch, never the epic branch** — an epic cycle's `[TEST]` PR, raised right after the
  design commit, or a bug/enhancement cycle's own `[BUG]`/`[ENH]` PR (`common/branching-strategy.md`
  Section 7). The Verification Engineer cannot start until that push lands on origin.
