# Playwright Automation Workflow: End-to-End Flows

These diagrams show how the `/playwright-automate` menu works from start to finish. The rules behind
every box are in `playwright-automation.md` (PW-01 … PW-21), the templates and prompts in
`playwright-reference.md`, and the step-by-step procedure in
`aire-workflow/agents/playwright-automate-agent.md`. The menu and its lists (PW-19), the defect
hand-off (PW-18) and Option C's label (PW-20) are steps of the agent and are not drawn again here.

## Index

1. [Step 0: Readiness](#1-step-0-readiness)
2. [Option A: Automate One Story with Playwright's Agents](#2-option-a-automate-one-story-with-playwrights-agents)
3. [Run and Heal Rounds](#3-run-and-heal-rounds)
4. [Option B: Review Comments on an Automation PR](#4-option-b-review-comments-on-an-automation-pr)
5. [The Main Checkout: Branch Out, Always Come Home](#5-the-main-checkout-branch-out-always-come-home)

---

# 1. Step 0: Readiness

```mermaid
flowchart TD
    TRIGGER(["<b>The user types /playwright-automate</b><br/>(no arguments)"])
    TRIGGER --> CHECK{"<b>Readiness check</b><br/>Node.js 18 or later · @playwright/test in the repository<br/>· the three agent files in .claude/agents/ · playwright-test in .mcp.json<br/>· this session offers the three agents and the MCP tools"}
    CHECK -->|"A file is missing"| INSTALL["<b>Stop: PLAYWRIGHT IS NOT READY</b><br/>npm i -D @playwright/test<br/>npx playwright install chromium<br/>npx playwright init-agents --loop=claude<br/>then restart Claude Code. Nothing is installed by the skill."]
    CHECK -->|"Files present, session lacks them"| RESTART["<b>Stop</b>: restart Claude Code —<br/>agents and MCP servers load only when a session starts"]
    CHECK -->|"Ready"| SETUP["<b>Session setup</b><br/>GitHub sign-in · the open cycles on origin<br/>· the Base Branch · the tracker · the home branch"]
    SETUP --> MENU{"<b>The menu</b><br/>A) Stories that can be automated<br/>B) Automation PR pending<br/>C) Automation PR merged<br/>D) Exit"}
    MENU -->|"D"| EXIT(["Playwright Automation closed"])
    MENU -->|"A, B or C"| LISTS["<b>Build the lists</b> fresh, sorted by<br/>playwright-tools.cjs lists (plans on the Base Branch only)"]

    classDef trigger fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#1F1F1F
    classDef planning fill:#BBDEFB,stroke:#1565C0,stroke-width:2px,color:#1F1F1F
    classDef checkpoint fill:#FFF9C4,stroke:#F57F17,stroke-width:2px,color:#1F1F1F
    classDef stop fill:#FFCDD2,stroke:#C62828,stroke-width:3px,color:#1F1F1F
    classDef done fill:#A5D6A7,stroke:#2E7D32,stroke-width:3px,color:#1F1F1F

    class TRIGGER trigger
    class SETUP,LISTS planning
    class CHECK,MENU checkpoint
    class INSTALL,RESTART stop
    class EXIT done
```

---

# 2. Option A: Automate One Story with Playwright's Agents

```mermaid
flowchart TD
    PICK(["<b>Option A</b>: ONE story and the URL<br/>for example <b>1 http://localhost:3000</b>"])
    PICK --> GATES{"<b>Readiness</b>, all run, failures reported together<br/>1) Host: local, or in tests/e2e/automation/allowed-hosts.txt on the base branch<br/>2) Probe: the URL answers within 15 seconds<br/>3) Tracker: Ready for Testing, no automation-verified label, not a bug"}
    GATES -->|"A check fails"| GATE_STOP["Nothing is written; back to the menu"]
    GATES -->|"All pass"| PLAN{"<b>The approved test plan</b> on the base branch<br/>Select the browser cases (e2e, integration, security);<br/>TO CONFIRM, out-of-scope types and unverifiable results stay manual"}
    PLAN -->|"Not merged yet, or no browser case"| PLAN_STOP["Stop; back to the menu"]
    PLAN -->|"Cases selected"| CREDS{"<b>Credentials</b><br/>Every AUT_ROLE_USERNAME / PASSWORD set?"}
    CREDS -->|"Missing"| CREDS_Q["How to set each one at a hidden prompt, then<br/><b>A) Stop</b> or <b>B) Continue</b> (those cases not automated)"]
    CREDS_Q -->|"A"| CREDS_STOP["Stop the session"]
    CREDS_Q -->|"B"| BRANCH
    CREDS -->|"All set"| BRANCH["<b>Branch in the main checkout</b> (flow 5)<br/>automation/ID-title, base merged in, .env.playwright = the URL"]
    BRANCH --> MODULE{"<b>tests/e2e/ is the skill's module</b><br/>a Playwright config of the project's own?"}
    MODULE -->|"Yes"| MODULE_STOP["Stop before writing; switch home"]
    MODULE -->|"No"| SCAFFOLD["<b>Scaffold</b>: playwright.config.ts (once),<br/>tests/e2e/tID/fixtures.ts and the seed per role"]
    SCAFFOLD --> SIGNIN["<b>Sign-in discovery</b> on the live page, never typing;<br/>the fixture signs in with the role's variables;<br/>the seed is run once to prove it"]
    SIGNIN -->|"Sign-in fails, SSO or MFA"| SIGNIN_STOP["Stop (or those cases: auth not automatable)"]
    SIGNIN --> PLANNER["<b>PLANNER</b> (playwright-test-planner)<br/>walks exactly the selected cases on the live page,<br/>saves the plan in tests/e2e/playwright-specs/,<br/>reports each case:<br/>ready · precondition not met · element not found · expected not seen"]
    PLANNER -->|"Most of the first case's elements missing"| DEPLOY_STOP["Stop: feature likely not deployed at this URL"]
    PLANNER --> GENERATOR["<b>GENERATOR</b> (playwright-test-generator)<br/>one call per case, one spec per case;<br/>then normalise and stamp the aire:playwright marker"]
    GENERATOR --> GATE{"<b>List and scan gate</b><br/>playwright test --list · playwright-tools scan"}
    GATE -->|"Finding"| GATE_FIX["Fix inside tID/ only<br/><b>at most 3 attempts</b>, then stop"]
    GATE_FIX --> GATE
    GATE -->|"Pass"| REVIEW{"<b>Code review</b> (PW-21), read-only<br/>matches the manual case? can it pass without checking?<br/>own files only? Security Baseline? record true?"}
    REVIEW -->|"Blocker or High, a round left"| REVIEW_FIX["Fix (or the Generator again for that case)<br/><b>at most 3 fix rounds</b>"]
    REVIEW_FIX --> GATE
    REVIEW -->|"Still open after 3 rounds"| REVIEW_STOP["Stop: no run, no commit, no PR; switch home"]
    REVIEW -->|"Clean"| RUN["<b>Run and heal rounds</b> (flow 3)"]
    RUN --> RECORD["<b>Record</b>: summary (Cases, Healer, Code Review, Defects),<br/>run-log row, audit entry"]
    RECORD --> PUSH["<b>Commit and push</b><br/>only tests/e2e/ (and the shared files the base branch lacks);<br/>base re-check before the push"]
    PUSH --> MERGECHECK{"The story's code PR has merged?"}
    MERGECHECK -->|"Yes"| PR["<b>Automation PR</b><br/>[AUTOMATION][ID] Playwright tests — title"]
    MERGECHECK -->|"No"| NOPR["Not raised; the story stays in list A"]
    PR --> DEFECTS["<b>Defect hand-off</b> for likely product failures,<br/>one case at a time (PW-18)"]
    NOPR --> DEFECTS
    DEFECTS --> HOME(["<b>Switch home</b>; back to the menu"])

    classDef trigger fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#1F1F1F
    classDef planning fill:#BBDEFB,stroke:#1565C0,stroke-width:2px,color:#1F1F1F
    classDef checkpoint fill:#FFF9C4,stroke:#F57F17,stroke-width:2px,color:#1F1F1F
    classDef stop fill:#FFCDD2,stroke:#C62828,stroke-width:3px,color:#1F1F1F
    classDef build fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px,color:#1F1F1F
    classDef agent fill:#D1C4E9,stroke:#4527A0,stroke-width:2px,color:#1F1F1F
    classDef heal fill:#FFE082,stroke:#FF6F00,stroke-width:2px,color:#1F1F1F
    classDef pr fill:#B2EBF2,stroke:#00695C,stroke-width:2px,color:#1F1F1F
    classDef done fill:#A5D6A7,stroke:#2E7D32,stroke-width:3px,color:#1F1F1F

    class PICK trigger
    class BRANCH,SCAFFOLD,SIGNIN planning
    class GATES,PLAN,CREDS,MODULE,GATE,REVIEW,MERGECHECK checkpoint
    class GATE_STOP,PLAN_STOP,CREDS_STOP,MODULE_STOP,SIGNIN_STOP,DEPLOY_STOP,REVIEW_STOP,NOPR stop
    class CREDS_Q,RECORD,DEFECTS build
    class PLANNER,GENERATOR agent
    class GATE_FIX,REVIEW_FIX,RUN heal
    class PUSH,PR pr
    class HOME done
```

---

# 3. Run and Heal Rounds

```mermaid
flowchart TD
    START(["A clean code review"])
    START --> RECHECK["<b>Credentials re-check</b><br/>a case whose variable is unset now: not automated"]
    RECHECK --> RUN["<b>Run</b>: npx playwright test tests/e2e/tID (headless)<br/>playwright-tools results maps the report to TC-IDs"]
    RUN --> FAILS{"Any case failing<br/>without fixme and not a precondition?"}
    FAILS -->|"No"| FINAL
    FAILS -->|"Yes, fewer than 3 rounds so far"| COPY["Copy the failing specs (the before copies)"]
    FAILS -->|"Yes, 3 rounds done"| FINAL
    COPY --> HEALER["<b>HEALER</b> (playwright-test-healer), one call:<br/>may fix locators, waits and navigation —<br/>never a check; app wrong → test.fixme with a comment"]
    HEALER --> GUARD{"<b>Assertion guard</b> per spec<br/>playwright-tools guard before after:<br/>a check removed or changed, or test.skip added?"}
    GUARD -->|"Yes"| RESTORE["Restore the before copy;<br/>the case stays failed: likely product or environment"]
    GUARD -->|"No"| STAMP["Re-stamp the markers"]
    RESTORE --> STAMP
    STAMP --> GATE["List and scan gate,<br/>then the code review of what changed"]
    GATE --> STALL{"Did the round change any file?"}
    STALL -->|"No: a stall"| FINAL
    STALL -->|"Yes"| RUN
    FINAL["<b>The last run is the result</b><br/>pass · fail (precondition not met | likely product or environment | likely generated test)<br/>· did not run · not automated"]
    FINAL --> DONE(["Record and publish (flow 2)"])

    classDef trigger fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#1F1F1F
    classDef planning fill:#BBDEFB,stroke:#1565C0,stroke-width:2px,color:#1F1F1F
    classDef checkpoint fill:#FFF9C4,stroke:#F57F17,stroke-width:2px,color:#1F1F1F
    classDef stop fill:#FFCDD2,stroke:#C62828,stroke-width:3px,color:#1F1F1F
    classDef agent fill:#D1C4E9,stroke:#4527A0,stroke-width:2px,color:#1F1F1F
    classDef build fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px,color:#1F1F1F
    classDef done fill:#A5D6A7,stroke:#2E7D32,stroke-width:3px,color:#1F1F1F

    class START trigger
    class RECHECK,RUN,COPY,STAMP,GATE planning
    class FAILS,GUARD,STALL checkpoint
    class RESTORE stop
    class HEALER agent
    class FINAL build
    class DONE done
```

---

# 4. Option B: Review Comments on an Automation PR

```mermaid
flowchart TD
    LIST{"<b>Option B list</b><br/>Automation PRs with unanswered comments<br/>Pick ONE, or X) Exit"}
    PRFIX(["A developer runs <b>pr-fix</b> on an Automation PR"])
    PRFIX -.->|"routed to the skill that owns tests/e2e/"| LIST
    LIST -->|"X or empty"| MENU(["Back to the menu"])
    LIST -->|"One story"| PRSTATE{"<b>The PR</b> still open?"}
    PRSTATE -->|"Merged or closed"| LIST
    PRSTATE -->|"Open"| BRANCH["<b>The PR's own branch</b> in the main checkout<br/>(clean tree, fast-forward, base merge)"]
    BRANCH --> TRIAGE["<b>Triage</b> every unanswered comment:<br/>FIX-LOCATOR → Healer · FIX-CHECK, FIX-STEP → Generator<br/>· FIX-STRUCTURE, FIX-LITERAL → the skill<br/>· AMEND-PLAN · DECLINE · DEFER · ANSWER · HAND-EDITED"]
    TRIAGE -->|"Replies only"| REPLY
    TRIAGE -->|"Fixes"| FIX["Apply inside tID/ only, never a hand-edited spec;<br/>guard every changed spec; re-stamp the markers"]
    FIX --> CHECKS["List and scan gate · code review ·<br/>run · heal rounds (at most 3) · record"]
    CHECKS --> PUSH["Commit and push to the same branch;<br/>Fix round line on the PR body"]
    PUSH --> REPLY["<b>Reply to every comment</b><br/>AIRE playwright-automate: class — what was done or why not.<br/>Never resolve, approve or merge"]
    REPLY --> HOME["<b>Switch home</b>"]
    HOME --> LIST

    classDef trigger fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#1F1F1F
    classDef planning fill:#BBDEFB,stroke:#1565C0,stroke-width:2px,color:#1F1F1F
    classDef checkpoint fill:#FFF9C4,stroke:#F57F17,stroke-width:2px,color:#1F1F1F
    classDef build fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px,color:#1F1F1F
    classDef pr fill:#B2EBF2,stroke:#00695C,stroke-width:2px,color:#1F1F1F
    classDef done fill:#A5D6A7,stroke:#2E7D32,stroke-width:3px,color:#1F1F1F

    class PRFIX trigger
    class BRANCH,TRIAGE planning
    class LIST,PRSTATE checkpoint
    class FIX,CHECKS build
    class PUSH,REPLY pr
    class HOME,MENU done
```

---

# 5. The Main Checkout: Branch Out, Always Come Home

Playwright's agents and the `playwright-test` MCP server use the checkout the Claude Code session
started in, so `/playwright-automate` cannot use a separate worktree.

```mermaid
flowchart TD
    START(["An Option A run or an Option B round reaches the branch step"])
    START --> CLEAN{"<b>Clean tree?</b><br/>No tracked change except the prerequisite files<br/>(package.json and lockfile, .mcp.json, .claude/agents/playwright-test-*)"}
    CLEAN -->|"No"| DIRTY["Stop: commit or stash your changes first"]
    CLEAN -->|"Yes"| HOMEREC["Record your branch as <b>home</b>"]
    HOMEREC --> ROUND{"<b>The story's latest round</b>:<br/>its Automation PR merged?"}
    ROUND -->|"Merged"| NEWROUND["A new round: automation/ID-title-r2 …<br/>cut from origin's base branch"]
    ROUND -->|"Open, none yet, or closed"| REUSE["Switch to the round's branch,<br/>git pull --ff-only (diverged: switch home, stop)"]
    NEWROUND --> MERGE["<b>Base merge</b>: origin's base branch merged in,<br/>recorded as the run base;<br/>.env.playwright written with the URL"]
    REUSE --> MERGE
    MERGE -->|"Conflict"| CONFLICT["Abort the merge, switch home, stop"]
    MERGE --> WORK["The action's work"]
    WORK --> RECHECK{"<b>Pre-push re-check</b>: base moved?"}
    RECHECK -->|"Yes"| REMERGE["Merge it, list and scan again<br/>(the tests are not rerun)"]
    RECHECK -->|"No"| PUSH["Push"]
    REMERGE --> PUSH
    PUSH --> HOME(["<b>git switch home</b> — every action ends here, a stop included"])

    classDef trigger fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#1F1F1F
    classDef planning fill:#BBDEFB,stroke:#1565C0,stroke-width:2px,color:#1F1F1F
    classDef checkpoint fill:#FFF9C4,stroke:#F57F17,stroke-width:2px,color:#1F1F1F
    classDef stop fill:#FFCDD2,stroke:#C62828,stroke-width:3px,color:#1F1F1F
    classDef build fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px,color:#1F1F1F
    classDef pr fill:#B2EBF2,stroke:#00695C,stroke-width:2px,color:#1F1F1F
    classDef done fill:#A5D6A7,stroke:#2E7D32,stroke-width:3px,color:#1F1F1F

    class START trigger
    class HOMEREC,NEWROUND,REUSE,MERGE planning
    class CLEAN,ROUND,RECHECK checkpoint
    class DIRTY,CONFLICT stop
    class WORK,REMERGE build
    class PUSH pr
    class HOME done
```
