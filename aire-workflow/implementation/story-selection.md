# Story Selection - Detailed Steps

**Purpose**: Before generating code, determine WHICH story is being implemented — the user types the story's Tracker ID (a Jira key, an ADO work item ID, a GitHub issue number) or, for a `LOCAL` tracker, the local Story ID (`N.M`) directly — run the Doability Gate, and move it from `Ready for Development` to `In Development` automatically (picking the story is the claim — no confirmation is asked for this transition, on any tracker or the local tracker).

**Story statuses** (the only valid Story Tracker statuses — see `common/tracker-sync.md` Section 4):
`Ready for Development` → (this stage, on `dev-implement`) → `In Development` (stays here through code gen, review, PR raise, PR review) → (after the PR is MERGED) → `Ready for Testing`.

**Runs**: At the start of Code Generation (Step 0), once per story, when the user invokes `dev-implement`, after the docs worktree is open (`common/branching-strategy.md` Section 4 item 1) — every `spec/` and `runtime-artifacts/` path below resolves into `.aire-docs/`. Mandatory.

## Prerequisites
- User Stories stage complete (`spec/plans/stories.md` exists)
- Dependency Graph stage complete (`spec/plans/dependency-graph.yml` exists with `requires`/`enables`)
- `runtime-artifacts/aire-state.md` contains a `## Story Tracker` table and a `## Tracker` section (`Type: JIRA | ADO | GITHUB | LOCAL`)

---

## Step 0: No Bulk PR-Merge Reconciliation Here (by design)

Story Selection does NOT scan every `In Development` story and promote it to `Ready for Testing`
Instead, dependency readiness is checked live, per prerequisite, only for the story being selected — see the Doability Gate (Step 4) below. Nothing in this step mutates the Story Tracker or the external tracker.

## Step 1: Verify Tracker Availability

Read `## Tracker` → `Type` in `runtime-artifacts/aire-state.md` and verify accordingly:
- [ ] **JIRA**: confirm the Atlassian MCP is connected. If NOT available, STOP and tell the user Jira integration is required (connect the Atlassian MCP first).
- [ ] **ADO**: confirm `az boards` is authenticated (`az account show`). If not, STOP and tell the user to run `az login` first.
- [ ] **GITHUB**: confirm `gh` is authenticated (`gh auth status`). If not, STOP and tell the user to run `gh auth login` first.
- [ ] **LOCAL**: nothing to verify — proceed directly, no external integration is required at all.

## Step 2: Present Story Selection Prompt

Present the following, tailored to the configured tracker:

```text
Which story would you like to develop?

Type the story's Tracker ID (e.g. PROJ-123 / ADO work item ID / GitHub issue number),
or the Story ID (e.g. 1.2) if the tracker is Local:
```

**DO NOT guess which story to implement. Wait for the user to type the ID.**

## Step 3: Resolve the Selected Story — NO CONFIRMATION
- [ ] Take the ID the user typed — do NOT assume it.
- [ ] Resolve it per `common/tracker-sync.md` Section 8 (adapted here to a STORY rather than a bug/enhancement ticket):
  - **JIRA**: fetch the issue (`getJiraIssue`) and show its summary, status, priority, and acceptance criteria as an announcement.
  - **ADO**: fetch via `az boards work-item show --id [ID] --project "{PROJECT}"` and show the same fields.
  - **GITHUB**: fetch via `gh issue view [NUMBER] --repo ORG/REPO --json title,body,labels,state` and show the same fields.
  - **LOCAL**: no fetch needed — resolve directly from `stories.md` / the Story Tracker by Story ID and show the same fields from there.
- [ ] **Do NOT ask "Implement this story? (yes / no)".** The user typing the ID IS the selection — re-confirming it is the same decision twice. Display the resolved story and continue straight to the Doability Gate.
  - Only exception: the ID does not exist, or resolves to an issue that is not a story of this epic — then report the mismatch and re-ask for the ID (that is error handling, not confirmation).
- [ ] Map the resolved issue to a local story in `stories.md` via the `Tracker ID` column (or the Story ID directly, for LOCAL). If no matching local story exists, create one from the issue body so code generation has a reference. Note its `Requires`.

