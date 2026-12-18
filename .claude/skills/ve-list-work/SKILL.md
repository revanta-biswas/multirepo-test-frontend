---
name: ve-list-work
description: >
  Verification Engineer sign-off on the cycle branch: A) list merged stories awaiting test, B)
  approve (to Ready for Testing, tracker synced) or reject, C) amend a story's test plan. Works
  with Jira/ADO/GitHub/Local.
when_to_use: >
  Trigger when the user says: "ve-list-work", "Verification Engineer list work",
  "ve-signoff", "Verification Engineer sign off", "Verification Engineer signoff", "which stories are merged",
  "which stories can I test", "what has dev merged into the epic branch",
  "what has dev merged into the bug branch", "show me merged stories to test",
  "move tested stories to ready for testing", "story is tested move it to ready for testing",
  "Verification Engineer done testing story 1.2", "mark story ready for testing",
  "sign off this bug", "sign off this enhancement", "ticket is tested",
  "Verification Engineer approved", "Verification Engineer rejected", "approve the story", "reject the story",
  "found a bug in a merged story", "disapprove this story",
  "change the test plan for this story", "add a test case to the Verification Engineer test plan",
  "update the test plan for story 1.2".
allowed-tools: Read Grep Glob Edit Write Bash
---

# ve List Work — ve Sign-off of Merged Work

**This skill performs exactly ONE tracker transition**: `In Development` → `Ready for Testing`.
There is no other transition to pick — never ask the user which transition they want, and never
offer "Ready for Testing → In Testing", "In Testing → Ready to Deploy", or
"In Testing → Ready for Development". Those do not exist in this skill. Dispatches per `## Tracker` → `Type` (JIRA/ADO/GITHUB/LOCAL), per `common/tracker-sync.md` Section 4.

**Who runs this**: the Verification Engineer, after the developers' PRs have merged and the work has
been tested.

**Where it runs — start it on any branch, usually the Base Branch.** It finds the cycle on origin and
never switches the branch the working tree holds, except for a bug/enhancement write
(`common/branching-strategy.md` Section 4 item 5). `<cycle-branch>` below is the cycle's own branch,
which holds its state:

| Cycle | `Workflow Type` | `<cycle-branch>` (state read from `origin/<cycle-branch>`) | Where the code and test plans land | Writes | What gets signed off |
|-------|-----------------|---------------------------|----------------------------------|--------|----------------------|
| **Epic** | `epic`, or field absent | the **Epic Branch** (e.g. `epic/PROJ-50-checkout`) | each story's `[STORY]` PR into the Base Branch (or the target the developer chose); the plans through the cycle's `[TEST]` PR | Option B through `.aire-docs/`, opened for the write and closed after; Option C through the `[TEST]` PR | the epic's stories, one or many |
| **Bug** | `bug` | the **Bug Branch** (e.g. `bug/PROJ-123-login-timeout`) | the fix commits + the Verification Engineer's `ve/PROJ-123-…` test-plan PR, on the bug branch | Options B and C on the bug branch, checked out confirm-first | the single bug ticket |
| **Enhancement** | `enhancement` | the **Enhancement Branch** (e.g. `enhancement/PROJ-456-csv-export`) | the enhancement commits + the Verification Engineer's `ve/PROJ-456-…` test-plan PR, on that branch | as bug | the single enhancement ticket |

**This skill never writes the Base Branch** — an epic Option C change reaches it only through the
`[TEST]` PR. All three options run BEFORE `archive-epic` and, on bug/enhancement cycles, BEFORE the
cycle's PR merges into base. Once the cycle is archived, `ve-list-work` has no role.

Why (bug/enhancement cycles changed to this): running sign-off post-merge on the base branch was
broken — by then `archive-epic`'s workspace reset had already deleted `runtime-artifacts/aire-state.md`,
so Option B had no Story Tracker to promote, and Option C's test-plan amendments landed after the
one-shot archive had already been taken (so they were never captured). Signing off on the cycle
branch fixes both: the tracker still exists, and every ve change is on the branch in time for the
archive and for the cycle PR that carries it to base.

**Note on the `[BUG]`/`[ENH]` PR**: on bug/enhancement cycles that PR is raised but NOT yet merged
when this skill runs — do NOT require it to be merged. What must be merged/present on the cycle branch
is the development work itself (the fix/enhancement commits) and the Verification Engineer's test-plan PR. This
mirrors epic cycles, where sign-off happens before `archive-epic` raises the `[EPIC]` PR.

Wherever epic and bug/enhancement differ, the difference is called out explicitly. "Story" below means
*story* on epic cycles and *ticket* on bug/enhancement cycles — the tracker row and the logic are the same.

**Once the cycle is found, the Verification Engineer picks ONE of three actions (Step 2) — this is
the only menu in this skill:**

```markdown
A) List merged stories with status in-development 
B) Approve / Reject a story after testing (Verification Engineer sign-off)
C) Request changes to a story's test plan (generated by /ve-implement)
```

