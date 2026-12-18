# Dependency Graph Generation (Planning — immediately after User Stories)

**Purpose**: Analyse story dependencies. Each story gets a `requires` list; stories whose prerequisites' code is all in the Base Branch (their PRs merged — story branches are cut from it, `common/branching-strategy.md` Section 3) have no dependencies on each other and can be implemented in parallel by different developers. `Requires` is stamped onto every story in the Story Tracker and in `stories.md`. The graph is computed for the fixed `team_size` of 2 developers (never asked — see Step 2).

**Always executes** right after User Stories. Produces `spec/plans/dependency-graph.yml` and records each story's `Requires` in the Story Tracker.

**This stage is also the single commit point for all Planning-phase story artifacts** — `stories.md`,
`personas.md` (both written by User Stories but left uncommitted until now) and `dependency-graph.yml`
(written here) are committed and pushed to the Epic branch together, once, at Step 9 below. User
Stories itself performs no commit/push of its own.

## Execution Steps

1. **MANDATORY**: Log start of Dependency Graph stage in runtime-artifacts/audit.md
2. **Reuse `team_size` from `runtime-artifacts/aire-state.md`** — it is the fixed framework default `2`, recorded by User Stories Part 1 without prompting. NEVER ask the user for a team size here (or anywhere else): the graph aims for at least 2 independent stories being available at any time where the architecture allows, so no developer is idle waiting on another's in-progress work. If the value is missing from state for any reason, write `team_size: 2` and continue — do not prompt.
3. **Determine story dependencies — AUTOMATIC, INFERRED. Do NOT ask the user.** For each story, derive its `requires` from the approved story set itself: the acceptance criteria, the files/components each story creates vs consumes, and the TRUE-PARALLELISM RULES below (R1 seed files, R2 compile/runtime need, R3 mocks, R4 no narrative chains, R5 parallelism target). Every inferred edge MUST be justifiable in one line ("1.3 requires 1.1 — needs the `User` entity to exist at compile time"); record that justification per edge in the `## Dependency Graph` section so the user can audit the reasoning in the announcement. Never ask "which stories must be Done before Story N.M?" — the stories were just generated, approved at GATE 1, and pushed to the configured tracker, and they contain everything needed to infer this.
4. **Update every story** in `spec/plans/stories.md` and the Story Tracker in `runtime-artifacts/aire-state.md` with its `Requires` list
5. **Write `spec/plans/dependency-graph.yml`** (see schema below)
6. **Add `## Dependency Graph` section to `runtime-artifacts/aire-state.md`** containing:
   - Mermaid `graph TD` of the dependency chain
   - Ready-stories summary: which stories have no prerequisites and can start immediately, and which are blocked by what

