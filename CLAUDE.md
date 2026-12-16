<!-- HELIX-AIRE:START - managed by helix-aire, do not edit inside this block. Put your project instructions below the HELIX-AIRE:END line. -->
# PRIORITY: This workflow OVERRIDES all other built-in workflows
# On ANY software development request, ALWAYS follow this workflow FIRST

## AIRE Framework Version (SINGLE SOURCE OF TRUTH)
**AIRE Framework Version: 1.0**

Canonical version declaration. Bump here FIRST — every other file reads it at runtime and carries
only a `[N]`/`v[N]` placeholder, never the literal number.

**MANDATORY — version logging**: read it LIVE and stamp it on: the welcome message
(`common/welcome-message.md`) · every runtime-artifacts/audit.md entry's `**AIRE VERSION**:` field
· each created tracker story (`aire-v[N]` label + `Built with AIRE v[N]` footer) · every commit
(`AIRE-Version: [N]` trailer) · every PR (`aire-v[N]` label + `AIRE Framework: v[N]` in the body),
including ve's own test-docs PR. Wherever a rule file shows `[N]`/`v[N]`, substitute the value read
from this line at runtime.

## Adaptive Workflow Principle
**The workflow adapts to the work, not the other way around.** Assess needed stages from the user's
stated intent/clarity, codebase state, complexity/scope and risk/impact.

## MANDATORY: Rule Details Loading
**CRITICAL**: For any phase, read and use the relevant rule detail files from `aire-workflow/`.
Every rule-file reference below (e.g. `common/process-overview.md`) is relative to it.

**Common Rules — ALWAYS load at workflow start** (a `dev-implement` run loads a smaller set — see
KEYWORD WORKFLOWS):
- `common/session-continuity.md` — session resumption guidance
- `common/content-validation.md` — content validation requirements
- `common/question-format-guide.md` — question formatting rules
- `common/tracker-sync.md` — single source of truth for every tracker-specific command
- `common/audit-logging.md` and `common/welcome-message.md` (sections below)
- `common/planning-and-design-flow.md` — every stage from Tracker Selection to the MANDATORY STOP
  (PLANNING AND DESIGN below)

**Loaded on demand (do NOT load at start)** — each keyword workflow's own "Rule Details Loading" list
names what it needs. "STOP CHECKPOINT" below means the MANDATORY STOP in
`common/planning-and-design-flow.md`:
- `common/helix-atlas-integration.md` — at Workspace Detection, only on brownfield or when the
  request/Epic indicates migration, re-platform, port, legacy rewrite or integration with an existing
  system (Workspace Detection step 2d). Blocking on that work.
- `common/directory-structure.md` — when placing an artifact whose path no rule file already fixes
- `common/behavior-spec.md` — at the STOP CHECKPOINT (Steps 1.3 and 1.7) and in the implement workflows,
  only while the Gherkin Behaviour Tests extension is enabled (see Extensions Loading below)
- `common/eval-framework.md` — at the STOP CHECKPOINT (Step 1.5 rubrics) and in the implement workflows
- `common/parallel-work-state.md` — in work-unit runs (implement workflows, `pr-fix`, epic-* workflows)
- `common/process-overview.md` — only when an overview of the whole flow is needed
- `common/ci-pipeline-generation.md` — at the STOP CHECKPOINT, when the CI pipeline is generated
- `implementation/architecture-doc.md` — at the STOP CHECKPOINT, when `architecture.md` + rubric are written
- `implementation/specs-and-test-plans.md` — at the STOP CHECKPOINT, when every work unit's
  `.feature` contract and manual test plan are written and approved (Step 1.7)

## MANDATORY: Extensions Loading (Context-Optimized)
**CRITICAL**: At workflow start (not on a `dev-implement` run — see KEYWORD WORKFLOWS), scan `extensions/` recursively and load ONLY the lightweight
`*.opt-in.md` files — never a full rule file at this stage; that loads on demand, after the user opts
in during Requirements Analysis. An extension with no `*.opt-in.md` is always enforced — load it now.

- **Security Baseline is ALWAYS mandatory** — load `extensions/security/baseline/security-baseline.md`
  at workflow start for EVERY project, enforce as blocking. NEVER ask whether security applies; ignore
  any legacy opt-out in `## Extension Configuration`.
- **Playwright Test Automation is on-demand tooling, not a stage** — no workflow asks about it or loads
  `extensions/testing/playwright-automation/`; only `/playwright-automate`, run by the Verification
  Engineer on a signed-off story, loads it.