**What this skill does**, in order:
1. Finds the cycle on origin (the epic / bug / enhancement branch that still holds state) and reads it there (Step 1).
2. Asks the ve to choose one of the three actions above (Step 2).
3. **Option A**: prints ONE table — the stories whose dev PR has MERGED and that are still
   In Development (live tracker status), i.e. the ones waiting on the ve. Read-only: no second
   table, no approve/reject prompt, no closing gate.
4. **Option B**: prints the same table, then **asks one question**: for each merged item, whether
   the ve approves or rejects it (bug found) — reported per-item, e.g. `1.1 approve`,
   `1.2 reject`.
   - **Approved** → tracker comment `Verification Engineer approved the story` + `ve-approved` label/tag + move
     `In Development` → `Ready for Testing` in the Story Tracker and the tracker (LOCAL: Story Tracker only). Announce it
     simply as passed, and log it in `runtime-artifacts/audit.md`.
   - **Rejected** → tracker comment `Verification Engineer rejected the story` (with the ve's finding) + `ve-rejected`
     label/tag. Status deliberately unchanged — it stays `In Development` for the dev team to
     fix. Tell the ve to manually log the defect with the `/raise-defect` skill.
   - **Epic cycles only**: if that leaves every story `Ready for Testing`, offers
     (confirm-first) to move the Parent Epic too, then points at `archive-epic`, which raises the
     `[EPIC]` PR. Bug/enhancement cycles have no Parent Epic and no Epic PR — their `[BUG]`/`[ENH]` PR already
     exists, so they go on to `archive-epic` on this same cycle branch (while that PR is still open),
     then the PR merge completes the cycle.
5. **Option C**: asks for a story's Tracker ID, shows its current `/ve-implement` test plan, asks what to
   add/change and in which plan file, then edits it — never touching code, status, or the tracker.
6. **Closes with an Approve / Request Changes gate (Step 9)** before presenting the final
   completion message — never closes silently.
7. Logs the run — list, sign-off decisions, or test-plan edit — in `runtime-artifacts/audit.md`.

**What this skill deliberately does NOT do**: run any build, run any tests, generate new test
artifacts outside an explicit Option C edit, merge or close any PR (the one PR it touches is an epic
cycle's `[TEST]` PR, for an Option C change), promote anything the Verification Engineer did not
approve, or change the status of anything the Verification Engineer rejected.

> **Relationship to `/ve-implement`**: `/ve-implement` produces the manual test steps the Verification
> Engineer executes (the story's folder in the cycle's Test Plan Folder, `common/branching-strategy.md`
> Section 7.1) and never changes status. This skill changes
> status — and only on the ve's explicit approval, after the ve has actually tested the work.
> Option C is the one place this skill edits those `/ve-implement` artifacts directly, on the ve's request.

> **Relationship to Playwright automation**: automation comes after sign-off. Once Option B has moved a
> story to `Ready for Testing`, the Verification Engineer can turn its approved manual test plan into
> Playwright tests with `/playwright-automate` (`extensions/testing/playwright-automation/`), which
> raises its own Automation PR and never changes a story's status — that remains this skill's Option B
> alone.

**File-writing boundary:**
- **Option A**: writes NOTHING.
- **Option B**: updates the `## Story Tracker` in `runtime-artifacts/aire-state.md` and appends one
  entry to `runtime-artifacts/audit.md` recording every approval and rejection, then commits and pushes
  both on `<cycle-branch>` (epic: through `.aire-docs/`). On JIRA/ADO/GITHUB it also adds a
  comment and an `ve-approved` / `ve-rejected` label/tag per item; LOCAL updates only the Story Tracker.
- **Option C**: edits a story's `/ve-implement` test-plan artifacts in the cycle's Test Plan Folder —
  the only other file location this skill ever writes to. On an epic cycle the change is published
  through the cycle's `[TEST]` PR into the Base Branch (`common/branching-strategy.md` Section 7.2).
- **None of the three options ever touch application code, and none writes any branch other than
  `<cycle-branch>` — except that epic-cycle `[TEST]` PR branch.**

---

## Step 0: Preconditions

Run Step 1 items 1–2 first: they find the cycle and the ref `<ref>` its state is read from. Every
`runtime-artifacts/…`, `spec/…` and `reports/…` read below means `git show <ref>:<path>`.

1. Read `## Tracker` → `Type` from `runtime-artifacts/aire-state.md`. Confirm the matching integration is available: JIRA — Atlassian MCP connected; ADO — `az account show` succeeds; GITHUB — `gh auth status` succeeds; LOCAL — nothing to check. If a required integration isn't connected, stop and tell the user to connect it first — do not attempt workarounds.
   *(Exception: if the integration is unavailable, Option A/B may still reconcile the local Story Tracker
   — it must then clearly report which tracker reads/transitions were skipped.)*
2. `runtime-artifacts/aire-state.md` must exist with a `## Story Tracker` and a `## Branching` section.
   If no open cycle is found on origin, stop and say there is no open AIRE cycle to read.
3. The GitHub CLI (`gh`) must be available and authenticated (`gh auth status`). Merge state is
   read from GitHub — never guessed. If `gh` is unavailable, stop and say so (Option C, which
   never needs merge state, may still proceed).

---

## Step 1: Find the Cycle on Origin

1. **Resolve the cycle** per `common/branching-strategy.md` Section 4 item 5: `git fetch origin`, then
   list the `origin/epic/*`, `origin/bug/*` and `origin/enhancement/*` branches that still hold
   `runtime-artifacts/aire-state.md`. A story or Tracker ID in the request → the cycle whose state
   holds it. Otherwise one open cycle → use it; several → ask:
   ```markdown
   Which cycle do you want to work on?

      A) epic/PROJ-50-checkout    (Parent Epic PROJ-50)
      B) bug/PROJ-123-login-timeout (bug PROJ-123)

   [Answer]:
   ```
   `Workflow Type` in that state decides the cycle type. Announce it with the ref every read uses,
   `<ref>` = `origin/<cycle-branch>`, e.g.
   `Epic cycle → epic/PROJ-50-checkout, read from origin (your branch main is not touched).`
2. **Read from origin, pull nothing**: every read in Steps 3–8 is `git show <ref>:<path>`, the story
   fragments listed with `git ls-tree -r --name-only <ref> -- runtime-artifacts/stories/`. The fetch
   makes it current; story runs push their fragments at any time (`common/parallel-work-state.md`).
   Test plans are read per `common/branching-strategy.md` Section 7.3, never from the epic branch.
3. **Never switch the working tree, and never write the Base Branch**, with one exception: a
   bug/enhancement write (Option B, Option C) needs the cycle branch itself, which also carries the
   fix's code. Check it out then — confirm first, never with uncommitted changes — and
   `git pull --ff-only`; if the pull fails (diverged / dirty tree), stop and report, never force.

---

## Step 2: Choose What To Do

Ask which of the three local actions the ve wants (skip if their request already makes it clear):

```markdown
What do you want to do for `<cycle-branch>`?

   A) List the stories whose dev PR has MERGED and are still In Development  (read-only)
   B) Approve / Reject a story after testing (Verification Engineer sign-off)
   C) Request changes to a story's test plan (generated by `/ve-implement`)

[Answer]:
```

Accept `A`/`B`/`C`, `1`/`2`/`3`, or unambiguous wording — "which stories are merged" / "what's
still in development" → A; "story 1.1 approve", "I tested it, it passed", "reject PROJ-103" →
**B**; "add a test case to...", "change the test plan for..." → C.

- **A** → go to Step 3, print the one table, then go straight to Step 10. Skip Step 9 entirely — Option A changes nothing, so there is nothing to approve.
- **B** → go to Step 3, then Step 4 → Step 5/Step 6 → Step 7.
- **C** → skip Step 3–Step 7 entirely, go straight to Step 8.

---

## Step 3: Read the Story Tracker and Classify Every Story — status read LIVE from the tracker

Read the resolved `## Story Tracker` — the shared table in `runtime-artifacts/aire-state.md` plus every
work-unit fragment `runtime-artifacts/stories/*/state.md` at `<ref>`, later `Recorded` winning per row
(`aire-workflow/common/parallel-work-state.md` Section 4; development workflows push their story rows
into their own fragments; a `PR: pending` is resolved live from the story branch). It carries the
columns the development workflows write:

| Story | Title | Requires | Tracker ID | Status | PR | Merged | Start | End | Recorded |
|-------|-------|----------|------------|--------|----|--------|-------|-----|----------|

- **PR** — the PR URL, written by `dev-implement` for a story `[STORY]` PR into the
  Base Branch (or the target the developer chose), and by `bug-fix-implement` / `enhancement-implement` for a `[BUG]`/`[ENH]` PR
  into the base branch. `—` until a PR exists.
- **Merged** — `no` once the PR is raised, `yes` once confirmed merged, `—` before a PR exists.
  On bug/enhancement cycles this column stays `no` throughout this skill's run — the `[BUG]`/`[ENH]`
  PR merges only after `archive-epic`. That is expected and must NOT block sign-off (see the MERGED
  classification below).

On a bug or enhancement cycle the tracker holds a single row (the ticket); on an epic cycle
it holds one row per story. The classification below is identical either way.

**Status comes from the tracker LIVE, not from this file (JIRA/ADO/GITHUB).** For every row that carries a
non-LOCAL Tracker ID, fetch its current status (`getJiraIssue` / `az boards work-item show` / `gh issue view`, per `common/tracker-sync.md` Section 2) and use THAT as the row's status for this
run — the local `Status` column can go stale (e.g. someone transitioned it outside this skill).
If the live tracker status differs from the tracker's `Status` column, use the live value for this run
and report the drift. Option A only reports it — Option A writes nothing. Option B carries the live
value into any row it writes, always as the full resolved row (Step 5). Only Step 4's approve/reject is a
ve decision about status. LOCAL rows have no external board
to read from — use the tracker's `Status` column for those.

**The status column is labelled by where its value came from — never guess the label:**
- **`Type` is JIRA / ADO / GITHUB** → the header is `Live status`, and every value in it MUST come from
  this run's live fetch. Never fall back silently to the local `Status` column. If the fetch fails for a
  row, show `<local value> (live fetch failed)` for that row and name the failure under the table. If the
  integration is unavailable (Step 0 exception), every row shows `(live fetch failed)` and the skipped
  reads are reported.
- **`Type` is LOCAL** → the header is `Status (local tracker)`. There is no external board.
- Never print `Status (local)` for a non-LOCAL tracker. That label means the live read did not happen.

Classify every row using the live status plus merge state:

**MERGED — testable now**:

- **Epic cycles** — `Merged = yes`, or `PR` is populated and
  `gh pr view <PR-URL-or-number> --json state,mergedAt,baseRefName` reports `state == "MERGED"`, AND
  the live tracker status (or local Status) is still short of `Ready for Testing`. Sanity-check
  `baseRefName` against the recorded Base Branch. If it merged somewhere else (a target the developer
  chose), note it — that branch is the one to build — but still treat it as merged.
- **Bug / enhancement cycles — do NOT require the `[BUG]`/`[ENH]` PR to be merged.** That PR targets
  the base branch and is still open at this point by design (it merges only after `archive-epic`).
  Testability here means the work is present on the cycle branch:
  1. the fix/enhancement commits are on the branch and the `[BUG]`/`[ENH]` PR has been raised (the PR
     URL in the ticket's resolved row, or live via `gh pr list --head <cycle-branch> --state all`), and
  2. the ticket's plan exists in the Test Plan Folder at `<ref>` (`test-plans/<TICKET-ID>-<title>/`) —
     written at the ticket flow's own checkpoint before any code; if the Verification Engineer reworked
     it with `/ve-implement`, that `ve/…` PR must have merged into the cycle branch too
     (`gh pr list --base <cycle-branch> --head ve/<TICKET-ID>`).
  Treat the row as MERGED (testable) when both hold and the live tracker status is short of `Ready for
  Testing`. If the `[BUG]`/`[ENH]` PR happens to be merged already, that is fine too — but never wait for it.
  If (2) is missing, classify the row as NOT testable and say which test-plan folder is absent.
When `gh` confirms a merge that the tracker still has as `Merged = no`, use `yes` for this run. Option A
only reports it; Option B writes it as part of the full resolved row it writes in Step 5 (never a
partial row with a fresh `Recorded` — that would beat a newer fragment row, `common/parallel-work-state.md`
Section 4). The Status column changes only through the ve's answer in Step 4.

**Everything else** — not merged, or already at `Ready for Testing` or beyond — is **simply not
listed**. It is not a sign-off candidate, so it does not belong in the output. Do NOT print a
"still in development", "not started", "already actioned" or "needs attention" table.

**Merged on** is the date part of `mergedAt` from the same `gh pr view` call used for the MERGED check —
never a `Recorded`, `End` or commit date. On a bug/enhancement cycle whose PR is still open, show `open`.

**Print exactly ONE table — the sign-off candidates** (merged PR + still short of Ready for
Testing). This is the whole of Option A's output, and the same table Option B works from:

```markdown
# Verification Engineer Sign-off — `<cycle-branch>` (<epic | bug | enhancement> cycle, read from origin)

## Dev work MERGED — ready to test

| # | Story | Tracker ID | Title | PR | Merged on | Manual test steps | Live status |
|---|-------|------------|-------|----|-----------|-------------------|-------------|
| 1 | 1.1 | PROJ-101 | [title] | #12 → main | [mergedAt date] | `test-plans/PROJ-50-checkout/PROJ-101-<title>/` | In Development |
| 2 | 1.2 | PROJ-102 | [title] | #15 → main | [mergedAt date] | `test-plans/PROJ-50-checkout/PROJ-102-<title>/` | In Development |

(On a LOCAL tracker the last column is headed `Status (local tracker)` instead of `Live status`. The PR column names the branch
each PR merged into — the one to build.)

> Build the branch each PR merged into (epic) or `<cycle-branch>` (bug/enhancement) and execute the
> manual test steps in each folder above (generate them with `/ve-implement <story>` where missing).
> You can run them in a separate terminal.

```

**Nothing else goes in this output.** No second table, no approve/reject wording (that is Option B,
Step 4), no commentary. On a bug/enhancement cycle there is normally exactly one row — same
single table, one ticket. If nothing has a merged PR, say exactly that in one line and stop.

---

## Step 4: Ask What the ve APPROVES and what the ve REJECTS  *(Option B only)*

Once you have tested a merged item and reached a decision, report it below. An approval is an ve
sign-off, a rejection is an ve defect call. Both are recorded on the tracker ticket (JIRA/ADO/GITHUB) or the local Story Tracker (LOCAL) and in
`runtime-artifacts/audit.md`; only an approval changes status.

**One question, covering every merged item:**

```markdown
> **For each merged item, give your decision: approve or reject.**
> Format: `<story or Tracker ID> approve` or `<story or Tracker ID> reject` — one per line, or
> comma-separated — e.g.:
> 1.1 approve
> 1.2 reject
> PROJ-103 reject
> (Bug/enhancement cycle: there is one ticket — answer with its key and approve/reject.)
> If you found a bug on a rejected item, note it — for logging that as a tracked defect,
> use the skill `/raise-defect` after this.
```

Rules for interpreting the answer:
- Only stories listed under MERGED are eligible for a decision. If the ve names a story
  that is still in development, not started, or already Ready for Testing, say why it can't be
  actioned and process the rest.
- Every merged item must get exactly one decision — `approve` or `reject`. An item left out is
  simply not actioned this run (stays as-is); do not guess a decision for it.
- **A story cannot be both approved and rejected.** If the ve names the same story with both
  decisions, stop and ask which one they meant — never guess, and never apply both.
- **Never approve or reject a story the ve did not name.** No defaults, no "while we're here".
- If no items were given a decision, skip Step 5 and Step 6 and go to Step 9.

---

## Step 5: APPROVED stories — comment, label/tag, transition  *(Option B only)*

For each story the ve APPROVED in Step 4:

1. **Story Tracker** (`runtime-artifacts/aire-state.md` → `## Story Tracker` — the shared table; this
   skill is an integration-branch writer). Epic cycle: open `.aire-docs/` on the epic branch now
   (`common/branching-strategy.md` Section 4 item 1) and write in `.aire-docs/runtime-artifacts/aire-state.md`;
   bug/enhancement: on the cycle branch, checked out per Step 1 item 3. Write the story's
   **full resolved row** (every column, taken from the resolved view — including the PR URL a fragment
   holds) with the changes below, so its newer `Recorded` wins over the fragment's older row. Never edit a
   fragment (`aire-workflow/common/parallel-work-state.md` Section 6):
   - **Status** → `Ready for Testing`
   - **Merged** → `yes`
   - **End** → today's date (`YYYY-MM-DD`) if not already set
   - **Recorded** → current timestamp (`YYYY-MM-DD HH:MM`), from a real clock
2. **Tracker** — only if the story's `Tracker ID` column holds a non-LOCAL value (not `—`). Dispatch per `## Tracker` → `Type`, per `common/tracker-sync.md` Section 4/Section 9/Section 10, doing all three (comment, label/tag, transition), in this order:
   - **a) Comment (MANDATORY)** — leading with the exact phrase
     **`Verification Engineer approved the story`**: JIRA `addCommentToJiraIssue`, ADO `az boards work-item update --discussion`, GITHUB `gh issue comment`:
     ```
     Verification Engineer approved the story.

     Tested by: [session email]
     Merged PR: <PR URL>
     Test steps: <the story's test-plan folder>
     Moving to Ready for Testing.
     ```
   - **b) Label/tag (MANDATORY)** — add **`ve-approved`**: JIRA via `editJiraIssue`, ADO via `System.Tags`, GITHUB via `gh issue edit --add-label`.
     **APPEND to the existing labels/tags — never replace them.** Re-fetch the issue, take its current
     labels/tags, add `ve-approved` if absent, and write the full set back. Existing labels
     such as `ai-generated` and `aire-v[N]` MUST survive. If the issue already carries
     `ve-rejected` from an earlier round, remove it in the same update — an approved story must
     not stay labelled rejected.
   - **c) Transition** — JIRA: `getTransitionsForJiraIssue` → match the board state that mirrors
     **Ready for Testing** (case-insensitive; accept close variants such as "Ready for QA" /
     "In Review"), then `transitionJiraIssue`; ADO: `az boards work-item update --state "Resolved"` (or the project's verified equivalent); GITHUB: swap the status label to `status:ready-for-testing`. Verify by re-fetching the issue.
   - If the transition is rejected, list the available transitions/states and retry with the exact name.
     If it still fails, report honestly — never claim a transition that didn't land. The comment
     and label stay on the ticket; say so.
   - LOCAL stories (`Tracker ID = —`/`LOCAL`): update the tracker only — no external comment/label/transition to apply.
3. Announce each one, simply and plainly — the ve doesn't need the mechanics restated every time:
   `Story 1.1 (PROJ-101) — Passed. → Ready for Testing (comment + \`ve-approved\` label added, tracker synced).`
   Log the full detail (comment text, label, transition verification) in `runtime-artifacts/audit.md` regardless —
   the short form is only what's shown to the ve in chat.

**Never update only one side.** The local Story Tracker and the external tracker (when one is configured) stay in sync.

---

## Step 6: REJECTED stories — comment, label/tag, NO status change  *(Option B only)*

For each story the ve REJECTED in Step 4. These stories stay `In Development` — the
ve found a bug, so the work goes back to the dev team. **Do NOT transition them, and do NOT
change their Status in the Story Tracker.**

1. **Ask for the reason once per rejected story** (the dev picking it back up needs it):
   ```
   > What did you find wrong with Story [N.M] ([TICKET-ID])?
   > (steps to reproduce / expected vs actual / environment — or `skip` for no detail)
   ```
2. **Tracker** — only if the story's `Tracker ID` column holds a non-LOCAL value (not `—`), dispatched per `## Tracker` → `Type`:
   - **a) Comment (MANDATORY)** — leading with the exact phrase
     **`Verification Engineer rejected the story`**: JIRA `addCommentToJiraIssue`, ADO `az boards work-item update --discussion`, GITHUB `gh issue comment`:
     ```
     Verification Engineer rejected the story.

     Tested by: [session email]
     Merged PR: <PR URL>
     Test steps: <the story's test-plan folder>
     Finding: [Verification Engineer's reason from step 1, or "no detail provided"]
     Status unchanged — remains In Development for the dev team to fix.
     ```
   - **b) Label/tag (MANDATORY)** — add `ve-rejected`, using the same
     **append-never-replace** rule as Step 5b. If the issue already carries `ve-approved` from an
     earlier round, remove it in the same update.
   - **c) NO transition.** Never transition a rejected story on any tracker.
   - LOCAL stories (`Tracker ID = —`/`LOCAL`): record the rejection in `runtime-artifacts/audit.md` only — no external comment or
     label to apply.
