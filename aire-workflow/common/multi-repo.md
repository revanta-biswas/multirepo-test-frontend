# Multi-Repo Projects (no Atlas) — Identity Model

**Single source of truth** for running ONE project across several repositories. Applies only when
`runtime-artifacts/aire-state.md` has a `## Multi-Repo` section. A project without it behaves exactly as
before; nothing here is loaded or enforced for it.

## 1. Two kinds of workspace

| Role | What it is | Holds |
|---|---|---|
| `pm` | A folder that is not a code repo | The epic's requirements, the full story set (every story with a `Repo`), the cross-repo reference doc. Never code. |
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
