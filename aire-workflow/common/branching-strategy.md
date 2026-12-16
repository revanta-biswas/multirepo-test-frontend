# Branching Strategy (Base Branch ← Story Branches; Epic Branch for Documents; Bug/Enhancement Branch)

**Purpose**: Single source of truth for ALL git branching in aire. Loaded by Workspace Detection (epic branch creation), Requirements Analysis Step 10 (epic branch commit and push), `workflows/dev-implement.md` (story branches and the docs worktree), the mid-epic workflows, the Verification Engineer's skills, `archive-epic`, and the bug and enhancement workflows (Section 6).

## The Model

```text
main  (the Base Branch — whatever branch the workflow started on)
 ├── epic/PROJ-50-payment-portal         ← DOCUMENTS ONLY: spec/, runtime-artifacts/, reports/, tests/.evals/
 ├── test-plans/PROJ-50-payment-portal   ← TEST PLANS ONLY: the [TEST] PR into the Base Branch (Section 7)
 ├── story/1.1-user-registration         ← CODE ONLY: cut from the Base Branch, [STORY] PR into it
 ├── story/1.2-login-endpoint            ← cut from the Base Branch
 └── story/2.1-profile-page              ← cut from the Base Branch once 1.1 is merged into it
```

- **Base Branch** — the branch the workflow started on. Story PRs merge into it by default (the developer
  may choose another target at the PR — Section 5), so each story's code reaches it on its own.
- **Epic branch** → created ONCE at workflow start from the Base Branch and carries **only the cycle's
  documents and eval harness**: `spec/`, `runtime-artifacts/`, `reports/`, and `tests/.evals/` (config,
  rubrics, scripts, behaviour image) with the CI pipeline file written at the STOP CHECKPOINT. It never
  carries application code, `tests/unit/`, `tests/api/`, `tests/behavior/` or `tests/e2e/`. At cycle end
  `archive-epic` moves the cycle's documents into `aire-archives/` and the `[EPIC]` PR carries the archive
  (and the eval harness) to the Base Branch.
- **Story branches** → one per story at `dev-implement`, cut from the refreshed Base Branch, carrying
  **only code and tests** (`src/` or the recorded Code Root, `tests/unit/`, `tests/api/`,
  `tests/behavior/` step definitions, `tests/e2e/`, and the unit's own
  `tests/.evals/ci-manifest.d/<work-unit-key>.json`).
- **Docs worktree** → during a story run the epic branch is checked out beside the code at `.aire-docs/`
  (Section 4): the run's documents are committed to the epic branch while its code is committed to the
  story branch.
- **Test plans** → the one document set that reaches the Base Branch during the cycle. They live in
  `test-plans/<cycle>/`, published by their own `[TEST]` PR (Section 7), so parallel epics on the same
  Base Branch never touch each other's files.
- **Behaviour contracts** (`spec/behavior/<unit>.feature`, `spec/behavior.feature`) are documents: they
  stay on the epic branch and never reach the Base Branch. A story run reads them through `.aire-docs/`
  (`common/behavior-spec.md`).

---

## 1. Epic Branch Creation (at workflow start — automatic)

Runs during Workspace Detection, AFTER the runtime-artifacts/aire-state.md resume check and Parent Epic capture. Skip if `## Branching` already exists in `runtime-artifacts/aire-state.md` (resumed project) — verify the recorded epic branch still exists and switch to it.

1. Record the **Base Branch**: `git branch --show-current` — the branch story PRs merge into by default and the epic branch is cut from. It is NOT assumed to be `main`; use whatever the repo is on, and announce it so a wrong start is caught now:
   ```text
   Base Branch: <base> — story PRs merge here by default, and the test plans are published here.
   (If it should be a different branch, say so now.)
   ```
   A correction is an interrupt: switch to the named branch (it must exist on origin), re-record it, log the raw response.
2. Derive the epic branch name:
   - Epic ID + title available (from `## Tracker` / epic-brief): `epic/<EPIC-ID>-<kebab-case-epic-title>` (e.g., `epic/PROJ-50-payment-portal` for JIRA, `epic/4821-payment-portal` for an ADO/GitHub numeric Epic ID). Truncate the title part to keep the whole name ≤ 60 chars.
   - No Epic provided (plain natural-language request): derive a short kebab slug from the intent. AUTOMATIC — do NOT ask the user to confirm the derived name; announce it instead (`Epic branch: <name> (documents only, cut from <base>)`).