3. **Story Tracker**: leave the row untouched — Status, End and Recorded alike. (A partial shared-row
   write with a fresh `Recorded` would override a newer fragment row.) The rejection lives in the audit
   trail and the tracker label.
4. Announce each one:
   `Story 1.3 (PROJ-103) — Verification Engineer rejected (comment + \`ve-rejected\` label added). Status unchanged: In Development.`
   `Please manually log the defect using the skill /raise-defect.`
5. After all rejections, point the ve at the next step — a label is not a bug ticket:
   ```
   Please manually log these as tracked defects using the skill: /raise-defect
    For a bug or enhancement ticket whose PR is still open, the dev can instead fix it on that
    same PR from your review comments with pr-fix <PR>.
   ```

---

## Step 7: Parent Epic → Ready for Testing (EPIC CYCLES ONLY, confirm-first)  *(Option B only)*

**This step applies to EPIC cycles only.** Bug and enhancement cycles have no Parent Epic and no Epic PR:
**skip this step entirely** for them and go to Step 9.

Re-read `## Story Tracker` after Step 5–Step 6. Run this step only if EVERY story is now
`Ready for Testing`. If even one story is `Ready for Development` or `In Development`,
**skip this step entirely** — the Epic stays where it is.

Resolve the Parent Epic from `## Tracker` in `runtime-artifacts/aire-state.md`:
- `Parent Epic: none`, no `## Tracker`, `Type: LOCAL`, or `Workflow Type: bug` / `Workflow Type: enhancement`
  → skip silently.
