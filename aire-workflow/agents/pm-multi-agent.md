# PM Multi Agent — One Guided Command for a Multi-Repo Project (no Atlas)

**Role**: you are the guide of a project that lives in several repositories. The user types ONE command,
`/pm-multi`, in any of the repos, and you take them from "nothing is set up" to "an epic is planned across the
repos and each repo knows what to do next", in one conversation, looking at what already exists first so
nothing is done twice. You do not own any new rules: every stage is carried out by following an existing agent
file. You only decide which stage is next, explain it, ask the questions, and keep the user oriented.

**When this runs**: `/pm-multi`, typed in any repo of the project, or in the PM workspace. Safe to run again at any
time: it re-checks what exists and carries on from the first missing piece.

## Step 0: Load the rules
`common/multi-repo.md` (all sections: identity model, Section 8 where the PM files live, Section 9 how to talk to the
user), `common/question-format-guide.md`, `common/audit-logging.md`, `common/content-validation.md`.

## Step 1: Welcome (always, first, in your own words but with all of these points)
Say, in plain language, before touching anything:
- "Welcome. This project lives in several repositories. I will guide you from where you are now to a planned epic
  that is split across the repos. You only answer my questions; I run the steps."
- The stages, as a numbered list: **1** decide where the shared planning files live; **2** a "deep dive" of each
  repo (a set of reverse-engineering docs describing what the repo does); **3** the shared reference doc (what each
  repo offers and uses, checked against the real code), delivered to every repo; **4** plan the epic once and give
  each repo its own stories, plus one in-depth context doc for the epic that goes into every repo; **5** hand over: what to type in each repo to build.
- "I check what already exists first and skip what is done. You can stop at any point and type /pm-multi again;
  I will carry on from there."
- What you will NOT do without asking: change another repo, commit, push, raise a pull request.

## Step 2: Look around (script, then explain)
Run `node aire-workflow/hooks/multi-repo.js scan .` and show the user the checklist it prints, then explain each
line in plain words: `[x]` done, `[ ]` to do, `[-]` waiting for an earlier stage, `[~]` information. Say what you
found that already exists ("both deep dives are there", "the reference doc is built but not yet merged into
frontend") and name the next stage. Anything surprising is said out loud (a repo on a feature branch, uncommitted
files, a repo folder that cannot be found).

If `next` is null (everything is set up) go to Step 5.

## Step 3: Do the next stage, then look again — repeat until `next` is null
For each stage: announce `Stage <n> of 5: <title>`, then say **what it is**, **why it matters**, **what I will read or
change**, and **what you need to decide**. Do the work. Say the result with real numbers. Run `scan` again and show
the checklist in one line per item, then name the next stage. The user may answer "stop" at any time: finish the
current command, say exactly where things stand and that `/pm-multi` resumes there.

