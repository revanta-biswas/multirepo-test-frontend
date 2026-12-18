#!/usr/bin/env node
'use strict';

// Deterministic checks for multi-repo projects (common/multi-repo.md). Used by the PM agent, the
// cross-repo reference agent and the cross-repo stitch agent so the rules are enforced by code, not prose.
//
//   node multi-repo.js check-pm <pm-root>        stories, Repo markers, External Requires, cross-repo cycles
//   node multi-repo.js check-slice <repo-root>   a repo workspace holds only its own stories
//   node multi-repo.js stamps <docs-root> [--json] [repo-root]   reference-doc stamps vs each repo's current HEAD
//   node multi-repo.js manifest-check <frontend-root>   validate tests/e2e/multi-repo/manifest.json
//   node multi-repo.js e2e-order <frontend-root>        start order, dependencies first
//   node multi-repo.js journeys <frontend-root> [repo,repo]   journeys touching the changed repos
//   node multi-repo.js epic-status <pm-root>     JSON: per-repo state and the overall Epic state
//   node multi-repo.js ledger-gaps <pm-root>     epics shipped in a repo with no cross-repo stitch row
//   node multi-repo.js pull-check <docs-root> <story-id> [repo-root]   BLOCK:/WARN: lines before a story starts (exit 1 on BLOCK)
//   node multi-repo.js locate-pm <dir>           print the PM workspace for this folder (itself, its PM Workspace, or a sibling); exit 1 if none
//   node multi-repo.js bootstrap-pm <pm-dir> --epic <id> --repo <name>=<path> [--repo ...] [--from <aire-repo>]   create (or extend) a PM workspace
//   node multi-repo.js scan <dir> [--json]       checklist of what exists (PM workspace, deep dives, reference doc, plan) and what is next
//   node multi-repo.js repo-ready <repo> [base]  BLOCK: lines when a repo is not on its base branch or has uncommitted work (hook logs ignored)
//   node multi-repo.js deep-dives <pm-root>      each repo's root reverse-engineering docs: present or missing (exit 1 if any repo lacks them)
//
// Exit 0 = clean, 1 = findings (printed one per line), 2 = usage error.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch (_) { return ''; } };

// Body under heading `name` (levels 1-3) up to the next heading of the same or higher level, or null.
function section(text, name) {
  const lines = text.split(/\r?\n/);
  const head = new RegExp('^(#{1,3})\\s+' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'i');
  let level = 0; const body = [];
  for (const line of lines) {
    const h = /^(#{1,6})\s/.exec(line);
    if (level) { if (h && h[1].length <= level) break; body.push(line); }
    else { const m = head.exec(line); if (m) level = m[1].length; }
  }
  return level ? body.join('\n') : null;
}

const field = (sec, k) => { const m = new RegExp('^-\\s*' + k + ':\\s*(.*\\S)\\s*$', 'mi').exec(sec || ''); return m ? m[1] : ''; };
const tableRows = (sec) => (sec || '').split(/\r?\n/).filter((l) => /^\s*\|/.test(l) && !/^\s*\|\s*:?-/.test(l)).slice(1)
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

function multiRepo(root) {
  const sec = section(read(path.join(root, 'runtime-artifacts', 'aire-state.md')), 'Multi-Repo');
  if (sec === null) return null;
  return {
    role: field(sec, 'Role'), epic: field(sec, 'Epic ID'), thisRepo: field(sec, 'This Repo'), pm: field(sec, 'PM Workspace'),
    repos: tableRows(sec).map((r) => ({ name: r[0], path: r[1], remote: r[2], role: r[3], base: r[4] })),
  };
}

// stories.md -> [{ id, repo, ext: [{ repo, story, kind, raw }] }]
function parseStories(text) {
  const out = []; let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^#{2,3}\s+Story\s+(\d+\.\d+)\b/.exec(line);
    if (h) { cur = { id: h[1], repo: '', ext: [] }; out.push(cur); continue; }
    if (!cur) continue;
    const r = /^[-*\s]*\*\*Repo\*\*:\s*(\S+)/.exec(line);
    if (r) { cur.repo = r[1]; continue; }
    const e = /\*\*External Requires\*\*:\s*(.+?)\s*$/.exec(line);
    if (e) {
      const m = /^([a-z0-9][a-z0-9-]*)#(\d+\.\d+)(?:\s*\((wait|interface)\))?$/.exec(e[1]);
      cur.ext.push(m ? { repo: m[1], story: m[2], kind: m[3] || 'wait', raw: e[1] } : { raw: e[1], bad: true });
    }
  }
  return out;
}

function findCycle(g) {
  const state = {};
  const dfs = (n, stack) => {
    state[n] = 1;
    for (const m of g[n] || []) {
      if (state[m] === 1) return [...stack, n, m];
      if (!state[m]) { const c = dfs(m, [...stack, n]); if (c) return c; }
    }
    state[n] = 2; return null;
  };
  for (const n of Object.keys(g)) if (!state[n]) { const c = dfs(n, []); if (c) return c; }
  return null;
}