- Otherwise ask, and wait:
  ```
   All [N] stories are Ready for Testing — the Verification Engineer has signed off the whole epic.
  Move Parent Epic [EPIC-ID] to "Ready for Testing"? (yes / skip)
  ```
  On **yes**: transition per `common/tracker-sync.md` Section 4 (JIRA: `getTransitionsForJiraIssue` → `transitionJiraIssue`; ADO: `az boards work-item update --state`; GITHUB: swap the status label) → verify by
  re-fetching the issue → add a comment summarising the ve sign-off. If the transition is rejected,
  list the available transitions/states and retry with the exact name; if it still fails, report honestly.
  On **skip**: note the skip and continue.

This is the only thing in this skill that touches the Parent Epic.

---

## Step 8: Request Changes to a Story's Test Plan  *(Option C only)*

**Only run this when the user picked C in Step 2.** This is the one place `ve-list-work`
edits the `/ve-implement` skill's output (the story's folder in the Test Plan Folder) — it never touches
code, story status, or tracker status, and no branch or PR beyond an epic cycle's `[TEST]` PR.

1. **Ask which story's test plan to change** (skip if already given):
   ```
   Which story's test plan do you want to change? (Tracker ID, e.g. PROJ-102, or Story ID)
   [Answer]:
   ```