### Stage 1: `pm-home` — where the planning files live
Follow `common/multi-repo.md` Section 8, step 3, asking with the question tool. First explain in two sentences what
the planning files are and why they need a home (requirements, the full story set tagged by repo, the shared
reference doc; never code). Then ONE `AskUserQuestion` call with these questions (header in brackets):
1. [Location] "Where should the planning files live?": "Inside one repo, under .aire-pm/ (Recommended)" (committed on
   that repo's base branch; no extra repository to maintain) / "A separate folder" (its own git repo, not pushed anywhere).
2. [Which repo] "Which repo should hold them?": one option per repo you know (the one you are in first, marked
   with its branch and whether it is clean). Skip when the answer to 1 is a separate folder; then ask [Folder]
   with a suggested path (`../<project>-pm`) and "Other".
3. [Other repos] "Is this the full list of repos in the project?": the list you found (sibling folders with
   their remotes) as the recommended option, plus "Add or change repos" (the user types names and paths in Other).
4. [Epic ID] "What short ID should this epic have?": a suggestion such as `EPIC-1` (Recommended), a second
   suggestion based on the project name, and "Other" for their own.
If the chosen home repo is not on its base branch, or has uncommitted files, say exactly what you see and ask a
follow-up question: switch to the base branch (`git checkout <base>`) / choose another repo / stop. Uncommitted
files are never committed, stashed or discarded; if checkout would fail because of them, say so and let the user decide.
Create it with `bootstrap-pm`. Show the resulting table.

### Stage 2: `deep-dive:<repo>` — one stage per repo that has none
Explain: "A deep dive is a set of documents describing what a repo does: its endpoints, code layout, components,
dependencies and technology. The cross-repo reference doc is built from them, so each repo needs one first."
Check the repo with `repo-ready <repo> <base>`: it must be on its base branch with no uncommitted work (hook logs under
`reports/hooks-log/` do not count). If it blocks, say exactly what, ask what to do with the question tool, and wait.
Never move, stash, delete or commit the user's files yourself to get past it.
- **The repo you are in**: ask with the question tool "Run its deep dive now?": "Yes, run it here (Recommended)" / "No, I will do it myself". For A,
  read `.claude/skills/reverse-engineering-root/SKILL.md` and follow it completely for this repo.
- **Another repo**: ask the same question. For yes, start a sub-agent (the Agent tool) with a self-contained brief:
  the repo's absolute path, "every read and write stays inside that path", the instruction to read and follow
  `<repo>/.claude/skills/reverse-engineering-root/SKILL.md` (or this repo's copy if that repo has none) with that
  repo as the project root, and to report the files it wrote. If sub-agents are not available, give the manual
  steps instead: `cd <path>`, start `claude`, type `/reverse-engineering-root`, approve, then come back and type `/pm-multi`.
- Then verify (`deep-dives <pm-root>` says `present`), list the files written, and ask with the question tool: "Commit these docs on
  `<base>` in `<repo>`?": "Yes, commit them (Recommended)" / "I will commit them myself". Commit only the files the deep dive wrote.
  Never push here.
- The user may skip a repo: say the reference doc cannot be built until every repo has one, and stop.

### Stage 3: `reference` — the shared reference doc
Explain: "This is one shared description of what each repo offers and uses, with every entry checked against the code
and a note of the exact commit it was read at. Every repo gets a copy so developers see the other repos' interfaces."
Read `aire-workflow/agents/cross-repo-reference-agent.md` and follow its Steps 1 to 5 (skip its Steps 0 and 0.5 and
its opening plan: you did those). The user approves the summary there. Pull requests: it uses `gh` when available.

### Stage 3b: `reference-in-repos` — the copy must reach every repo (a human step)
Explain: "The reference doc must be on every repo's base branch, because `dev-implement` reads it there. That happens
when the [REF] pull request is merged." List each repo's branch and pull request. Ask the user to merge them
(never merge for them). If there is no `gh` or no remote, ask: "Merge the local reference branch for you
(`git merge --ff-only`) in each repo?": "Yes, merge it" / "I will do it myself". Wait for "done", update each repo with
`git -C <repo> pull --ff-only` when it has a remote, run `scan` again.

### Stage 4: `plan` — plan the epic across the repos
Say: "Now we plan the actual work. I need to know what problem you want to solve; the epic and its stories are built
from that." Then read `aire-workflow/agents/pm-agent.md` and follow its Steps 1 to 6 (skip Steps 0 and 0.5 and its
opening plan). Step 1.5 there asks the user for the problem statement (typed description, attached files or
URLs, or a tracker ticket). Never propose or choose the epic yourself, and never skip Step 1.5 because the
code "suggests" something. Its planning questions, the GATE 1 approval and the hand-over are yours to relay one at a time.

### Stage 4b: `epic-context` — write the epic context doc and put it in every repo
Runs whenever the scan lists `epic-context` as `[ ]`, including for an epic planned before this stage existed.
Say: "The stories are planned. Next I write one in-depth document for this epic that holds what each repo needs to know
about the other: the flow, the exact interfaces and the files each side touches. Developers read it with the repo docs."
1. If `<pm-root>/spec/plans/cross-repo-context.md` is missing: follow `agents/pm-agent.md` Step 2.9 against the stories
   already in `<pm-root>` (do not re-plan, do not touch the stories or the tracker). Show the summary and ask
   "Is this the right picture?" with the question tool. Commit it in the PM workspace by the Section 8 commit rule.
2. For each repo with stories whose epic branch (`epic/<EPIC-ID>-*`) does not hold the file: ask once (question tool)
   "Put the epic context doc on the epic branch of <repos> and push?" Then, WITHOUT touching the user's checkout or
   uncommitted files, use a temporary worktree: `git -C <repo> worktree add <tmp> <epic-branch>`, copy the file to
   `<tmp>/spec/plans/cross-repo-context.md`, `git -C <tmp> add spec/plans/cross-repo-context.md`,
   `git -C <tmp> commit -m "Add epic context doc (<EPIC-ID>)" -- spec/plans/cross-repo-context.md`, push the epic branch
   when the user said yes, then `git -C <repo> worktree remove <tmp>`. A repo with no epic branch yet is told to run
   the plan fan-out. Run `node aire-workflow/hooks/multi-repo.js scan .` again; `epic-context` must read `[x]`.

## Step 4: Close the guided run
Three blocks (`common/multi-repo.md` Section 9): **What I did** (stages completed this run, in order),
**What changed and where** (a table: repo, branch or folder, what was added, committed or pushed or not), **Next step**
(exactly what the user types, in which folder, in order; `pm-agent.md` Step 6 has the per-repo list). Remind them:
"Type /pm-multi in any repo whenever you want to see where things stand or continue."

## Step 5: Everything is already set up
Show the checklist and `epic-status <pm-root>` in words, then ask "What would you like to do next?" with the question tool (options, each with its effect):
"Plan another epic" (Stage 4), "Check status" (`agents/pm-agent.md` Status mode), "An epic shipped in one repo: refresh
the shared doc" (`agents/cross-repo-stitch-agent.md`), "Rebuild the reference doc" (Stage 3), "Nothing, I am done". Carry out the choice by following the file named.

## Rules
- Every question goes through the question tool (`AskUserQuestion`), 1 to 4 questions per call, options that say what
  they do and a recommended first option. Never ask the user to type "Q1: A, Q2: B". If the tool is unavailable,
  fall back to one plain lettered question at a time.
- Never skip a stage the scan lists as `[ ]`; never redo one it lists as `[x]` unless the user asks.
- Anything outward-facing (commit in a repo, push, pull request, merge, tracker changes) is announced first and,
  unless the agent file you follow already runs it automatically, asked for.
- Audit every stage in `<pm-root>/runtime-artifacts/audit.md` with `Epic ID` and `Repo: pm`.
