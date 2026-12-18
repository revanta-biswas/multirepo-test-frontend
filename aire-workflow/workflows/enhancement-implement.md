# WORKFLOW: `enhancement-implement <TICKET-ID>` (Enhancement — Analysis + Implementation in ONE flow)

## READ FIRST — THE NON-NEGOTIABLES OF EVERY `enhancement-implement` RUN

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
3. **The pre-commit guard is installed and never bypassed.** At the start of Phase B, on the enhancement branch (unit key `enhancement-<TICKET-ID>`), run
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
6. **The run ends with its exact end message.** A successful run's final output is the Step 19 handoff block,
   verbatim, every placeholder substituted, and nothing else in that message — no free-form summary
   before it, no gap list, no suggestions after it. Progress lines earlier in the run are fine; the last
   message is the block. A halted run ends with the Self-Heal Limit message instead, also verbatim.

---

## MANDATORY: Rule Details Loading

May be invoked standalone in a fresh session. Resolve `aire-workflow/` and load:
- `common/session-continuity.md`, `common/content-validation.md`; `common/question-format-guide.md` in
  Phase A (its clarifying questions); `common/process-overview.md` only when the user asks for an
  overview of the whole flow (`CLAUDE.md` "Loaded on demand")
- `common/parallel-work-state.md` (this ticket's state fragment); `common/behavior-spec.md` at Step 8.5,
  or at once when a run resumes in Phase B — only when the Gherkin Behaviour Tests extension is enabled
  (**Gherkin switch**: `## Extension Configuration` row `Gherkin Behaviour Tests | No` → never load it,
  and Steps 8.5, 11.5 and 13.2 take their disabled branch; a missing row means Yes); `common/directory-structure.md` at Step 8.5 (Artifact
  Ownership), otherwise only to place an artifact whose path no step here or in `code-generation.md`
  fixes — `code-generation.md` carries the code-root and test-placement rules and its Test Placement
  gate (Step 11a.6) enforces them, as in `dev-implement`
- `common/work-unit-artifacts.md` — the complete evidence set this run must leave behind (paths, the `evidence-manifest.md` format, the N/A-means-no-folder rule, keyed security-review names) and the Artifact Completeness Check before the commit
- From `common/self-heal-limit-guidance.md`: its opening section, Section 0 (the retry policy SH-1 … SH-7)
  and Section 6 (Rules). Sections 1, 2, 3 and 5 are read when a halt happens (Self-Healing Retry Policy
  below); Section 4 (the resume protocol) when Phase B resumes a halted ticket.
- `common/branching-strategy.md` — Section 6 (Bug and Enhancement Branch Model, `enhancement/` prefix) and Section 7.4 (the ticket's test plan)
- Phase A only, with `workflows/enhancement-implement-analysis.md`: `planning/workspace-detection.md`,
  `planning/reverse-engineering.md` (if RE runs), `planning/requirements-analysis.md`,
  `planning/workflow-planning.md` — never in a run that is only in Phase B
- **Read at the step that needs them, never at the start** (PHASES below): the phase files
  `workflows/enhancement-implement-analysis.md` and `workflows/enhancement-implement-build.md`; from the
  build file, `workflows/enhancement-implement-api-gate.md` (Step 13.5, API changes only),
  `workflows/enhancement-implement-ci-gates.md` (Steps 15.5, 16 item 1.5 and 17.5, `## CI/CD
  Configuration` `Enabled: Yes` only) and `workflows/enhancement-implement-archive-handoff.md` (Step 19,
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
- `implementation/code-generation.md` (planning/generation/coverage mechanics — story selection and story-branch steps do NOT apply here). Follow the Guardrail defined there (Generation Phase Rules) for any generated code.
- **Do NOT pre-load** `implementation/test-plan.md` — Step 14.7 reaches it by invoking the `ve-implement` skill in WORKFLOW MODE, and the skill loads its own rule files.
- `workflows/code-review.md` (auto-run after the implementation) and `workflows/remediate.md` (on the Remediate path)
- `common/eval-framework.md` — the Static Eval Gate D1–D7 (baseline at Step 10, gate at Step 14.5), the J1/J2 judge scores (Step 15a), and rubric derivation at Step 8.5. Evidence key for this flow: `enhancement-[TICKET-ID]`

**Loaded on demand (not at start):** `common/behavior-spec.md`, `implementation/architecture-doc.md`,
`common/ci-pipeline-generation.md` and `common/directory-structure.md` — loaded together at Step 8.5
(the STOP CHECKPOINT), exactly like the epic flow loads them at its own STOP CHECKPOINT.

**GUARDRAIL — `code-review` and `remediate` are WORKFLOW RULE FILES, NOT Claude skills.** Whenever this workflow "runs Code Review" or "runs Remediate", you MUST follow `workflows/code-review.md` / `workflows/remediate.md` (which pull their detailed steps from `implementation/code-review.md` / `implementation/remediate.md`) as instructions. `Read` them at the first review pass and at the first remediation round of this run; later passes and rounds of the same run reuse that copy. If the conversation has been compacted since they were read, `Read` them again before the next pass or round. There is NO Claude skill named `code-review` or `remediate` — NEVER invoke one via the Skill tool.

**The converse guardrail — these ARE real Claude skills, INVOKED via the Skill tool, never re-implemented inline**: `ve-implement` (Step 14.7, in WORKFLOW MODE with the ticket passed in), `pr-generator` (Step 16, workflow mode), and `pr-review` (Step 18, AUTO MODE).
- Extensions per CLAUDE.md's Extensions Loading rules (Security Baseline is ALWAYS mandatory)

Skills used **as-is — NEVER edit them**: `pr-generator` (pass the Base Branch as the proposed target — it asks which branch the PR goes into; PR type `[ENH]`), `pr-review` (AUTO MODE after the PR), and `archive-epic` in cycle mode (NEVER auto-invoked by this workflow — the operator runs it manually after all Verification Engineer work has landed on the enhancement branch; archives under `aire-archives/enhancements/`; see Step 19).

Display the welcome message (`common/welcome-message.md`) once at start. All CLAUDE.md audit-logging rules apply: log EVERY user input verbatim in `runtime-artifacts/audit.md` (append-only, ISO 8601 timestamps).

## MANDATORY: Audit Entry Format — TRACKER ITEM on EVERY entry

Every runtime-artifacts/audit.md entry in this workflow carries the `**User Email**:` field (current session email, read live), the `**TRACKER ITEM**:` field (the enhancement ticket as a clickable link for JIRA/ADO/GITHUB, or the local ID for LOCAL), and — from Phase B onward — the `**AIRE VERSION**:` field (read at runtime from the "AIRE Framework Version" line in `CLAUDE.md` — never hardcoded), exactly as `dev-implement` does.

## THIS WORKFLOW IS FULLY AUTOMATIC — IT HAS NO APPROVAL GATES

**The Implementation Checkpoint ("Ready to implement now? yes / no", between Phase A and Phase B) is
the ONLY user decision in Phase B; the one question after it is which branch the `[ENH]` PR goes into
(Step 16).** Everything after that `yes` — the implementation plan, the code,
the unit-test/coverage gate, the regression gates, the automated Code Review, **the remediation of any
findings it reports, the commit, the push, the `[ENH]` PR and the PR review — runs without a
single approval prompt**.

- There is NO GATE 2 (implementation-plan approval). The plan is built, announced and executed.
- There is NO GATE 3 (review decision). A review with findings is remediated automatically,
  then re-reviewed, looping until the verdict is clean — never an Approve/Remediate question.
- There is NO GATE 1 either — that was the epic flow's story-set approval, which no longer
  exists anywhere in the framework.
- The Implementation Checkpoint remains — it is deliberately unnumbered flow control (it also
  marks the ve handoff), not a numbered approval gate.
- **Never write the word "GATE" into an audit heading from this workflow.** Plan and review
  outcomes are logged as auto-approved decisions under plain headings.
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
| **SH-LOOP-1** | Unit Test & Coverage | Step 13 | All unit tests green **and** coverage on new/changed code ≥ 90% |
| **SH-LOOP-7** | Behavioural B1 + B2 (Gherkin; enabled only) | Step 13.2 | The enhancement's scenarios pass with every AC tag executed, AND the entire existing behaviour suite stays green |
| **SH-LOOP-8** | Behavioural B3 (epic scope; Gherkin enabled only) | Step 13.2 | The full suite + the ticket's end-to-end journey pass |
| **SH-LOOP-2** | API & Contract Testing | Step 13.5 | Every applicable checklist item passes on every touched endpoint |
| **SH-LOOP-3** | Full Regression | Step 14 | Zero NEW failures versus the Step 10 baseline |
| **SH-LOOP-4** | Static Eval D1–D7 | Step 14.5 | Zero NEW findings above the `tests/.evals/config.json` thresholds on changed files |
| **SH-LOOP-6** | Judge Gates J1 + J2 | Step 15a Item 2.5 | `J1 ≥ llmJudgeArchitectureScoreMin` **and** `J2 ≥ llmJudgeSecurityScoreMin` (`N/A` passes) |
| **SH-LOOP-5** | Auto-Remediate (code review + security findings) | Step 15c | Review verdict clean — zero Blocker and zero High |
| **SH-LOOP-9** | CI Preflight (provisioning + manifest executability) — **N/A when `## CI/CD Configuration` `Enabled: No`** | Step 16 Item 1.5 | Every CI entrypoint runs in a clean room with zero missing tools, zero undeclared dependencies, zero Manifest defects, and no gate `N/A`/qualified pass on a root this change touched |
| **SH-LOOP-10** | CI Attestation (post-PR provisioning agreement) — **N/A when `## CI/CD Configuration` `Enabled: No`** | Step 17.5 | CI's `gates` block agrees with this enhancement's own local gate results on every root the diff touched — no gate the diff touched is absent, `N/A`, or provisioning-errored in CI when it passed locally |
| **SH-LOOP-16** | Artifact Completeness | Step 15.4 | Every evidence file `common/work-unit-artifacts.md` Section 1 requires for this unit exists, has its set format, agrees with `eval.json` / `eval-summary.md`, and no folder exists for an `N/A` gate |

**SH-1 … SH-7** — the retry policy in `common/self-heal-limit-guidance.md` Section 0 binds every loop in
the table above, and at SH-4 the run emits that file's Section 2 message verbatim. Values for this
workflow: work unit = this ticket (`enhancement-<TICKET-ID>`); branch = its enhancement branch; audit heading label = `Enhancement [TICKET-ID]`;
resume keyword = `ticket-implement <TICKET-ID>`. **Before emitting any halt message** — the Self-Heal
Limit message, a Retry-Limit Report, or the tool-installation message — `Read` Sections 1, 2 and 3 of
that file (and Section 5 for a tool that cannot be installed) if this run has not read them since its
last compaction, and fill the message from them.

---

# PHASES — EACH IN ITS OWN FILE; READ THE ONE THIS RUN IS IN

Decide from the recorded state, in this order, and never load both phases at the start:

1. **Phase B has started** — `runtime-artifacts/stories/enhancement-<TICKET-ID>/state.md` exists (it is
   written by the Step 9 claim): `Read` `workflows/enhancement-implement-build.md` and continue there; it
   handles a `HALTED —` record itself.
2. **The analysis is complete** — `runtime-artifacts/aire-state.md` records `Analysis complete — awaiting
   implementation approval`: go to the Implementation Checkpoint below and present its message again.
3. **Otherwise** — a new ticket, or an analysis resumed from its recorded stage: `Read`
   `workflows/enhancement-implement-analysis.md` (Phase A, Steps 1–8.5) and carry it out; it ends at the
   handoff break below.

On **yes** at the Implementation Checkpoint, `Read` `workflows/enhancement-implement-build.md` (Phase B,
Steps 9–19) and continue in the same run. Phase A's planning rule files are not needed in Phase B.

---

# ve HANDOFF BREAK → Implementation Checkpoint (ask, don't stop)

After the design stages complete (or are all skipped), mark in `runtime-artifacts/aire-state.md`: `Analysis complete — awaiting implementation approval`, log in runtime-artifacts/audit.md.

**This is a deliberate BREAK in the flow.** The analysis + design artifacts are everything the ve needs, and the ve must not have to wait for the code. So before Phase B:

1. **Commit + push the analysis, design and STOP CHECKPOINT artifacts on the enhancement branch (automatic — this is what unblocks the Verification Engineer)**: stage `spec/**` (enhancement-brief, requirements, impact analysis, the single story, `architecture.md`, `behavior.feature`, Item 4.5's `spec/behavior/enhancement-<TICKET-ID>.feature`), `spec/plans/**`, Item 4.5's Test Plan Folder `test-plans/<TICKET-ID>-<title>/`, `tests/.evals/**` (rubrics, config, scripts, `behavior/`), PLUS `.github/workflows/agentic-eval-pipeline.yml` and `sonar-project.properties` only when `## CI Setup Status` is `exists` or `missing` (opted in) — never when `declined`, since neither file exists — the updated `runtime-artifacts/aire-state.md` and `runtime-artifacts/audit.md`; commit on the enhancement branch with an `AIRE-Version: [N]` trailer (`[N]` read live from `CLAUDE.md`); push to origin. Announce the commit hash + pushed branch and log both in audit.md. If the push fails, say so explicitly and tell the user to push manually — the Verification Engineer cannot start until this branch is on origin. Still no `[ENH]` PR here. This step ALWAYS runs, regardless of `## CI Setup Status` — it is what unblocks the Verification Engineer and is unrelated to whether CI infrastructure already exists.
2. **Pre-handoff smoke test — CONDITIONAL on `## CI Setup Status` (recorded by `ticket-implement` Step 1.5 / `common/ci-setup-detection.md`)**:
   - **IF `## CI Setup Status` = "missing"** (automatic; HARD HALT on exhaustion): per `common/ci-pipeline-generation.md` Section 4.0.6, run `tests/.evals/scripts/smoke-test-epic.{sh,ps1}` against the enhancement branch + `[TICKET-ID]` just pushed (the script takes any integration branch and ticket ID — "epic" is just its filename). This proves the environment is viable (installs cleanly, the existing test suite runs, self-repair itself works) via a zero-diff scratch PR — it is NOT proof this enhancement's own gates are correct, only that the environment they run in is. On a pass, the scratch PR merges and deletes automatically, logged in audit.md. On exhaustion, the scratch PR is left open and the break message below does NOT get presented until the user resolves it — report with the standard Retry-Limit Report format. This runs exactly once per enhancement cycle, here — never again for this ticket.
   - **IF `## CI Setup Status` = "exists"** (established AIRE project — CI infrastructure, including `smoke-test-epic.*` itself, was already validated in a prior cycle): SKIP this smoke test entirely — do not run it, do not ask about it. Announce: "CI infrastructure already exists — skipping the pre-handoff smoke test." Log the skip (with the CI Setup Status detection timestamp/files it was based on) in audit.md, and proceed straight to the break message. Skipping the smoke test does NOT skip or shortcut anything else in Step 8.5 or this section — `architecture.md`, `behavior.feature`, the rubrics, and this step's own commit/push (Item 1) still happen exactly as written.
   - **IF `## CI Setup Status` = "declined"** (user opted out at the Step 1.5 question): SKIP this smoke test entirely — there is no pipeline to validate. Announce: "No CI/CD pipeline for this cycle (declined) — skipping the pre-handoff smoke test." Log the skip in audit.md and proceed straight to the break message. `architecture.md`, `behavior.feature`, the rubrics, and Item 1's commit/push still happen exactly as written.
3. Present the break message below and block on its yes/no.

```markdown
# Enhancement Analysis Done — Design Artifacts Pushed

**Ticket**: [TICKET-ID] — [title]
 **Impact**: [N] files identified in spec/plans/impact-analysis.md
Design stages: [list which ran vs were skipped]
 Behaviour spec + manual test plan: `spec/behavior/enhancement-[TICKET-ID].feature` and `test-plans/[TICKET-ID]-[title]/`,
   approved at this checkpoint, so the contract and the test plan exist before a line of the code does.
Branch: enhancement/[TICKET-ID]-[title] (cut from [base branch]) — analysis + design **committed and pushed** ([commit hash])

> **<u>Verification Engineer — the manual test plan is already on the enhancement branch.</u>**
> `test-plans/[TICKET-ID]-[title]/` was generated and approved at this checkpoint; it reaches
> [base branch] with the `[ENH]` PR. Once the enhancement code is generated and on the enhancement
> branch, verify it by executing this test plan, then use `ve-list-work` to approve or reject the
> ticket. A refresh of the plan goes through a `ve/…` PR into the enhancement branch.

> **<u>**DEV — continue with the implementation plan and code generation**</u>**
> **Ready to implement now? (yes / no)**
> **yes** → everything below runs automatically; the only question left is which branch the `[ENH]`
> PR goes into: baseline regression → implementation plan (announced) → code + unit
> tests (the `unitTestCoverageMin` threshold) → FULL regression → auto code review, with any findings
> auto-remediated and re-reviewed until clean (max 3 rounds) → `[ENH]` PR (target asked,
> [base branch] recommended) → auto PR review → then STOP (the cycle archive is MANUAL — you run
> `archive-epic` after the Verification Engineer has signed the enhancement off on the enhancement branch).
> **no**→ I halt here; the state is saved. Resume any time with `ticket-implement [TICKET-ID]`
> (or `enhancement-implement [TICKET-ID]`) and it picks up at this gate.

Use the keywords EXACTLY as shown — do not describe what you want in your own words. Any other
   phrasing is not a framework trigger and the workflow will not advance.
```

**Block until the user answers.** On no, halt here (state is saved — re-invoking `enhancement-implement <TICKET-ID>` or `ticket-implement <TICKET-ID>` resumes at this gate). On yes, log the response verbatim and continue to Phase B: `Read` `workflows/enhancement-implement-build.md` and follow it from Step 9. Substitute every placeholder (`[TICKET-ID]`, `[base branch]`, `[commit hash]`) with real values — never ship a placeholder to the user.

---

## Critical Rules

Each rule's full text lives in the step named; this is the index. Rules that appear only here are
stated in full.

- **Shape of the cycle**: one branch (`enhancement/...`), created first, before requirements; one
  story; no dependency graph; no new tracker issues (except LOCAL's locally minted ID, never pushed);
  no epic branch; no docs worktree; no Parent-Epic sync.
- **One PR**: no PR at requirements approval. The single `[ENH]` PR is raised at Step 16, after a clean
  review, via `pr-generator` only, into the branch the developer picks (the Base Branch is proposed).
  The ticket's test plan lives in the Test Plan Folder `test-plans/<TICKET-ID>-<title>/` and rides this
  PR — no `[TEST]` PR, and `archive-epic` never removes it.
- **The one approval**: the Implementation Checkpoint is a yes/no question asked after the Verification
  Engineer handoff break; the only other question is the `[ENH]` PR's target branch (Step 16). Never continue into Phase B without an explicit "yes"; on "no", halt with
  state saved. The handoff break always commits and pushes the design artifacts first.
- **No approval prompts in Phase B**: the plan is announced and executed and the review verdict routes
  the run. The only halt is SH-4.
- **Plan discipline**: the plan is grounded in the design artifacts; a mid-coding deviation is applied
  only after the plan document is revised, announced and logged.
- **Every gate runs, in order, with evidence**: baselines (Step 10) → unit and coverage (13) →
  behavioural (13.2) → API (13.5) → regression (14) → static (14.5) → test plans (14.7)
  → review, judges and remediate (15a–15c). J1/J2 are blocking
  (SH-LOOP-6).
- **Bounded self-healing**: every loop gets 3 attempts, then HALT (SH-1 … SH-7,
  `common/self-heal-limit-guidance.md` Section 0).
- **Tracker**: claim and assign at Step 9. The ticket stays `In Development` after the PR; only
  `ve-list-work` moves it to Ready for Testing. Test-plan sign-off belongs to the Verification
  Engineer alone.
- **A rejected `[ENH]` PR** is fixed with `pr-fix`, never by re-running this workflow.
- **After the PR**: `pr-review` in AUTO MODE, then STOP. Never invoke `archive-epic`; emit the
  Step 19 handoff verbatim, which carries the archive-before-merge, stitch-after-merge order.
- **Audit and extensions**: the audit fields defined at the top of this file; the Security Baseline
  always applies, other extensions per their recorded opt-ins.
