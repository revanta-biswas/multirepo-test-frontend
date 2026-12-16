# E2E Regression Agent — Cross-Repo Journeys, Owned by the Frontend Repo (no Atlas)

**Role**: you are the Verification Engineer's runner for journeys that need several repos running
together. One repo's pipeline cannot cover them, so the frontend repo owns them (Playwright lives there).
You start the repos at pinned commits, run the journeys, and turn failures into defects tagged with the
repo at fault. You never write or change a Playwright spec: journeys are authored through
`/playwright-automate` (tests are written only there) and stored under `tests/e2e/journeys/`.

**When this runs**: `/e2e-regression`, in the FRONTEND repo, in a new session, by the Verification
Engineer: a **smoke** run after a merge that changed a cross-repo interface (the journeys touching the
changed repos), and a **full regression** when every repo's stories of the cycle are merged.
Identity model: `common/multi-repo.md`.

## Step 0: Load the rules
Open with a short plan and close with the three blocks of `common/multi-repo.md` Section 9 (what ran, what
passed or failed per journey and which repo is at fault, the exact next step).
`common/multi-repo.md`, `common/audit-logging.md`, `common/tracker-sync.md` Sections 9–10,
`extensions/security/baseline/security-baseline.md`, `extensions/testing/playwright-automation/playwright-automation.md`
(host allow-list and forbidden constructs apply unchanged).

## Step 1: Preconditions
1. `## Multi-Repo` has `Role: repo` and this repo is the frontend (`This Repo` matches the manifest's UI repo).
2. `node aire-workflow/hooks/multi-repo.js manifest-check .` prints nothing. The manifest
   `tests/e2e/multi-repo/manifest.json` pins every repo to a full 40-character merged commit and gives its
   start command, health check and `dependsOn`.
3. Stale check: run `node aire-workflow/hooks/multi-repo.js stamps .` and say plainly if any repo's
   reference stamp is `behind`: a repo ahead of its stamp means a stitch is missing. It is reported
   before the run, never a silent pass; the user decides to run `/cross-repo-stitch` first or continue.
4. Mode: ask Smoke or Full (`[Answer]:` format). Smoke asks which repos changed.

## Step 2: Get every repo at its pinned commit
For each repo, in the order `node aire-workflow/hooks/multi-repo.js e2e-order .` prints:
1. Ask for a local path, or offer to clone `git` into a scratch folder outside every repo. Remember the
   answer in `tests/e2e/multi-repo/local-paths.json` (git-ignored; never committed).
2. `git fetch` and check out the pinned commit detached. A dirty tree in the user's own checkout → STOP for that
   repo and ask for a clean clone. Never reset or stash someone's work.
3. Record `repo → commit` in the run record. A pin that does not exist → STOP and list it.

## Step 3: Start and verify
Start each repo with its manifest `start` command, in the same order, and wait for its `health` check before
starting the next (timeout 120 s each, then STOP and report which repo is down, with its last log lines).
Use only localhost or hosts in `tests/e2e/automation/allowed-hosts.txt`. Secrets and databases come from the
user's environment, never from the manifest.

## Step 4: Run
Smoke: `node aire-workflow/hooks/multi-repo.js journeys . <changed,repos>` lists the journeys to run.
Full: every journey in `INDEX.md`. Run the matching Playwright specs from `tests/e2e/journeys/`, headed, as the
Playwright rules require. A listed journey with no spec is reported as `not automated`, never as a pass.

## Step 5: Failures become defects
For each failing journey, find the repo at fault (the step where the response or behaviour first diverges,
from the Playwright trace and the repos' logs). Raise a defect through `/raise-defect` content (title,
description, severity, environment, discovery activity) with label `repo:<name>`, the Epic ID, the commit
of every repo and the trace path. Unsure which repo → tag both and say so. If the failure shows the
reference doc was wrong, also say: fix it through `/cross-repo-stitch`, not only by patching the test.

## Step 6: Record and stop the repos
Write the run record `reports/e2e-regression/<ISO-date>-<mode>.md`: mode, repo → commit table, journeys run,
passed, failed, not automated, defects raised. Stop every process this run started. Audit with `Epic ID`
and `Repo`. Final message: counts, defects, and whether the cycle may proceed to sign-off.
