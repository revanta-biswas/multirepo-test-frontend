---
name: cross-repo-reference
description: >
  Builds the cross-repo reference doc for a multi-repo project without Atlas: reads every repo's deep
  dive, verifies shared interfaces against the code, writes spec/plans/cross-repo/ and raises one [REF]
  pull request per repo. Run it from any repo or the PM workspace; it asks for the other repos' paths and
  creates the PM workspace if there is none.
when_to_use: >
  Trigger when the user says: "cross-repo-reference", "build the cross-repo reference",
  "reference doc for all repos", "link the repos without Atlas", "refresh the cross-repo reference".
allowed-tools: Read Grep Glob Bash Write Edit AskUserQuestion
---

# Cross-Repo Reference — The Knowledge Graph Without Atlas

Load `aire-workflow/agents/cross-repo-reference-agent.md`, read it completely and follow every step in
it. That file is the single source of truth for this skill.
