# Multi-Repo Projects (no Atlas) — Identity Model

**Single source of truth** for running ONE project across several repositories. Applies only when
`runtime-artifacts/aire-state.md` has a `## Multi-Repo` section. A project without it behaves exactly as
before; nothing here is loaded or enforced for it.

## 1. Two kinds of workspace

| Role | What it is | Holds |
|---|---|---|
| `pm` | A folder with no code of its own: a separate folder, or `.aire-pm/` inside one repo (created by `bootstrap-pm` the first time a PM skill runs) | The epic's requirements, the full story set (every story with a `Repo`), the cross-repo reference doc. Never code. |
| `repo` | An ordinary AIRE repo | Its own epic cycle: only ITS stories in `## Story Tracker`, its own specs, tests and PRs. Runs `dev-implement` unchanged. |

## 2. The `## Multi-Repo` state section

In a `repo` workspace:
```
## Multi-Repo
- Role: repo
- This Repo: <name>
- Epic ID: <the shared epic or feature ID>
- PM Workspace: <path or remote of the PM workspace>
```
In the `pm` workspace:
```
## Multi-Repo
- Role: pm
- Epic ID: <the shared epic or feature ID>

| Repo | Path | Remote | Role | Base Branch |
|------|------|--------|------|-------------|
| backend | ../backend | git@host:org/backend.git | backend | main |
```
A `repo` workspace may carry the same repo table; its `Path` values resolve against that repo's root and
fall back to the sibling folder `../<name>`.

`This Repo` and every table `Repo` value are lowercase `[a-z0-9-]` names, unique in the project.

## 3. Story fields

Every story in `stories.md` / the tracker carries:
- `**Repo**: <name>` — exactly one repo. A story that needs two repos is split into one story per repo.
- `**External Requires**: <repo>#<story-id>[ (wait | interface)]` — optional, one per line. `wait` = do not
  start until that story's code is merged in its repo; `interface` = build against the agreed interface
  recorded in the reference doc. These never go into `requires` or `dependency-graph.yml`, so the
  Doability Gate and the graph stay single-repo.

## 4. Tracker markers (all four trackers)

| Tracker | Repo marker | Cross-repo epic link | Cross-repo story link |
|---|---|---|---|
| JIRA | label `repo:<name>` | normal Epic link (one project) | issue link, "is blocked by" |
| ADO | tag `repo:<name>` | normal parent link | work-item link, Predecessor |
| GITHUB | label `repo:<name>` | tracking issue in the PM repo; stories carry label `epic:<id>` (milestones are per repo) | line `Blocked by org/repo#N` in the body |
| LOCAL | `**Repo**:` in the story file | the shared Epic ID string | `**External Requires**:` line |

The marker is added at story creation (`common/tracker-sync.md` Section 3) and verified like every other label.

## 5. Ownership check (`dev-implement`, Story Selection)

After the story resolves, if `## Multi-Repo` has `Role: repo`: compare the story's `Repo` (tracker marker,
or the story file for LOCAL) with `This Repo`. Mismatch → STOP: name the story's repo and tell the user to
open that repo. A story with no `Repo` marker in a multi-repo project → STOP and ask for it to be fixed.
A `pm` workspace never runs `dev-implement`.

## 6. Audit

Every audit entry in a multi-repo project carries `**Epic ID**:` and `**Repo**:` (`common/audit-logging.md`
Section 5.1), so one search by Epic ID finds the history across repos.

## 7. Reference-doc stamps

`spec/plans/cross-repo/INDEX.md` stamps each repo with the commit it was read at. A repo is `current` when its
HEAD is the stamp, or when every commit since the stamp changed only files under `spec/plans/cross-repo/` (the
merged `[REF]` pull request itself). Any other change makes it `behind`.

## 8. Start from anywhere: find or create the PM workspace

The PM skills (`/pm-multi`, `/cross-repo-reference`, `/pm-plan`, `/cross-repo-stitch`, `/pm-status`) can be typed in
ANY workspace: a repo or the PM folder. Their first step ("Step 0.5: Where am I") is:

1. `node aire-workflow/hooks/multi-repo.js locate-pm .` prints the PM workspace that goes with this folder: this
   folder itself, a `.aire-pm/` folder inside it, the `PM Workspace` path in its own state, or a sibling folder
   (or a sibling repo's `.aire-pm/`) that is one.
2. **Found**: say so ("Using the PM workspace at <path>") and call that path `<pm-root>` from now on. Run
   scripts as `node aire-workflow/hooks/multi-repo.js <command> <pm-root>` from the folder you started in (every
   workspace has the framework), give file tools absolute paths under `<pm-root>`, and read repos only.
3. **Not found**: ask ONE call of the question tool (`AskUserQuestion`, Section 9 item 4), then create it:
   - **Where should the PM files live?** (A) **inside one of your repos**, under `.aire-pm/`, committed on that
     repo's base branch, so there is no extra repository to maintain (recommended; ask which repo, default the
     one you started in), or (B) **a separate folder** (suggest `../<project>-pm`; it becomes its own git repo
     and is not pushed anywhere unless the user adds a remote).
   - the name and local path of every other repo (this repo is added for you; offer the sibling folders),
   - the shared Epic ID (short, e.g. `EPIC-7`).
   Then run `node aire-workflow/hooks/multi-repo.js bootstrap-pm <pm-root> --epic <id> --repo <name>=<path> ...`
   where `<pm-root>` is `<chosen-repo>/.aire-pm` for (A) or the new folder for (B) (for (B) from a repo that has
   the framework add `--from .`). It writes `## Multi-Repo` (each repo's remote and base branch are read from the
   repo itself) and commits. For (A) the repo must be on its base branch and already have the framework. Show
   the resulting table and let the user correct anything before going on.
