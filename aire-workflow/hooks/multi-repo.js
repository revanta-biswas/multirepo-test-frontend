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
  return out;
}

// Reference doc stamps: INDEX.md table "| Repo | Commit | Read At |".
function parseStampsTable(text) {
  return tableRows(text).map((r) => ({ repo: r[0], commit: r[1] })).filter((r) => NAME.test(r.repo || ''));
}
const head = (dir) => { try { return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (_) { return ''; } };

// True when every commit after `stamp` up to `cur` changed only the reference doc itself. Merging a [REF] pull
// request adds such a commit, so a stamp can never equal HEAD after it; those commits do not make the doc stale.
function onlyRefDocSince(dir, stamp, cur) {
  try {
    const files = execFileSync('git', ['-C', dir, 'diff', '--name-only', stamp, cur], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean);
    return files.length > 0 && files.every((f) => f.startsWith('spec/plans/cross-repo/'));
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
  if (mr) for (const r of mr.repos) if (r.path && !paths[r.name]) paths[r.name] = path.resolve(from, r.path);
  return parseStampsTable(idx).map((s) => {
    let dir = paths[s.repo];
    if (!dir) { const sib = path.resolve(from, '..', s.repo); if (fs.existsSync(sib)) dir = sib; }
    if (!dir) return { repo: s.repo, state: 'unknown', stamp: s.commit, detail: 'no path known for this repo' };
    const cur = head(dir);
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

module.exports = { manifestCheck, e2eOrder, e2ePins, journeys, epicStatus, checkPm, checkSlice, stamps, ledgerGaps, pullCheck, parseStories, multiRepo, parseStampsTable };

if (require.main === module) {
  const [cmd, dir, flag, flag2] = process.argv.slice(2);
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
  else if (cmd === 'pull-check') { res = pullCheck(root, flag, null, flag2 && path.resolve(flag2)); for (const l of res) console.log(l); process.exit(res.some((l) => l.startsWith('BLOCK')) ? 1 : 0); }
  else if (cmd === 'stamps') {
    const s = stamps(root, null, (flag2 || (flag && flag !== '--json' ? flag : '')) ? path.resolve(flag2 || flag) : undefined);
    if (flag === '--json') { console.log(JSON.stringify(s, null, 2)); process.exit(s.some((x) => x.state !== 'current') ? 1 : 0); }
    res = s.filter((x) => x.state !== 'current').map((x) => `${x.repo}: ${x.state}${x.detail ? ' — ' + x.detail : ''}`);
  } else { console.error('unknown command ' + cmd); process.exit(2); }
  for (const l of res) console.log(l);
  process.exit(res.length ? 1 : 0);
}
