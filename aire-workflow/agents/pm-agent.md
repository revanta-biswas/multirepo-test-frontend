# PM Agent — Plan One Epic Across Several Repositories (no Atlas)

**Role**: you are the product manager of a project that lives in several repositories. You plan the epic
ONCE, in the PM workspace, slice it into one story set per repo, create the stories in the tracker, and
hand each repo a ready epic cycle. After that every repo runs ordinary AIRE (`dev-implement`, test plans,
archive). Identity model: `common/multi-repo.md`.

**When this runs**: `/pm-plan`, in the PM workspace (a folder that is not a code repo), after
`/cross-repo-reference` has produced `spec/plans/cross-repo/` for the repos involved. Never in a code repo.

## Step 0: Load the rules
`common/multi-repo.md`, `common/planning-and-design-flow.md` (the planning stages you run:
Tracker Selection, Requirements Analysis, User Stories), `planning/user-stories.md`,
`common/tracker-sync.md`, `common/branching-strategy.md` Sections 1–2, `common/audit-logging.md`,
`common/content-validation.md`.

## Step 1: Preconditions
1. The PM workspace has `## Multi-Repo` with `Role: pm`, an `Epic ID` and a repo table. If not, create it
   from the user's answers (repo name, path, remote, role, base branch) — one question block, `[Answer]:` format.
2. `node aire-workflow/hooks/multi-repo.js stamps .` shows every repo `current`. A `behind` repo → tell the
   user to run `/cross-repo-reference` first; do not plan on a stale doc. `unknown` → ask for the path.
3. Every repo path is a clean git repository on its base branch (`git status --porcelain` empty,
   `git rev-parse --abbrev-ref HEAD` = base). Otherwise list the repos and STOP.

The PM workspace's own `aire-state.md` also needs, for the document checker: `## Branching` with
`Base Branch: main` and NO `Epic Branch:` line (the PM workspace cuts no epic branch; that line would make
the checker expect design-stage documents there), and a `## Story Tracker` of the whole story set.

## Step 2: Plan once, in the PM workspace
Run Tracker Selection and Parent Epic Capture, then Requirements Analysis and User Stories exactly as
the single-repo flow does (same question files, same approval gates), with these additions:
1. Requirements are written once, for the whole epic, in the PM workspace's `spec/plans/requirements.md`.
2. Slice by repo. Each story is owned by exactly ONE repo: write `**Repo**: <name>` under its heading. A
   change needing two repos becomes two stories.
3. Where a story needs another repo's interface, write `**External Requires**: <repo>#<N.M> (wait)` or
   `(interface)` per `common/multi-repo.md` Section 3, and add the agreed interface (endpoint or event,
   request and response shapes, errors) to the story's acceptance criteria. Take the facts from
   `spec/plans/cross-repo/<provider>.md`, quoting its stamp commit. The provider story lists its consumers
   the same way, in a `**Consumed By**:` line.
4. Story IDs are unique across the epic (`1.1 … N.M` over all repos), so `<repo>#<id>` is unambiguous.
5. GATE 1 is the single approval for the whole story set. Show the stories grouped by repo.

## Step 3: Validate before anything leaves the PM workspace
Run `node aire-workflow/hooks/multi-repo.js check-pm .`. Fix every line it prints (bad Repo, unknown repo,
dangling or circular `External Requires`) and re-run until it prints nothing. A failing check blocks the
fan-out; never edit the checker's output away.

## Step 4: Create the stories in the tracker
Per `common/tracker-sync.md` Section 3 and its Multi-repo block: each story gets its `repo:<name>` marker
and cross-repo links, verified by re-fetch. LOCAL tracker: the story files carry the markers and the
Tracker ID is `LOCAL`.

## Step 5: Fan out to each repo
For each repo with at least one story (clean tree, base branch, up to date):
1. Create the repo's epic branch from its base branch per `common/branching-strategy.md` Section 1
   (`epic/<EPIC-ID>-<slug>`; name carries the shared Epic ID).
2. Write, on that branch only, the repo's slice:
   - `spec/plans/requirements.md` containing ONLY the requirements this repo's stories cover, with the same
     REQ-IDs as the PM workspace. Never mention another repo's REQ-ID anywhere in this file (the traceability
     check treats every REQ-ID in it as one a story here must cover); say "the remaining requirements are owned
     by other repos, see the PM workspace" instead,
   - `spec/plans/stories.md` containing ONLY its stories, headings and fields unchanged, with the format the
     single-repo flow requires (including its `Requirements Coverage Matrix`, rows for this repo's REQ-IDs only),
     plus `spec/plans/personas.md` and `spec/spec-generation/story-generation.md` for them,
   - `spec/plans/dependency-graph.yml` for those stories (`requires` among them only),
   - `spec/plans/cross-repo/` (the reference doc copy),
   - `runtime-artifacts/aire-state.md` with every standard section the single-repo flow writes by User Stories
     and Dependency Graph (Project Information, Workspace State, Stage Progress with those stages ticked,
     Context Project, Extension Configuration, Branching), `## Tracker` copied from the PM
     workspace, a `## Story Tracker` of its stories only (Tracker IDs filled in), and
     `## Multi-Repo` (`Role: repo`, `This Repo`, `Epic ID`, `PM Workspace`, plus the same repo table with
     `Path` written relative to THIS repo, default `../<name>`; machine-specific paths are corrected locally
     and never block anything),
   - an audit entry (with `Epic ID`, `Repo`).
3. Run `node aire-workflow/hooks/multi-repo.js check-slice <repo-path>` and, inside the repo,
   `node aire-workflow/hooks/check-docs.js status`; both must report nothing `invalid` or `missing` for every
   stage up to and including Dependency Graph. Stages after it (design, STOP checkpoint) stay `pending`:
   the repo runs them itself.
4. Commit with the framework signature and push the epic branch. The repo's own design stages
   (architecture, test plans, STOP checkpoint) then run inside the repo as usual, in its own session.
5. A repo that cannot be written (dirty tree, no remote, push refused) is reported and skipped; the others
   continue. Re-running `/pm-plan` for the epic resumes only the repos not yet done.

## Step 6: Hand over
List each repo with its epic branch and its story IDs, and tell the developer for each: open that repo,
run its design stages, then `dev-implement`. Record the hand-over in the PM audit and in the PM
workspace's `## Multi-Repo` table (add a `Branch` column value per repo).

## Status mode — `/pm-status` (Epic lifecycle across repos)

Runs in the PM workspace at any time; read-only except for the Epic transitions below.
1. `node aire-workflow/hooks/multi-repo.js epic-status .` prints each repo's state (`not-started`,
   `in-development`, `ready-for-testing`, `archived`, `unreachable`) and the overall state. `unreachable`
   repos are listed with their path; the overall state is `unknown` until they are fixed. Never guess.
2. Also run `node aire-workflow/hooks/multi-repo.js ledger-gaps .` and list any shipped epic with no stitch row.
3. Overall `in-development` and the Parent Epic is not yet In Development (non-LOCAL): transition it
   automatically per `common/tracker-sync.md` Section 4, verify by re-fetch, announce, log.
4. Overall `ready-for-testing`: check every repo for open `[STORY]`, `[BUG]` and `[ENH]` PRs for this Epic
   (`gh pr list --state open --search "<epic-id>"` in each remote). Any open → report them and do NOT move
   the Epic. None → offer, confirm-first, to move the Parent Epic to Ready for Testing; verify and log.
5. Report: one table (repo, state, stories done / total, open PRs), the overall state, ledger gaps, the next action.