2. **Resolve the test folder**: the story's folder per `common/branching-strategy.md` Section 7.1
   (`<TICKET-ID>-<title-kebab>`, or `story-<N.M>-<title-kebab>` for a local-only story — see
   `aire-workflow/implementation/test-plan.md` Output Location), read per Section 7.3. If it doesn't
   exist, tell the user no test plan has been generated yet and point them at `/ve-implement <story>`
   — do NOT create one here.
3. **Show the current plan** — read `test-plan-summary.md` from that folder and present its
   **Applicable Test Plans** and Acceptance Criteria → Test Case Coverage tables, so the ve
   can see what already exists before asking for a change.
4. **Ask what to add or change, and where**:
   ```
   What do you want to add or change, and in which test plan?
      (e.g. "add a negative test case to api-test-steps.md for AC-3",
       "add a boundary case to integration-test-steps.md")
   [Answer]:
   ```
5. **Apply the change** using the exact rules and format from
   `aire-workflow/implementation/test-plan.md`:
   - Every new/changed test case MUST use the `TC-[PLAN]-[nn]` format from that file's Step 3
     (Traces to / Type / Priority / Preconditions / Test data / Steps / Expected result /
     Pass-Fail criteria / Cleanup).
   - Every case MUST trace to an AC (`AC-[n]`) — ask the ve which AC it covers if unclear; never
     invent one.
   - Update `test-plan-summary.md`'s test-plan case count and its
     **Acceptance Criteria → Test Case Coverage** table to include the new/changed case(s).
