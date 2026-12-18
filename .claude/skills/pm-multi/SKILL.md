---
name: pm-multi
description: >
  Guided end-to-end setup for a project that lives in several repositories (no Atlas). Type it in any repo:
  it checks what already exists (PM workspace, each repo's deep dive, the cross-repo reference doc, the plan),
  shows a checklist, and walks you through whatever is missing, then plans the epic across the repos.
when_to_use: >
  Trigger when the user says: "pm-multi", "multi-repo", "set up a multi repo project", "start multi repo",
  "guide me through multi repo", "plan across my repos", "where am I in the multi-repo flow".
allowed-tools: Read Grep Glob Bash Write Edit Agent AskUserQuestion WebFetch
---

# PM Multi — The Guided Multi-Repo Experience

Load `aire-workflow/agents/pm-multi-agent.md`, read it completely and follow every step in it. That file is the
single source of truth for this skill.