## Step 3.5: Repo Ownership Check (multi-repo projects only)
- [ ] If `runtime-artifacts/aire-state.md` has `## Multi-Repo` with `Role: repo`, run `common/multi-repo.md`
  Section 5: the story's `Repo` must equal `This Repo`. A mismatch or a missing marker STOPS the run before the Doability Gate.
- [ ] **Freshness pull check** (same projects, same step): run
  `node aire-workflow/hooks/multi-repo.js pull-check .aire-docs <story-id> .` (the reference doc and `stories.md`
  live in the docs worktree; the last argument is the repo root that other repos' paths resolve against). `WARN:` lines are shown to the developer in one announcement and the run continues.
  Any `BLOCK:` line STOPS the run before the Doability Gate and before any claim: the story builds against
  another repo's agreed interface and that repo's reference stamp is behind. Tell the user to run
  `/cross-repo-stitch` (or `/cross-repo-reference`), merge the resulting `[REF]` PR, and retype `dev-implement`.
  Log both outcomes in the fragment-less run audit as an auto decision.
  **Say it plainly** (`common/multi-repo.md` Section 9): on a stop, state what was checked, why it stopped, the
  fix and what to type next, for example: "Stopped: story 2.1 needs the backend's POST /invoices, but the shared
  reference doc is older than the backend's latest code. Nothing was started or changed. Fix: in the backend repo
  run /cross-repo-stitch, merge the [REF] pull request it opens, then come back here and type dev-implement."
  On a pass, say so in one line ("Checked: story belongs to this repo, reference doc is current").
  Projects without `## Multi-Repo` skip this step.

## Step 3.6: Load the cross-repo context (multi-repo projects, stories with a cross-repo link)
- [ ] Applies when `## Multi-Repo` exists and the story has `External Requires` or `Consumed By` (`common/multi-repo.md`
  Section 10). Read, from the docs worktree (`.aire-docs/`), `spec/plans/cross-repo-context.md` (this epic: story
  map, flow, contracts, touchpoints, sequencing, open questions) and `spec/plans/cross-repo/INDEX.md`, then the
  `spec/plans/cross-repo/<repo>.md` of EVERY repo named in the story's `External Requires` / `Consumed By`, and
  `spec/plans/repo-context.md` for this repo. Say in one line which files were read.
- [ ] **Stop, with the fix spelled out, before any claim** when: the epic context doc is missing; the story's
  `## Contracts` block is missing or lacks request or response shapes; the other repo's `<repo>.md` has no entry for
  the interface; or the story is listed under `## Risks and Open Questions`. Message: what is missing, that nothing
  was started, and the fix (run `/pm-plan` to refresh the epic context, or `/cross-repo-stitch` in the provider repo).
- [ ] Pass the contract to Code Generation as a hard input: the code calls or serves exactly the documented method,
  path, fields, status codes and errors. If the code would need to differ, stop and ask; never improvise. The
  code review checks the same (`workflows/dev-implement.md` review step).

## Step 4: Doability Gate (MANDATORY — live PR-merge check; `dev-implement` NEVER merges anything)
- [ ] Look up the chosen story in `dependency-graph.yml` → read its `requires`. No `requires` (or empty) → doable, skip to Step 5.
- [ ] For EACH story in `requires`, resolve doability directly:
  - If its Story Tracker `Status` already reads `Ready for Testing` → doable here (it was merged and signed off to reach that status); the branch-cut dependency-merge check (`common/branching-strategy.md` Section 3) still verifies its code is in the Base Branch.
  - Otherwise, read its recorded `PR` column (or resolve it live from its branch, `common/parallel-work-state.md` Section 4.6). If a PR is present, check its real state LIVE:
    ```
    gh pr view <PR-URL-or-number> --json state,mergedAt,baseRefName,headRefOid,isDraft,reviewDecision,mergeable,mergeStateStatus,author,reviews
    ```
    - `mergedAt` set (state MERGED) AND its code is **in the Base Branch** — `baseRefName` is the recorded Base Branch, or its head commit is an ancestor of `origin/<base>` (`git merge-base --is-ancestor <headRefOid> origin/<base>`) → doable. A PR merged into another branch the developer chose counts only once that branch has reached the Base Branch.
    - Anything else (OPEN — whether approved or not, CLOSED without merging, merged elsewhere and not yet in the Base Branch, or no PR recorded yet) → NOT doable. `dev-implement` NEVER merges a prerequisite's PR itself, not even one that is already approved — merging a PR is always a manual action the user performs (in GitHub / the tracker's PR UI), never something this workflow does on the user's behalf, with or without asking.