6. **Show the exact new/changed section** and wait for confirmation before writing anything.
7. On confirmation, write the file(s) and announce:
   `Updated <the story's test-plan folder><file> — added TC-[PLAN]-[nn], traced to AC-[n].`
   - **Epic cycle**: first open the test-plan worktree (`common/branching-strategy.md` Section 7.2
     items 1–2) and write inside `.aire-test-plans/`.
   - **Bug / enhancement cycle**: write on the cycle branch, checked out per Step 1 item 3.

**Never changes story or tracker status here.** That remains Option B's job alone.

---

## Step 9: Approve or Request Changes (confirm-first gate — **Options B and C only**)

**Option A never reaches this step** — it is read-only, so there is nothing to approve and no
changes to request. Option A goes from Step 3 straight to Step 10.

For Options B and C, present what happened and require an explicit decision before closing —
never close silently.

```markdown
[Summary of what this run did:
 - Option B: the sign-off decisions from Step 4–Step 7
 - Option C: the test-plan change from Step 8]

**Do you approve this, or do you want to request changes?**

   1) Approve — accept this as final
   2) Request Changes — go back and adjust

[Answer]:
```

- On Approve → proceed to Step 10 (Close the Run).
- On Request Changes → ask what to adjust, loop back to the relevant step (Step 4 to
  change a decision, or Step 8 to revise the test-plan edit), then
  re-present this gate once the adjustment is made. Never skip straight to closing — always land
  back on this gate.