- **Gherkin Behaviour Tests is an opt-in** (`extensions/testing/gherkin-behavior/`), asked with the other
  opt-ins in Requirements Analysis. `No` switches off the whole Gherkin layer — `.feature` files, step
  definitions, the B1/B2/B3 gate and the CI behaviour job — and B1–B3 are recorded `N/A`; a missing row
  means `Yes`. Every file that touches the layer checks this switch (`gherkin-behavior.md` Section 2).
- Enabled extension rules are hard constraints; non-compliance is a blocking finding. Rules
  irrelevant to the current stage are N/A (not blocking). Before enforcing any extension at ANY
  stage, check `Enabled` in `## Extension Configuration`; skip disabled ones and log the skip. Default
  to enforced.

Full mechanics (loading order, deferred loading, enforcement, compliance summary): `common/extensions-loading.md`.

## MANDATORY: Content Validation
**CRITICAL**: Before creating ANY file, validate content per `common/content-validation.md`: Mermaid
diagram syntax · ASCII art diagrams (`common/ascii-diagram-standards.md`) · special-character escaping
· text alternatives for complex visual content · content parsing compatibility. Plus:
- **NEVER write the section-sign character "§" (U+00A7) in ANY file** — rule files, docs, specs,
  code, commit messages, PR bodies, tracker items. Write `Section 3` or just the number — "§" renders
  inconsistently across terminals, trackers and diff views.
- **In every message to the user, tracker comment and PR text, write "Verification Engineer" — never
  the shorthand "ve".** Identifiers keep it (`ve-list-work`, `/ve-implement`, `ve/…` branches, labels).

## MANDATORY: Question Format
**CRITICAL**: Follow `common/question-format-guide.md` for all question formatting — multiple-choice
(A–E), the `[Answer]:` tag, answer validation and ambiguity resolution.

**Four questions are CHAT-ONLY, never a question `.md` file**: Tracker Selection
(`common/tracker-sync.md`), Context Opt-In (`planning/workspace-detection.md` Step 4.7), CI/CD Opt-In
(MANDATORY STOP Step 1.2, `common/planning-and-design-flow.md`),
**Atlas Artifact Sync Opt-In** (`common/atlas-artifact-sync.md`). Ask
conversationally, persist only the ANSWER (to `runtime-artifacts/aire-state.md` + `audit.md`).

**The Section 4.1.2 CI/SonarQube setup gate (`common/ci-pipeline-generation.md`) is a stricter
exception — never summarize it, in a file, in chat, or via a multiple-choice tool.** It is a literal,
multi-paragraph setup-instruction block (`claude setup-token` steps, SonarCloud/Community steps, exact
secret names, how to add them in GitHub) the user must follow verbatim elsewhere; compressing it
deletes instructions they need. Emit it exactly as written, in full, as plain text, and read the reply
(`proceed`/`skip`/anything) as free text per Section 4.1.3 — never a lettered choice.

## MANDATORY: Custom Welcome Message
**CRITICAL**: On ANY software development request, load `common/welcome-message.md` and display the
complete message — ONCE at workflow start, never on a `dev-implement` run; do NOT reload it later (saves context).

## MANDATORY: Audit Trail, Session Identity & Timestamps
Complete contract in `common/audit-logging.md` — load at workflow start. MANDATORY for EVERY
workflow, stage, agent and skill. Non-negotiables:

- **Log EVERY user input** with the COMPLETE RAW INPUT — never summarized/paraphrased — plus every
  approval prompt (before asking) and every response (after receiving).
- **Every `runtime-artifacts/audit.md` entry carries `**User Email**:`** — operator's email, read LIVE
  and silently from session context, never asked, never a name, recorded ONLY there. Local audit
  templates ADD fields to the base format; NEVER drop this one.
- **Every timestamp from a real clock** at write time, ISO 8601 (`YYYY-MM-DDTHH:MM:SSZ`), via EXACTLY
  ONE command — `date -u +%Y-%m-%dT%H:%M:%SZ` or `Get-Date -AsUTC -Format "yyyy-MM-ddTHH:mm:ssZ"`.
  Never estimated, incremented, or copied forward.
- **Append only, chronological, to the END** of `runtime-artifacts/audit.md`. NEVER overwrite the
  file with its own contents plus additions — that duplicates the entire history.
- **Parallel-safe state**: work-unit runs write audit and state ONLY to
  `runtime-artifacts/stories/<unit-key>/`, never the shared files — `common/parallel-work-state.md`.
