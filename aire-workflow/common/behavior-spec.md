# Behavior Specs — Gherkin, and Where It Lives

**Purpose**: the executable behavioural contract the code must satisfy. Two levels, nothing else.

**Load this file when**: writing a `.feature` file, or running the behavioural test gate.

**Only while the Gherkin Behaviour Tests extension is enabled.** It is an opt-in
(`extensions/testing/gherkin-behavior/`), asked in Requirements Analysis and recorded in
`## Extension Configuration`; a missing row means enabled. When the project answered `No`, this whole
file is out of scope: no `.feature` file is written, no step definitions, no B1/B2/B3 run, and every
unit records `behaviorB1`, `behaviorB2`, `behaviorB3` as `N/A` with the reason
`Gherkin Behaviour Tests disabled (Extension Configuration: No)` (`gherkin-behavior.md` Section 3).

---

## 1. Two files, two levels. That is the whole structure.

```text
spec/
├── plans/
│   └── architecture.md                              # ONCE per cycle — the system design
├── behavior.feature                                 # ONCE per cycle — cross-story journeys
└── behavior/
    ├── story-1.1.feature                            # one file per work unit
    ├── story-1.2.feature
    ├── bug-PROJ-123.feature
    └── enhancement-PROJ-456.feature
```

| File | Scope | Written when | Tagged with |
|---|---|---|---|
| `spec/plans/architecture.md` | Whole cycle | End of the design stages (STOP CHECKPOINT) | — |
| `spec/behavior.feature` | Whole cycle | End of the design stages (STOP CHECKPOINT) | `@REQ-<id>` |
| `spec/behavior/<work-unit>.feature` | One work unit | **At the STOP CHECKPOINT — all units at once, before ANY code is generated** (`common/planning-and-design-flow.md` MANDATORY STOP Step 1.7 / `implementation/specs-and-test-plans.md`) | `@AC-<n>` |

**Where they live**: `spec/` is a document root. On an epic cycle it is on the epic branch and never
reaches the Base Branch; a story run reads it from the docs worktree, `.aire-docs/spec/…`
(`common/branching-strategy.md` Section 4). A bug or enhancement cycle keeps it on the cycle branch.
Every script and test module that reads these files takes the location from **`AIRE_DOCS_DIR`** —
`.aire-docs` in a story run, `.` otherwise — so `${AIRE_DOCS_DIR:-.}/spec/behavior/` and
`${AIRE_DOCS_DIR:-.}/spec/behavior.feature`.

**`architecture.md` is written ONCE for the whole cycle — never per story.** A story does not get its
own architecture document. If a story needs architectural context, it reads the relevant section of
`spec/plans/architecture.md` directly.

**No other per-story spec files.** No `01-requirements.md`, no `02-architecture.md`, no
`04-constraints.md`, no per-story knowledge graph. That information already exists and is already
authoritative elsewhere — copying it per story only creates something that can drift:

| The agent needs | It reads |
|---|---|
| Acceptance criteria | the tracker item, and `spec/plans/stories.md` |
| Requirements text | `spec/plans/requirements.md` (via the story's `Covers` REQ-IDs) |
| Architecture and its constraints | `spec/plans/architecture.md` |
| Thresholds and quality floor | `tests/.evals/config.json` |
| Security rules | the Security Baseline extension |
| Existing-system truth | `spec/plans/atlas-deep-dive.md` (from Atlas — `helix-atlas-integration.md`) |

---

## 2. Writing the work-unit feature file

Written before the implementation — it is the contract, not a description of what got built.

**Where it is written**: at the STOP CHECKPOINT, for every work unit of the cycle in one
pass, and approved there as a design artifact (`common/planning-and-design-flow.md` MANDATORY STOP Step 1.7, `bug-fix.md` / `enhancement-implement.md`
Step 8.5 Item 4.5 — mechanics in `implementation/specs-and-test-plans.md`). The implement workflows
(`dev-implement` Step 4.5, `bug-fix-implement` Step 4.5, `enhancement-implement` Step 11.5) **read and
verify it; they backfill only a genuinely absent file, announced, and never rewrite an approved
scenario to match the code**. A real spec defect is raised with the user, amended and logged.

Because every unit's file therefore exists before any unit is built, `spec/behavior/` is populated with
specs for not-yet-implemented units. Section 6.0 defines which of them the gate actually runs.

1. **One `Scenario` per acceptance criterion, minimum.** An AC with several distinct outcomes gets a
   scenario per outcome. Every AC must appear.
2. **Tag every scenario with its AC**: `@AC-1`. The gate reports coverage by tag, and an AC with no
   scenario fails the gate.
3. **Name scenarios after the behaviour**, not the mechanism: `Successful prorated upgrade`, not
   `Test upgrade function`.
4. **Cover the failure paths.** Every error condition the acceptance criteria or the API contract name
   gets its own scenario. Happy paths only does not pass this gate.
5. **`Background:`** holds shared preconditions — fixture data, authenticated actor, system state.
6. **Steps describe business behaviour, never implementation**:
   - Yes: `Then the user's plan should be "PRO"`
   - No: `Then subscriptionRepository.update should have been called`
7. **Concrete, checkable values**: `Then a prorated charge of $10.00 is calculated`, not
   `Then the charge is correct`.
For example format given below:
```gherkin
Feature: Mid-Cycle Subscription Upgrade

  Background:
    Given a user "A" exists with ID "usr_123"
    And "A" has an active "STANDARD" subscription at $20/month
    And 15 days remain in the 30-day billing cycle

  @AC-1
  Scenario: Successful prorated upgrade
    When "A" requests an upgrade to "PRO" at $40/month
    Then a prorated charge of $10.00 is calculated
    And "A"'s plan becomes "PRO"
    And the response is 200 with proratedCharge 1000

  @AC-3
  Scenario: Payment declined during upgrade
    Given "A" has an expired card on file
    When "A" requests an upgrade to "PRO"
    Then "A"'s plan remains "STANDARD"
    And the response is 402 Payment Required
```

## 3. Writing the cycle-level `spec/behavior.feature`

Holds the journeys that span work units — the ones no single story owns and that only become
testable once several exist. Tagged `@REQ-<id>` against `requirements.md`.
Example format given below:
```gherkin
Feature: Subscription lifecycle — end to end

  @REQ-014 @REQ-021
  Scenario: A standard subscriber upgrades, is billed, and sees the new plan
    Given a new user signs up on the "STANDARD" plan          # story 1.1
    When they upgrade to "PRO" mid-cycle                       # story 1.3
    Then the prorated charge is taken                          # story 1.3
    And the billing history shows both entries                 # story 1.4
    And the portal displays "Pro Plan"                         # story 1.5
```

**Not a copy of the per-story scenarios.** If it only restates what individual stories already
cover, it is adding nothing — write the genuine cross-unit journeys, or record explicitly that the
requirement has none.

---

## 4. Step definitions and runner configuration

Step definitions live in the repo-root `tests/behavior/steps/` — never nested under `src/`, and
never under a brownfield `## Code Root` (that remapping applies to application code only). This is the
tree `tests/.evals/behavior/run.sh` mounts and executes inside Podman, so a step definition written
anywhere else is simply not found by the runner. Feature files live under `spec/`. They are in
different trees **on purpose**: a `.feature` file is an authored specification, a step definition is
source code, and `spec/` never holds source. On an epic cycle they are on different branches too: step
definitions ride the story branch, the `.feature` files stay on the epic branch (Section 1).

### 4.0 Locating the feature files — `AIRE_DOCS_DIR`, never a path relative to the step file

- A test module, step definition or runner config reaches a feature file as
  `<repo root>/${AIRE_DOCS_DIR:-.}/spec/behavior/<unit>.feature`, never as `../../spec/behavior/…`
  from its own location. The relative form finds nothing in a story run, where the features are under
  `.aire-docs/`.
- `run.sh` resolves each tier's feature files (under `AIRE_DOCS_DIR`); the stack-resolved runner runs
  exactly that set (for `pytest-bdd`, the modules bound to those files) and never re-globs `spec/`.
- The unit and regression suites never collect `tests/behavior/` (e.g. pytest `testpaths` limited to
  `tests/unit tests/api`): the story branch and the Base Branch carry no `.feature` file, so behaviour
  modules run only through `run.sh`, which reports a missing feature set as N/A (exit 3).

### 4.1 The runner MUST support explicit feature and step paths

Some BDD runners locate step definitions by walking up from the feature file looking for an
adjacent `steps/` directory. That discovery model is incompatible with this layout — it can never
reach `tests/behavior/steps/` from a feature under `spec/`.

**Choose a runner that accepts explicit paths. Never work around a runner's discovery model by
scattering bridge folders across the repo** — a `steps/` directory at the workspace root, a re-export
shim, or a copy of the feature files is a symptom of the wrong runner, not a solution. Nothing outside
`src/`, `tests/`, `spec/` and `tests/.evals/` may be created (`common/directory-structure.md`).

| Stack | Runner | Why it works | Configure with |
|---|---|---|---|
| Python | **`pytest-bdd`** — use this, not `behave` | `scenarios()` takes an arbitrary feature path; steps live in the test module or `conftest.py` | `scenarios(<absolute path built from AIRE_DOCS_DIR>)` in `tests/behavior/test_<unit>.py` |
| JS / TS | `@cucumber/cucumber` | `--import` / `--require` accept globs | `import` in `cucumber.cjs`; feature paths from `run.sh` on the command line |
| Java / Kotlin | Cucumber-JVM | `features` and `glue` are independent options | `@CucumberOptions(features=…, glue=…)` |
| Go | `godog` | Steps are registered in Go test code; features passed as paths | `godog.Options{Paths: […]}` |
| .NET | Reqnroll | Feature files are project items with a configurable path | `reqnroll.json` |

**Do not use `behave`.** It resolves `steps/` relative to the feature directory, which would force
step code inside `spec/`. `pytest-bdd` covers the same Gherkin surface with no adjacency requirement,
and reuses the project's existing pytest setup.

**Python reference shape:**

```python
# tests/behavior/test_story_1_1.py
import os
from pathlib import Path
from pytest_bdd import scenarios

REPO = Path(__file__).resolve().parents[2]
FEATURES = REPO / os.environ.get("AIRE_DOCS_DIR", ".") / "spec" / "behavior"
scenarios(str(FEATURES / "story-1.1.feature"))
```
```python
# tests/behavior/steps/billing_steps.py   — imported via conftest.py
from pytest_bdd import given, when, then
```

### 4.1a JS/TS: step files under `tests/behavior/steps/` cannot `require('@cucumber/cucumber')`
unless `NODE_PATH` says where to find it

`@cucumber/cucumber` is a devDependency of the JS/TS stack's own project (e.g. `src/frontend/`), so
`npm ci` installs it into `src/frontend/node_modules/`. Node's `require()` resolution walks UP from the
**requiring file's own directory**, not from the working directory the process was launched from — and
`tests/behavior/steps/` is a sibling of `src/frontend/`, not a descendant of it. A plain
`require('@cucumber/cucumber')` inside a step-definition file under `tests/behavior/steps/` therefore
finds nothing and fails: `Error: Cannot find module '@cucumber/cucumber'`. Installing the package
**globally** in the Containerfile (`npm install -g @cucumber/cucumber`) does not fix this either — a
global npm install is not on Node's default module-resolution path, it only puts the `cucumber-js`
*binary* on `PATH`.

**Rule**: when invoking cucumber-js against step files under `tests/behavior/steps/`, set `NODE_PATH`
to the JS/TS stack's own `node_modules` (e.g. `NODE_PATH=$(pwd)/src/frontend/node_modules cucumber-js
...`, resolved to the actual code root, never hardcoded) so `require()` calls from outside that
project's tree still resolve. Verify this by actually running a scenario end-to-end during bootstrap —
a container that merely *builds* proves nothing about whether the step files can load their own
dependencies (the same "build succeeding is not proof it runs" principle as Section 5.2.1).

### 4.2 Binding rules

- Bind the Gherkin vocabulary to `src/` through the application's public surface — HTTP endpoint,
  service method, CLI. Never reach into internals.
- Reuse steps across features. A vocabulary that drifts per feature is a maintenance failure.
- Keep the runner's config file in the repo root if its tooling requires it (`cucumber.cjs`,
  `pytest.ini`); keep everything else under `tests/.evals/behavior/`.

Bootstrap the runner if the repo has none, per `common/eval-framework.md` Section 2.3 — minimal
recommended config, announced. The step definitions and the root runner config are committed with the
work unit on its story branch; `tests/.evals/behavior/` is eval harness, committed on the epic branch
through `.aire-docs/` (`common/branching-strategy.md` Section 4 item 3).

---

## 5. Sandboxed execution — Podman, always

**EVERY behaviour tier — B1, B2 and B3 — runs inside a Podman container. There is no
"this tier does not need it" case.** The container is not a convenience for browser tests; it is what
makes the result *mean* something: an isolated runtime, a clean test database, the same image locally
and in CI. A scenario that passes on a developer's machine and fails in the pipeline is worse than no
scenario, because nobody trusts any result afterwards.

```text
tests/.evals/behavior/     # eval harness, on the epic branch — .aire-docs/tests/.evals/behavior/ in a story run
├── Containerfile          # runtime + project deps + the Gherkin runner
└── run.sh                 # THE entry point — developer, AIRE, and CI all call this
```

Every command below runs from the repository root — the main working tree that holds the code and
`tests/behavior/`, never from inside `.aire-docs/` — with `AIRE_DOCS_DIR` set first: `.aire-docs` in
a story run, `.` otherwise.

### 5.1 The ONLY permitted exception

Containerisation may be skipped if and only if Podman is not installed on the machine, proven by
an actual check:

```bash
command -v podman || echo "PODMAN NOT INSTALLED"
```

**Nothing else is a valid reason. Never reason your way out of the container.** All of the
following are FORBIDDEN justifications, and a run recorded with any of them is a gate violation,
not a passing tier:

- "this tier only exercises backend code, no browser needed"
- "the suite runs through TestClient, so no service is required"
- "no new dependency was introduced by this story"
- "it is faster natively"
- "the container adds no value for these scenarios"

The point is environment parity, not browser support. A backend suite is exactly the case where a
native run diverges — host Python version, a stale local venv, an OS package the runner lacks, a
database that happens to be running locally. Those are the failures the container exists to catch.

**When Podman genuinely is absent**: run natively, record
`"containerised": false, "reason": "podman not installed"` — that exact reason, nothing
invented — surface it loudly in the output, and mark the tier `PASS` with **`unverified parity — podman not
installed`** in its Result and evidence manifest (the status vocabulary stays PASS / FAIL / ERROR / N/A). **In CI this must never happen**: GitHub-hosted `ubuntu-*` runners ship with Podman, so
`containerised: false` in a CI run is a pipeline defect to fix, not a result to accept.

**PODMAN ONLY — never fall back to the Docker CLI.** If Podman is missing, that is the Section 5.1
exception (run natively, recorded); it is not a cue to try `docker`. One runtime keeps the image,
the flags and the rootless behaviour identical everywhere.
*(A `docker.io/...` prefix inside an image reference is the Docker Hub registry hostname, which
Podman pulls from normally. It is not the Docker CLI and is fine to use.)*

### 5.2 Building the image

- **Reuse before creating.** An existing `Containerfile`, `Dockerfile`, devcontainer or compose file
  that builds a working test environment wins — Podman builds a `Dockerfile` unchanged. Only generate
  one when nothing is reusable.
- **Build**: `podman build -t aire-behavior:local -f "${AIRE_DOCS_DIR:-.}/tests/.evals/behavior/Containerfile" .`
  (the context `.` is the repository root, so the Containerfile's `COPY` lines name code-tree paths).

**THE IMAGE MUST BE PROVEN TO BUILD BEFORE THE GATE IS DECLARED READY.** Run the build at
bootstrap and treat a non-zero exit as a blocking ERROR, quoting the real build output. Never
continue to `podman run` with an image that was not built: the run then treats `aire-behavior:local`
as a remote reference and fails with a confusing registry 404/denied, hiding the actual cause.

**The Containerfile must `COPY` every file its install step transitively needs.** Dependency
manifests reference each other — `requirements-dev.txt` containing `-r requirements.txt`,
`package.json` needing `package-lock.json`, a `pyproject.toml` needing its lock file. Copying only the
file named on the `RUN` line makes the build fail inside the container on a path that exists perfectly
well on the host.

  - **Before writing the COPY lines**, open each manifest and follow its includes one level at a time
    until nothing new is referenced. Copy every file in that closure.
  - Verify by building. A green build is the only acceptable evidence — reading the Containerfile is
    not.

```dockerfile
# WRONG - requirements-dev.txt does `-r requirements.txt`, which was never copied
COPY src/backend/requirements-dev.txt /tmp/
RUN pip install --no-cache-dir -r /tmp/requirements-dev.txt

# RIGHT - copy the whole closure, preserving the relative layout the manifest expects
COPY src/backend/requirements.txt src/backend/requirements-dev.txt /tmp/deps/
RUN pip install --no-cache-dir -r /tmp/deps/requirements-dev.txt
```

### 5.2.1 A tool that installs cleanly can still be broken at runtime — verify the engine, not just the build

`npm install`/`pip install` succeeding is not proof the tool actually runs. npm's own engine
mismatch (`EBADENGINE`) is a warning, not an install failure — a Gherkin runner can install cleanly
against a base runtime its own `engines` field forbids, and only refuse to run the first time a real
scenario executes. A green build is exactly the "looks like success" failure mode
`ci-pipeline-generation.md` Section 3.2.1 already warns about for the eval-tool install step — that
same warning applies here too, not just there. This is a STACK-AGNOSTIC rule: it applies to whichever
Gherkin runner a project resolves to (cucumber-js, pytest-bdd, a Java Cucumber plugin, `godog`, or any
other), never assuming one runner is universal.

**Rules:**

1. **Before pinning any Gherkin runner version** in this Containerfile, check its `engines` (or
   language-equivalent) requirement against the base image's already-installed runtime version.
   Never add a runner version without confirming compatibility with the runtime already provisioned
   in the same image.
2. **"The image builds" is not sufficient bootstrap proof for a newly added Gherkin runner.** Run the
   image once against a trivial real scenario (or the runner's own version/engine-check invocation —
   whichever actually exercises the engine gate) as part of bootstrap, before declaring the gate ready.
   This extends the "prove the image builds" requirement above to also prove the runner actually runs.
3. **When the runner version you want needs a newer runtime than the image already has, prefer pinning
   an OLDER runner version that's compatible with the EXISTING runtime** — the lower-risk fix, since it
   touches nothing else in the image (this is what actually resolved the observed incident: cucumber
   13.x downgraded to the newest 12.x release still compatible with the already-installed Node 20,
   rather than bumping Node). Only bump the base runtime itself if you specifically need runner
   features the older line lacks — and if you do, bump the runtime AND the runner version together, in
   the SAME commit, with a comment naming why. Never bump one without checking whether the other now
   needs to move too.

### 5.3 The pod: app + its data stores

Behaviour scenarios exercise real behaviour, so they need the real dependencies — **a test database,
not a mock**. Run the suite and its stores in a **pod** so they resolve each other by name:

```bash
podman pod create --name aire-beh -p 8000:8000

# every datastore the repo demonstrably needs, ephemeral, seeded fresh per run
podman run -d --pod aire-beh --name beh-db \
  -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test docker.io/library/postgres:16

podman run --rm --pod aire-beh -v "$PWD:/work:Z" -w /work \
  -e DATABASE_URL=postgresql://postgres:test@127.0.0.1/test \
  -e AIRE_DOCS_DIR="${AIRE_DOCS_DIR:-.}" -e AIRE_STORY_KEY=<work-unit-key> \
  -e AIRE_MERGED_UNITS="<resolved per Section 6.0>" \
  aire-behavior:local "bash ${AIRE_DOCS_DIR:-.}/tests/.evals/behavior/run.sh <tier>"

podman pod rm -f aire-beh          # always torn down, pass or fail
```

- **`AIRE_DOCS_DIR` and `AIRE_STORY_KEY` go in with `-e`.** `.aire-docs/` is inside the mounted repo, so
  the relative path resolves in the container as on the host. `run.sh` refuses to run (exit 2) when
  `.aire-docs/` exists but `AIRE_DOCS_DIR` is unset — a forgotten `-e` would otherwise find no feature
  file and report a false N/A. With no docs worktree (the Base Branch, CI) no feature file exists and
  every tier is N/A (exit 3). `AIRE_MERGED_UNITS` carries the live-resolved list of other units whose
  code is on this branch (Section 6.0) — the container has no PR-host access to resolve it itself.

- **Only a store the repo demonstrably needs** — evidenced by a compose file, a test config, or a
  connection string in test setup. Never invent one.
- **Ephemeral and seeded per run.** Never point a behaviour run at a developer's local database or
  any shared environment: a scenario that mutates shared state makes every later run
  non-reproducible.
- **Tear the pod down on every exit path**, including failure.
- **Rootless-safe**: `:Z` on mounts for SELinux hosts; never require `--privileged`.
- **`bash ${AIRE_DOCS_DIR:-.}/tests/.evals/behavior/run.sh <tier>` MUST be passed as ONE quoted string,
  never as separate trailing args.** The image's `ENTRYPOINT ["/bin/sh", "-c"]` (`behavior/Containerfile`) requires it:
  passed separately, POSIX `sh -c` assigns `<tier>` to the invoked shell's `$0`, not `run.sh`'s `$1` —
  `run.sh` then always sees an empty `$1` ("no tier supplied"), regardless of which tier was actually
  requested. This bit both the generated CI workflow and a local run before being caught.

### 5.4 Evidence must prove the sandbox

The `evidence-manifest.md` for every tier records the image reference and digest, the exact
`podman` command, the pod members, and `containerised: true`. A tier whose evidence cannot show
which image produced it has not demonstrated parity, whatever its scenarios reported.

**`run.sh <tier>` resolves tier membership itself** from the `spec/` layout and the Story Tracker,
both read under `AIRE_DOCS_DIR`. Never duplicate that logic in CI YAML — that is how local and CI
drift apart.

---

## 6. THE BEHAVIOUR GATE — three tiers

Widening scope. Each tier runs only once the previous is green.

| Tier | Runs | Proves | Loop |
|---|---|---|---|
| **B1** | This work unit's `<work-unit>.feature` | I built what was asked | SH-LOOP-7 |
| **B2** | Every **other ACTIVE** `.feature` file in `spec/behavior/` (Section 6.0) | I broke nobody else's behaviour | SH-LOOP-7 |
| **B3** | B1 ∪ B2 **+ `spec/behavior.feature`** | The requirement works end to end | SH-LOOP-8 |

```
Story 1.1 done                      → B1: 1.1   B2: N/A (no other unit's code here)
Story 1.2 done, 1.1 merged          → B1: 1.2   B2: 1.1
Story 1.3 done, 1.1 merged, 1.2 PR open → B1: 1.3   B2: 1.1 (1.2 excluded and named: not on this branch)
Story 1.5 done, 1.1–1.4 merged      → B1: 1.5   B2: 1.1–1.4   B3: all + spec/behavior.feature  ← last unit only
```

**Bug and enhancement cycles** use the same tiers — B1 is the fix's scenarios, B2 the entire existing
suite (the tier that matters most there: it proves the change broke nothing), B3 adds
`spec/behavior.feature`. Since there is one work unit, B3 runs on it — record that, do not pretend it
was skipped.

### 6.0 Which feature files are ACTIVE (the activation rule)

Every work unit's `.feature` file is written at the STOP CHECKPOINT, before any code exists
(Section 2). So `spec/behavior/` legitimately contains specs for units nobody has started, and for units
started but not merged. A story branch is cut from the Base Branch, so another unit's code and step
definitions are on it only once that unit's PR has merged **and the merge is in this branch's `HEAD`**.
The Doability Gate waits only for a story's own `Requires`, so an independent story is routinely built
while another unit's PR is still open or a teammate is mid-build. Running those contracts would fail on
undefined steps — a false negative, not a regression.

**A feature file is ACTIVE when its unit's code is on the branch under test.** `run.sh` resolves it:

1. **The unit under test (`AIRE_STORY_KEY`) is always active** — B1 is never subject to this rule, and
   B3 includes it. B2 excludes it (B2 is every *other* active file).
2. **Story Tracker rows** — read ONLY the `## Story Tracker` section of
   `runtime-artifacts/aire-state.md` and the `## Story Tracker Row` section of every
   `runtime-artifacts/stories/*/state.md` fragment (under `AIRE_DOCS_DIR`), matched on the `Story` or
   `Tracker ID` column by the unit key in the filename (`story-1.2` → `1.2`; `bug-PROJ-123` /
   `enhancement-PROJ-456` → that ticket). Every other table in those files (the dependency graph's
   inferred edges, PR feedback rounds) also carries story keys and never counts.
3. **Code on this branch** — for a started unit: its manifest fragment
   `tests/.evals/ci-manifest.d/<unit>.json` exists in the working tree (it rides the story PR, so it
   reaches the Base Branch only on merge; CI-enabled cycles only, and only when the unit wrote one), OR
   the unit is named in `AIRE_MERGED_UNITS`.

| State of the unit | Active? |
|---|---|
| `Ready for Development` (not started) | **No** — excluded from B2/B3, **named in the run's output** |
| Started, but its code is not on this branch (PR open, not raised, or merged after this branch was cut) | **No** — excluded from B2, **named separately**; B3 refuses to run (exit 2) |
| Started, and its code is on this branch | **Yes** |
| No tracker row for it, or no state file at all | **Yes** (conservative — preserves legacy behaviour) |

**Resolving `AIRE_MERGED_UNITS` (the invoking workflow, live, before B2 — every run of this gate).**
`run.sh` runs in Podman with no PR-host access, so the workflow resolves the fact and hands it in; the
rule itself stays only in `run.sh`. For every OTHER unit whose resolved row is past
`Ready for Development` and records a PR:

```bash
git fetch origin <base>
gh pr view <n> --json state,mergeCommit       # state MERGED -> take mergeCommit.oid
git merge-base --is-ancestor <mergeCommit.oid> HEAD && echo "on this branch"
```

Pass every unit that is MERGED **and** whose merge commit is an ancestor of `HEAD`, by its feature
basename (`AIRE_MERGED_UNITS="story-1.1 story-1.2"`). The ancestor check is what makes it exact for merge,
squash and rebase merges alike, and what excludes a PR merged after this branch was cut. Never derive
the list from the `Status` or `Merged` columns — `Status` stays `In Development` after merge until
Verification Engineer sign-off, and `Merged` is only refreshed by `ve-list-work`. When the PR host
cannot be queried (no `gh`, or a host it does not cover), leave the unit out: `run.sh` excludes and
names it rather than failing on code that may not be here; record the reason in the evidence. Reuse
this same lookup for Section 6.1 — it is one resolution per gate run, not two.

- **The epic-level pre-handoff smoke test** (`ci-pipeline-generation.md` Section 4.0.6) runs before any
  unit is started, so every file is inactive and B1/B2/B3 are all `N/A`, not errors. The same
  holds for any run whose eval key is not a work unit at all (`ci-*`, `ve-*`): all tiers `N/A`.
- Record the active/excluded split in the gate's evidence — both exclusion lists and the
  `AIRE_MERGED_UNITS` value passed. Never report an excluded unit as a pass.

### 6.1 Detecting the last work unit

**The trigger is PR MERGE STATE, never the tracker status label.** These are two different facts and
they lag each other: a story's PR merges during `dev-implement`, but its status only becomes
`Ready for Testing` later, when the Verification Engineer signs it off with `ve-list-work`. Keying B3 on the label means a
merged-but-not-yet-signed-off story reads as "still open", B3 defers forever, and the epic gate never
runs on any cycle.

**At B2-green time, for every OTHER work unit in this cycle, resolve its PR merge state:**

1. Read the `## Story Tracker` in `runtime-artifacts/aire-state.md` for each unit's `PR` and `Merged` columns.
2. **Verify live** — `gh pr view <n> --json state,mergedAt` — do not trust a stale `Merged` column.
3. A unit counts as done when its PR is `MERGED`. Its tracker status is irrelevant here:
   `In Development` with a merged PR is done for this purpose.

B3 also needs every other unit's code **on this branch** (Section 6.0): a PR merged after this branch
was cut is merged but absent. When the Section 6.0 lookup shows such a unit, bring the Base Branch in
first — `git fetch origin <base>` then `git merge --no-ff origin/<base>`, keeping both sides on a conflict
(the same procedure as `dev-implement` Section D Step 2.2) — re-run B1 and B2 on the merged result,
re-resolve `AIRE_MERGED_UNITS`, then run B3. `run.sh b3` refuses (exit 2) while any started unit is
still off-branch, so a partial B3 can never pass as the epic gate.

**This is the last work unit → RUN B3** when every other unit's PR is merged. That includes the common
case you will hit most: *the final story, with all previous stories implemented and their PRs merged,
still sitting at `In Development` awaiting Verification Engineer sign-off.* B3 runs. Do not defer it because a
status label has not moved yet.

**Only defer B3** when a unit genuinely has no merged PR — no PR raised, or one still open. Record
`B3: N/A — deferred, <n> units with unmerged PRs (<list with PR state>)`, naming each unit and the
actual state you observed. Never report a deferred B3 as a pass, and never defer on a status label
alone.

**Single-unit cycles** (bug, enhancement, or a one-story epic): there are no other units, so the
condition is satisfied immediately and B3 runs on that unit. Record that it ran on a single-unit
cycle — do not present it as skipped.

**Concurrency**: two developers finishing together may both see "all others merged" and both run B3.
Harmless — the same suite runs twice. Note it; do not add locking.

### 6.2 Verification and evidence

**Verification**: every scenario passes; for B1 every `@AC-<n>` in the story is executed; for B3 every
`@REQ-<id>` the cycle covers is executed.

**Evidence** per tier that runs → `reports/behavior-test-evidence/<key>/<b1|b2|b3>/` — a document, so in a story run `.aire-docs/reports/…`, committed on the epic branch (`b3/` only on the last work unit, when B3 runs; a deferred B3 creates no folder — `common/work-unit-artifacts.md` Section 1.1):
`behavior-test-run.log`, the mandatory machine-readable `behavior-test-report.*`, and an
`evidence-manifest.md` with the image ref + digest, the exact command, whether it ran containerised,
the tier's file set, and every scenario with its tag and result. `containerised` must be `true` — anything else is only valid under the Section 5.1 exception, with its exact reason. A raw log alone does not satisfy it.

### 6.3 Failure handling

- **B1 / B2 fail** → SH-LOOP-7, 3 attempts, then SH-4 (HALT + Retry-Limit Report).
- **B3 fails** → SH-LOOP-8, its own 3 attempts. An epic-scope failure is usually an integration
  gap *between* units, so it must not inherit a budget already spent on one story's retries.
- **Fix the code, never the scenario.** A scenario changes only when the AC or requirement it
  encodes genuinely changed — and then the AC, `requirements.md` and the tracker item are amended
  together and the reconciliation is logged. Deleting, skipping or `@ignore`-ing a scenario to go green
  is the exact analogue of deleting a failing unit test and is equally forbidden (SH-6).
- **A B2 failure is THIS unit's problem.** "That scenario belongs to another story" is not a
  defence — this unit turned it red, so this unit fixes it.

**N/A**: B1 only for a unit with no externally observable behaviour (pure build-config or docs change);
a unit with acceptance criteria is never N/A. B2 only when no other unit is active (Section 6.0) —
none started, or none of the started ones merged into this branch. Record why, with both exclusion
lists from `run.sh`'s output.