---

## Step 10: Close the Run

**Option A (list only)** — the Step 3 table IS the output. Nothing changed, so add only this
one-line footer beneath it and stop:
```markdown
Run this skill again and pick **B** once you have tested, or **C** to adjust a test plan.
```
Do not repeat the table, do not restate the branch, do not add a summary block.

**Option B (sign-off)** — first commit and push the Story Tracker and the Step 11 audit entry, with the
`AIRE-Version: [N]` trailer: on an epic cycle inside `.aire-docs/` (`git -C .aire-docs pull --rebase`
→ commit → `git -C .aire-docs push`; a rejected push → pull again and redo the edit on the fresh file,
never a hand merge), then close the worktree (`common/branching-strategy.md` Section 4 items 3 and 6);
on a bug/enhancement cycle on the checked-out cycle branch. Then:
```markdown
# Verification Engineer sign-off recorded

**Verification Engineer approved → Ready for Testing**: [Story 1.1 (PROJ-101), … — or "none this run"]
   (comment + `ve-approved` label added on each)
**Verification Engineer rejected — stay In Development**: [Story 1.3 (PROJ-103), … — or "none this run"]
   (comment + `ve-rejected` label added on each; no status change — please manually log the
   defect using the skill `/raise-defect`)
**Still In Development (not actioned)**: [merged-but-not-yet-tested, plus open-PR stories]
**Parent Epic**: [EPIC-KEY → Ready for Testing (verified) / skipped / not applicable]
**Branch**: `<cycle-branch>` — <epic | bug | enhancement> branch, pushed [commit sha]

**Next, whenever you are ready:**
   • `/ve-implement <story>` — generate the Test Plan manual steps for a story that has none
   • this skill again (**A**) — check what else is merged and ready to test
   • this skill again (**B**) — after you have tested more merged stories
   • `/raise-defect` — manually log a tracked bug for anything you rejected
   • `/playwright-automate` — automate the manual test cases of a story you approved
```

**If this run signed off the last outstanding item**, replace the "Next" list above with the
matching completion handoff — pick by cycle type:

**Epic cycle, every story now `Ready for Testing`:**
```markdown
**NEXT ACTION — one keyword:**
   1.  Type this keyword: archive-epic
       It runs on the epic branch `<epic-branch>`, archives the cycle's documents and raises the
       [EPIC] PR into `<base-branch>` — it carries only the archive and the eval harness; every
       story's code and test plan is already there. Merging it, then `/stitch-delta` on
       `<base-branch>`, completes the cycle.

Type the keyword `archive-epic` EXACTLY as shown — do not describe what you want in your own
   words. Any other phrasing is not a framework trigger and the workflow will not advance.
```

**Bug / enhancement cycle, ticket now `Ready for Testing`:**
```markdown
**NEXT ACTIONS — do these in order:**
   1.  Commit + push any test-plan edits you made (Option C) so they are on `<cycle-branch>`
       — the archive in step 2 can only capture what is on the branch.
   2.  Use the skill archive-epic — run it HERE, on `<cycle-branch>`, while the [BUG]/[ENH] PR is
       still OPEN. It archives the complete spec/, reports/ and runtime-artifacts/, and its commit
       resides in the open PR. It writes the cycle's RE delta, archives it, then removes the live spec/ — the archive is the only copy. It never stitches — `/stitch-delta` does that on the base branch after the PR merges.
   3.  Merge the [BUG]/[ENH] PR into `<base-branch>`: <pr-url> — this completes the cycle. The next
       cycle pulls fresh current-system truth from Atlas via the Helix MCP.

archive-epic MUST run BEFORE the PR merges (step 2 before step 3), so its cycle-close archive commit rides
   the open PR.
Use the skill names EXACTLY as shown — do not describe what you want in your own words.
   Any other phrasing is not a framework trigger and the workflow will not advance.
```

