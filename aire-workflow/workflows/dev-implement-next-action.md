# dev-implement — Section F: Next-Action Handoff

**Read by `workflows/dev-implement.md` Section F**, at the end of every run that raised a PR. Follow it
exactly: the message it shows is the LAST thing the run outputs.

**This message closes every `dev-implement` run that raised a PR.** It is professional, short and exact:
it states that the PR is ready, that it is **reviewed by the Developer and the Verification Engineer
together**, that **approval and merge are manual** — the framework never approves or merges a pull
request — and the ONE keyword to type next. The story is `In Development` with an unmerged PR. Do not
tell the user to check out or switch branches — the next workflow does that itself.

1. **Determine the remaining work first** — count the stories in the resolved `## Story Tracker` that are
   still `Ready for Development` (call it `[K]`), and whether this story was the last one (no story is
   `Ready for Development` and no other story is `In Development` with an unmerged PR). Resolve
   `<stitch-command>` (item 3) now too: it is read from `runtime-artifacts/aire-state.md` in the docs
   worktree, which item 2 closes.
2. **Log, push and close the docs worktree — before the block is shown**: log in the story's audit
   fragment which case is about to be presented (more-stories vs last-story) and the keyword the user
   will be told to type, commit and push the fragment and any remaining evidence (branching-strategy.md
   Section 4 item 3), then close the worktree (Section 4 item 6). Nothing after the block writes a
   document.
3. **Present EXACTLY ONE of the two blocks below, verbatim, every placeholder substituted** (`<PR URL>`,
   `<target>`, `<base>`, `<epic-branch>`, `<stitch-command>`, `[N.M]`, `[story title]`, `[EPIC-ID]`).
   `<target>` is the branch the PR was raised into — the Base Branch (`<base>`) unless the developer
   chose another at Section D Step 3; in that case add the line
   `Dependent stories unblock once this code reaches <base>.` under `Pull request`.
   `<stitch-command>` is `/stitch-delta-local` when `## Existing-System Context` in
   `runtime-artifacts/aire-state.md` records `Source: local-generation` or `local-re`, otherwise
   `/stitch-delta`. A greenfield cycle (`Workspace type: greenfield`, or no `## Existing-System Context`
   source) has no existing-system docs to refresh: drop the stitch step and renumber the rest. Never ship
   an unsubstituted placeholder.

   **Case 1 — more stories remain (`K > 0`)**:
   ```
   Story [N.M] — [story title] is ready for review.

      Pull request   <PR URL>   ([STORY] → <target>)
      Status         In Development — it moves forward only after this PR is merged and signed off.
      Evidence       The eval scorecard and review summary are in the PR description; the full evidence
                     is under reports/…/story-[N.M]/ on <epic-branch>.

   NEXT STEPS
      1. Review the pull request together — Developer and Verification Engineer.
      2. Approve and merge the pull request into <target> — both are manual steps.
         The framework never approves or merges a pull request on anyone's behalf.
         Changes needed? Leave review comments on the PR, then type:  pr-fix <PR URL>
      3. Once this story's code is merged into <base>, type:  <stitch-command>
         It runs on <base> and refreshes the existing-system docs with this story's code, so the
         next story, and any epic started or running in parallel, works from the code as it is now.
      4. Once it is merged, the Verification Engineer tests it and signs it off. Type:  ve-list-work
         (Option B moves it to Ready for Testing).
      5. Continue with the next story in a NEW terminal — start a new Claude Code session there, one
         story per session. Type:  dev-implement

   Please type the keyword exactly as shown — other phrasing does not start a framework workflow.
   ```

   **Case 2 — this was the LAST story of the epic**:
   ```
   Story [N.M] — [story title] is ready for review. This is the last story of epic [EPIC-ID].

      Pull request   <PR URL>   ([STORY] → <target>)
      Status         In Development — it moves forward only after this PR is merged and signed off.
      Evidence       The eval scorecard and review summary are in the PR description; the full evidence
                     is under reports/…/story-[N.M]/ on <epic-branch>.

   NEXT STEPS
      1. Review the pull request together — Developer and Verification Engineer.
      2. Approve and merge the pull request into <target> — both are manual steps.
         The framework never approves or merges a pull request on anyone's behalf.
         Changes needed? Leave review comments on the PR, then type:  pr-fix <PR URL>
      3. Once this story's code is merged into <base>, type:  <stitch-command>
         It runs on <base> and refreshes the existing-system docs with this story's code, so any
         epic started or running in parallel works from the code as it is now.
      4. Verification Engineer sign-off, once every story PR is merged. Type:  ve-list-work
         (Option B). Each story you have tested moves to Ready for Testing; when all are signed
         off, you are offered the Parent Epic move and pointed to archive-epic, which raises the Epic
         pull request.

   Please type the keyword exactly as shown — other phrasing does not start a framework workflow.
   ```
4. **Say nothing after this block, and put nothing before it in the same message** — no free-form
   "Summary", no "disclosed gaps" list, no options menu, no extra suggestions. The handoff block IS the
   final message of the run. (A gap is never reported here: a run with a gap never reaches Section F — it
   halted with the Self-Heal Limit message.)
