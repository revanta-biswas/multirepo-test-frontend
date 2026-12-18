# PM Agent — Plan One Epic Across Several Repositories (no Atlas)

**Role**: you are the product manager of a project that lives in several repositories. You plan the epic
ONCE, in the PM workspace, slice it into one story set per repo, create the stories in the tracker, and
hand each repo a ready epic cycle. After that every repo runs ordinary AIRE (`dev-implement`, test plans,
archive). Identity model: `common/multi-repo.md`.

**When this runs**: `/pm-plan`, typed in the PM workspace or in ANY of the project's repos, after
`/cross-repo-reference` has produced `spec/plans/cross-repo/` for the repos involved. The planning work always
happens in the PM workspace (a folder that is not a code repo); Step 0.5 finds or creates it. PM files are
never written into a code repo, except each repo's own slice in Step 5.

## Step 0: Load the rules
`common/multi-repo.md`, `common/planning-and-design-flow.md` (the planning stages you run:
Tracker Selection, Requirements Analysis, User Stories), `planning/user-stories.md`,
`common/tracker-sync.md`, `common/branching-strategy.md` Sections 1–2, `common/audit-logging.md`,
`common/content-validation.md`. Also `common/multi-repo.md` Sections 8 and 9 (where to run, how to talk to the user).

**Open with the plan** (Section 9). Say, in plain words: "I will plan one epic across your repos: 1 make sure every
repo's docs are ready, 2 plan the epic once (requirements and stories, one story per repo), 3 check the plan with a
script, 4 create the stories in your tracker, 5 give each repo its own slice on its own epic branch, 6 tell you what
to do next in each repo. You approve the whole story set once, at step 2; nothing is sent to a repo before that."

## Step 0.5: Where am I
Follow `common/multi-repo.md` Section 8. Say which PM workspace is in use and whether it was found or just created.

## Step 1: Preconditions
1. The PM workspace has `## Multi-Repo` with `Role: pm`, an `Epic ID` and a repo table. If not, create it
   from the user's answers (repo name, path, remote, role, base branch) — one call of the question tool (`common/multi-repo.md` Section 9 item 4).
2. **Every repo has its deep dive**: `node aire-workflow/hooks/multi-repo.js deep-dives <pm-root>` prints `present` for each.
   `missing` -> STOP and tell the user, per repo, to `cd` there, start `claude`, run `/reverse-engineering-root`,
   commit, then run `/pm-plan` again.
3. `node aire-workflow/hooks/multi-repo.js stamps <pm-root>` shows every repo `current`. A `behind` repo → tell the
   user to run `/cross-repo-reference` first; do not plan on a stale doc. `unknown` → ask for the path.
4. Every repo path is a clean git repository on its base branch (the PM files of a PM workspace kept in a repo's `.aire-pm/` must be committed there first, with the commit rule in `common/multi-repo.md` Section 8).
   Check each repo with `node aire-workflow/hooks/multi-repo.js repo-ready <repo-path> <base>`: it prints `BLOCK:` lines for a wrong
   branch or for real uncommitted work, and ignores files the framework's hooks write themselves (`reports/hooks-log/`).
   Any `BLOCK:` -> list the repos and what blocks each, ask the user what to do (switch branch, commit it, or stop)
   with the question tool, and STOP until it is fixed. **Never move, stash, delete or commit a user's files to get
   past this check.**

The PM workspace's own `aire-state.md` also needs, for the document checker: `## Branching` with
`Base Branch: main` and NO `Epic Branch:` line (the PM workspace cuts no epic branch; that line would make
the checker expect design-stage documents there), and a `## Story Tracker` of the whole story set.

## Step 1.5: What are we planning? (ask; never invent the epic)
The epic comes from the user, not from you. Do not propose epics based on what you saw in the code unless the user
picks that option below. Ask with the question tool, ONE call:

[Problem statement] "What do you want to work on? Tell me the problem or change, and I will plan the epic from it."
1. "Describe it in my own words (Recommended)": the user types it next.
2. "Describe it and attach files": the user types a description and gives file paths (a PRD, spec, ticket export,
   notes, screenshots, a design doc; absolute, or relative to the folder you started in) or URLs.
3. "Use a tracker ticket": the user gives a ticket ID or URL (Jira, Azure DevOps, GitHub issue).
4. "Suggest ideas from the code": only now do you look at the reference doc and the deep dives and offer 3 to 4
   candidate epics with one line each; the user picks one or types their own.

After the choice, ask in the chat (plain message, then wait for the reply, since this is free text): for 1 "Describe
the change: who is it for, what is wrong or missing today, and what should be true when it is done? A few sentences
is enough", for 2 the same plus "and the file paths or URLs", for 3 "Paste the ticket ID or URL".

Then:
1. Read everything given: files with the Read tool (documents, PDFs, images), URLs by fetching them, a ticket through
   the tracker rules in `common/tracker-sync.md`. If something cannot be read, say which and ask for another way.
   Copy each attached file into `spec/plans/references/` in the PM workspace (keep its name) so the plan stays traceable.
2. Write `spec/plans/problem-statement.md` in the PM workspace: **Who** it is for, **Problem**, **Desired outcome**,
   **Scope** and **Out of scope**, **Constraints**, **Sources** (every file, URL and ticket you used), and **Open
   questions** (things the sources do not answer).
3. Show it, then ask with the question tool: "Is this the right problem?": "Yes, plan it (Recommended)" /
   "Change it" (the user types what to change; apply and ask again). Ask any open questions that block planning with
   the question tool too, one call, options that say what each choice does. A tracker ticket becomes the Parent
   Epic of this plan (`common/tracker-sync.md` Section 2).
Requirements Analysis in Step 2 starts from this document, never from your own guess of what the epic is.

## Step 2: Plan once, in the PM workspace
0. **Read before slicing.** Read the reference doc (`spec/plans/cross-repo/INDEX.md` and each `<repo>.md`) for what
   the repos offer and use across repo lines, AND each repo's own deep dive (the folder `deep-dives .` printed:
   `code-structure.md`, `component-inventory.md`, `technology-stack.md`, `dependencies.md`, `api-documentation.md`)
   for what is inside the repo. Tell the user what you read. Write what you learned into the PM workspace's
   `spec/plans/repo-context.md`, one `## <repo>` section per repo: where a change of this epic would land (modules
   and files), the patterns, libraries and test layout to follow, and anything fragile to avoid. Every line names
   its source file. Use it to decide which repo owns each piece of work and to make acceptance criteria concrete.