// PM workspace: the full story set.
function checkPm(root) {
  const out = [];
  const mr = multiRepo(root);
  if (!mr) return ['runtime-artifacts/aire-state.md: no ## Multi-Repo section'];
  if (mr.role !== 'pm') out.push('## Multi-Repo: Role must be pm in the PM workspace');
  const names = mr.repos.map((r) => r.name);
  for (const n of names) if (!NAME.test(n)) out.push(`## Multi-Repo: repo "${n}" must be a lowercase [a-z0-9-] name`);
  if (new Set(names).size !== names.length) out.push('## Multi-Repo: a repo is listed twice');
  const stories = parseStories(read(path.join(root, 'spec', 'plans', 'stories.md')));
  if (!stories.length) out.push('spec/plans/stories.md: no "## Story N.M" headings');
  const ids = new Set(stories.map((s) => s.id));
  if (ids.size !== stories.length) out.push('spec/plans/stories.md: a story ID appears twice');
  const key = (repo, story) => `${repo}#${story}`;
  const byKey = new Map(stories.map((s) => [key(s.repo, s.id), s]));
  const graph = {};
  for (const s of stories) {
    if (!s.repo) { out.push(`story ${s.id}: no **Repo** marker`); continue; }
    if (!names.includes(s.repo)) out.push(`story ${s.id}: Repo "${s.repo}" is not in the ## Multi-Repo table`);
    graph[key(s.repo, s.id)] = [];
    for (const e of s.ext) {
      if (e.bad) { out.push(`story ${s.id}: External Requires "${e.raw}" must be <repo>#<N.M> optionally followed by (wait) or (interface)`); continue; }
      if (e.repo === s.repo) out.push(`story ${s.id}: External Requires ${e.raw} points at its own repo — use requires`);
      else if (!names.includes(e.repo)) out.push(`story ${s.id}: External Requires ${e.raw} names an unknown repo`);
      else if (!byKey.has(key(e.repo, e.story))) out.push(`story ${s.id}: External Requires ${e.raw} names a story that is not in ${e.repo}`);
      else graph[key(s.repo, s.id)].push(key(e.repo, e.story));
    }
  }
  const cyc = findCycle(graph);
  if (cyc) out.push(`External Requires form a cycle: ${cyc.join(' -> ')}`);
  return out;
}

// One repo workspace: only its own stories, with Multi-Repo identity.
const EPIC_CONTEXT_HEADINGS = ['Epic Summary', 'Story Map', 'End-to-End Flow', 'Contracts', 'Touchpoints per Repo', 'Sequencing', 'Risks and Open Questions'];

function checkSlice(root) {
  const out = [];
  const mr = multiRepo(root);
  if (!mr) return ['runtime-artifacts/aire-state.md: no ## Multi-Repo section'];
  if (mr.role !== 'repo') out.push('## Multi-Repo: Role must be repo in a code repository');
  if (!NAME.test(mr.thisRepo)) out.push('## Multi-Repo: This Repo is missing or malformed');
  const stories = parseStories(read(path.join(root, 'spec', 'plans', 'stories.md')));
  if (!stories.length) out.push('spec/plans/stories.md: no "## Story N.M" headings');
  for (const s of stories) {
    if (!s.repo) out.push(`story ${s.id}: no **Repo** marker`);
    else if (s.repo !== mr.thisRepo) out.push(`story ${s.id}: belongs to "${s.repo}", not "${mr.thisRepo}" — a repo slice holds only its own stories`);
    for (const e of s.ext) if (!e.bad && e.repo === mr.thisRepo) out.push(`story ${s.id}: External Requires ${e.raw} points at this repo`);
  }
  const ctx = read(path.join(root, 'spec', 'plans', 'cross-repo-context.md'));
  if (!ctx) out.push('spec/plans/cross-repo-context.md: missing (the epic context doc every repo of the epic gets)');
  else for (const h of EPIC_CONTEXT_HEADINGS) if (!new RegExp('^##\\s+' + h + '\\s*$', 'm').test(ctx)) out.push(`spec/plans/cross-repo-context.md: missing heading "## ${h}"`);
  return out;
}

