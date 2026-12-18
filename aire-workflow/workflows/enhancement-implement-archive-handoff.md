# enhancement-implement — Step 19: Archive Handoff

**Read by `workflows/enhancement-implement-build.md` Step 19**, at the end of every run that raised the
`[ENH]` PR — read fresh at that point, never reconstructed from memory. The message below is the run's
last output.

### The ordering invariant

| # | Action | Relative to the archive |
|---|--------|-------------------------|
| 1 | `ve/...` PR(s), if the Verification Engineer raised any, merge into `<enhancement-branch>` | BEFORE |
| 2 | `ve-list-work` Option C amendments pushed to `<enhancement-branch>` | BEFORE |
| 3 | `ve-list-work` Option B sign-off → ticket `Ready for Testing` | BEFORE |
| 4 | **`archive-epic`** (enhancement mode) | **THE ARCHIVE** |
| 5 | **`[ENH]` PR merges into `<base-branch>`** | AFTER — completes the cycle |

**`archive-epic` runs at row 4 — BEFORE the `[ENH]` PR merges (row 5).** Its cycle-close archive commit must ride the still-OPEN `[ENH]` PR so the archive reaches `<base-branch>`. Merging the `[ENH]` PR completes the cycle; the next cycle pulls fresh current-system truth from Atlas via the Helix MCP.

**TWO DIFFERENT PRs appear here — never write "the PR" unqualified:**
- the `ve/...` PR → merges into `<enhancement-branch>`. The archive waits for this one.
- the `[ENH]` PR → merges into `<base-branch>`. The archive must precede this one.

"Wait until all ve work has landed" means rows 1–3 only — never row 5.

**BANNED OUTPUT — each inverts the invariant. Never emit them, in any wording:**
- "archive runs post-merge" / "it runs post-merge only"
- "when the `[ENH]` PR merges, run `archive-epic`"
- "DO NOT invoke `archive-epic` manually now"
- any instruction for the developer to transition the tracker ticket in this step

Do NOT invoke `archive-epic`, do NOT ask whether to invoke it, and do NOT add an options menu or any competing next-steps block. The block below is the entire output of this step.

### Emit this message VERBATIM (placeholders substituted)

The ONLY permitted modification is substituting `<url>`, `<enhancement-branch>`, `<base-branch>`, `[TICKET-ID]`, `<slug>` with real values from `## Branching` / the Step 16 PR — `<base-branch>` is the `[ENH]` PR's actual target (the Base Branch unless the developer chose another at Step 16). Never ship an unsubstituted placeholder; never add, remove, reorder, reword, or summarise a line:

```
Enhancement for [TICKET-ID] is ready for review.
   Pull request   <url>   ([ENH] → <base-branch>)
   Status         In Development — it moves forward only after sign-off, the cycle archive and the merge.
   Note           The cycle archive was deliberately NOT run — it is yours to run, at step 4 below.

REVIEW THE PULL REQUEST TOGETHER — FIRST
   The [ENH] PR is reviewed by the Developer and the Verification Engineer together.
   Approval and merge are manual steps — the framework never approves or merges a pull request.
   Changes needed? Leave review comments on the PR, then type:  pr-fix <url>

NEXT ACTIONS (in this order):
   1.  If the Verification Engineer raised any `ve/...` PR(s) for [TICKET-ID], wait until they have MERGED into `<enhancement-branch>`
       (the Verification Engineer PR into the enhancement branch — NOT the [ENH] PR into `<base-branch>`)
   2.  On `<enhancement-branch>`: `git checkout <enhancement-branch> && git pull --ff-only`
       (pulls the merged `test-plans/<TICKET-ID>-.../` changes in, so they ride the [ENH] PR onto `<base-branch>`)
   3.  Verification Engineer: use the skill ve-list-work — on `<enhancement-branch>`, NOT on `<base-branch>`
       • Option C to amend a test plan (commit + push to `<enhancement-branch>`, so it rides the [ENH] PR)
       • Option B to sign off — promotes ticket [TICKET-ID] In Development → Ready for Testing
       (Sign-off happens HERE, before the archive — so the tracker state still exists and the
        sign-off is captured in the archive.)
       Rejected? If the Verification Engineer rejects in Option B, or anyone leaves review comments / requests
          changes on the [ENH] PR, type: pr-fix <url> — it fixes the enhancement on
          `<enhancement-branch>`, re-runs every gate, updates the same [ENH] PR, then come back to step 3.
   4.  Use the skill archive-epic  (enhancement mode → `aire-archives/enhancements/<TICKET-ID>-<slug>/`)
       MUST happen while the [ENH] PR is still OPEN — its cycle-close archive commit rides that
          open PR onto `<base-branch>`. It writes this cycle's RE delta to
          `spec/plans/delta/<TICKET-ID>-<slug>/`, archives it, and then REMOVES the live spec/,
          reports/, runtime-artifacts/ and tests/.evals/rubrics/ trees — never test-plans/, which
          merges with the change. It never stitches.
   5.  ONLY NOW merge the [ENH] PR into `<base-branch>`: <url>
   6.  On `<base-branch>`, after that merge, type: /stitch-delta
       It reads the delta from the cycle archive and publishes it to the deep dive on Atlas via the
       Helix MCP; its own PR is a single ledger row. The cycle is NOT closed until this lands —
       skipping it leaves Atlas a cycle stale.

ORDER IS LOAD-BEARING: archive-epic (step 4) runs BEFORE the [ENH] PR merges (step 5).
   Merging first strands the cycle archive off the PR and forces a manual recovery.
Use the skill names EXACTLY as shown — do not describe what you want in your own words.
   Any other phrasing is not a framework trigger and the workflow will not advance.
```
