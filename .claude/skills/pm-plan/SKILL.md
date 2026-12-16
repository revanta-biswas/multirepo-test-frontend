---
name: pm-plan
description: >
  Plans one epic across several repos from a PM workspace: slices the stories per repo, creates them in
  the tracker with repo markers, and fans an epic cycle out to each repo. Run it from any repo or the PM workspace; it finds or creates the PM
  workspace and asks for the other repos' paths. No Atlas needed.
when_to_use: >
  Trigger when the user says: "pm-plan", "plan this epic across repos", "slice the epic by repo",
  "fan out the epic to the repos", "PM plan for multiple repos".
allowed-tools: Read Grep Glob Bash Write Edit AskUserQuestion WebFetch
---

# PM Plan — One Epic, Several Repos

Load `aire-workflow/agents/pm-agent.md`, read it completely and follow every step in it. That file is the
single source of truth for this skill.
