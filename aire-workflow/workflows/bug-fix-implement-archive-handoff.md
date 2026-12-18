# bug-fix-implement — Step 12: Archive Handoff

**Read by `workflows/bug-fix-implement.md` Step 12**, at the end of every run that raised the `[BUG]`
PR — read fresh at that point, never reconstructed from memory. The message below is the run's last
output.

### The ordering invariant

| # | Action | Relative to the archive |
|---|--------|-------------------------|
| 1 | `ve/...` PR(s), if the Verification Engineer raised any, merge into `<bug-branch>` | BEFORE |
| 2 | `ve-list-work` Option C amendments pushed to `<bug-branch>` | BEFORE |
| 3 | `ve-list-work` Option B sign-off → ticket `Ready for Testing` | BEFORE |
| 4 | **`archive-epic`** (bug mode) | **THE ARCHIVE** |
| 5 | **`[BUG]` PR merges into `<base-branch>`** | AFTER — completes the cycle |

**`archive-epic` runs at row 4 — BEFORE the `[BUG]` PR merges (row 5).** Its cycle-close archive commit must reside in the still-OPEN `[BUG]` PR so the archive rides that PR onto `<base-branch>`. Merging the `[BUG]` PR completes the cycle; the next cycle pulls fresh current-system truth from Atlas via the Helix MCP.

**TWO DIFFERENT PRs appear here — never write "the PR" unqualified:**
- the `ve/...` PR → merges into `<bug-branch>`. The archive waits for this one.
- the `[BUG]` PR → merges into `<base-branch>`. The archive must precede this one.

"Wait until all ve work has landed" means rows 1–3 only — never row 5.

**BANNED OUTPUT — each inverts the invariant. Never emit them, in any wording:**
- "archive runs post-merge" / "it runs post-merge only"
- "when the `[BUG]` PR merges, run `archive-epic`"
- "DO NOT invoke `archive-epic` manually now"
- any instruction for the developer to transition the tracker ticket in this step

Do NOT invoke `archive-epic`, do NOT ask whether to invoke it, and do NOT add an options menu or any competing next-steps block. The block below is the entire output of this step.

### Emit this message VERBATIM (placeholders substituted)

The ONLY permitted modification is substituting `<url>`, `<bug-branch>`, `<base-branch>`, `[TICKET-ID]`, `<slug>` with real values from `## Branching` / the Step 9 PR — `<base-branch>` is the `[BUG]` PR's actual target (the Base Branch unless the developer chose another at Step 9). Never ship an unsubstituted placeholder; never add, remove, reorder, reword, or summarise a line:

```
Bug fix for [TICKET-ID] is ready for review.
   Pull request   <url>   ([BUG] → <base-branch>)
   Status         In Development — it moves forward only after sign-off, the cycle archive and the merge.
   Note           The cycle archive was deliberately NOT run — it is yours to run, at step 4 below.

REVIEW THE PULL REQUEST TOGETHER — FIRST
   The [BUG] PR is reviewed by the Developer and the Verification Engineer together.
   Approval and merge are manual steps — the framework never approves or merges a pull request.
   Changes needed? Leave review comments on the PR, then type:  pr-fix <url>

NEXT ACTIONS (in this order):
   1.  If the Verification Engineer raised any `ve/...` PR(s) for [TICKET-ID], wait until they have MERGED into `<bug-branch>`
       (the Verification Engineer PR into the bug branch — NOT the [BUG] PR into `<base-branch>`)
   2.  On `<bug-branch>`: `git checkout <bug-branch> && git pull --ff-only`
       (pulls the merged `test-plans/<TICKET-ID>-.../` changes in, so they ride the [BUG] PR onto `<base-branch>`)
   3.  Verification Engineer: use the skill ve-list-work — on `<bug-branch>`, NOT on `<base-branch>`
       • Option C to amend a test plan (commit + push to `<bug-branch>`, so it rides the [BUG] PR)
       • Option B to sign off — promotes ticket [TICKET-ID] In Development → Ready for Testing
       (Sign-off happens HERE, before the archive.)
       Rejected? If the Verification Engineer rejects in Option B, or anyone leaves review comments / requests
          changes on the [BUG] PR, type: pr-fix <url> — it fixes the bug on `<bug-branch>`,
          re-runs every gate, updates the same [BUG] PR, then come back to step 3.
   4.  Use the skill archive-epic  on bug branch (bug mode → `aire-archives/bugs/<TICKET-ID>-<slug>/`)
       MUST happen while the [BUG] PR is still OPEN — its cycle-close archive commit rides that
          open PR onto `<base-branch>`. It writes this cycle's RE delta to
          `spec/plans/delta/<TICKET-ID>-<slug>/`, archives it, and then REMOVES the live spec/,
          reports/, runtime-artifacts/ and tests/.evals/rubrics/ trees — never test-plans/, which
          merges with the fix. It never stitches.
   5.  ONLY NOW merge the [BUG] PR into `<base-branch>`: <url>
   6.  On `<base-branch>`, after that merge, type: /stitch-delta
       It reads the delta from the cycle archive and publishes it to the deep dive on Atlas via the
       Helix MCP; its own PR is a single ledger row. The cycle is NOT closed until this lands —
       skipping it leaves Atlas a cycle stale.

ORDER IS LOAD-BEARING: archive-epic (step 4) runs BEFORE the [BUG] PR merges (step 5).
   Merging first strands the cycle archive off the PR and forces a manual recovery.
Use the skill names EXACTLY as shown — do not describe what you want in your own words.
   Any other phrasing is not a framework trigger and the workflow will not advance.
```