3. Create it automatically (working tree must be clean; if not, show `git status` and ask how to proceed — that is the ONLY question in this section):
   ```
   git fetch origin
   git checkout -b epic/<EPIC-KEY>-<kebab-title>
   ```
4. Record in `runtime-artifacts/aire-state.md`:
   ```markdown
   ## Branching
   - Base Branch: main            (story PRs merge here by default; test plans are published here)
   - Epic Branch: epic/PROJ-50-payment-portal   (documents only)
   - Docs Worktree: .aire-docs
   - Test Plan Folder: test-plans/PROJ-50-payment-portal/   (on the Base Branch — Section 7)
   - Epic PR: (not raised — raised by archive-epic at cycle end)
   ```
5. Log the creation (name, base branch) in `runtime-artifacts/audit.md`.
6. **All Planning and design artifacts are committed on the epic branch** — never directly on the Base Branch.

## 2. Epic Branch Commit & Push (after requirements.md approval — Requirements Analysis Step 10)

1. Commit the Planning artifacts produced so far (`spec/` requirements, state, audit) on the **epic branch**.
2. Push the epic branch to origin (`git push origin <epic-branch>`). Do NOT raise an Epic → Base PR at this point; the `[EPIC]` PR is raised by `archive-epic` at cycle end.
3. Log the commit hash and push confirmation in runtime-artifacts/audit.md.
4. The epic branch keeps receiving document commits all cycle long (planning, design, and every story run's state, audit and evidence through the docs worktree). It never receives code or test plans — those reach the Base Branch through story PRs and Section 7.

## 3. Story Branch Creation (at `dev-implement`, per story)

Runs after Story Selection resolves the story and the Doability Gate passes, BEFORE any code generation.

1. Derive the story branch name automatically: `story/<N.M>-<kebab-case-story-title>` (prefix with the story's Tracker ID when it is JIRA-style and non-LOCAL, e.g., `story/PROJ-102-1.2-login-endpoint`; for a bare numeric ADO/GitHub ID keep the Story ID `N.M` as the prefix and mention the Tracker ID in the PR body per `common/tracker-sync.md` Section 11). AUTOMATIC — do NOT ask the user to confirm or override the name; announce it (`Story branch: <name> (cut from <base>)`). On a name collision append a short disambiguating suffix automatically and announce that too. Never generate code on the Base Branch or the epic branch.
2. Refresh first — ALWAYS: `git fetch origin`.
3. **Dependency-merge check**:
   - Read the story's `requires` from `dependency-graph.yml`.
   - For EACH prerequisite story, determine whether its code is **in the Base Branch**: its PR is MERGED (`gh pr view <dep-branch> --json state,mergedAt,baseRefName`) and either targeted the Base Branch or its head commit is an ancestor of `origin/<base>` (`git merge-base --is-ancestor <head> origin/<base>`). A prerequisite whose developer chose another target counts only once that branch has reached the Base Branch. In the normal `dev-implement` flow the Doability Gate ran first and already checked this live (`implementation/story-selection.md` Step 4); this check stays as the safety net. A status is never proof of a merge.
   - **Case A — no prerequisites, or ALL prerequisites in the Base Branch**: cut from the refreshed Base Branch:
     ```
     git checkout -b story/<N.M>-<kebab-title> origin/<base>
     ```
   - **Case B — one or more prerequisites NOT yet in the Base Branch**: WARN AND STOP (mandatory — never proceed, never offer an alternative base):
     ```
     Cannot start Story [N.M] yet.
        It depends on story [X.Y], whose code is NOT yet in <base> —
        it would be missing from any branch cut now.

     Get story [X.Y]'s PR merged into <base> first, then run `dev-implement`
        again to start Story [N.M]. (Prerequisites not in <base>: [list all])
     ```
     Do NOT create a story branch. Do NOT cut from the dependency's branch. Log the warning, revert the story's status from `In Development` back to `Ready for Development` in the Story Tracker (and the external tracker, verified) since development is not starting, and END the `dev-implement` run — the user re-invokes it after the merge.
4. Verify the branch is active (`git branch --show-current`), record the story branch name + base used in the story's fragment audit, and carry it forward as the commit/push/PR target. (A self-check, not a user prompt.)

## 4. The Docs Worktree (every story run on an epic cycle)

A story run needs the cycle's documents (stories, architecture, behaviour contracts, the dependency graph, the eval config and rubrics) and writes its own state, audit and evidence — but none of them may enter the story branch, which merges into the Base Branch.

**Document roots**: `spec/`, `runtime-artifacts/`, `reports/`, and `tests/.evals/` except
`tests/.evals/ci-manifest.d/` (each unit's manifest rides its own story branch).

1. **Open it at the start of every story run, before Story Selection** — selection already reads `stories.md`, the dependency graph and the Story Tracker. Every run closes it when it ends (item 6), so it is always added fresh:
   ```bash
   git fetch origin
   grep -qxF '.aire-docs/' .git/info/exclude || echo '.aire-docs/' >> .git/info/exclude
   git checkout <base>                               # only if the main tree is on the epic branch
   git worktree add .aire-docs <epic-branch>
   ```
   **Already present** (left by a run that ended without closing it), on any branch: remove it automatically, without asking, then add it as above:
   ```bash
   git -C .aire-docs status --porcelain               # record what is uncommitted, if anything
   git worktree remove --force .aire-docs
   git worktree prune
   ```
   Every committed document is already on origin, so only files nothing committed are lost. Log the branch it held and each uncommitted path in the run's audit entry, and say it in one line: `Removed a leftover .aire-docs/ on <branch> (<n> uncommitted files discarded, listed in the audit).` Never move, rename or copy `.aire-docs/`, and never create a second docs folder beside it. The exclude is local to the clone — nothing is committed to ignore it. Git allows a branch in one worktree only, so the main tree leaves the epic branch first (planning ends there; the working tree must be clean). The main tree then holds the Base Branch or a story branch, never the epic branch.
2. **Path rule**: in a story run, every path under a document root in any rule file, skill, agent or script means the same path under **`.aire-docs/`** (`.aire-docs/spec/…`, `.aire-docs/runtime-artifacts/…`, `.aire-docs/reports/…`, `.aire-docs/tests/.evals/…`). Code (`src/` or the Code Root), the test trees and `tests/.evals/ci-manifest.d/` stay in the main working tree on the story branch. Runners that read documents take the location from `AIRE_DOCS_DIR` (`.aire-docs` in a story run, `.` otherwise) — e.g. the behaviour runner (`common/behavior-spec.md`).
3. **Docs commit**: commit in the worktree, then push with a rebase so parallel developers never block each other (each story writes only its own fragment and evidence paths, so the rebase cannot conflict). `<own paths>` always include the unit's hook log `reports/hooks-log/<unit-key>/` when present: the hooks append to it on every write, and a modified tracked file left unstaged makes `pull --rebase` refuse to run:
   ```bash
   git -C .aire-docs add <own paths> && git -C .aire-docs commit -m "<msg>" -m "AIRE-Version: [N]"
   git -C .aire-docs pull --rebase && git -C .aire-docs push origin <epic-branch>
   ```
   Documents can be committed at any point of the run — before or after the PR exists — because they never change the PR's head.
4. **Docs Isolation Check** before every story-branch commit:
   `git diff --name-only --cached -- spec/ runtime-artifacts/ reports/ aire-archives/ test-plans/ tests/.evals/ ':!tests/.evals/ci-manifest.d/'` must print nothing. Anything listed is unstaged from the story branch, moved to its worktree path and committed per item 3 — a test plan through Section 7.
5. **The Verification Engineer's skills** (`ve-list-work`, `ve-implement`, `raise-defect`) start on whatever branch the clone holds, usually the Base Branch, and never change what the main tree holds:
   - **Find the cycle on origin.** `git fetch origin`, then list the cycle branches that still hold state (`archive-epic` removes it at cycle close):
     ```bash
     git for-each-ref --format='%(refname:short)' refs/remotes/origin/epic/ refs/remotes/origin/bug/ refs/remotes/origin/enhancement/
     git cat-file -e <ref>:runtime-artifacts/aire-state.md      # succeeds = the cycle is open
     ```
     A story or Tracker ID named → the cycle whose state holds it (`git grep -l "<ID>" <refs> -- runtime-artifacts/`). Otherwise one open cycle → use it; several → ask which, listing each branch with its Parent Epic. Announce the one chosen.
   - **Read from origin.** Everything the skill only reads (state, the story fragments, `spec/…`) is read with `git show <ref>:<path>` and listed with `git ls-tree -r --name-only <ref> -- <folder>`, no checkout. Test plans are read per Section 7.3.
   - **Write through the worktree.** Only when the skill writes to the epic branch (Story Tracker rows, audit, a LOCAL bug record): open `.aire-docs/` on it per item 1, write and commit per item 3, then close it per item 6.
   - A bug or enhancement cycle branch also carries the fix's code; the skill's own rule says when it checks that branch out (always confirm-first, never with uncommitted changes).

   `archive-epic` runs on the epic branch: it uses `.aire-docs/` when it exists in the clone, and otherwise checks the epic branch out.
6. **Close it whenever the run ends**: after the PR is raised and the auto PR review has run, and equally when the run halts or stops early (a self-heal limit, a Doability stop, a "no" at a checkpoint). First commit and push everything the run wrote there per item 3; on a halt that includes its `HALTED —` record, so the resume finds it on origin. Then:
   ```bash
   git -C .aire-docs status --porcelain               # must print nothing
   git worktree remove .aire-docs
   git worktree prune
   git worktree list                                  # .aire-docs must not be listed
   test ! -e .aire-docs                               # the folder must be gone
   ```
   Nothing is lost: every document is on `origin/<epic-branch>`, and the next run, or the resume, adds it again (item 1). Never `--force` on the run's own files: they are committed first.
   - Files still listed after the run's own commit → they are not this run's: log each path, then `git worktree remove --force .aire-docs`, as item 1 does.
   - The folder still there after the remove (on Windows, usually a file held open by another program) → tell the user to close that program and delete `.aire-docs/`, and log it. Never end the run with the folder silently left behind.

## 5. Story PR (dev-implement Section D)

- Invoke `pr-generator` in **workflow mode**, passing the **Base Branch** from `## Branching` as the **proposed** target. It asks the developer which branch the PR goes into, with the Base Branch as the recommended option, and raises it there — never into the epic branch, which holds documents only. The PR title carries the **`[STORY]`** prefix (pr-generator applies it).
- A target other than the Base Branch is the developer's choice: it is recorded in the story's fragment and shown in the handoff. Dependent stories become cuttable only once the code reaches the Base Branch (Section 3, Case A).
- The story stays `In Development` until its PR merges and the Verification Engineer signs it off (`common/tracker-sync.md` Section 4).
- **After every story PR's code reaches the Base Branch, stitch it**: on the Base Branch run `/stitch-delta` (`/stitch-delta-local` when the cycle's `## Existing-System Context` records `Source: local-generation` or `local-re`; nothing on a greenfield cycle). The existing-system docs then describe the Base Branch as it is, so an epic started or running in parallel never designs against code missing from them. The cycle stitch after the `[EPIC]` PR still runs and publishes the cycle's delta. The `dev-implement`, `epic-enhance`, `epic-bugfix` and `pr-fix` handoffs name the command.
- Playwright tests never ride a story PR: after sign-off the Verification Engineer writes them with `/playwright-automate`, on an `automation/<TICKET-ID>-<title>` branch with its own Automation PR (Section 8).

---

## Rules

- The epic branch is created automatically at workflow start and carries documents only; code lives only on story branches, cut from the refreshed Base Branch.
- ALWAYS run the dependency-merge check; when any prerequisite's code is not in the Base Branch, WARN AND STOP (Case B). NEVER cut a story branch from a dependency branch, and never proceed silently.
- A story branch never contains document-root, `aire-archives/` or `test-plans/` changes (Docs Isolation Check); the epic branch never changes code, tests or test plans (it still holds earlier cycles' code and plans, untouched, from the Base Branch it was cut from).
- Test plans reach the Base Branch only through Section 7 — an epic cycle's `[TEST]` PR, or a bug/enhancement cycle's own `[BUG]`/`[ENH]` PR — and a cycle writes only inside its own Test Plan Folder.
- Branch names (epic, story, test-plans) are derived and created automatically — never confirmed with the user; they are announced. Only a dirty working tree (epic branch creation) still asks.
- Story PRs from `dev-implement` (a change request's story included — `epic-change-request` builds through it) go to the branch the developer chooses, the Base Branch recommended. The `epic-enhance` and `epic-bugfix` `[STORY]` PRs and the `[TEST]` PRs go to the Base Branch without asking. Pass the target explicitly to `pr-generator` — invoked this way it runs in workflow mode and pushes and opens the PR automatically (Phase 5 skipped; the invoking workflow's gate is the authorization). Every PR title is prefixed `[STORY]`, `[BUG]`, `[ENH]`, `[TEST]` or `[EPIC]` accordingly.
- AIRE never approves or merges a PR, and never runs a stitch itself: the user types it on the Base Branch after each story merge and after the cycle PR merges.
- Record every branch created (name, base, chooser's raw response) in the audit and keep `## Branching` in runtime-artifacts/aire-state.md current.

---

## 6. Bug and Enhancement Branch Model (`bug-fix` / `bug-fix-implement`, `enhancement-implement`)

A bug or enhancement cycle uses **ONE branch for the entire cycle** — no epic branch, no story branches, no docs worktree:

```text
main (the Base Branch — whatever branch the workflow started on)
 └── bug/PROJ-123-login-timeout      ← created at the cycle's start; ALL docs + code + its test plan live here
```

1. **Creation** (during the cycle's workspace detection, automatic): record the base branch (`git branch --show-current` — never assume `main`), then `git fetch origin && git checkout -b bug/<TICKET-ID>-<kebab-case-ticket-title>` (or `enhancement/<TICKET-ID>-<kebab-title>`; whole name ≤ 60 chars; clean working tree required, else show `git status` and ask; for `Type: LOCAL`, `<TICKET-ID>` is the locally-minted ID per `common/tracker-sync.md` Section 8). Record in `runtime-artifacts/aire-state.md`:
   ```markdown
   ## Branching
   - Base Branch: main
   - Bug Branch: bug/PROJ-123-login-timeout        (Enhancement Branch: … for an enhancement)
   - Test Plan Folder: test-plans/PROJ-123-login-timeout/   (rides the [BUG]/[ENH] PR — Section 7)
   - Bug PR: (pending — raised by bug-fix-implement after code review approval)
   ```
   Skip creation if `## Branching` already records the cycle branch (resumed cycle) — verify it exists and switch to it. Log in runtime-artifacts/audit.md.
2. **Single PR, at the END**: `bug-fix-implement` / `enhancement-implement` raises the one PR via `pr-generator` in workflow mode, proposing the recorded Base Branch (it asks the developer which branch, Base recommended), title prefixed `[BUG]` / `[ENH]` — only after the automated code review's verdict is clean.
3. **Rules**: never cut story branches in these flows; never commit to the base branch directly; record the PR URL in `## Branching` and log every branching action in runtime-artifacts/audit.md.

---

## 7. Test Plans on the Base Branch

The manual test plans are the one document set that reaches the Base Branch during a cycle, and they stay there after it. They live in their own root, `test-plans/`, with **one folder per cycle**. A cycle writes only inside its own folder, so several epics running in parallel from the same Base Branch can never touch the same file, and their test-plan PRs cannot conflict.

```text
main
 └── test-plans/
     ├── PROJ-50-payment-portal/              ← an epic: one sub-folder per story
     │   ├── PROJ-101-user-can-reset-password/
     │   └── PROJ-102-login-endpoint/
     ├── PROJ-77-reporting/                   ← a second epic in parallel — never touches the first
     └── PROJ-123-login-timeout/              ← a bug or enhancement: the ticket's own plan
```

### 7.1 The folders

- **Test Plan Folder** (one per cycle): `test-plans/<cycle>/`, where `<cycle>` is the cycle branch's name without its `epic/`, `bug/` or `enhancement/` prefix. Recorded once in `## Branching` when the cycle branch is created (Sections 1 and 6). If the Base Branch already holds that folder from a different, earlier cycle, append `-2` (`-3`, …), announce it and record that name.
- **A story's test plan**:
  - epic cycle: `<Test Plan Folder><TICKET-ID>-<title>/` (`implementation/test-plan.md` "Output Location" names the `<TICKET-ID>-<title>` part);
  - bug or enhancement cycle: the Test Plan Folder itself, `test-plans/<TICKET-ID>-<title>/`.
- A cycle writes only inside its own Test Plan Folder, and never edits, moves or deletes another cycle's folder. There is no shared index file under `test-plans/`.

### 7.2 Epic cycles — publishing through the `[TEST]` PR

The epic branch never carries `test-plans/`. Every write to an epic cycle's test plans is published with this one procedure: the STOP CHECKPOINT set, a `/ve-implement` refresh, a `ve-list-work` Option C change, a mid-epic `epic-enhance` / `epic-bugfix` / `epic-change-request` update, and an implement workflow's backfill of a missing plan. The content was already approved by the caller's own gate, so the procedure asks nothing.

1. **Pick the branch.** `git fetch origin`, then find this cycle's open test-plan PR into the Base Branch (`gh pr list --base <base> --state open --json number,headRefName --search "head:test-plans/<cycle>"`, keeping heads that are `test-plans/<cycle>` or `test-plans/<cycle>-<n>`).
   - One is open → reuse its branch.
   - None is open → a new branch cut from `origin/<base>`: `test-plans/<cycle>` the first time, then `test-plans/<cycle>-2`, `-3`, … — one higher than any branch a PR of this cycle has used (`gh pr list --state all` with the same head filter), so a deleted merged branch is never reused.

   A cycle never has two open test-plan PRs, so its own changes cannot conflict either.
2. **Open the test-plan worktree** beside whatever the main tree holds:
   ```bash
   grep -qxF '.aire-test-plans/' .git/info/exclude || echo '.aire-test-plans/' >> .git/info/exclude
   git worktree add -b <branch> .aire-test-plans origin/<base>   # new branch
   git worktree add .aire-test-plans <branch>                     # reused branch
   git -C .aire-test-plans pull --ff-only                         # reused branch
   ```
   Already open on that branch (a Request Changes loop) → reuse it as it is. While it is open, every `test-plans/…` path in any rule file, skill or agent means `.aire-test-plans/test-plans/…`.
3. **Write** the change — the caller's own step (for example `ve-implement` generating a plan).
4. **Commit and push.** A caller's own check on its change runs before this item — a reused branch already holds other pending changes. Stage only `test-plans/<cycle>/`: `git -C .aire-test-plans diff --name-only --cached | grep -v '^test-plans/<cycle>/'` must print nothing. Commit with the `AIRE-Version: [N]` trailer, then `git -C .aire-test-plans pull --rebase` (reused branch) and `git -C .aire-test-plans push -u origin <branch>`.
5. **Raise or update the PR — automatically, always into the Base Branch, never asked**:
   - No open PR → `gh pr create --base <base> --head <branch>`, title `[TEST][<EPIC-ID or cycle>] Test plans — <epic title>`, labels `ai-generated` and `aire-v[N]` (exact names; create a missing one with `gh label create`, read them back with `gh pr view`). The body lists each story folder added or changed with its AC coverage, and ends with `AIRE Framework: v[N]`.
   - An open PR → the push updates it; append one line naming the change to its body (`gh pr edit --body`).

   Humans approve and merge it. AIRE never merges it.
6. **Close the worktree**: `git worktree remove .aire-test-plans`. Log the branch, the commit and the PR URL in the caller's audit (a story run: its own fragment). Audit and state never ride the test-plan branch — they are committed on the epic branch, through `.aire-docs/` when it exists.

At the STOP CHECKPOINT the worktree opens (items 1–2) **before the first plan is written**, so a Request Changes edit lands there too. Items 4–6 run after the design commit (`common/planning-and-design-flow.md` MANDATORY STOP Step 3).

### 7.3 Reading a test plan

Every reader — the implement workflows' test-plan check, `ve-implement`, `ve-list-work`, `code-review`, the mid-epic workflows and `archive-epic` — reads the plans the same way:

1. `git fetch origin`.
2. **Epic cycle**: the open test-plan PR's branch of this cycle when one exists (7.2 item 1) — it holds everything already merged plus the pending change. Otherwise `origin/<base>`. **Bug or enhancement cycle**: the cycle branch.
3. Read with `git show <ref>:<path>`, list with `git ls-tree -r --name-only <ref> -- <folder>`.

A plan is present when that ref has it. Never read an epic cycle's test plans from the epic branch.

### 7.4 Bug and enhancement cycles

The ticket's plan is written straight into its Test Plan Folder on the bug or enhancement branch and rides the `[BUG]`/`[ENH]` PR into the Base Branch. There is no `[TEST]` PR. A Verification Engineer refresh goes through a `ve/…` PR into that branch.

### 7.5 At cycle close

Test plans are never archived and never removed. `archive-epic` removes `spec/`, `reports/`, `runtime-artifacts/` and `tests/.evals/rubrics/`, never `test-plans/`. For an epic cycle it first checks that every story's plan is on the Base Branch and that no `[TEST]` PR of the cycle is still open. It records the Test Plan Folder in the archive, so the plans stay on the Base Branch as the regression record.

---

## 8. Automation Branches (`/playwright-automate`)

The `/playwright-automate` skill (`extensions/testing/playwright-automation/playwright-automation.md`)
turns a signed-off story's approved manual test plan into Playwright tests under `tests/e2e/`
(`common/directory-structure.md`). Its work lives on its own branch and reaches the Base Branch through
its own Automation PR, titled `[AUTOMATION]…`. Playwright's own test agents and the `playwright-test`
MCP server work on the checkout the Claude Code session started in, so the skill cannot use a separate
worktree: it switches the **main working tree** to the automation branch for the length of one action
and switches back to the person's branch (`<home>`) when the action ends — a stop included.

### 8.1 Clean tree and the prerequisite paths

Before switching, `git status --porcelain --untracked-files=no` must print nothing except these
prerequisite paths, which the Playwright install (`playwright-reference.md` Ref 1.2) changes on each
machine: `package.json`, `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `.mcp.json`,
`.claude/agents/playwright-test-*.md`. Anything else → STOP: `commit or stash your changes on <home>
first — /playwright-automate works in this checkout`. The prerequisite changes ride along through the
switch and back; untracked files ride along too. A switch git refuses (it would overwrite a local
change) → STOP, naming the files.

### 8.2 The branch

- **Name**: `automation/<TICKET-ID>-<title-kebab>`. `<title-kebab>` is the title part of the story's
  test plan folder (`test-plans/…/<TICKET-ID>-<title>/`), lower-case and hyphenated. The whole name is
  cut to at most 60 characters, at a hyphen boundary.
- **Rounds**: one branch per story round, reused by every later run of that round and pushed on every
  run. Later rounds add `-r2`, `-r3` … after the cut. Before switching, find the story's latest round —
  the highest `-r<n>` among `git ls-remote --heads origin 'automation/<TICKET-ID>-*'` and the
  `[AUTOMATION]` PRs whose head starts `automation/<TICKET-ID>-`
  (`gh pr list --state all --search "head:automation/<TICKET-ID>-"`) — and read its newest `[AUTOMATION]` PR:

  | Latest round | Branch for this run |
  |---|---|
  | Its `[AUTOMATION]` PR is **MERGED** | A new round, `-r<n+1>`, cut from `origin/<base>`. A merged branch is never reused: after a squash merge its commits are not in the Base Branch's history, and after a delete-on-merge it no longer exists |
  | Its `[AUTOMATION]` PR is **OPEN**, or it has none yet (the merge check did not pass) | Reuse it |
  | Its `[AUTOMATION]` PR is **CLOSED** without merging, branch still on origin | Reuse it; Section 8.4 raises a new PR |
  | Branch gone from origin and never merged | STOP: `the automation branch <branch> was deleted without merging — restore it, or close its [AUTOMATION] PR, then rerun` |

  Nothing is ever deleted.
- **Open**: `git fetch origin`, then
  ```bash
  git switch <branch> && git pull --ff-only          # branch exists on origin
  git switch -c <branch> origin/<base>               # new branch or new round
  ```
  **Diverged** (`pull --ff-only` fails) → switch home, STOP with `local <branch> has diverged from
  origin — inspect it, then push or reset it by hand`. No rebase, no reset, no force-push.
- **Base merge** (every action, before generating):
  `git merge --no-edit -m "chore(e2e): merge <base> into <branch>" -m "AIRE-Version: [N]" origin/<base>`.
  A conflict → `git merge --abort`, switch home, STOP naming the files. Record the **run base**
  (`git rev-parse origin/<base>`).
- **`.env.playwright`**: listed in `.git/info/exclude`, holding only `AUT_BASE_URL=<url>`; never staged.
- **Home**: every action ends with `git switch <home>` (a detached `<home>` → `git switch --detach <sha>`),
  and every STOP runs it first.

### 8.3 Commit and push

- **Stage only** `tests/e2e/`, plus — while `origin/<base>` does not have them yet — the shared files of
  `playwright-reference.md` section 2: `playwright.config.ts`, `.gitignore`, and the package manifest and
  lockfile when the Base Branch's `package.json` does not list `@playwright/test`. Then
  `git diff --name-only --cached` must list nothing else, and never `.env.playwright`, `.mcp.json`,
  `.claude/agents/`, `specs/` or `test-results/` — otherwise unstage it.
- Commit message: `test(e2e): Playwright automation for <TICKET-ID> — <n> cases`, with the
  `AIRE-Version: [N]` trailer.
- **Base re-check, after the commit and before the push**: `git fetch origin <base>`. When
  `origin/<base>` is still the run base, push. When it moved (another PR merged during the run):
  1. Merge it as Section 8.2's base merge does. A conflict → abort, switch home, STOP before any push,
     naming the files (the commit stays on the local branch).
  2. Rerun only the list and scan gate (`playwright-automate-agent.md` Step 10, same 3-attempt limit) —
     never the review or the tests: one run per action (PW-12).
  3. Record it in the summary's `## Source` (`Base at push` row: `<base> @ <sha> — listed and scanned,
     not rerun`) and commit that with `chore(e2e): base moved before push — listed and scanned, not rerun`.
- Then `git push -u origin <branch>`.

### 8.4 The merge check and the Automation PR

Option A raises the Automation PR right after the run's push. The merge check is a guard, so the Base
Branch never holds tests for a feature it does not contain. A story is `Ready for Testing` only after its
own code PR merged, so the check normally passes.

1. **Find the item's code PRs** by head-branch prefix, all states (`gh pr list --state all --search "head:<prefix>"`):
   story `story/<N.M>-` or `story/<TICKET-ID>-<N.M>-` (a mid-epic change or bugfix story uses its story
   prefix); enhancement `enhancement/<TICKET-ID>-`. The Automation PR itself is found by head prefix
   `automation/<TICKET-ID>-`, which covers every `-r<n>` round.
2. **The check passes** when at least one of those PRs is merged into the Base Branch and none is still
   open. A PR merged into any other branch does not count, and the report says so.
3. **Passed** → create the PR (`gh pr create --base <base> --head <branch>`), or, when one is already
   open for this branch, let the push update it and append one line to its body:
   - title `[AUTOMATION][<TICKET-ID>] Playwright tests — <title>`, target the Base Branch;
   - labels `ai-generated` and `aire-v[N]`, created when missing by exact-name match
     (`gh label list --json name`), read back after creation;
   - body: case counts per state and the summary path, read from
     `origin/<branch>:tests/e2e/automation/<TICKET-ID>.md`; the story PR it follows; a
     `Built on <base> @ <short SHA>` line (plus `— base at push <short SHA>, listed and scanned, not
     rerun` when Section 8.3's re-check moved it); the code review's verdict line
     `Code review: <clean | clean after <n> fix rounds> — Blocker <n> · High <n> fixed · Advisory <n>`
     (PW-21); `Healer: <n> rounds — <n> healed · <n> marked fixme · <n> changes rejected`; and
     `AIRE Framework: v[N]`. A later round adds `Round <n>: TO CONFIRM answered for <TC-IDs>`.
4. **Not passed** → the PR is not raised. The branch stays pushed, and the story stays in Option A's
   list (it has no open or merged Automation PR); its next run raises the PR.

### 8.5 Merging the Automation PR

People approve and merge the Automation PR under the Base Branch's policy. AIRE never merges it. Once it
has merged, the story appears in Option C's list (PW-20), which labels it `automation-verified`. A later
change to the tests starts a new round (Section 8.2) — for example when the test plan answers a case
recorded as `TO CONFIRM`, which brings the story back to Option A's list (PW-19).

### 8.6 Recording the defect hand-off (Option A)

The defect hand-off (PW-18) runs while the run's automation branch is still checked out. After every
answer: rewrite only `## Defects` in `tests/e2e/automation/<TICKET-ID>.md`; run Section 8.3's
staged-paths check; commit `docs(e2e): defects for <TICKET-ID> — <TC-ID> <state>` (`AIRE-Version: [N]`
trailer) and push — the open Automation PR updates. No base merge: only the summary changes. A failed
push is reported once; the drafts file (`<git-common-dir>/aire-playwright-defects/<TICKET-ID>.md`) keeps
the state, and the next answer's push carries it.

### 8.7 Applying the review on an Automation PR (Option B)

Option B (PW-17) works on the PR's own head branch, so the push updates the same PR, whatever its round:

1. The clean-tree check (Section 8.1); the head branch switched to and fast-forwarded (diverged →
   STOP); the base merge (Section 8.2). History is never rewritten: no rebase, no amend, no force-push.
2. Commit with Section 8.3's staged-paths check and the message
   `test(e2e): fix round <n> for <TICKET-ID> — <k> review comments` (`AIRE-Version: [N]` trailer), run
   Section 8.3's base re-check, then push. A round that only replies makes no commit.
3. Append one line to the PR body:
   `Fix round <n> — <ISO date>: fixed <a> · plan change <b> · declined <c> · deferred <d> · answered <e> · hand-edited <f> · review <clean | clean after <k> fix rounds | not run — replies only> · heal <n> rounds · head <short SHA>`.
   `<n>` is one more than the last `Fix round` line (1 when there is none).
4. `git switch <home>`. Never resolve a review thread, approve or merge.
