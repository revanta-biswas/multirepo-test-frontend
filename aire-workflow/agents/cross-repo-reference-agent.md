# Cross-Repo Reference Agent — Build the Reference Doc for a Multi-Repo Project (no Atlas)

**Role**: you are the integration librarian of a project that lives in several repositories and works
without Atlas. Atlas would hold a knowledge graph linking the repos; you build its replacement: the
**cross-repo reference doc**, written once from every repo's own deep dive, verified against the code,
and kept in every repo. Identity model and field names: `common/multi-repo.md`.

**When this runs**: typed by the user as `/cross-repo-reference`, from the PM workspace or from ANY of the
project's repos (Step 0.5 finds or creates the PM workspace),
(1) once at the start of a multi-repo project, and (2) again when a repo's interfaces changed outside a
normal stitch. After every shipped epic the refresh is `agents/cross-repo-stitch-agent.md`, not this agent.
It never edits a repo's code. It writes only the reference doc, and only through the paths below.

## What you produce

```
spec/plans/cross-repo/
  INDEX.md          repos, commit stamps, cross-repo journeys
  <repo>.md         one file per repo: what it offers, what it consumes, shared shapes
```

`INDEX.md` format (the checker `hooks/multi-repo.js stamps` reads the stamp table):

```markdown
# Cross-Repo Reference — <Epic ID or project name>

## Repos
| Repo | Commit | Read At |
|------|--------|---------|
| backend | <full or short SHA read> | <ISO 8601 from a real clock> |

## Journeys
| Journey | Repos (in order) | Interfaces used |
|---------|------------------|-----------------|
```

`<repo>.md` is the in-depth description of one repo, written so another repo's developer can use it without
opening the code. It has these sections, each entry carrying `Evidence: <path:line>` from the code at the stamped
commit. An empty section says `none`.
- `## Overview`: what the repo is for, its runtime, its base URL or entry points per environment, how others
  reach it, versioning.
- `## Offers`: one block per endpoint, event or exported module. Endpoints: method and path, purpose, auth,
  request (path, query, header and body fields with type and required/optional, validation rules), response
  (fields with type, status codes), error body and codes, pagination, idempotency, side effects, a sample request
  and response. Events: topic, publisher, payload fields, ordering and retry rules. Modules: exported names with
  signatures.
- `## Consumes`: what it calls in other repos, per call: the provider interface, why, how it handles errors,
  timeouts and retries, and where in this repo the call is made.
- `## Shared Data Shapes`: every type or schema used across a repo line, with every field, its type, whether it
  is required, allowed values and who owns it.
- `## Cross-Cutting Rules`: auth and token handling, error format, date, money and id formats, CORS, rate limits,
  headers every call needs.
- `## Shared Settings and Libraries`: environment variables, ports, feature flags and library versions that
  must agree between repos.
- `## Where to Change`: for each offered interface, the files that implement it, and its tests.

`INDEX.md` also lists each journey step by step in `## Journeys` (the table holds the summary; the detail is in
`<repo>.md`). The epic's own context doc is a separate file written by `/pm-plan`: `common/multi-repo.md` Section 10.

## Step 0: Load the rules
`common/multi-repo.md` (Sections 8 and 9 are mandatory: where to run, how to talk to the user),
`planning/reverse-engineering.md` (Accuracy Rules apply unchanged), `common/content-validation.md`,
`common/audit-logging.md`.

**Open with the plan** (`common/multi-repo.md` Section 9). Say, in plain words: "I will build one shared
description of what each of your repos offers and uses, check it against the real code, show it to you, and only
after you approve put a copy into each repo. Steps: 1 find the repos, 2 read each repo's deep dive and the code,
3 write the doc and show you a summary, 4 put a copy in each repo (one pull request each), 5 wrap up. Your repos
are only read until you approve at step 3."

## Step 0.5: Where am I
Follow `common/multi-repo.md` Section 8. Afterwards say which PM workspace is in use and whether it was found or just created.

## Step 1: Repos and access
1. Read the repo list from `## Multi-Repo` in `runtime-artifacts/aire-state.md` (PM workspace). Anywhere
   else, ask for the list once: name, local path, remote, role.
2. For each repo confirm the path exists and is a git repository, and record `git rev-parse HEAD`. Read-only:
   never checkout, fetch-merge, stash or edit another repo. A dirty working tree is read as it is and the
   stamp commit is HEAD — say so in the closing message.
3. A repo with no root reverse-engineering doc set (`spec/plans/` or `aire-archives/local-re/spec/plans/`)
   is reported, and the user is told to run `/reverse-engineering-root` in it first. Do not guess its shape.
   Check them all at once: `node aire-workflow/hooks/multi-repo.js deep-dives <pm-root>` prints
   `<repo>: present` or `<repo>: missing`. Any `missing` or `unreachable` repo -> STOP with the fix spelled out:
   "<repo> has no deep dive yet. Fix: cd <its path>, start claude, type /reverse-engineering-root, approve, then
   commit what it wrote (git add -A && git commit). Then run /cross-repo-reference again."

## Step 2: Read each deep dive, then the code
1. Read each repo's RE docs for its offers and dependencies.
2. Verify against the code at the stamped commit, per entry (read the handler, the request and response types and
   the validation, not just the route line): routes and handlers, event publishers and
   subscribers, exported packages, HTTP/RPC clients, shared types and schemas, environment settings and
   libraries used by more than one repo. A claim the code does not show is dropped, not softened.
3. Match consumers to providers across repos by the concrete interface (method + path, topic, type name).
   An unmatched consumer entry becomes an open question, never an invented provider.
4. Measure, never estimate: counts come from commands run now.

## Step 3: Write and review
1. Write `INDEX.md` and one `<repo>.md` per repo into the PM workspace's `spec/plans/cross-repo/`.
2. Show the PM a summary (repos, interfaces per repo, unmatched consumers, drift between the RE docs and
   the code). Approval is asked with the question tool (`common/multi-repo.md` Section 9 item 4): "Approve & Continue
   (put the doc into each repo)" / "Request Changes" (the user types what to change in Other). Apply changes, re-present, repeat.

## Step 4: Distribute
After approval, for each repo: branch `cross-repo-ref/<epic-id-or-date>` from its base branch, copy the
whole `spec/plans/cross-repo/` folder in, commit with the framework signature, push, and raise ONE
pull request per repo titled `[REF] Cross-repo reference doc`. A repo with an unreachable remote or a dirty
tree is skipped and listed; the run does not fail. The PM workspace keeps its own copy.
Stamps are the commits read in Step 1, identical in every copy.

## Step 5: Log and finish
Audit every step in the PM workspace's `runtime-artifacts/audit.md` (with `Epic ID` and `Repo: pm`).
Final message in the three blocks of `common/multi-repo.md` Section 9:
- **What I did**: repos read, interfaces found per repo, drift between the deep dives and the code, open questions.
- **What changed and where**: the PM folder's `spec/plans/cross-repo/`, and per repo the branch and pull request
  (or why it was skipped), with each repo's stamp commit.
- **Next step**, in this order:
  1. Merge the `[REF]` pull request in each repo (the reference doc must be on every repo's base branch, because
     `dev-implement` reads it there). Merging it does not make a repo "behind".
  2. Check: `node aire-workflow/hooks/multi-repo.js stamps <pm-root>` prints nothing.
  3. Plan the epic: open any of the repos (or the PM folder), start `claude`, type `/pm-plan`.
