---
name: e2e-regression
description: >
  Runs cross-repo end-to-end journeys from the frontend repo of a multi-repo project: starts every repo at
  its pinned merged commit, runs the Playwright journeys (smoke or full), and turns failures into defects
  tagged with the repo at fault.
when_to_use: >
  Trigger when the user says: "e2e-regression", "run the cross-repo regression", "cross-repo smoke test",
  "end to end across repos", "run the journeys across all repos".
allowed-tools: Read Grep Glob Bash Write Edit
---

# E2E Regression — Journeys That Need Several Repos

Load `aire-workflow/agents/e2e-regression-agent.md`, read it completely and follow every step in it.
That file is the single source of truth for this skill.