- [ ] **Doable IFF every prerequisite resolves doable above** — i.e. each one's code is in the Base Branch. If ANY prerequisite is NOT doable, STOP THE RUN (do not loop back to Step 2, do not let the user bypass this gate, and do not offer to merge it):
  ```
  Cannot start Story [N.M] yet.
     It requires Story [X.Y] ([TRACKER-ID]), whose code is not in <base> yet:
       • Story [X.Y] — [TRACKER-ID] — <PR URL, or "no PR raised yet"> — status: <OPEN, approved by [reviewer] — go merge it / OPEN, not yet approved / CLOSED (not merged) / merged into <branch>, not yet in <base> / none>

       [list every unmet prerequisite]

  Merge Story [X.Y]'s PR into <base> yourself, then run `dev-implement`
     again to develop Story [N.M].
  ```
  Show the held audit entries (with the block and each prerequisite's live-checked PR state) in the stop message — the story was never claimed, so no fragment is created or committed (`common/parallel-work-state.md` Section 5.1) — close the docs worktree (`common/branching-strategy.md` Section 4 item 6), then END this `dev-implement` run. No story/tracker status has changed at this point — Step 5 (the move to `In Development`) has not run yet. The user re-invokes `dev-implement` once the blocking PR(s) are merged.
- [ ] If every prerequisite resolves doable, proceed to Step 5. This live check is authoritative and agrees with the branch-cut dependency-merge check in `common/branching-strategy.md` Section 3 (which remains as a defense-in-depth safety net at branch-creation time, e.g. if a merge were undone between this gate and the branch cut).

## Step 5: Move Story to In Development (AUTOMATIC — no confirmation)

**Picking a story IS the claim.** Once the user selects the story and the Doability Gate passes, move it to `In Development` automatically — do NOT ask the user to confirm the tracker transition or the local tracker update. Dispatch per `common/tracker-sync.md` Section 4 (transition) and Section 5 (assignment):

- [ ] If the selected story has a non-LOCAL Tracker ID, transition immediately:
  - **JIRA**: `@atlassian transitionJiraIssue [TRACKER-ID] -> "In Development"`, add comment `"Development started via aire (story moved to In Development)."`
  - **ADO**: `az boards work-item update --id [TRACKER-ID] --state "Active"`, plus a discussion comment via `az boards work-item update --discussion "..."`.
  - **GITHUB**: swap the status label to `status:in-development` (`gh issue edit [NUMBER] --remove-label "status:ready-for-dev" --add-label "status:in-development"`), plus a comment via `gh issue comment`.
  - **LOCAL**: no external call — this step is a no-op beyond the Story Tracker update in Step 6.
- [ ] **VERIFY** (JIRA/ADO/GITHUB): fetch the issue back and confirm the transition landed. If rejected, list available transitions/states and retry with the exact name. Still failing → STOP and report.
- [ ] **ASSIGN THE STORY TO THE OPERATOR (AUTOMATIC — same claim)**: the developer who typed `dev-implement` claims the story, so set them as the assignee — no confirmation asked. Dispatch per `common/tracker-sync.md` Section 5:
  1. Read the operator's email LIVE from the session context (the same email stamped as `**User Email**:` in runtime-artifacts/audit.md — never ask, never cache).
  2. **JIRA**: resolve the account via `lookupJiraAccountId` with that email, then `editJiraIssue` with `assignee = <resolved accountId>`.
  3. **ADO**: `az boards work-item update --id [TRACKER-ID] --assigned-to "<session-email>"` directly (ADO accepts email/UPN).
  4. **GITHUB**: ask ONCE per session for the operator's GitHub username (email does not map to a login) and keep it in this session only — never cache it in `## Tracker`, which every developer shares and this run may not write (`common/tracker-sync.md` Section 5) — then `gh issue edit [NUMBER] --add-assignee <login>`.
  5. **LOCAL**: no assignee concept — skip; optionally note the operator's session email as a comment on the Story Tracker row.
  6. **VERIFY** (JIRA/ADO/GITHUB): fetch the issue back and confirm the assignee matches. If the identity resolves to NO account (or multiple ambiguous matches), do NOT guess — leave the assignee unchanged, warn the user (`Could not resolve <identity> to a tracker account — story left unassigned; assign manually.`), and log the failure in runtime-artifacts/audit.md. Assignment failure is NON-blocking: development proceeds either way.
- [ ] Announce the change to the user (informational, not a question): "Story [N.M] claimed — [Tracker Type] [TRACKER-ID or 'local tracker'] moved to In Development, assigned to [session email/username]."
- [ ] **EPIC → In Development (AUTOMATIC — first story only)**: If this is the FIRST story to move to `In Development` (no other story in the resolved Story Tracker — shared table plus fragments, `common/parallel-work-state.md` Section 4 — is `In Development` or `Ready for Testing`, and the Parent Epic is not already In Development on the tracker, read live), also transition the Parent Epic (from `## Tracker` in `runtime-artifacts/aire-state.md`) to "In Development" using the same per-type mechanism as above, targeting the Epic's ID instead of the story's.
  Verify the transition landed (retry with the exact state/label name if rejected), announce it ("Epic [EPIC-ID] moved to In Development — development has started."), and log it in runtime-artifacts/audit.md. Skip silently if `## Tracker` records `Parent Epic: none`, if `Type: LOCAL`, or the Epic is already In Development (or beyond).
- [ ] These are the ONLY automatic transitions in the workflow (story → In Development on pick, plus the Epic → In Development on the first pick) — `Ready for Testing` is set ONLY by `ve-list-work` Option B after the PR merges; every other status change follows the confirm-first Tracker Sync Rule.

## Step 6: Update Story Tracker (AUTOMATIC — no confirmation)

**Parallel-safe state** (`common/parallel-work-state.md`): the claim is written to the story's own
fragment in the docs worktree, never to the shared file — create
`.aire-docs/runtime-artifacts/stories/story-<N.M>/state.md` (and `audit.md`) now, copy the story's row from the resolved Story Tracker into its `## Story Tracker Row`,
and apply the changes below to that row. Held entries from Steps 2–5 are written to the fragment's
`audit.md` with their original timestamps. Every "Story Tracker" / "audit.md" write in this step means
the fragment.

- [ ] In the fragment's `## Story Tracker Row` (`runtime-artifacts/stories/story-<N.M>/state.md`), for the selected story set (without asking):
  - **Status** → `In Development` (moved from `Ready for Development`)
  - **Start** → today's date (`YYYY-MM-DD`) if not already set
  - **Recorded** → current timestamp (`YYYY-MM-DD HH:MM`)
- [ ] **Write the `## Claim` block** in the same fragment `state.md` (`common/parallel-work-state.md` Section 3.2), from the RESULTS of Step 5's verified calls — never before they ran:
  ```markdown
  ## Claim
  - Tracker: <JIRA|ADO|GITHUB> <TRACKER-ID> · In Development — verified <ISO timestamp>   (LOCAL: `- Tracker: LOCAL — no external claim`)
  - Assignee: <accountId | login | email> — verified <ISO timestamp>   (or: `unresolved — <identity>, user warned <ISO timestamp>`; LOCAL: `- Assignee: LOCAL — n/a`)
  - Parent Epic: <moved to In Development — verified <ISO timestamp> | already In Development | not the first work unit | skipped — none/LOCAL>
  ```
  A non-LOCAL story whose `Tracker:` line does not say `verified` has NOT been claimed: go back to Step 5 and make the calls (the Atlassian MCP / `az` / `gh` tools are available — "not executed this session" is not an outcome). The story branch (dev-implement Step 1.5) is cut only after this block is complete, and the work-unit guard refuses the commit without it (`common/work-unit-artifacts.md` Section 6.2).
- [ ] Append to the fragment `runtime-artifacts/stories/story-<N.M>/audit.md` (never the shared `runtime-artifacts/audit.md`): the selected story, the automatic status change `Ready for Development → In Development` (tracker + local, with verification result), and the assignee set (email/username + resolved account, or the resolution failure) with timestamps. The entry MUST include the `**TRACKER ITEM**:` field — the story's Tracker ID as a clickable link where applicable (`[PROJ-XXX](<site-base-url>/browse/PROJ-XXX)` for JIRA, the issue/work-item URL for ADO/GITHUB), or the local Story ID when `Tracker ID = —`/`LOCAL` (see the Audit Entry Format in `workflows/dev-implement.md`).
- [ ] **Commit and push the claim** to the epic branch through the docs worktree (`common/branching-strategy.md` Section 4 item 3, after the State Isolation Check, `common/parallel-work-state.md` Section 5.5), so other developers see it on their next pull.
- [ ] The story now stays `In Development` through Code Generation, the automated Code Review, any Remediate loop, the PR raise, and the auto PR Review — it moves to `Ready for Testing` ONLY after its PR is MERGED, promoted exclusively by the `ve-list-work` skill, after the Verification Engineer has tested it. (dev-implement/story-selection only ever live-check a prerequisite's PR at the Doability Gate — they never promote this story's own tracker status.)

## Step 7: Hand Off to Code Generation
- [ ] Return the resolved story (ID, title, acceptance criteria, Tracker ID/link if any) to Code Generation Part 1.
- [ ] Code Generation proceeds to plan and generate code for this story (implementation, then unit tests to ≥90% coverage) into the application code structure, on the story branch cut from the Base Branch (see code-generation.md Critical Rules and `common/branching-strategy.md` Section 3).

---

## Critical Rules
- Story selection is tracker-driven — the user types the story's Tracker ID (JIRA key / ADO work item ID / GitHub issue number) or, for `Type: LOCAL`, the local Story ID directly. If the configured tracker's integration (Atlassian MCP / `az` / `gh`) is unavailable, STOP — except LOCAL, which never requires an integration.
- NEVER guess which story to implement — always ask the user to type the ID and wait.
- NEVER bypass the Doability Gate — all of a story's `requires` must be confirmed MERGED with their code in the Base Branch via `gh pr view` at gate time (or already `Ready for Testing` in the tracker). Any prerequisite that remains unmerged →  STOP the run with a clear message naming it (never loop back silently, never let the user bypass it).
- **`dev-implement` NEVER MERGES A PR, EVER — not automatically, not with confirmation, not even when it is already approved.** A prerequisite's PR approval is always a manual human action performed outside this workflow (GitHub / the tracker's PR UI); merging it is likewise always the user's own action. The Doability Gate only ever reads PR state — it has no merge step of any kind. When the blocking prerequisite is already approved, the stop message says so, so the user knows merging it (themselves) is all that's left.
- This gate never writes to the prerequisite's Story Tracker row at all — it only reads live PR state. `Merged`/`Recorded` reflect the user's own merge once it happens; `Status`/`End` change only when `ve-list-work` promotes it to `Ready for Testing`.
- The ONLY valid Story Tracker statuses are `Ready for Development`, `In Development`, and `Ready for Testing`. This stage moves the story to `In Development` only.
- ALWAYS take the ID the user types at development time — do not assume it. Once typed, do NOT ask them to confirm it ("Implement this story? yes/no" is removed): show the fetched issue and proceed to the Doability Gate. Re-ask only when the ID is invalid or resolves to the wrong issue.
- The `Ready for Development → In Development` transition is AUTOMATIC on story pick — apply it to the configured tracker AND the Story Tracker without asking, ALWAYS verify the transition landed (non-LOCAL), and announce it. All OTHER tracker transitions remain confirm-first per the Tracker Sync Rule.
- On every story pick, ALWAYS set the assignee to the operator who invoked `dev-implement`, per `common/tracker-sync.md` Section 5 (automatic, verified where applicable, logged). If the identity can't be resolved, leave unassigned, warn, and continue — assignment failure never blocks development. LOCAL has no assignee concept.
- When the FIRST story of the epic moves to `In Development`, ALWAYS also transition the Parent Epic (from `## Tracker`) to "In Development" automatically — verify (non-LOCAL), announce, and log it.
- ALWAYS record the selected story (and its Start/Recorded timestamps) in the story's fragment, and push the claim through `.aire-docs/`, before code generation begins.
- When a project/repo identifier is needed (e.g., a "pick from the tracker" search), FIRST reuse the value recorded in `runtime-artifacts/aire-state.md` `## Tracker` → `Project Key / Repo / Org`; ask the user only if none is recorded — never hard-code it.