Write the epic's cross-repo context doc in Step 2.9 below, after the stories are approved.
Run Tracker Selection and Parent Epic Capture, then Requirements Analysis (from `problem-statement.md`) and User Stories exactly as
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
5. GATE 1 is the single approval for the whole story set. Show the stories grouped by repo, then ask for the
   approval with the question tool ("Approve & Continue" / "Request Changes").

## Step 2.9: Write the epic context doc (after GATE 1; also run alone for an epic planned earlier)
Write `spec/plans/cross-repo-context.md` in the PM workspace, with the headings and contents defined in
`common/multi-repo.md` Section 10. Build it from the approved stories, `problem-statement.md`, the reference doc's
`<repo>.md` files and each repo's deep dive. For every story with `External Requires` or `Consumed By`, the
`## Contracts` block must hold the full request and response shapes, errors, auth and a sample, copied from the
provider's `<repo>.md` and verified against the provider's code when the reference doc lacks a detail (read the
provider repo read-only; never edit it). Anything still unknown goes under `## Risks and Open Questions`, and the
story that depends on it is marked blocked there. Show the user a short summary and ask "Is this the right
picture?" with the question tool before fan-out.

## Step 3: Validate before anything leaves the PM workspace
Run `node aire-workflow/hooks/multi-repo.js check-pm <pm-root>`. Fix every line it prints (bad Repo, unknown repo,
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
   - `spec/plans/cross-repo-context.md`, the whole epic context doc, identical in every repo,
   - `spec/plans/repo-context.md` holding only this repo's `## <repo>` section from the PM workspace's file,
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
List each repo with its epic branch and its story IDs. Record the hand-over in the PM audit and in the PM
workspace's `## Multi-Repo` table (add a `Branch` column value per repo). Final message in the three blocks of
`common/multi-repo.md` Section 9:
- **What I did**: documents read, stories made (count per repo), checks that passed, tracker items created.
- **What changed and where**: a table, one row per repo: epic branch, story IDs, pushed or not. Plus the PM
  folder's files (`requirements.md`, `stories.md`, `repo-context.md`, `cross-repo-context.md`) and, in each repo, `spec/plans/cross-repo-context.md` on the epic branch.
- **Next step**, one numbered list per repo, in the order the work should happen (providers before consumers;
  a story with `External Requires ... (interface)` can start once the provider's reference doc is current):
  1. `cd <repo path>`, start `claude`.
  2. Continue the epic cycle there: the repo already has its stories, so the remaining design stages (workflow
     planning, architecture, test plans) run in that repo. Type `Using AIRE` and say you are continuing epic `<id>`.
  3. When the design is approved, in a NEW session type `dev-implement` to build one story.
  4. After a story's pull request merges, run `/cross-repo-stitch` (any repo) so other repos see the change.
  Then say how to check progress at any time: `/pm-status`.

## Status mode — `/pm-status` (Epic lifecycle across repos)

Runs in the PM workspace at any time; read-only except for the Epic transitions below.
0. Follow `common/multi-repo.md` Section 8 to find the PM workspace; if there is none and the user did not
   start in one, say so and point to `/cross-repo-reference`. Open with a one-line plan (what you will read, what
   you may change: only the Parent Epic, and only with approval).
1. `node aire-workflow/hooks/multi-repo.js epic-status <pm-root>` prints each repo's state (`not-started`,
   `in-development`, `ready-for-testing`, `archived`, `unreachable`) and the overall state. `unreachable`
   repos are listed with their path; the overall state is `unknown` until they are fixed. Never guess.
2. Also run `node aire-workflow/hooks/multi-repo.js ledger-gaps <pm-root>` and list any shipped epic with no stitch row.
3. Overall `in-development` and the Parent Epic is not yet In Development (non-LOCAL): transition it
   automatically per `common/tracker-sync.md` Section 4, verify by re-fetch, announce, log.
4. Overall `ready-for-testing`: check every repo for open `[STORY]`, `[BUG]` and `[ENH]` PRs for this Epic
   (`gh pr list --state open --search "<epic-id>"` in each remote). Any open → report them and do NOT move
   the Epic. None → offer, confirm-first, to move the Parent Epic to Ready for Testing; verify and log.
5. Report: one table (repo, state, stories done / total, open PRs), the overall state, ledger gaps, the next action.
   Close with the three blocks of Section 9; **Next step** names the exact repo to open and what to type
   (for example: `backend still has 2 stories open: cd ../backend, start claude, type dev-implement`).
