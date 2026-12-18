---
name: pm-status
description: >
  Shows where a multi-repo epic stands (per repo and overall), lists shipped epics missing a cross-repo
  stitch row, and moves the Parent Epic on the tracker when every repo allows it. Run it from the PM workspace or any repo of the project.
when_to_use: >
  Trigger when the user says: "pm-status", "status of the epic across repos", "can the epic close",
  "which repos are done", "move the multi-repo epic to ready for testing".
allowed-tools: Read Grep Glob Bash Write Edit AskUserQuestion
---

# PM Status — Epic Lifecycle Across Repos

Load `aire-workflow/agents/pm-agent.md`, read it completely and follow only its "Status mode" section.
That file is the single source of truth for this skill.