// Reference doc stamps: INDEX.md table "| Repo | Commit | Read At |".
function parseStampsTable(text) {
  return tableRows(text).map((r) => ({ repo: r[0], commit: r[1] })).filter((r) => NAME.test(r.repo || ''));
}
const head = (dir) => { try { return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (_) { return ''; } };

// Tip of a repo's base branch: the local branch, else origin's. '' when neither exists (caller falls back to HEAD).
const baseTip = (dir, base) => (base ? head2(dir, base) || head2(dir, 'origin/' + base) : '');
const head2 = (dir, ref) => { try { return execFileSync('git', ['-C', dir, 'rev-parse', '--verify', '-q', ref + '^{commit}'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (_) { return ''; } };

// True when every commit after `stamp` up to `cur` changed only the reference doc itself. Merging a [REF] pull
// request adds such a commit, so a stamp can never equal HEAD after it; those commits do not make the doc stale.
// Files the framework installs or a hook writes: they are not application code, so they never make the doc stale.
const FRAMEWORK_PATH = /^(\.aire-version|\.gitattributes|CLAUDE\.md|\.claude\/|aire-workflow\/|reports\/hooks-log\/)/;
function onlyRefDocSince(dir, stamp, cur) {
  try {
    const files = execFileSync('git', ['-C', dir, 'diff', '--name-only', stamp, cur], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean);
    return files.length > 0 && files.every((f) => f.startsWith('spec/plans/cross-repo/') || f.startsWith('.aire-pm/') || FRAMEWORK_PATH.test(f));
  } catch (_) { return false; }
}

// Compare the stamps in this repo's copy of the reference doc with each repo's current HEAD.
// `root` holds spec/ and runtime-artifacts/ (the docs worktree on an epic cycle); `base` is the repo root that
// relative paths resolve against (default: root). A repo's path comes from `repoPaths`, then the ## Multi-Repo
// table, then the sibling folder ../<name> of `base`.
function stamps(root, repoPaths, base) {
  const idx = read(path.join(root, 'spec', 'plans', 'cross-repo', 'INDEX.md'));
  if (!idx) return [{ repo: '*', state: 'missing', detail: 'spec/plans/cross-repo/INDEX.md not found' }];
  const mr = multiRepo(root);
  const from = path.resolve(base || root);
  const paths = { ...(repoPaths || {}) };
  const bases = {};
  if (mr) for (const r of mr.repos) { if (r.base && /^[\w./-]+$/.test(r.base)) bases[r.name] = r.base; if (r.path && !paths[r.name]) paths[r.name] = path.resolve(from, r.path); }
  return parseStampsTable(idx).map((s) => {
    let dir = paths[s.repo];
    if (!dir) { const sib = path.resolve(from, '..', s.repo); if (fs.existsSync(sib)) dir = sib; }
    if (!dir) return { repo: s.repo, state: 'unknown', stamp: s.commit, detail: 'no path known for this repo' };
    // Merged code is what the doc describes: compare with the repo's base branch, not with whatever branch
    // (an epic or story branch with unmerged work) happens to be checked out. Falls back to HEAD.
    const cur = baseTip(dir, bases[s.repo]) || head(dir);
    if (!cur) return { repo: s.repo, state: 'unknown', stamp: s.commit, detail: `cannot read HEAD of ${dir}` };
    const behind = !(cur === s.commit || cur.startsWith(s.commit) || s.commit.startsWith(cur)) && !onlyRefDocSince(dir, s.commit, cur);
    return { repo: s.repo, state: behind ? 'behind' : 'current', stamp: s.commit, head: cur };
  });
}

// Ledger: aire-archives/cross-repo-ledger.md in the PM workspace, one row per shipped epic per repo:
// | Epic | Repo | Commit | Repos Reached | PRs | Stitched At |
// A gap = an epic archived in a repo (aire-archives/epics/<dir>) with no row naming that epic and repo.
function ledgerGaps(root) {
  const mr = multiRepo(root);
  if (!mr) return ['runtime-artifacts/aire-state.md: no ## Multi-Repo section'];
  const rows = tableRows(read(path.join(root, 'aire-archives', 'cross-repo-ledger.md')));
  const out = [];
  for (const r of mr.repos) {
    const dir = path.resolve(root, r.path || '');
    let shipped = [];
    try { const a = path.join(dir, 'aire-archives', 'epics'); shipped = fs.readdirSync(a).filter((d) => fs.statSync(path.join(a, d)).isDirectory()); } catch (_) { /* none archived */ }
    for (const epic of shipped) if (!rows.some((c) => c[0] === epic && c[1] === r.name)) out.push(`epic ${epic} shipped in ${r.name} with no cross-repo stitch row`);
  }
  return out;
}

// What to do before a story starts. Lines start with BLOCK: or WARN:. A story that builds against an
// agreed interface (External Requires ... (interface)) is blocked when the provider's stamp is behind;
// anything else behind only warns. Missing reference doc = WARN for a repo that has external dependencies.
function pullCheck(root, storyId, repoPaths, base) {
  const mr = multiRepo(root);
  if (!mr || mr.role !== 'repo') return [];
  const st = parseStories(read(path.join(root, 'spec', 'plans', 'stories.md'))).find((s) => s.id === storyId);
  const need = new Set(st ? st.ext.filter((e) => !e.bad && e.kind === 'interface').map((e) => e.repo) : []);
  const out = [];
  for (const s of stamps(root, repoPaths, base)) {
    if (s.repo === '*') { if (st && st.ext.length) out.push(`${need.size ? 'BLOCK' : 'WARN'}: ${s.detail}`); continue; }
    if (s.repo === mr.thisRepo) continue;
    if (s.state === 'current') continue;
    out.push(`${s.state === 'behind' && need.has(s.repo) ? 'BLOCK' : 'WARN'}: ${s.repo} reference stamp is ${s.state}${s.detail ? ' — ' + s.detail : ' — run /cross-repo-stitch or /cross-repo-reference'}`);
  }
  return out;
}

// Epic status across repos (PM workspace). A repo is: archived (its cycle closed: aire-archives/epics/<epic-id>-*
// exists and no live Story Tracker), ready-for-testing (every story Ready for Testing), in-development (any story
// started), not-started, or unreachable (path or state missing). The Parent Epic moves only on the overall value.
function storyStatuses(stateText) {
  const sec = section(stateText, 'Story Tracker');
  if (!sec) return [];
  const lines = sec.split(/\r?\n/).filter((l) => /^\s*\|/.test(l) && !/^\s*\|\s*:?-/.test(l));
  if (lines.length < 2) return [];
  const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
  const head = cells(lines[0]).map((h) => h.toLowerCase());
  const si = head.findIndex((h) => /^status/.test(h));
  if (si < 0) return [];
  return lines.slice(1).map((l) => cells(l)[si]).filter(Boolean);
}

// The epic's branch in a repo (local first, then origin), or ''. State lives on that branch, so the PM reads it
// from there whatever the repo currently has checked out.
function epicBranch(dir, epic) {
  const out = (a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean); } catch (_) { return []; } };
  const refs = out(['for-each-ref', '--format=%(refname:short)', `refs/heads/epic/${epic}*`, `refs/remotes/origin/epic/${epic}*`]);
  return refs[0] || '';
}
const gitShow = (dir, ref, file) => { try { return execFileSync('git', ['-C', dir, 'show', `${ref}:${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (_) { return ''; } };
const gitList = (dir, ref, p) => { try { return execFileSync('git', ['-C', dir, 'ls-tree', '-r', '--name-only', ref, p], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean); } catch (_) { return []; } };

function epicStatus(root) {
  const mr = multiRepo(root);
  if (!mr) return { error: 'no ## Multi-Repo section' };
  const repos = mr.repos.map((r) => {
    const dir = path.resolve(root, r.path || '');
    const ref = epicBranch(dir, mr.epic);
    const st = (ref && gitShow(dir, ref, 'runtime-artifacts/aire-state.md')) || read(path.join(dir, 'runtime-artifacts', 'aire-state.md'));
    const rows = storyStatuses(st);
    if (rows.length) {
      const n = (x) => rows.filter((v) => v === x).length;
      const counts = { ready: n('Ready for Development'), inDev: n('In Development'), rft: n('Ready for Testing') };
      const state = counts.rft === rows.length ? 'ready-for-testing' : counts.inDev + counts.rft > 0 ? 'in-development' : 'not-started';
      return { repo: r.name, state, counts, branch: ref || undefined };
    }
    let archived = false;
    try { archived = fs.readdirSync(path.join(dir, 'aire-archives', 'epics')).some((d) => d === mr.epic || d.startsWith(mr.epic + '-')); } catch (_) { /* none */ }
    if (!archived && ref) archived = gitList(dir, ref, 'aire-archives/epics/').some((f) => f.startsWith(`aire-archives/epics/${mr.epic}`));
    return { repo: r.name, state: archived ? 'archived' : 'unreachable', counts: null };
  });
  const states = repos.map((r) => r.state);
  let overall = 'not-started';
  if (states.includes('unreachable')) overall = 'unknown';
  else if (states.every((x) => x === 'ready-for-testing' || x === 'archived')) overall = 'ready-for-testing';
  else if (states.some((x) => x !== 'not-started')) overall = 'in-development';
  return { epic: mr.epic, overall, repos };
}

// End-to-end regression (frontend repo). Manifest: tests/e2e/multi-repo/manifest.json
// { "repos": [ { "name", "git", "commit", "start", "health", "dependsOn": [names] } ] }
// `commit` pins the merged commit to test (full SHA); `start` is the shell command; `health` a URL or command.
function readManifest(root) {
  const text = read(path.join(root, 'tests', 'e2e', 'multi-repo', 'manifest.json'));
  if (!text) return { error: 'tests/e2e/multi-repo/manifest.json not found' };
  try { return { m: JSON.parse(text) }; } catch (e) { return { error: 'manifest.json is not valid JSON: ' + e.message }; }
}

function manifestCheck(root) {
  const { m, error } = readManifest(root);
  if (error) return [error];
  const out = [];
  if (!m || !Array.isArray(m.repos) || !m.repos.length) return ['manifest.json: "repos" must be a non-empty array'];
  const names = m.repos.map((r) => r && r.name);
  for (const r of m.repos) {
    const n = r && r.name;
    if (!NAME.test(n || '')) { out.push(`manifest: repo name "${n}" must be a lowercase [a-z0-9-] name`); continue; }
    if (names.filter((x) => x === n).length > 1 && names.indexOf(n) === m.repos.indexOf(r)) out.push(`manifest: repo "${n}" is listed twice`);
    if (!r.git) out.push(`manifest: ${n} has no git URL`);
    if (!/^[0-9a-f]{40}$/.test(r.commit || '')) out.push(`manifest: ${n} must pin a full 40-character commit SHA, not a branch or a short SHA`);
    if (!r.start) out.push(`manifest: ${n} has no start command`);
    if (!r.health) out.push(`manifest: ${n} has no health check`);
    for (const d of r.dependsOn || []) if (!names.includes(d)) out.push(`manifest: ${n} dependsOn unknown repo "${d}"`);
  }
  const g = Object.fromEntries(m.repos.filter((r) => r && r.name).map((r) => [r.name, (r.dependsOn || []).filter((d) => names.includes(d))]));
  const cyc = findCycle(g);
  if (cyc) out.push(`manifest: dependsOn forms a cycle: ${cyc.join(' -> ')}`);
  return out;
}

// Start order: dependencies first, then the rest in manifest order (stable topological order).
function e2eOrder(root) {
  const { m } = readManifest(root);
  if (!m || manifestCheck(root).length) return [];
  const done = []; const seen = new Set();
  const visit = (r) => { if (seen.has(r.name)) return; seen.add(r.name); for (const d of r.dependsOn || []) visit(m.repos.find((x) => x.name === d)); done.push(r.name); };
  m.repos.forEach(visit);
  return done;
}

// Compare each repo's checked-out commit (given paths) with the manifest pin.
function e2ePins(root, repoPaths) {
  const { m } = readManifest(root);
  if (!m) return [];
  return m.repos.map((r) => {
    const dir = repoPaths && repoPaths[r.name];
    if (!dir) return { repo: r.name, state: 'no-path' };
    const cur = head(dir);
    return { repo: r.name, state: !cur ? 'unreadable' : cur === r.commit ? 'pinned' : 'mismatch', head: cur, pin: r.commit };
  });
}

// Journeys from the reference doc (INDEX.md "## Journeys" table: | Journey | Repos (in order) | Interfaces used |)
// that involve any of the changed repos. No changed repos given = all journeys.
function journeys(root, changed) {
  const sec = section(read(path.join(root, 'spec', 'plans', 'cross-repo', 'INDEX.md')), 'Journeys');
  return tableRows(sec).filter((r) => r[0]).map((r) => ({ journey: r[0], repos: (r[1] || '').split(/[,>→]+/).map((x) => x.trim()).filter(Boolean), interfaces: r[2] || '' }))
    .filter((j) => !changed || !changed.length || j.repos.some((x) => changed.includes(x)));
}

// ---------------------------------------------------------------------------------------------------------
// Working from any repo: find or create the PM workspace.
// ---------------------------------------------------------------------------------------------------------

const isGitRepo = (dir) => { try { execFileSync('git', ['-C', dir, 'rev-parse', '--git-dir'], { stdio: ['ignore', 'pipe', 'ignore'] }); return true; } catch (_) { return false; } };
const gitOut = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (_) { return ''; } };
const isPm = (dir) => { const m = multiRepo(dir); return !!(m && m.role === 'pm'); };

// A PM workspace is a folder of its own, or the `.aire-pm/` folder inside one of the repos.
const pmAt = (d) => (isPm(d) ? d : (isPm(path.join(d, '.aire-pm')) ? path.join(d, '.aire-pm') : ''));

// The PM workspace that goes with `dir`: itself (or its `.aire-pm/`); the path in its own `PM Workspace` line; or a
// sibling folder that is one (or holds `.aire-pm/`). Returns an absolute path or ''.
function locatePm(dir) {
  const root = path.resolve(dir);
  const own = pmAt(root);
  if (own) return own;
  const mr = multiRepo(root);
  if (mr && mr.pm && !/^[a-z]+:\/\/|^git@/.test(mr.pm)) { const p = pmAt(path.resolve(root, mr.pm)); if (p) return p; }
  const parent = path.dirname(root);
  let names = [];
  try { names = fs.readdirSync(parent).sort(); } catch (_) { /* unreadable parent */ }
  for (const n of names) { const p = path.join(parent, n); if (p !== root) { const f = pmAt(p); if (f) return f; } }
  return '';
}

function frameworkVersion(from) {
  const m = /\*\*AIRE Framework Version:\s*([0-9][0-9.]*)\*\*/.exec(read(path.join(from, 'CLAUDE.md')));
  return m ? m[1] : '';
}

// Create a PM workspace (or add repos to an existing one). Returns { errors: [], notes: [], pm }.
// Every repo needs a name and a path; remote and base branch are read from the repo itself, role defaults to "repo".
function bootstrapPm(opts) {
  const errors = []; const notes = [];
  const pmDir = path.resolve(opts.pmDir || '');
  const from = path.resolve(opts.from || process.cwd());
  // `<repo>/.aire-pm`: the PM files live in one of the repos, on its base branch, under .aire-pm/ only.
  const nested = path.basename(pmDir) === '.aire-pm';
  const home = nested ? path.dirname(pmDir) : '';
  if (!opts.pmDir) errors.push('no PM folder given');
  if (nested && !isGitRepo(home)) errors.push(`${home} is not a git repository, so ${pmDir} cannot live in it`);
  if (nested && !fs.existsSync(path.join(home, 'aire-workflow', 'hooks', 'multi-repo.js'))) errors.push(`${home} has no AIRE framework (aire-workflow/hooks/multi-repo.js); run helix-aire init there first`);
  if (!opts.epic || !/^[A-Za-z0-9._-]+$/.test(opts.epic)) errors.push('--epic must be a short ID such as EPIC-7 (letters, digits, . _ -)');
  const repos = [];
  for (const r of opts.repos || []) {
    const abs = path.resolve(r.path || '');
    if (!NAME.test(r.name || '')) { errors.push(`repo name "${r.name}" must be lowercase letters, digits and dashes`); continue; }
    if (!fs.existsSync(abs)) { errors.push(`${r.name}: path ${abs} does not exist`); continue; }
    if (!isGitRepo(abs)) { errors.push(`${r.name}: ${abs} is not a git repository`); continue; }
    if (!nested && (abs === pmDir || pmDir.startsWith(abs + path.sep))) { errors.push(`${r.name}: the PM folder must not be inside a code repo (use <repo>/.aire-pm to keep it in one)`); continue; }
    const remote = r.remote || gitOut(abs, 'remote', 'get-url', 'origin') || 'none';
    const base = r.base || gitOut(abs, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD').replace(/^origin\//, '') || ['main', 'master', 'develop'].find((b) => head2(abs, b)) || gitOut(abs, 'rev-parse', '--abbrev-ref', 'HEAD') || 'main';
    let rel = path.relative(pmDir, abs) || '.'; if (!rel.startsWith('.')) rel = './' + rel;
    repos.push({ name: r.name, path: rel.split(path.sep).join('/'), remote, role: r.role || 'repo', base });
  }
  if (new Set(repos.map((r) => r.name)).size !== repos.length) errors.push('a repo name is given twice');
  if (nested && !errors.length) {
    const hr = repos.find((r) => path.resolve(pmDir, r.path) === home);
    const want = hr ? hr.base : 'main'; const have = gitOut(home, 'rev-parse', '--abbrev-ref', 'HEAD');
    if (have !== want) errors.push(`${home} is on branch ${have}; the PM files are committed on its base branch. Run: git -C ${home} checkout ${want}`);
  }
  if (!repos.length && !errors.length) errors.push('give at least one --repo <name>=<path>');
  if (errors.length) return { errors, notes, pm: pmDir };

  const rowOf = (r) => `| ${r.name} | ${r.path} | ${r.remote} | ${r.role} | ${r.base} |`;
  const statePath = path.join(pmDir, 'runtime-artifacts', 'aire-state.md');
  const existing = read(statePath);
  if (existing && multiRepo(pmDir)) {
    const mr = multiRepo(pmDir);
    if (mr.role !== 'pm') return { errors: [`${pmDir} already has a Multi-Repo section with Role ${mr.role}, not pm`], notes, pm: pmDir };
    const add = repos.filter((r) => !mr.repos.some((x) => x.name === r.name));
    if (!add.length) { notes.push(`PM workspace ${pmDir} already lists every repo; nothing changed`); return { errors, notes, pm: pmDir }; }
    const lines = existing.split(/\r?\n/);
    let last = -1; let inSec = false;
    lines.forEach((l, i) => { if (/^##\s+Multi-Repo\s*$/.test(l)) inSec = true; else if (/^##\s/.test(l)) inSec = false; if (inSec && /^\s*\|/.test(l)) last = i; });
    if (last < 0) return { errors: ['the existing ## Multi-Repo section has no repo table to extend'], notes, pm: pmDir };
    lines.splice(last + 1, 0, ...add.map(rowOf));
    fs.writeFileSync(statePath, lines.join('\n'));
    notes.push(`added ${add.map((r) => r.name).join(', ')} to the existing PM workspace ${pmDir}`);
  } else {
    if (fs.existsSync(pmDir) && fs.readdirSync(pmDir).some((n) => n !== '.git')) return { errors: [`${pmDir} exists and is not empty; pick a new folder name or an empty folder`], notes, pm: pmDir };
    if (!nested && !fs.existsSync(path.join(from, 'aire-workflow', 'hooks', 'multi-repo.js'))) return { errors: [`${from} does not hold the AIRE framework (aire-workflow/hooks/multi-repo.js); pass --from <an AIRE repo>`], notes, pm: pmDir };
    fs.mkdirSync(pmDir, { recursive: true });
    if (!nested && !isGitRepo(pmDir)) execFileSync('git', ['init', '-q', '-b', 'main', pmDir]);
    for (const item of nested ? [] : ['aire-workflow', '.claude/skills', '.claude/settings.json', 'CLAUDE.md', '.gitattributes', '.aire-version']) {
      const src = path.join(from, item);
      if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(path.join(pmDir, item)), { recursive: true }); fs.cpSync(src, path.join(pmDir, item), { recursive: true }); }
    }
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, [
      '# AIRE State', '', '## Project Information', `- Project: ${path.basename(pmDir)} (PM workspace)`, '- Type: multi-repo PM workspace, no code', '',
      '## Branching', '- Base Branch: main', '', '## Multi-Repo', '- Role: pm', `- Epic ID: ${opts.epic}`, '',
      '| Repo | Path | Remote | Role | Base Branch |', '|------|------|--------|------|-------------|', ...repos.map(rowOf), '',
    ].join('\n'));
    if (!read(path.join(pmDir, 'runtime-artifacts', 'audit.md'))) fs.writeFileSync(path.join(pmDir, 'runtime-artifacts', 'audit.md'), '# Audit Log\n');
    notes.push(nested ? `created the PM workspace inside ${home} at .aire-pm/` : `created PM workspace ${pmDir}`);
  }
  const v = frameworkVersion(nested ? home : from) || frameworkVersion(pmDir);
  try {
    const git = nested ? ['-C', home] : ['-C', pmDir];
    const scope = nested ? ['--', '.aire-pm'] : [];
    execFileSync('git', [...git, 'add', '-A', ...scope], { stdio: 'ignore' });
    const msg = 'Set up PM workspace for ' + opts.epic + (v ? '\n\nAIRE-Version: ' + v : '');
    execFileSync('git', [...git, 'commit', '-q', '-m', msg, ...scope], { stdio: ['ignore', 'pipe', 'pipe'] });
    notes.push(nested ? `committed .aire-pm/ on ${gitOut(home, 'rev-parse', '--abbrev-ref', 'HEAD')} in ${path.basename(home)} (not pushed)` : 'committed on main');
  } catch (e) { notes.push('files written but not committed (' + String(e.stderr || e.message).trim().split('\n')[0] + '); commit them yourself'); }
  return { errors, notes, pm: pmDir };
}

// Is a repo ready for the PM agent to read, or to receive its epic branch? Lines start with BLOCK:. Files the framework's
// hooks write themselves (reports/hooks-log/) never count as uncommitted work. Uncommitted PM files under .aire-pm/ do:
// they must be committed first.
const HOOK_NOISE = /^(reports\/hooks-log\/)/;
function repoReady(dir, base) {
  const out = [];
  if (!fs.existsSync(dir) || !isGitRepo(dir)) return [`BLOCK: ${dir} is not a git repository`];
  const want = base || ['main', 'master', 'develop'].find((b) => head2(dir, b)) || 'main';
  const have = gitOut(dir, 'rev-parse', '--abbrev-ref', 'HEAD');
  if (have !== want) out.push(`BLOCK: on branch ${have}, not the base branch ${want} (git -C ${dir} checkout ${want})`);
  const files = gitOut(dir, 'status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean).map((l) => l.replace(/^\s*\S+\s+/, '').replace(/^"|"$/g, '')).filter((f) => !HOOK_NOISE.test(f));
  if (files.length) out.push(`BLOCK: ${files.length} uncommitted file(s): ${files.slice(0, 5).join(', ')}${files.length > 5 ? ', ...' : ''}`);
  return out;
}

// Root reverse-engineering docs ("deep dive") per repo. A repo has them when spec/plans/ or
// aire-archives/local-re/spec/plans/ holds every file in DEEP_DIVE_FILES. The docs are read from the repo's
// working tree, so they must be committed on the branch the repo is on.
const DEEP_DIVE_FILES = ['api-documentation.md', 'code-structure.md', 'component-inventory.md', 'dependencies.md', 'technology-stack.md'];
function deepDiveOf(dir) {
  for (const rel of ['spec/plans', 'aire-archives/local-re/spec/plans']) {
    const have = DEEP_DIVE_FILES.filter((f) => fs.existsSync(path.join(dir, rel, f)));
    if (have.length === DEEP_DIVE_FILES.length) return { state: 'present', docs: path.join(dir, rel), files: have };
  }
  return { state: 'missing', detail: 'run /reverse-engineering-root in this repo first' };
}
function repoDir(root, r) {
  let dir = path.resolve(root, r.path || '');
  if (!fs.existsSync(dir)) { const sib = path.resolve(root, '..', r.name); if (fs.existsSync(sib)) dir = sib; }
  return dir;
}
function deepDives(root) {
  const mr = multiRepo(root);
  if (!mr) return [{ repo: '*', state: 'missing', detail: 'no ## Multi-Repo section' }];
  return mr.repos.map((r) => {
    const dir = repoDir(root, r);
    if (!fs.existsSync(dir)) return { repo: r.name, state: 'unreachable', detail: `${r.path} not found`, dir };
    return { repo: r.name, dir, ...deepDiveOf(dir) };
  });
}

// What exists already, and what comes next. Used by /pm-multi to greet the user with a checklist.
// Steps in order: pm-home, deep-dive:<repo>..., reference, reference-in-repos, plan, build.
// status: done | todo | blocked (waits for an earlier step) | info.
// Local epic branch of a repo: epic/<EPIC-ID>-<slug>. '' when none.
function epicBranchOf(dir, epic) {
  if (!epic) return '';
  const b = gitOut(dir, 'branch', '--list', `epic/${epic}*`, '--format=%(refname:short)').split('\n').map((x) => x.trim()).filter(Boolean);
  return b[0] || '';
}
const hasOnBranch = (dir, branch, file) => { try { execFileSync('git', ['-C', dir, 'cat-file', '-e', `${branch}:${file}`], { stdio: 'ignore' }); return true; } catch (_) { return false; } };

function scan(dir) {
  const here = path.resolve(dir);
  const pm = locatePm(here);
  const out = { here, pm, pmKind: '', epic: '', repos: [], steps: [], next: null };
  let repos;
  if (pm) {
    const mr = multiRepo(pm);
    out.epic = mr.epic;
    out.pmKind = path.basename(pm) === '.aire-pm' ? 'inside the repo ' + path.basename(path.dirname(pm)) : 'separate folder';
    repos = mr.repos.map((r) => ({ name: r.name, dir: repoDir(pm, r), base: r.base || 'main' }));
  } else {
    repos = isGitRepo(here) ? [{ name: path.basename(here).toLowerCase().replace(/[^a-z0-9-]+/g, '-'), dir: here, base: 'main' }] : [];
  }
  for (const r of repos) {
    const exists = fs.existsSync(r.dir);
    const dd = exists ? deepDiveOf(r.dir) : { state: 'unreachable' };
    const dirty = exists ? gitOut(r.dir, 'status', '--porcelain', '--untracked-files=all').split('\n').filter((l) => l && !HOOK_NOISE.test(l.replace(/^\s*\S+\s+/, ''))).length : 0;
    out.repos.push({ name: r.name, dir: r.dir, exists, branch: exists ? gitOut(r.dir, 'rev-parse', '--abbrev-ref', 'HEAD') : '', dirtyFiles: dirty, deepDive: dd.state,
      refCopy: exists && fs.existsSync(path.join(r.dir, 'spec', 'plans', 'cross-repo', 'INDEX.md')) });
  }
  const add = (id, label, status, detail) => out.steps.push({ id, label, status, detail: detail || '' });
  add('pm-home', 'PM workspace (where the plan and the shared doc live)', pm ? 'done' : 'todo', pm ? `${pm} (${out.pmKind})` : 'none yet: I will ask where it should live');
  for (const r of out.repos) {
    const dd = r.deepDive;
    add('deep-dive:' + r.name, `Deep dive of ${r.name}`, dd === 'present' ? 'done' : dd === 'unreachable' ? 'blocked' : 'todo',
      dd === 'present' ? 'reverse-engineering docs found' : dd === 'unreachable' ? `${r.dir} not found` : 'no reverse-engineering docs yet');
  }
  const ddOpen = out.steps.some((x) => x.id.startsWith('deep-dive:') && x.status !== 'done');
  if (!pm) add('reference', 'Cross-repo reference doc (what each repo offers and uses)', 'blocked', 'needs the PM workspace and every deep dive');
  else {
    const st = stamps(pm);
    const missing = st.some((x) => x.repo === '*');
    const behind = st.filter((x) => x.state === 'behind' || x.state === 'unknown').map((x) => x.repo);
    if (ddOpen) add('reference', 'Cross-repo reference doc (what each repo offers and uses)', 'blocked', 'needs every deep dive first');
    else if (missing) add('reference', 'Cross-repo reference doc (what each repo offers and uses)', 'todo', 'not built yet');
    else if (behind.length) add('reference', 'Cross-repo reference doc (what each repo offers and uses)', 'todo', `out of date for ${behind.join(', ')}: refresh it`);
    else add('reference', 'Cross-repo reference doc (what each repo offers and uses)', 'done', 'built and current for every repo');
  }
  const refDone = out.steps.find((x) => x.id === 'reference').status === 'done';
  const noCopy = out.repos.filter((r) => !r.refCopy).map((r) => r.name);
  add('reference-in-repos', 'Reference doc merged into every repo', !refDone ? 'blocked' : noCopy.length ? 'todo' : 'done',
    !refDone ? 'needs the reference doc' : noCopy.length ? `not yet in ${noCopy.join(', ')}: merge the [REF] pull request there` : 'every repo has its copy');
  const stories = pm ? parseStories(read(path.join(pm, 'spec', 'plans', 'stories.md'))) : [];
  const ready = refDone && !noCopy.length;
  add('plan', 'Epic planned across the repos', stories.length ? 'done' : ready ? 'todo' : 'blocked',
    stories.length ? `${stories.length} stories in ${new Set(stories.map((x) => x.repo)).size} repos` : ready ? 'no epic planned yet' : 'needs the steps above');
  const CTX = 'spec/plans/cross-repo-context.md';
  const withStories = new Set(stories.map((x) => x.repo));
  if (!stories.length) add('epic-context', 'Epic context doc (the epic in depth, for both repos)', 'blocked', 'needs a plan');
  else if (!fs.existsSync(path.join(pm, CTX))) add('epic-context', 'Epic context doc (the epic in depth, for both repos)', 'todo', 'not written yet: I will write it from the stories and the reference docs');
  else {
    const lack = out.repos.filter((r) => withStories.has(r.name) && r.exists).filter((r) => { const b = epicBranchOf(r.dir, out.epic); return !b || !hasOnBranch(r.dir, b, CTX); }).map((r) => r.name);
    add('epic-context', 'Epic context doc (the epic in depth, for both repos)', lack.length ? 'todo' : 'done', lack.length ? `written, not yet on the epic branch of ${lack.join(', ')}` : 'on the epic branch of every repo with stories');
  }
  let overall = '';
  if (stories.length) { try { overall = epicStatus(pm).overall || ''; } catch (_) { overall = ''; } }
  add('build', 'Build the stories (one repo at a time with dev-implement)', stories.length ? 'info' : 'blocked', stories.length ? `overall: ${overall || 'unknown'}` : 'needs a plan');
  const n = out.steps.find((x) => x.status === 'todo');
  out.next = n ? { id: n.id, say: n.label + (n.detail ? ' - ' + n.detail : '') } : null;
  return out;
}
function scanText(sc) {
  const mark = { done: '[x]', todo: '[ ]', blocked: '[-]', info: '[~]' };
  const lines = [`Looking at: ${sc.here}`, sc.pm ? `PM workspace: ${sc.pm} (${sc.pmKind})${sc.epic ? ', epic ' + sc.epic : ''}` : 'PM workspace: none yet', ''];
  for (const r of sc.repos) lines.push(`  repo ${r.name}: ${r.exists ? r.dir + ' on ' + r.branch + (r.dirtyFiles ? `, ${r.dirtyFiles} uncommitted file(s)` : ', clean') : r.dir + ' NOT FOUND'}`);
  if (sc.repos.length) lines.push('');
  for (const x of sc.steps) lines.push(`${mark[x.status]} ${x.label}${x.detail ? ': ' + x.detail : ''}`);
  lines.push('', sc.next ? 'Next: ' + sc.next.say : 'Everything is set up. Next: plan another epic, stitch a shipped one, or check status.');
  return lines.join('\n');
}

module.exports = { repoReady, locatePm, bootstrapPm, deepDives, deepDiveOf, scan, scanText, DEEP_DIVE_FILES, manifestCheck, e2eOrder, e2ePins, journeys, epicStatus, checkPm, checkSlice, stamps, ledgerGaps, pullCheck, parseStories, multiRepo, parseStampsTable };

if (require.main === module) {
  const [cmd, dir, flag, flag2] = process.argv.slice(2);
  if (cmd === 'bootstrap-pm') {
    const a = process.argv.slice(3); const o = { pmDir: a[0], repos: [] };
    for (let i = 1; i < a.length; i++) {
      if (a[i] === '--epic') o.epic = a[++i];
      else if (a[i] === '--from') o.from = a[++i];
      else if (a[i] === '--repo') { const m = /^([^=]+)=(.+)$/.exec(a[++i] || ''); if (m) o.repos.push({ name: m[1], path: m[2] }); else { console.error('--repo needs <name>=<path>'); process.exit(2); } }
    }
    const r = bootstrapPm(o);
    for (const n of r.notes) console.log(n);
    for (const e of r.errors) console.error('error: ' + e);
    if (!r.errors.length) console.log('PM workspace: ' + r.pm);
    process.exit(r.errors.length ? 1 : 0);
  }
  if (cmd === 'scan') { const sc = scan(dir || '.'); console.log(flag === '--json' ? JSON.stringify(sc, null, 2) : scanText(sc)); process.exit(0); }
  if (cmd === 'repo-ready') { const r = repoReady(path.resolve(dir || '.'), flag); for (const l of r) console.log(l); process.exit(r.length ? 1 : 0); }
  if (cmd === 'locate-pm') { const p = locatePm(dir || '.'); if (p) console.log(p); process.exit(p ? 0 : 1); }
  if (!cmd || !dir) { console.error('usage: multi-repo.js check-pm|check-slice|stamps|ledger-gaps <root> [--json]'); process.exit(2); }
  const root = path.resolve(dir);
  let res;
  if (cmd === 'check-pm') res = checkPm(root);
  else if (cmd === 'check-slice') res = checkSlice(root);
  else if (cmd === 'manifest-check') res = manifestCheck(root);
  else if (cmd === 'e2e-order') { const o = e2eOrder(root); console.log(o.join('\n')); process.exit(o.length ? 0 : 1); }
  else if (cmd === 'journeys') { res = journeys(root, flag ? flag.split(',') : []).map((j) => j.journey + ' [' + j.repos.join(', ') + ']'); console.log(res.join('\n')); process.exit(0); }
  else if (cmd === 'epic-status') { const e = epicStatus(root); console.log(JSON.stringify(e, null, 2)); process.exit(e.error ? 2 : 0); }
  else if (cmd === 'ledger-gaps') res = ledgerGaps(root);
  else if (cmd === 'deep-dives') { const d = deepDives(root); for (const x of d) console.log(`${x.repo}: ${x.state}${x.state === 'present' ? ' — ' + x.docs : x.detail ? ' — ' + x.detail : ''}`); process.exit(d.every((x) => x.state === 'present') ? 0 : 1); }
  else if (cmd === 'pull-check') { res = pullCheck(root, flag, null, flag2 && path.resolve(flag2)); for (const l of res) console.log(l); process.exit(res.some((l) => l.startsWith('BLOCK')) ? 1 : 0); }
  else if (cmd === 'stamps') {
    const s = stamps(root, null, (flag2 || (flag && flag !== '--json' ? flag : '')) ? path.resolve(flag2 || flag) : undefined);
    if (flag === '--json') { console.log(JSON.stringify(s, null, 2)); process.exit(s.some((x) => x.state !== 'current') ? 1 : 0); }
    res = s.filter((x) => x.state !== 'current').map((x) => `${x.repo}: ${x.state}${x.detail ? ' — ' + x.detail : ''}`);
  } else { console.error('unknown command ' + cmd); process.exit(2); }
  for (const l of res) console.log(l);
  process.exit(res.length ? 1 : 0);
}