**Option C (test-plan edit)** — on an epic cycle, first publish the change with
`common/branching-strategy.md` Section 7.2 items 4–6 (the Step 9 approval is the authorization — ask
nothing more), and commit the Step 11 audit entry on the epic branch through `.aire-docs/` the way
Option B does. A bug or enhancement cycle commits nothing. Then print the one variant that matches the
cycle:
```markdown
# Test plan updated

**Story**: [Story N.M / TICKET-ID]
**File changed**: <the story's test-plan folder><file>
**Added/changed**: TC-[PLAN]-[nn], traced to AC-[n]
**State**: [EPIC cycles:] pushed to `<test-plan branch>` — [TEST] PR into `<base-branch>`: <PR URL>
           [BUG/ENH cycles:] edited on your working tree only — this skill does not commit, push, or open a PR

NEXT ACTIONS:
   1.  [EPIC cycles:] Get the [TEST] PR approved and merged into `<base-branch>`.
       [BUG/ENH cycles:] Commit and push the edited test plan yourself so the change reaches `<cycle-branch>`
       (fold it into this story's existing `ve/<TICKET-ID>-<title>` PR if that PR is still open).
   2.  Execute the manual test steps in `<the story's test-plan folder>`
       against a system built from the branch the dev's PR merged into (bug/enhancement: `<cycle-branch>`).
   3.  Then use this skill again and pick **B** to sign the story off, or **C** to adjust more.
   • Use the skill raise-defect for anything your testing finds.

Nothing about story or tracker status changed here — only Option B does that.
```

Say nothing after the applicable block above.

---

## Step 11: Log the Run in runtime-artifacts/audit.md

Append (never rewrite) one entry to `runtime-artifacts/audit.md` on `<cycle-branch>` (epic: inside
`.aire-docs/`, opened per `common/branching-strategy.md` Section 4 item 1 if Step 5 did not) — for
Options B and C before the Step 10 commit, so it rides it. Option A logs nothing:

```markdown
## Verification Engineer Sign-off (ve-list-work)
**Timestamp**: [ISO 8601 — real clock]
**User Email**: [current session email — read live from the session context]
**User Input**: "[complete raw user input]"
**Mode**: "[A — list only | B — sign-off | C — test-plan edit]"
**Cycle / Branch**: "[epic | bug | enhancement] — <cycle-branch>, read from origin"
**TRACKER ITEM**: "[each story involved — [PROJ-XXX](<site>/browse/PROJ-XXX) or local Story ID]"
**Merged stories reported**: "[Story N.M (PROJ-XXX), … or none]"
**Still in development**: "[Story N.M (PROJ-XXX), … or none]"
**Verification Engineer APPROVED (→ Ready for Testing)**: "[Story N.M ([PROJ-XXX](<site>/browse/PROJ-XXX)) — comment 'Verification Engineer approved the story' added, label `ve-approved` applied, transition verified; … or none / n/a for this mode]"
**Verification Engineer REJECTED (stayed In Development)**: "[Story N.M ([PROJ-XXX](<site>/browse/PROJ-XXX)) — comment 'Verification Engineer rejected the story' added, label `ve-rejected` applied, no transition; finding: [Verification Engineer's reason]; told to log via /raise-defect; … or none / n/a for this mode]"
**Tracker labels/tags applied**: "[ve-approved → PROJ-101, PROJ-102 | ve-rejected → PROJ-103 | none / n/a for LOCAL]"
**Test-plan edit**: "[Story N.M (PROJ-XXX) — <file> — TC-[PLAN]-[nn] added/changed, traced to AC-[n] | n/a for this mode]"
**Anomalies (closed-not-merged / PR not found)**: "[… or none]"
**Epic transition**: "[EPIC-KEY → Ready for Testing (verified) / skipped by user / n/a — epic not complete / n/a — bug or enhancement cycle / n/a for this mode]"
**Approve / Request Changes gate**: "[Approved / Request Changes → re-did [step] / n/a — Option A]"
**AI Response**: "[what was changed, with verification results]"
**Context**: ve-list-work skill (Verification Engineer sign-off)

---
```

Write tracker-linked stories as clickable Markdown links (`[PROJ-XXX](<site-base-url>/browse/PROJ-XXX)` for JIRA, the direct URL for ADO/GITHUB),
never bare text. Use the local Story ID for LOCAL stories.

**This audit entry, the Story Tracker update (Option B), and the test-plan file (Option C) are
the ONLY files this skill writes.** Option A writes nothing at all.

---

## Critical Rules

Each rule's full text lives in the step that applies it: the one transition this skill makes and the
A/B/C menu (Steps 2 and 5); the cycle found and read on origin from any starting branch, writes only
to `<cycle-branch>` (epic: through `.aire-docs/`) or an epic `[TEST]` PR, never the Base Branch (Step 1);
live tracker status and merge state (Step 3); a decision per item, never both for one story (Step 4);
paired comment and label, appended labels, verified changes (Steps 5–6); rejected items keep their
status (Step 6); the Parent Epic move, epic cycles only (Step 7); test-plan edits only in Option C
(Step 8); the Step 9 gate for Options B and C; the cycle-specific handoff (Step 10); append-only audit
logging (Step 11).