4. A skill that finds no PM workspace and may not create one (`/pm-status`) says so and points to `/pm-multi`.

**Committing PM files**: always `git -C <pm-root> add -A -- . ` then `git -C <pm-root> commit -m "<message>" -- .`
(the `-- .` keeps a PM folder that lives inside a repo from committing anything else). Never push PM files
without asking; for an `.aire-pm/` they sit on the home repo's base branch, so say which repo and branch.

PM files never land anywhere except `<pm-root>`, whichever folder the user started in. A repo that holds
`.aire-pm/` is still an ordinary repo: its own epic cycle, `spec/` and `runtime-artifacts/` are separate from it,
and commits that touch only `.aire-pm/` do not make its reference-doc stamp stale.

## 9. Talking to the user (every multi-repo agent)

The user is usually seeing this flow for the first time, so these agents are verbose on purpose:

1. **Open with the plan.** Before doing anything, list the steps ("Step 1 of 6 ... Step 6 of 6"), one plain
   sentence each, say which steps need a decision from the user, and say what will NOT be touched
   (for example "your repos are only read until you approve").
2. **Announce each step** (`Step 3 of 6: Check the code against the docs. Why: a doc can be out of date.`)
   and **report its result** with real numbers from commands ("read 2 repos, verified 5 interfaces, dropped 1").
3. **Explain jargon once.** "Stamp" = the commit a repo was read at. "Deep dive" = the repo's own
   reverse-engineering docs. "Reference doc" = the shared description of what each repo offers and uses.
4. **Ask inside Claude, with the question tool (`AskUserQuestion`), never as a typed "reply Q1: A, Q2: B" list.**
   One call holds up to 4 related questions, each with 2 to 4 options. Every option's description says what it does; the
   recommended option comes first, marked "(Recommended)". The user can always pick "Other" and type, so free-text
   answers (an Epic ID, a path) are asked the same way: offer your best guess as an option and let them type another.
   Put the facts a decision depends on in the question text itself (the user may see only the question dialog): the
   current branch, what is uncommitted, what the choice will change. Only when the tool is not available (a
   non-interactive run) fall back to a plain lettered question in the chat, one block at a time.
5. **When it stops**, say where and why, how to fix it (exact command and the folder to run it in) and what to
   type afterwards to resume: `Stopped at step 2 of 6: the frontend has no deep dive. Fix: cd <path>, start claude,
   type /reverse-engineering-root, commit what it writes. Then run /cross-repo-reference again.`
6. **Close with three short blocks**: `What I did`, `What changed and where` (folders, branches, pull requests,
   each by name), and `Next step`: the exact folder to open and the exact thing to type, in order. If a
   human action sits in between (merge pull requests), say that first.

## 10. The cross-repo documents a developer reads

A cross-repo story is never built blind. Two kinds of document, both in every repo, give the developer the other
repo's side. Both are deep: a developer must be able to call the other repo's code from them without opening it.

1. **The repo files, `spec/plans/cross-repo/<repo>.md`** (`backend.md`, `frontend.md`, any other repo's name).
   One per repo, kept on the Base Branch, refreshed by `/cross-repo-reference` and `/cross-repo-stitch`. They last
   across epics. Format: `agents/cross-repo-reference-agent.md`, section "What you produce".
2. **The epic context doc, `spec/plans/cross-repo-context.md`.** One per epic, written by `/pm-plan`, identical in
   every repo that has a story. It lives on the epic branch, so `archive-epic` archives it with the rest of
   `spec/`; the next epic writes a new one. Required headings (checked by `check-slice`):

```markdown
# Cross-Repo Context - <Epic ID>: <epic name>

## Epic Summary
Why the epic exists, in plain words, and what "done" means across all repos.

## Story Map
| Story | Repo | Needs (External Requires) | Used by (Consumed By) | Build order |

## End-to-End Flow
Numbered steps of each user journey across repos, naming the repo and the interface at each step.

## Contracts
One block per interface that crosses a repo line, for this epic: provider repo and story, consumer repo and story,
method and path (or topic), request fields with type and required/optional, response fields, status codes and error
body, auth, validation rules, a sample request and response, and the source `Evidence: <repo>:<path:line>`.

## Touchpoints per Repo
For each repo: the modules and files this epic changes or reads, the patterns and libraries to follow, and the
tests that must keep passing. Source files named.

## Sequencing
What must merge first, what can be built against the agreed interface in parallel.

## Risks and Open Questions
Anything the code could not confirm. An open question blocks a story that depends on it.
```

`dev-implement` reads both kinds when it builds a story that has `External Requires` or `Consumed By`
(`implementation/story-selection.md` Step 3.6). A story that needs an interface neither kind describes does not start.