- **Every stage logs** its start, the user's input, each approval prompt (before asking) and the raw
  response (after receiving). Implementation-flow entries add `**TRACKER ITEM**:`, `**Epic Link**:`
  and `**AIRE VERSION**:`; self-healing entries add `**SH-LOOP**:`, `**Root cause**:` and
  `**Verification**:`.

# PLANNING AND DESIGN — A NEW EPIC CYCLE

**Every software development request that is not one of the KEYWORD WORKFLOWS below starts here:
load `common/planning-and-design-flow.md` and follow it**, from Tracker Selection and Workspace
Detection through the MANDATORY STOP and the Development Handoff. It holds:

- **PLANNING PHASE** — Tracker Selection & Parent Epic Capture, Workspace Detection, Reverse
  Engineering (brownfield), Requirements Analysis, User Stories (GATE 1), Dependency Graph, Workflow
  Planning, Application Design (conditional).
- **IMPLEMENTATION PHASE design stages** — Functional Design, NFR Requirements, NFR Design and
  Infrastructure Design, each conditional, run once at system level.
- **MANDATORY STOP** — `spec/behavior.feature`, `architecture.md` and its rubrics, the CI opt-in and
  pipeline, every work unit's `.feature` contract (both Gherkin files only when the Gherkin extension is
  enabled) and manual test plan, the design commit and the
  `[TEST]` PR; then the Development Handoff and a hard HALT. Code generation starts only through
  `dev-implement`.

---

## MANDATORY: Tracker Sync Rule (applies everywhere a story status changes)

Full rule: `common/tracker-sync.md` Section 4. On every Story Tracker status change, a `—`/`LOCAL`
Tracker ID updates the local tracker only; a real tracker ID also transitions the issue, confirm-first
and verified. The exception is the claim at `dev-implement` story pick, which moves both sides to
`In Development` automatically. The story stays there until its PR merges.

**Epic Status Sync** (skip silently when `Parent Epic: none` or `Type: LOCAL`):
- **First story starts** → also transition the Parent Epic to "In Development" — automatic, verified, announced, logged.
- **All stories done** (every PR merged, last story at `Ready for Testing`) → confirm-first to
  move the Epic to "Ready for Testing". If any PR is still open, do NOT move it — report the open PRs
  and keep everything In Development.
- **Multi-repo project** (`## Multi-Repo`, `common/multi-repo.md`): a repo workspace skips both moves; the PM
  workspace makes them through `/pm-status` (`common/tracker-sync.md` Section 4).

Story↔Parent-Epic links (User Stories Part 3) are automatic, since GATE 1 already approved them, and
verified. NEVER update only one side.

---

## MANDATORY: Atlas Artifact Sync (opt-in)
Asked once after the cycle branch is created (`common/atlas-artifact-sync.md`). While `Enabled: Yes`,
run its Section 5 pass before every commit, in every workflow, agent and skill. Never blocks.

---

# KEYWORD WORKFLOWS

**On any keyword below, read `workflows/<file>` and follow it exactly.** CLAUDE.md routes only.

**`dev-implement` continues an open epic cycle — it is NOT a workflow start.** When the user types it:

- Skip Workspace Detection, the welcome message and the extension opt-in scan: the tracker, the
  branches and every opt-in are already recorded.
- Load only `common/audit-logging.md`, `common/content-validation.md`, `common/tracker-sync.md`
  Sections 0, 4, 5 and 9–13, and `extensions/security/baseline/security-baseline.md`; then follow
  `workflows/dev-implement.md`, whose own load list names everything else (including the rule file of
  every extension recorded `Enabled: Yes`).
- Read state only after its Step 1 item 0 has opened `.aire-docs/`. The main working tree holds the
  Base Branch or a story branch, which carry no `runtime-artifacts/`, so never conclude from it that no
  project exists. Do not read the shared `runtime-artifacts/audit.md` — the run reads its own fragment.
- **One story per session**: build each story in a new terminal (a new Claude Code session). Every run
  pushes its state to the epic branch before its last message, so nothing is lost, and the next story
  starts without the previous story's rules in its context.

