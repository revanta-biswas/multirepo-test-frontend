---
name: cross-repo-stitch
description: >
  After an epic ships in one repo of a multi-repo project (no Atlas), refreshes that repo's part of the
  cross-repo reference doc and opens one small [REF] pull request in every repo, comments on affected
  stories and writes the cross-repo ledger row.
when_to_use: >
  Trigger when the user says: "cross-repo-stitch", "stitch the epic across repos", "push the reference
  update to every repo", "refresh the cross-repo doc after the epic shipped".
allowed-tools: Read Grep Glob Bash Write Edit AskUserQuestion
---

# Cross-Repo Stitch — Keep Every Repo's Reference Doc Current

Load `aire-workflow/agents/cross-repo-stitch-agent.md`, read it completely and follow every step in it.
That file is the single source of truth for this skill.
