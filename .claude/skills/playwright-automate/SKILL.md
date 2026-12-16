---
name: playwright-automate
description: >
  Playwright Test Automation (aire-workflow/extensions/testing/playwright-automation/) — the Verification
  Engineer's tool for turning a signed-off story's approved manual test plan into Playwright tests. No
  implement workflow writes Playwright tests; tests/e2e/ is written only here. Always available, nothing
  to enable. /playwright-automate takes no arguments and opens a menu it returns to after every action.
  A) Stories that can be automated — stories and enhancements that are Ready for Testing on the tracker
  (JIRA, ADO, GitHub or LOCAL), not labelled automation-verified, with no open or merged Automation PR —
  or whose Automation PR merged and whose test plan has since answered a TO CONFIRM case, automated again
  as a later round (read live; bugs never): the person picks ONE and gives a localhost URL or a host
  listed in tests/e2e/automation/allowed-hosts.txt on the Base Branch. Playwright's own test agents do
  the work: the Planner walks the story's APPROVED manual test plan (test-plans/…/<TICKET-ID>-<title>/ —
  e2e, integration and security steps) on the live page, the Generator writes one TypeScript spec per
  case under tests/e2e/t<TICKET-ID>/, the skill reviews them against the plan and the Security Baseline
  (Blocker and High findings fixed, at most 3 rounds), runs them, and the Healer repairs the failing ones
  — at most 3 heal rounds, never allowed to change or remove a check (an assertion guard restores any
  spec it weakened). It records every case's state in tests/e2e/automation/<TICKET-ID>.md, raises the
  [AUTOMATION] PR right away, and walks the failed cases one at a time through a defect hand-off: a draft
  for /raise-defect in a new window, then "Defect raised" or "Deferred" with a reason. B) Stories with an
  Automation PR pending — applies the open review comments on one Automation PR inside the story's own
  test files, updates the same PR and replies to every comment. C) Stories whose Automation PR has merged
  — adds the automation-verified label; it never moves any status. D) Exit. Needs Playwright and its test
  agents (npm i -D @playwright/test, npx playwright install chromium, npx playwright init-agents
  --loop=claude, then a restart); when they are missing it stops with those commands and never installs
  anything. Works in the current checkout on its own automation/<TICKET-ID>-<title> branch and switches
  back to the person's branch when it ends; credentials come only from AUT_<ROLE>_* environment
  variables, never the chat; never edits test-plans/, never raises a defect itself, and is never
  Verification Engineer sign-off.
when_to_use: >
  Trigger when the user says: "/playwright-automate", "playwright-automate", "automate the test cases
  with Playwright", "automate story 1.2's manual tests in Playwright", "generate Playwright tests",
  "use the Playwright test agents", "which stories can be automated with Playwright", "the Playwright
  Automation PR has review comments", "fix the Playwright Automation PR", "raise bugs for the failed
  Playwright tests", "mark the story automation-verified".
allowed-tools: Read Grep Glob Bash Write Edit Agent ToolSearch
---

# Playwright Automate — the Playwright automation menu

Load `aire-workflow/agents/playwright-automate-agent.md` and follow it exactly. It runs inline in this
session and calls Playwright's Planner, Generator and Healer with the Agent tool, one at a time.