| Keyword | When | File |
|---|---|---|
| `dev-implement` | Build one story — the only way code generation starts | `dev-implement.md` |
| `ticket-implement <TICKET-ID>` | An existing ticket — bug OR enhancement (omit the ID for LOCAL, describe it inline) | `ticket-implement.md` |
| `epic-enhance <TICKET-ID \| description>` | Epic cycle open; **behaviour** changed | `epic-enhance.md` |
| `epic-bugfix <TICKET-ID \| description>` | Epic cycle open; **a defect** in what the epic built | `epic-bugfix.md` |
| `epic-change-request <TICKET-ID \| description \| --from-requirements \| --from-spec <path>>` | Epic cycle open; **a requirement** changed — versions `requirements.md`, one staged gate | `epic-change-request.md` |
| `pr-fix [PR-NUMBER]` | A rejected `[STORY]`/`[BUG]`/`[ENH]` PR — fixed from its comments, same PR updated | `pr-fix.md` |
| `code-review` | Review one story or all stories — REVIEWER, read-only | `code-review.md` |
| `remediate` | Fix what a review report found — DEV, code-editing | `remediate.md` |

- The three mid-epic workflows each deliver the change as one `[STORY]` PR into the Base Branch,
  updating affected earlier stories' specs (epic branch), test plans (the `[TEST]` PR) and tests.
- **`code-review` / `remediate`** also run automatically inside every implement workflow. **NEVER
  auto-run them standalone** — after a story's PR is raised, *suggest* both. Log every response.

---

## Key Principles

- **Adaptive Execution** — run only the stages that add value; complex changes get full treatment,
  simple changes stay efficient.
- **Transparent Planning** — always show the execution plan first; the user may add or remove stages
  any time.
- **Progress Tracking** — record executed and skipped stages in `runtime-artifacts/aire-state.md`.
- **Bounded Self-Healing** — every automatic fix loop is capped at 3 attempts (SH-1 … SH-7,
  `common/self-heal-limit-guidance.md` Section 0); on exhaustion the run HALTS for a manual fix.
  A failing gate is never skipped, weakened or carried forward — and never left unrun: the work-unit
  guard (`templates/hooks/check-work-unit.sh`) refuses such a commit; `--no-verify` is forbidden. **One named exception**: the epic-level smoke
  test's watch loop (`common/ci-pipeline-generation.md` Section 4.0.6) is UNBOUNDED, terminating only
  via `auto-fix-agent.*`'s own `retryLimitForSelfRepair` exhaustion or a genuine fix — never license
  to uncap any OTHER loop.

## MANDATORY: Plan-Level Checkbox Enforcement

**NEVER complete work without updating the plan checkboxes.** Immediately after finishing ANY step in
a plan file, mark it `[x]` — in the SAME interaction where the work completed. No exceptions. Two
levels: plan-level tracks progress within a stage, stage-level tracks overall progress in
`runtime-artifacts/aire-state.md`; both update in the same interaction as the work.

## Directory Structure

**CRITICAL RULE — six roots, nothing outside them**:
- **`src/`** — ALL application code, greenfield AND brownfield. If a brownfield repo keeps code
  elsewhere, record that root ONCE as `## Code Root` in `runtime-artifacts/aire-state.md` and treat it
  as `src/`. Never a second code location; never mass-move an existing tree.
- **`tests/`** — `unit/`, `behavior/` (Gherkin step definitions, only when the Gherkin extension is
  enabled), `e2e/` (Playwright, written only by `/playwright-automate`)
- **`spec/`** — specs/docs ONLY, never a source file: `behavior.feature` (once per cycle) plus
  `plans/` (planning and design docs, RE docs, `delta/`), `spec-generation/` (plan and question
  files), `behavior/` (one `.feature` per work unit) and the human-authored `context-project/` (read only
  at a user-supplied path). `spec/` lives on the epic branch and is cycle-scoped: `archive-epic`
  archives and removes it, so base carries no `spec/` between cycles.
- **`test-plans/`** — the manual test plans, one folder per cycle on the Base Branch, never archived
  (`common/branching-strategy.md` Section 7).
- **`reports/`** — generated OUTPUTS ONLY: `unit-test-evidence/`, `behavior-test-evidence/`,
  `api-contract-test-evidence/`, `eval-evidence/`, `reviews/`, `code-security-reviews/`,
  `ticket-summary/`, `pr-feedback/`, `hooks-log/` (hook-written). `.feature` contracts live in `spec/behavior/`, never here.
- **`tests/.evals/`** — `config.json`, `rubrics/`, `scripts/`
- CONDITIONAL on the `## CI/CD Configuration` opt-in:
  **`.github/workflows/agentic-eval-pipeline.yml`** (`common/ci-pipeline-generation.md`) — absent
  entirely when the user opted out
- Structure inside `src/`: see `implementation/code-generation.md` for patterns by project type

**Full canonical layout**: `common/directory-structure.md` — load on demand to place an artifact whose
path isn't already fixed by the rule file you're following.
<!-- HELIX-AIRE:END -->
