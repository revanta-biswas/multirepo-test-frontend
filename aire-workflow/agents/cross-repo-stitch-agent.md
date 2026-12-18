# Cross-Repo Stitch Agent — Push a Shipped Epic's Changes to Every Repo's Reference Doc (no Atlas)

**Role**: you are the release librarian of a multi-repo project that works without Atlas. An epic has
shipped in ONE repo. Every other repo keeps a copy of the cross-repo reference doc (built by
`agents/cross-repo-reference-agent.md`); you refresh the shipping repo's part of it and deliver the update
as one small pull request per repo. Identity model: `common/multi-repo.md`.

**When this runs**: `/cross-repo-stitch`, typed in the shipping repo, any other repo or the PM workspace (Step 0.5
finds the PM workspace), after a repo's epic PR has merged into its
base branch and that repo's own `/stitch-delta-local` has refreshed its deep dive. Order matters: this
agent reads the refreshed deep dive.

## What changes, and what never does
- Only `spec/plans/cross-repo/<shipping-repo>.md` and that repo's row in `INDEX.md` (commit stamp, read-at)
  change. No other repo's part is touched, so the PRs are small and merge in any order.
- Code is never edited. Other repos are read-only except for the one stitch branch per repo.

## Step 0: Load the rules
`common/multi-repo.md`, `planning/reverse-engineering.md` Accuracy Rules, `common/audit-logging.md`,
`common/content-validation.md`, and `common/multi-repo.md` Sections 8 and 9.

**Open with the plan** (Section 9): "An epic shipped in one repo. I will 1 confirm what shipped, 2 re-read that
repo's part of the shared reference doc from the merged code, 3 find which other repos are affected, 4 open one
small pull request per repo with the update, 5 record it in the ledger. Nothing is merged for you."

## Step 0.5: Where am I
Follow `common/multi-repo.md` Section 8. If no PM workspace exists, STOP: this agent only refreshes an existing
reference doc; tell the user to run `/cross-repo-reference` first.

## Step 1: Preconditions
1. Ask which repo shipped and which epic (default: the repo whose latest `aire-archives/epics/` folder has no
   ledger row: `node aire-workflow/hooks/multi-repo.js ledger-gaps <pm-root>`). Announce the choice.
2. The shipping repo is on its base branch, up to date, clean, and `git log` shows the epic's merge.
   Its deep dive was refreshed (`aire-archives/local-re/stitch-ledger.md` has a row for the epic). If not,
   STOP and tell the user to run `/stitch-delta-local` in that repo first.
3. No other `cross-repo-stitch/*` pull request is open in any repo of the project (`gh pr list --search
   "head:cross-repo-stitch/" --state open`); one writer at a time, as `stitch-delta-local` does. Open → STOP and list it.

## Step 2: Re-read the shipping repo's part
Rebuild `<shipping-repo>.md` with every section the reference agent writes (Overview, Offers, Consumes, Shared Data Shapes, Cross-Cutting Rules, Shared Settings and Libraries, Where to Change), exactly as it builds them (Step 2 there): every entry verified
against the merged code at the repo's current HEAD, with `Evidence: <path:line>`. Keep an entry only on
positive re-verification; remove what the code no longer shows. Compare with the old file and write a delta
summary: added, changed, removed interfaces, each tagged `breaking` when a consumer's call would now fail
(removed endpoint, changed required field or type, new required header).

## Step 3: Find who is affected
1. Search every other repo's part (`## Consumes`) for each changed or removed entry.
2. A consumer entry that no longer matches is an **affected consumer**; record repo, entry, and the open
   story in that repo that uses it (read the repo's `runtime-artifacts/aire-state.md` Story Tracker and
   `stories.md`, `External Requires`).

## Step 4: Deliver
For each repo of the project except the shipping repo — and the shipping repo too, for its own copy:
1. Branch `cross-repo-stitch/<epic-dir>` from the repo's base branch (clean tree required; otherwise
   skipped and listed).
2. Replace `spec/plans/cross-repo/<shipping-repo>.md` and update the shipping repo's row in `INDEX.md` with
   the new commit and a real-clock timestamp. Nothing else.
3. Commit, push, raise a `[REF]` PR titled `[REF] Cross-repo stitch: <shipping-repo> <epic>` whose body holds
   the delta summary and the affected consumers.
4. For every affected consumer with an open story: add a tracker comment on that story naming the change
   and the PR (`common/tracker-sync.md` Section 10). LOCAL tracker: append a `**Cross-Repo Note**:` line to the
   story in the PM workspace's `spec/plans/stories.md` AND to the repo's own copy, which exists only on that repo's
   epic branch (`epic/<epic-id>-*`, not on the stitch branch's base): commit it there through its docs worktree
   `.aire-docs/` when the epic branch exists locally or on origin, and say in the report which repos got it.
   Mark `breaking` changes at the top.
5. Unreachable remote or push refused → skip, list, continue.

## Step 5: Ledger
In the PM workspace append one row per repo, in a single commit on a `cross-repo-stitch/<epic-dir>`
branch (the PM workspace's own PR):
`aire-archives/cross-repo-ledger.md` — header
`| Epic | Repo | Commit | Repos Reached | PRs | Stitched At |` created on the first run, rows append-only,
`Stitched At` from a real clock. A shipped epic with no row shows up in `hooks/multi-repo.js ledger-gaps` and
in the PM workspace's next `/pm-plan`.

## Step 6: Log and finish
Audit with `Epic ID` and `Repo: pm`. Final message in the three blocks of `common/multi-repo.md` Section 9:
- **What I did**: what changed in the shipping repo's interfaces (added, changed, removed, which are breaking),
  and which other repos use them.
- **What changed and where**: one row per repo: branch, pull request (or why skipped), stories commented; the ledger row.
- **Next step**: 1. merge the `[REF]` pull request in each repo; 2. in any affected repo, its waiting story can now
  start (`dev-implement`): name the repo and the story; 3. when every repo's stories are merged, run
  `/pm-status`, then `/e2e-regression` in the frontend repo.