7. **Announce and proceed — AUTOMATIC, no approval gate.** The graph is derived from the generated story set, and it is enforced later by two live machine gates (`dev-implement`'s Doability Gate and the branch-cut dependency-merge check), so a wrong edge cannot silently cause bad work — it surfaces at story pick. Show the graph and summary as an **announcement**:
   ```
   Dependency Graph complete (auto-generated — no approval needed).
   - Total stories: K  |  Immediately startable (no prerequisites): M
   - team_size: N  (target: ≥ N independent stories available at a time)
   - Inferred edges: [story → requires, with the one-line justification for each]

   Proceeding to Workflow Planning. (Tell me any time if an edge is wrong and I'll revise the graph.)
   ```
   **Do NOT ask "Proceed? (yes / revise graph)" and do NOT block.** If the user volunteers a correction, apply it and re-announce — that is an interrupt, not a gate.
8. **MANDATORY**: Log in runtime-artifacts/audit.md that the graph was generated and auto-approved, with the complete inferred edge list + justifications; log verbatim any correction the user volunteers afterwards

## Step 9: Epic Branch Commit & Push (MANDATORY — immediately after the Dependency Graph is generated)

**Runs automatically, no gate, right after Step 8's log entry, for both greenfield and brownfield
work, and regardless of tracker type (JIRA/ADO/GITHUB/LOCAL).** The epic branch was already created at
workflow start (Workspace Detection Step 4.5 → `common/branching-strategy.md` Section 1) — do NOT
create a new branch here. This is the single commit point for `stories.md`, `personas.md` and
`dependency-graph.yml` — none of these three files are committed anywhere before this step.

1. Confirm the active branch is the Epic Branch recorded in `runtime-artifacts/aire-state.md`
   `## Branching` (`git branch --show-current`); switch to it if not.
2. Stage and commit exactly: `spec/plans/stories.md`, `spec/plans/personas.md`,
   `spec/plans/dependency-graph.yml`, `runtime-artifacts/aire-state.md`, `runtime-artifacts/audit.md`.
   Commit message trailer carries `AIRE-Version: [N]` ([N] read live from CLAUDE.md).
3. Push the epic branch to origin (`git push origin <epic-branch>`). **Do NOT raise an Epic → Base
   PR at this point.** The `[EPIC]` PR is raised at the end of the cycle
   (`common/branching-strategy.md` Section 2). No PR is opened here. The epic branch carries documents
   only; story code never lands on it — each story branch is cut from the Base Branch.
4. Log in `runtime-artifacts/audit.md`: commit hash and push confirmation, with an ISO 8601 timestamp.
5. If the push fails, tell the user to push manually — do not silently continue with unpushed commits.
6. Then proceed to the Workflow Planning stage (remaining on the epic branch).

## TRUE-PARALLELISM RULES (apply when computing `requires`)

- **R1 Seed story**: If a file doesn't exist yet and is needed by 2+ stories, one seed story must create it first; all others `requires` that seed — prevents unmergeable git conflicts
- **R2 Contract rule**: A story only `requires` another when it needs that story's code to exist at compile/run time, not merely its API shape
- **R3 Mock rule**: A frontend/consumer story MAY drop a `requires` edge when its tests use mocks/stubs AND a separate integration story verifies real wiring
- **R4 No artificial chains**: Don't add `requires` for narrative ordering — only for genuine runtime/compile-time dependencies
- **R5 Parallelism target**: Aim for at least `team_size` independent stories being available at any time where the architecture allows

## `spec/plans/dependency-graph.yml` Schema

```yaml
version: 1
generated_at: YYYY-MM-DD
team_size: 2

shared_files:
  - package.json          # files touched by 2+ stories — may cause merge conflicts
  - src/routes.ts

stories:
  - id: "1.1"
    title: Story title
    tracker_id: LOCAL     # updated to the real key/number/ID after the tracker push (Part 3 of User Stories)
    requires: []          # story IDs whose code must be in the Base Branch before this starts
    enables: ["1.2"]      # reverse edges (informational only)
```

## Story Tracker Table Format

Create/update in `runtime-artifacts/aire-state.md` under `## Story Tracker` after this stage:

| Story | Title   | Requires | Tracker ID | Status         | PR         | Merged | Start      | End        | Recorded           |
|-------|---------|----------|------------|----------------|------------|--------|------------|------------|--------------------|
| 1.1   | [Title] | none     | —          | Ready for Development | —          | —      |            |            | [YYYY-MM-DD HH:MM] |

- **Requires**: Assigned by this Dependency Graph stage.
- **Tracker ID**: Populated from Part 3 of User Stories (the tracker push; each pushed story is linked to the Parent Epic in `## Tracker`). The value is a Jira key, an ADO work item ID, a GitHub issue number, or `LOCAL` when `## Tracker` records `Type: LOCAL` (no external push).
- **PR**: The story's Pull Request URL, recorded by `dev-implement` when the PR is raised (Section D). `—` until a PR exists.
- **Merged**: `no` once the PR is raised, `yes` once the PR is confirmed merged (into the branch the developer chose at the PR — the Base Branch by default), `—` before a PR exists. A story moves to Ready for Testing ONLY when this becomes `yes` (checked via `gh pr view` by the `ve-list-work` skill, which promotes it once the Verification Engineer has tested it). Dependents unblock only once its code is in the Base Branch (Doability Gate).
- **Start**: Timestamp when story moves to In Development.
- **End**: Timestamp when story moves to Ready for Testing (set by `ve-list-work` Option B, after its PR has merged and the Verification Engineer has tested it).
- **Recorded**: Timestamp of the last tracker update for this row.
