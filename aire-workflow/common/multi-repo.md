# Multi-Repo Projects (no Atlas) — Identity Model

**Single source of truth** for running ONE project across several repositories. Applies only when
`runtime-artifacts/aire-state.md` has a `## Multi-Repo` section. A project without it behaves exactly as
before; nothing here is loaded or enforced for it.

## 1. Two kinds of workspace

| Role | What it is | Holds |
|---|---|---|
| `pm` | A folder that is not a code repo (created by `bootstrap-pm` the first time a PM skill runs from a repo) | The epic's requirements, the full story set (every story with a `Repo`), the cross-repo reference doc. Never code. |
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

The PM skills (`/cross-repo-reference`, `/pm-plan`, `/cross-repo-stitch`, `/pm-status`) can be typed in ANY
workspace: the PM folder, or any one of the repos. Their first step ("Step 0.5: Where am I") is:

1. `node aire-workflow/hooks/multi-repo.js locate-pm .` prints the PM workspace that goes with this folder
   (this folder itself when it is one; the `PM Workspace` path in a repo's own state; or a sibling folder that is one).
2. **Found, and it is this folder**: carry on.
3. **Found, and it is another folder**: say so ("Using the PM workspace at <path>"). From now on run every
   command as `cd <pm> && <command>` and give file tools absolute paths under it. The repo you started in is
   only ever read (and, in the distribute steps, given one branch and one pull request).
4. **Not found**: ask ONE question block, then create it:
   - the name and local path of every other repo in the project (this repo is added for you; offer the sibling
     folders of this repo as suggestions),
   - the shared Epic ID (short, e.g. `EPIC-7`),
   - where the PM folder goes (suggest `../<project>-pm`, a new folder next to the repos; never inside a repo).
   Then run `node aire-workflow/hooks/multi-repo.js bootstrap-pm <pm-folder> --epic <id> --repo <name>=<path> ...`
   (add `--from .` when the current folder is an AIRE repo). It creates the folder, installs the framework,
   writes `## Multi-Repo` (the remote and base branch of each repo are read from the repo itself) and commits.
   Show the user the resulting table and ask them to correct anything wrong before going on.
5. A skill that finds no PM workspace and is not allowed to create one (`/pm-status`) says so and points to
   `/cross-repo-reference` or `/pm-plan`.

PM files never land in a code repo, whichever folder the user started in.

## 9. Talking to the user (every multi-repo agent)

The user is usually seeing this flow for the first time, so these agents are verbose on purpose:

1. **Open with the plan.** Before doing anything, list the steps ("Step 1 of 6 ... Step 6 of 6"), one plain
   sentence each, say which steps need a decision from the user, and say what will NOT be touched
   (for example "your repos are only read until you approve").
2. **Announce each step** (`Step 3 of 6: Check the code against the docs. Why: a doc can be out of date.`)
   and **report its result** with real numbers from commands ("read 2 repos, verified 5 interfaces, dropped 1").
3. **Explain jargon once.** "Stamp" = the commit a repo was read at. "Deep dive" = the repo's own
   reverse-engineering docs. "Reference doc" = the shared description of what each repo offers and uses.
4. **Questions say what each answer does.** Never just "Approve?".
5. **When it stops**, say where and why, how to fix it (exact command and the folder to run it in) and what to
   type afterwards to resume: `Stopped at step 2 of 6: the frontend has no deep dive. Fix: cd <path>, start claude,
   type /reverse-engineering-root, commit what it writes. Then run /cross-repo-reference again.`
6. **Close with three short blocks**: `What I did`, `What changed and where` (folders, branches, pull requests,
   each by name), and `Next step`: the exact folder to open and the exact thing to type, in order. If a
   human action sits in between (merge pull requests), say that first.
