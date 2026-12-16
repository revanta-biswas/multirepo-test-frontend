#!/usr/bin/env node
'use strict';

// Document checker for AIRE workspaces. Verifies, without model calls, that the documents each workflow
// stage produces exist and have the structure later stages depend on. It is the Claude Code hook entry
// point (it also runs check-security.js on code) and a command-line tool. No dependencies.
//
// doc-checks.json lists every document: its path pattern, the documents it depends on (`requires`),
// the conditions under which it applies (`when`, `skipWhen`) and its structural checks (headings,
// regex patterns, JSON keys, named cross-file checks). Content quality is not assessed.
//
// Checks run at three levels:
//   shape     structure only; on every write and at the end of a turn
//   done      shape plus completion (no empty [Answer]: tags, every plan step [x]); applied when the
//             document is a prerequisite, by `stage`, and at commit
//   requires  the document's prerequisites are present and done; checked before the document is
//             written and before a stage marker ("- [x] User Stories", ...) is added to a state file
//
// Commands (node aire-workflow/hooks/check-docs.js <command>):
//   hook              read a Claude Code hook event from stdin and answer it
//   check <path..>    prerequisites, shape and completion of the given documents
//   before <path..>   prerequisites only
//   stage <stage>     every document the stage must have produced
//   staged            staged documents and stage markers (for a git pre-commit hook)
//   status            one line per document: present, missing, skipped, n/a, pending or invalid
//   selftest          validate doc-checks.json
//   --unit=<key>      work unit to evaluate (default: the unit recorded for the current branch)
//
// Exit codes: 0 no problems, or not an AIRE workspace (hook answers are JSON on stdout with exit 0);
// 1 problems found, or the hook itself failed; 2 PostToolUse problems, written to stderr.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const MANIFEST = path.join(__dirname, 'doc-checks.json');
const STATE = 'runtime-artifacts/aire-state.md';
const UNIT_RX = '(?:story|bug|enhancement|ve|auto)-[^/]+';

function git(root, args, opts = {}) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024, ...opts });
}

// A workspace can span three git worktrees. During a story run the main tree holds the story branch
// (code and tests), `.aire-docs/` holds the epic branch (spec/, runtime-artifacts/, reports/,
// tests/.evals/, .github/workflows/) and `.aire-test-plans/` holds a test-plans branch while plans are
// written. Functions in this file take logical workspace-relative paths; physical() maps a logical path
// to the worktree that contains it. Without the extra worktrees every path is in the main tree.

const DOCS_WORKTREE = '.aire-docs';
const PLANS_WORKTREE = '.aire-test-plans';
const SIDE_WORKTREES = new Set([DOCS_WORKTREE, PLANS_WORKTREE]);
const DOC_ROOT_RX = /^(?:spec|runtime-artifacts|reports|\.github\/workflows)(?:\/|$)|^tests\/\.evals(?:\/(?!ci-manifest\.d(?:\/|$))|$)/;

// True when the state file is not in the main tree and the docs worktree is checked out.
const docsInWorktree = (root) => !fs.existsSync(path.join(root, STATE)) && fs.existsSync(path.join(root, DOCS_WORKTREE, STATE));

// Directory of the worktree that holds logical path `rel`, and the path within it.
function physical(root, rel) {
  if (DOC_ROOT_RX.test(rel) && docsInWorktree(root)) return { dir: path.join(root, DOCS_WORKTREE), rel };
  if (/^test-plans(?:\/|$)/.test(rel) && fs.existsSync(path.join(root, PLANS_WORKTREE, 'test-plans'))) return { dir: path.join(root, PLANS_WORKTREE), rel };
  return { dir: root, rel };
}

// Removes a worktree prefix: `.aire-docs/spec/x.md` -> `spec/x.md`.
const logical = (rel) => (rel && SIDE_WORKTREES.has(rel.split('/')[0]) ? rel.slice(rel.indexOf('/') + 1) : rel);

// Workspace root for a path, found without spawning git (a spawn costs about 100 ms on Windows). Walks
// up to the nearest .git (directory or file). That directory is the root if it contains the state file;
// otherwise the nearest directory below it that does (AIRE installed in a subfolder). State files under
// aire-archives/ are ignored. `.aire-docs/` and `.aire-test-plans/` resolve to the enclosing workspace.
function findRoot(start) {
  let d = path.resolve(start);
  let nearest = null;
  for (;;) {
    const hasState = fs.existsSync(path.join(d, STATE));
    if (fs.existsSync(path.join(d, '.git')) && SIDE_WORKTREES.has(path.basename(d)) && fs.existsSync(path.join(path.dirname(d), '.git'))) {
      return path.dirname(d);
    }
    if (hasState && !nearest && !toPosix(d).split('/').includes('aire-archives')) nearest = d;
    if (fs.existsSync(path.join(d, '.git'))) return hasState ? d : (nearest || d);
    const up = path.dirname(d);
    if (up === d) return nearest || path.resolve(start);
    d = up;
  }
}

// The workspace's prefix inside its repository ('' at the repository root, 'app/' for a subfolder).
// git status and git diff report repository-relative paths; the rest of this file is workspace-relative.
function gitPrefix(root) {
  if (fs.existsSync(path.join(root, '.git'))) return '';
  try { return toPosix(git(root, ['rev-parse', '--show-prefix']).trim()); } catch (_) { return ''; }
}

const toPosix = (p) => p.replace(/\\/g, '/');

// Absolute path with symlinks and Windows 8.3 short names (C:\Users\ABHIGY~1.RAN) resolved through the
// nearest existing ancestor, so hook file paths and git paths compare equal.
function canonical(p) {
  let head = path.resolve(p); const tail = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), ...tail); } catch (_) { /* not there yet */ }
    const up = path.dirname(head);
    if (up === head) return path.resolve(p);
    tail.unshift(path.basename(head)); head = up;
  }
}

// Logical workspace-relative path of `p`, or null when `p` is outside the workspace.
function relToRoot(root, p) {
  if (!p) return null;
  const abs = path.isAbsolute(p) ? p : path.join(root, p);
  let rel = toPosix(path.relative(root, abs));
  if (!rel || rel.startsWith('../') || rel === '..' || path.isAbsolute(rel)) rel = toPosix(path.relative(canonical(root), canonical(abs)));
  if (!rel || rel.startsWith('../') || rel === '..' || path.isAbsolute(rel)) return null;
  return logical(rel);
}

const SKIP_DIRS = new Set(['.git', 'node_modules', '.venv', 'venv', '__pycache__', '.mypy_cache', '.ruff_cache', 'dist', 'build', 'target', '.next', 'coverage', '.pytest_cache', DOCS_WORKTREE, PLANS_WORKTREE]);
const LIST_ROOTS = ['spec', 'reports', 'runtime-artifacts', 'tests/.evals', 'test-plans', 'aire-archives', '.github/workflows'];

// Git ref to read test plans from when no worktree on disk contains them (the story branch was cut
// before the test-plan PR merged): the newest origin/test-plans/<cycle>[-n], else origin/<base>.
// Returns null when ## Branching records no Test Plan Folder.
function testPlanRef(root, state) {
  const branching = (/^##\s+Branching\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/m.exec(state || '') || [])[1] || '';
  const folder = (/Test Plan Folder:\s*`?test-plans\/([^/\s`]+)\/?/.exec(branching) || [])[1];
  const base = (/Base Branch:\s*`?([^\s`(]+)/.exec(branching) || [])[1];
  if (!folder) return null;
  try {
    const refs = git(root, ['for-each-ref', '--format=%(refname:short)', `refs/remotes/origin/test-plans/${folder}`, `refs/remotes/origin/test-plans/${folder}-*`]).split(/\r?\n/).filter(Boolean);
    const n = (r) => +((new RegExp(`/${esc(folder)}-(\\d+)$`).exec(r) || [])[1] || 1);
    if (refs.length) return refs.sort((a, b) => n(b) - n(a))[0];
  } catch (_) { /* not a git repository, or no remote */ }
  return base ? `origin/${base}` : null;
}

// File access for the working tree. Logical paths are read from the worktree that holds them; test
// plans missing on disk are read from testPlanRef(), resolved on first use.
function worktreeSource(root) {
  const cache = new Map();
  let listing = null;
  let planRef;
  const fromRef = (rel) => {
    if (planRef === undefined) planRef = testPlanRef(root, readFile(STATE));
    if (!planRef) return null;
    try { return git(root, ['show', `${planRef}:./${rel}`]); } catch (_) { return null; }
  };
  function readFile(rel) {
    const p = physical(root, rel);
    try { return fs.readFileSync(path.join(p.dir, p.rel), 'utf8'); } catch (_) { return null; }
  }
  const onDisk = (rel) => { const p = physical(root, rel); return fs.existsSync(path.join(p.dir, rel.split('/')[0])); };
  return {
    kind: 'worktree',
    read(rel) {
      if (cache.has(rel)) return cache.get(rel);
      let text = readFile(rel);
      if (text === null && /^test-plans\//.test(rel) && !onDisk('test-plans')) text = fromRef(rel);
      cache.set(rel, text);
      return text;
    },
    isDir(rel) { const p = physical(root, rel); try { return fs.statSync(path.join(p.dir, p.rel)).isDirectory(); } catch (_) { return false; } },
    list() {
      if (listing) return listing;
      listing = [];
      const walk = (dir, dirRel) => {
        let entries = [];
        try { entries = fs.readdirSync(path.join(dir, dirRel), { withFileTypes: true }); } catch (_) { return; }
        for (const e of entries) {
          if (SKIP_DIRS.has(e.name)) continue;
          const rel = `${dirRel}/${e.name}`;
          if (e.isDirectory()) { listing.push(rel + '/'); walk(dir, rel); } else listing.push(rel);
        }
      };
      for (const top of LIST_ROOTS) {
        const { dir } = physical(root, top);
        if (fs.existsSync(path.join(dir, top))) { listing.push(top + '/'); walk(dir, top); }
      }
      if (!onDisk('test-plans')) {
        if (planRef === undefined) planRef = testPlanRef(root, readFile(STATE));
        if (planRef) {
          try {
            const files = git(root, ['ls-tree', '-r', '--name-only', planRef, '--', 'test-plans/']).split(/\r?\n/).filter(Boolean);
            const dirs = new Set();
            for (const f of files) { const parts = f.split('/'); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/') + '/'); }
            listing.push(...files, ...dirs);
          } catch (_) { /* no such ref */ }
        }
      }
      for (const f of ['sonar-project.properties']) if (fs.existsSync(path.join(root, f))) listing.push(f);
      return listing;
    },
  };
}

// File access for the git index, used by `staged`: the content that will be committed.
function indexSource(root) {
  let listing = null;
  return {
    kind: 'index',
    read(rel) { try { return git(root, ['show', `:./${rel}`]); } catch (_) { return null; } }, // ":./" resolves the path relative to the workspace, not the repository root
    isDir(rel) { return this.list().includes(rel.endsWith('/') ? rel : rel + '/'); },
    list() {
      if (listing) return listing;
      const files = git(root, ['ls-files', '-z']).split('\0').filter(Boolean);
      const dirs = new Set();
      for (const f of files) {
        const parts = f.split('/');
        for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/') + '/');
      }
      listing = [...files, ...dirs];
      return listing;
    },
  };
}

// Document paths are glob patterns with placeholders:
//   {key}          work-unit key (story-1.2, bug-PROJ-9, enhancement-PROJ-7)
//   {N.M}          story number taken from {key}
//   {story}        expands once per Story Tracker row
//   {any}          any single path segment (CR-{any}, round-{any}, v{any})
//   * ** ? {a,b}   glob syntax

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Compiled patterns are cached: Stop matches every changed file against every document pattern.
const templateCache = new Map();
function templateToRegex(t) {
  let rx = templateCache.get(t);
  if (!rx) { rx = compileTemplate(t); templateCache.set(t, rx); }
  return rx;
}

function compileTemplate(t) {
  let re = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '{') {
      const end = t.indexOf('}', i);
      if (end === -1) { re += '\\{'; continue; } // an unmatched brace (it can come from workspace text) is literal
      const name = t.slice(i + 1, end);
      if (name === 'key') re += `(?<key>${UNIT_RX})`;
      else if (name === 'N.M') re += '(?<nm>\\d+\\.\\d+)';
      else if (name === 'story') re += '(?<story>\\d+\\.\\d+)';
      else if (name === 'any') re += '[^/]+';
      else re += '(?:' + name.split(',').map(esc).join('|') + ')';
      i = end;
    } else if (c === '*') {
      if (t[i + 1] === '*') { i++; if (t[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*'; } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += esc(c);
  }
  return new RegExp('^' + re + '$', process.platform === 'win32' ? 'i' : '');
}

// Replaces bound placeholders with their values; unbound placeholders are left as they are.
function subst(t, ctx, quote = (v) => v) {
  return t
    .replace(/\{key\}/g, () => (ctx.unit ? quote(ctx.unit) : '{key}'))
    .replace(/\{N\.M\}/g, () => (ctx.nm ? quote(ctx.nm) : '{N.M}'))
    .replace(/\{story\}/g, () => (ctx.story ? quote(ctx.story) : '{story}'));
}

// Same substitution for use inside a regex: values are escaped, so "1.2" does not match "1x2".
const substRe = (re, ctx) => subst(re, ctx, esc);

const hasOpenPlaceholder = (t) => /\{(key|N\.M|story)\}/.test(t);
const isPattern = (t) => /[*?{]/.test(t);

function listMatches(t, ctx) {
  const rx = templateToRegex(t);
  const wantDir = t.endsWith('/');
  return ctx.src.list().filter((f) => (wantDir ? f.endsWith('/') : !f.endsWith('/')) && rx.test(f));
}

let manifestCache = null;
function loadManifest() {
  if (manifestCache) return manifestCache;
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  for (const [id, d] of Object.entries(m.docs)) d.id = id;
  manifestCache = m;
  return m;
}

const docPaths = (d) => (d.paths ? d.paths : d.path ? [d.path] : []);

// Documents whose path pattern matches `rel`, each with the placeholder values the match binds.
function docsForPath(manifest, ctx, rel) {
  const out = [];
  for (const d of Object.values(manifest.docs)) {
    if (d.noWrite || d.marker) continue; // markers are checked by newMarkerProblems, only when newly added
    if ((d.exceptPaths || []).some((p) => templateToRegex(p).test(rel))) continue;
    const candidates = d.codeRoot ? codeRoots(ctx).map((r) => `${r}/**`).concat(d.alsoPaths || []) : docPaths(d);
    for (const p of candidates) {
      const m = templateToRegex(p).exec(rel);
      if (!m) continue;
      const g = m.groups || {};
      out.push({ d, bind: { unit: g.key || null, nm: g.nm || (g.key && /^story-(\d+\.\d+)/.exec(g.key)?.[1]) || null, story: g.story || null } });
      break;
    }
  }
  return out;
}

// Body under the heading `name` (levels 1-3) up to the next heading of the same or higher level, or null.
function section(text, name) {
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  const head = new RegExp('^(#{1,3})\\s+' + esc(name) + '\\s*(?:$|[\\s(—-])', 'i');
  let level = 0; const body = [];
  for (const line of lines) {
    const h = /^(#{1,6})\s/.exec(line);
    if (level) {
      if (h && h[1].length <= level) break;
      body.push(line);
    } else {
      const m = head.exec(line);
      if (m) level = m[1].length;
    }
  }
  return level ? body.join('\n') : null;
}

// Rows of the `## Story Tracker` table: [{ story, trackerId, status }].
function trackerRows(state) {
  const sec = section(state, 'Story Tracker');
  if (!sec) return [];
  const lines = sec.split(/\r?\n/).filter((l) => /^\s*\|/.test(l));
  if (lines.length < 2) return [];
  const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
  const head = cells(lines[0]).map((h) => h.toLowerCase());
  const col = (re) => head.findIndex((h) => re.test(h));
  const ci = { story: col(/^story/), tid: col(/^tracker id/), status: col(/^status/) };
  const rows = [];
  for (const l of lines.slice(1)) {
    if (/^\s*\|\s*:?-/.test(l)) continue;
    const c = cells(l);
    const m = /(\d+\.\d+)/.exec(c[ci.story === -1 ? 0 : ci.story] || '');
    if (!m) continue;
    rows.push({ story: m[1], trackerId: ci.tid >= 0 ? c[ci.tid] : '', status: ci.status >= 0 ? c[ci.status] : '' });
  }
  return rows;
}

function codeRoots(ctx) {
  const sec = section(ctx.state, 'Code Root');
  const roots = ['src'];
  if (sec) {
    const m = /Path\(s\)\W*\s*(.+)/.exec(sec);
    if (m) {
      for (const p of splitOutsideBraces(m[1])) {
        const r = p.trim().replace(/^`|`$/g, '').replace(/\/+$/, '');
        if (r && r !== 'src' && !/[<>]/.test(r)) roots.push(r);
      }
    }
  }
  return [...new Set(roots)];
}

// Splits on commas and pipes outside braces: "apps/{web,api}, lib" -> ["apps/{web,api}", " lib"].
function splitOutsideBraces(s) {
  const out = []; let cur = ''; let depth = 0;
  for (const c of s) {
    if (c === '{') depth++;
    else if (c === '}' && depth) depth--;
    if (!depth && (c === ',' || c === '|')) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

// Work-unit key recorded by `check-work-unit.sh --install` in <git-dir>/aire-work-unit ("branch=" and
// "key=" lines). Returns null when there is no record or it belongs to another branch.
function recordedUnit(root) {
  const dotGit = path.join(root, '.git');
  try {
    let file; let branch;
    let isDir = false;
    try { isDir = fs.statSync(dotGit).isDirectory(); } catch (_) { /* a sub-folder install: .git is higher up */ }
    if (isDir) { // read directly: a git spawn costs ~100 ms on Windows
      file = path.join(dotGit, 'aire-work-unit');
      const head = fs.readFileSync(path.join(dotGit, 'HEAD'), 'utf8').trim();
      branch = head.startsWith('ref: refs/heads/') ? head.slice('ref: refs/heads/'.length) : '';
    } else { // a worktree or submodule (.git is a file), or a workspace below the git root
      file = path.resolve(root, git(root, ['rev-parse', '--git-path', 'aire-work-unit']).trim());
      branch = git(root, ['branch', '--show-current']).trim();
    }
    const text = fs.readFileSync(file, 'utf8');
    const b = /^branch=(.*)$/m.exec(text); const k = /^key=(.*)$/m.exec(text);
    return b && k && b[1].trim() === branch && k[1].trim() ? k[1].trim() : null;
  } catch (_) {
    return null;
  }
}

// Evaluates a `when` / `skipWhen` condition from doc-checks.json against the workspace.

function evalCond(cond, ctx) {
  if (cond === undefined || cond === 'always' || cond === true) return true;
  if (cond === 'never' || cond === false) return false;
  if (typeof cond === 'string') return evalCond({ ref: cond }, ctx);
  if (cond.ref) {
    const c = ctx.manifest.conditions && ctx.manifest.conditions[cond.ref];
    if (c === undefined) throw new Error(`unknown condition "${cond.ref}"`);
    return evalCond(c, ctx);
  }
  if (cond.all) return cond.all.every((c) => evalCond(c, ctx));
  if (cond.any) return cond.any.some((c) => evalCond(c, ctx));
  if (cond.not) return !evalCond(cond.not, ctx);
  if (cond.state) return new RegExp(substRe(cond.state, ctx), 'mi').test(ctx.state);
  if (cond.section) {
    const body = section(ctx.state, cond.section.name);
    return body !== null && (!cond.section.re || new RegExp(substRe(cond.section.re, ctx), 'mi').test(body));
  }
  if (cond.file) {
    const t = subst(cond.file.path, ctx);
    const files = isPattern(t) ? listMatches(t, ctx) : [t];
    const rx = new RegExp(substRe(cond.file.re, ctx), 'mi');
    return files.some((f) => { const x = ctx.src.read(f); return x !== null && rx.test(x); });
  }
  if (cond.exists) {
    const t = subst(cond.exists, ctx);
    if (hasOpenPlaceholder(t)) return false;
    return isPattern(t) || t.endsWith('/') ? listMatches(t, ctx).length > 0 : ctx.src.read(t) !== null;
  }
  if (cond.unit) return !!ctx.unit && new RegExp(cond.unit).test(ctx.unit);
  if (cond.gate) {
    if (!ctx.unit) return false;
    let e; try { e = JSON.parse(ctx.src.read(`reports/eval-evidence/${ctx.unit}/eval.json`) || 'null'); } catch (_) { e = null; }
    const g = e && e.gates && e.gates[cond.gate.id];
    return !!g && new RegExp(cond.gate.re).test(String(g.status));
  }
  throw new Error('unknown condition ' + JSON.stringify(cond));
}

const MOJIBAKE = /â€|â†|Ã[\u0080-¿]/;

// Applies `rules` (a document entry or its `done` block) to `text` and appends messages to `problems`.
// File-level checks (readable, non-empty, encoding, parse) run only for the entry itself.
function checkText(rules, where, text, problems, { fileChecks = true } = {}) {
  if (fileChecks) {
    if (text === null) { problems.push(`${where}: cannot be read`); return; }
    if (!text.trim()) { problems.push(`${where}: is empty`); return; }
    if (MOJIBAKE.test(text)) problems.push(`${where}: contains double-encoded UTF-8 (e.g. "â€") — rewrite the file as UTF-8`);
  } else if (!text) return;
  if (rules.parse === 'json') {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { problems.push(`${where}: is not valid JSON (${e.message})`); return; }
    for (const k of rules.jsonKeys || []) if (getPath(obj, k) === undefined) problems.push(`${where}: missing JSON key "${k}"`);
  }
  if (rules.parse === 'yaml' && /^\t/m.test(text)) problems.push(`${where}: YAML indented with tabs`);
  if (rules.parse === 'gherkin' && !/^\s*Feature:/m.test(text)) problems.push(`${where}: no "Feature:" line`);
  if (rules.parse === 'html' && !/<html[\s>]/i.test(text)) problems.push(`${where}: no <html> element`);

  // Emoji are removed before heading patterns are applied.
  const lines = text.split(/\r?\n/).map((l) => l.replace(/[\p{Extended_Pictographic}️]\s*/gu, ''));
  // In formats with line comments (YAML, Containerfile, properties), patterns and forbids skip comment lines.
  const body = rules.ignoreComments ? text.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n') : text;
  let from = 0;
  for (const h of rules.headings || []) {
    const rx = new RegExp(h, 'i');
    let found = -1;
    for (let i = from; i < lines.length; i++) if (rx.test(lines[i])) { found = i; break; }
    if (found === -1) {
      problems.push(lines.some((l) => rx.test(l)) ? `${where}: heading /${h}/ is out of order` : `${where}: missing /${h}/`);
    } else from = found + 1;
  }
  for (const h of rules.headingsAny || []) {
    const rx = new RegExp(h, 'i');
    if (!lines.some((l) => rx.test(l))) problems.push(`${where}: missing /${h}/`);
  }
  for (const p of rules.patterns || []) {
    const n = (body.match(new RegExp(p.re, 'g' + (p.flags === undefined ? 'm' : p.flags))) || []).length;
    const min = p.min === undefined ? 1 : p.min;
    if (n < min) problems.push(`${where}: ${p.msg || `needs /${p.re}/`}${min > 1 ? ` (found ${n}, need ${min})` : ''}`);
    if (p.max !== undefined && n > p.max) problems.push(`${where}: ${p.msg || `/${p.re}/`} — found ${n}, at most ${p.max} allowed`);
  }
  for (const p of rules.forbid || []) {
    const m = new RegExp(p.re, p.flags === undefined ? 'm' : p.flags).exec(body);
    if (m) problems.push(`${where}: ${p.msg || `must not contain /${p.re}/`} — "${m[0].trim().slice(0, 70)}"`);
  }
}

function getPath(obj, dotted) {
  return dotted.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
}

// Contexts to evaluate a document in: one per Story Tracker row for per-story documents, else one.
function expansions(d, ctx) {
  const paths = docPaths(d);
  if (d.perStory || paths.some((p) => p.includes('{story}'))) {
    const rows = ctx.story ? [{ story: ctx.story, trackerId: ctx.trackerId }] : trackerRows(ctx.state);
    return rows.map((r) => ({ ...ctx, story: r.story, trackerId: r.trackerId }));
  }
  return [ctx];
}

function resolveFiles(d, ctx) {
  const found = [];
  for (const p of docPaths(d)) {
    const t = subst(p, ctx);
    if (hasOpenPlaceholder(t)) {
      // Unbound unit placeholder: a file of any unit satisfies it.
      found.push(...listMatches(t, ctx));
    } else if (isPattern(t) || t.endsWith('/')) found.push(...listMatches(t, ctx));
    else if (ctx.src.read(t) !== null) found.push(t);
    else if (ctx.src.isDir(t)) found.push(t + '/');
  }
  return [...new Set(found)];
}

// Evaluates a document at level 'exists', 'shape' or 'done'. Returns { state, problems } with state one
// of 'n/a', 'skipped', 'missing', 'pending' (marker not yet written), 'invalid' or 'present'.
function evaluate(d, ctx, level = 'shape') {
  if (d.scope === 'unit' && !ctx.unit && docPaths(d).some((p) => p.includes('{key}') || p.includes('{N.M}'))) return { state: 'n/a', problems: [] };
  if (!evalCond(d.when, ctx)) return { state: 'n/a', problems: [] };
  if (d.skipWhen && evalCond(d.skipWhen, ctx)) return { state: 'skipped', problems: [] };

  // A per-story document with no Story Tracker rows yet is n/a.
  const xs = expansions(d, ctx);
  if (!xs.length) return { state: 'n/a', problems: [] };
  const problems = [];
  let anyMissing = false;
  for (const x of xs) {
    // Section document: a named heading inside another file.
    if (d.section) {
      const file = subst(d.path, x);
      const body = section(x.src.read(file) || '', subst(d.section, x));
      if (body === null) { anyMissing = true; problems.push(`missing: "## ${subst(d.section, x)}" in ${file}`); continue; }
      if (level !== 'exists') applyRules(d, `${file} (## ${subst(d.section, x)})`, body, x, level, problems);
      continue;
    }
    // Marker document: a line in a state file recording a completed stage.
    if (d.marker) {
      const file = subst(d.path, x);
      const text = x.src.read(file) || '';
      if (!new RegExp(substRe(d.marker, x), 'm').test(text)) { anyMissing = true; problems.push(`pending: ${d.title} not yet recorded in ${file}`); }
      continue;
    }
    if (d.perStory && !docPaths(d).some((p) => p.includes('{story}'))) {
      // Per-story entry without a per-story path (test-plan folders are named by Tracker ID): cross-checks only.
      for (const name of d.cross || []) runCross(name, x, d, [], problems);
      continue;
    }
    const files = resolveFiles(d, x);
    const min = d.min === undefined ? 1 : d.min;
    if (files.length < min) {
      anyMissing = true;
      const shown = docPaths(d).map((p) => subst(p, x));
      problems.push(`missing: ${shown[0]}${shown.length > 1 ? ` (or ${shown.slice(1).join(', ')})` : ''}${min > 1 ? ` — need ${min}, found ${files.length}` : ''}`);
      continue;
    }
    if (level === 'exists') continue;
    for (const f of files) {
      if (f.endsWith('/')) {
        for (const inner of d.contains || []) if (!listMatches(f + subst(inner, x), x).length) problems.push(`${f}: missing ${inner}`);
        continue;
      }
      applyRules(d, f, x.src.read(f), x, level, problems);
    }
    for (const name of d.cross || []) runCross(name, x, d, files, problems);
    if (level === 'done' && d.done) for (const name of d.done.cross || []) runCross(name, x, d, files, problems);
  }
  if (anyMissing) return { state: d.optional ? 'n/a' : (d.marker ? 'pending' : 'missing'), problems: d.optional ? [] : problems };
  return { state: problems.length ? 'invalid' : 'present', problems };
}

function applyRules(d, where, text, ctx, level, problems) {
  checkText(d, where, text, problems);
  if (level === 'done' && d.done) checkText({ ...d.done, parse: undefined }, where, text, problems, { fileChecks: false });
  if (d.section) for (const name of d.cross || []) runCross(name, ctx, d, [], problems);
}

function runCross(name, ctx, d, files, problems) {
  const fn = CROSS[name];
  if (!fn) { problems.push(`doc-checks.json: unknown cross-check "${name}"`); return; }
  for (const p of fn(ctx, d, files) || []) problems.push(p);
}

// Problems with a document's prerequisites. Each must be present, structurally valid and done; an
// optional prerequisite is checked only when present.
function prerequisiteProblems(manifest, d, ctx) {
  const problems = [];
  for (const rid of d.requires || []) {
    const r = manifest.docs[rid];
    if (!r) { problems.push(`doc-checks.json: ${d.id} requires unknown doc "${rid}"`); continue; }
    // A plan is read while its steps are still being executed, so entries can lower the prerequisite
    // level with `prereqLevel`; completion is then checked when the plan itself is committed.
    const res = evaluate(r, ctx, r.prereqLevel || 'done');
    if (res.state === 'missing' || res.state === 'invalid' || res.state === 'pending') {
      problems.push(`${r.title} (${r.stage}) — ${res.problems.slice(0, 4).join('; ')}`);
    }
  }
  return problems;
}

const read = (ctx, p) => ctx.src.read(p) || '';
const uniq = (a) => [...new Set(a)];
const near = (a, b) => Math.abs(Number(a) - Number(b)) < 1e-6;
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// Prose comparison that ignores whitespace runs and markdown backticks.
const normProse = (s) => norm(String(s || '').replace(/`/g, ''));

function liveReqIds(ctx) {
  const text = read(ctx, 'spec/plans/requirements.md');
  const all = uniq((text.match(/REQ-(?:F|NF)-\d{2,}/g) || []));
  return all.filter((r) => !new RegExp(`~~[^~\\n]*\\b${r}\\b[^~\\n]*~~|\\b${r}\\b[^\\n]*\\bSUPERSEDED\\b`).test(text));
}

// Parses the "## 10. Verifiable Constraints" entries of architecture.md: [{ id, title, weight, verifiable,
// source, constraint }], or null when the heading is missing.
function archConstraints(a) {
  const lines = a.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s*10\.\s*Verifiable Constraints\b/i.test(l));
  if (start === -1) return null;
  const out = []; let cur = null; let field = null;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^##\s/.test(l)) break;
    const h = /^###\s+(ARCH-\d{2})\s+—\s+(.+?)\s*$/.exec(l);
    if (h) { cur = { id: h[1], title: h[2], weight: null, verifiable: '', source: '', constraint: '' }; out.push(cur); field = null; continue; }
    if (!cur) continue;
    const f = /^-\s+\*\*(Constraint|Verifiable as|Weight|Source)\*\*:\s*(.*)$/.exec(l);
    if (f) {
      field = f[1];
      if (field === 'Weight') cur.weight = parseFloat(f[2]);
      else if (field === 'Verifiable as') cur.verifiable = f[2];
      else if (field === 'Source') cur.source = f[2];
      else cur.constraint = f[2];
      continue;
    }
    if (field === 'Verifiable as' && /^\s{2,}\S/.test(l)) cur.verifiable += ' ' + l.trim();
    else if (/^\s*$/.test(l)) field = null;
  }
  return out;
}

const archVersion = (a) => (/^>\s*\*\*Version\*\*:\s*v?(\d+\.\d+\.\d+)/m.exec(a) || [])[1] || null;

function parseGraph(y) {
  const stories = {}; let cur = null; let inReq = false;
  const id = (s) => (/(\d+\.\d+)/.exec(s) || [])[1];
  for (const line of y.split(/\r?\n/)) {
    let m;
    if ((m = /^\s*-\s*id\s*:\s*(.+)$/.exec(line))) { cur = id(m[1]); if (cur) stories[cur] = { requires: [] }; inReq = false; continue; }
    if (!cur) continue;
    if ((m = /^\s+requires\s*:\s*(.*)$/.exec(line))) {
      const v = m[1].trim();
      if (v.startsWith('[')) { stories[cur].requires.push(...(v.match(/\d+\.\d+/g) || [])); inReq = false; } else inReq = v === '';
      continue;
    }
    if (inReq && (m = /^\s+-\s*["']?(\d+\.\d+)/.exec(line))) { stories[cur].requires.push(m[1]); continue; }
    if (/^\s+\w+\s*:/.test(line)) inReq = false;
  }
  return stories;
}

function findCycle(graph) {
  const color = {}; const stack = []; let cycle = null;
  const visit = (n) => {
    color[n] = 1; stack.push(n);
    for (const m of graph[n] || []) {
      if (cycle) return;
      if (color[m] === 1) { cycle = stack.slice(stack.indexOf(m)).concat(m); return; }
      if (!color[m] && graph[m]) visit(m);
    }
    stack.pop(); color[n] = 2;
  };
  for (const n of Object.keys(graph)) if (!color[n] && !cycle) visit(n);
  return cycle;
}

// Text of the stories.md block for story n: from the heading naming n to the next heading of that level.
function storyBlock(stories, n) {
  const lines = stories.split(/\r?\n/);
  const rx = new RegExp(`^(#{2,4})\\s.*\\b${esc(n)}\\b`);
  const start = lines.findIndex((l) => rx.test(l));
  if (start === -1) return null;
  const level = rx.exec(lines[start])[1].length;
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    const h = /^(#+)\s/.exec(lines[i]);
    if (h && h[1].length <= level) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}

// AC numbers a story block defines, ignoring lines marked superseded and struck-through text.
const acIds = (block) => uniq(block.split(/\r?\n/)
  .filter((l) => !/superseded/i.test(l))
  .flatMap((l) => l.replace(/~~[^~]*~~/g, '').match(/\bAC-(\d+)\b/g) || [])
  .map((s) => s.slice(3)));

// Test Plan Folder recorded under ## Branching ("test-plans/<cycle>/"), or null.
const testPlanFolder = (ctx) => {
  const m = /Test Plan Folder:\s*`?(test-plans\/[^\s`]+?)\/?(?:[`\s]|$)/.exec(section(ctx.state, 'Branching') || '');
  return m ? `${m[1]}/` : null;
};

// Test-plan folders belonging to a story: sub-folders of the cycle's Test Plan Folder, or the folder
// itself for a bug or enhancement cycle. Without a recorded folder, folders of any cycle are searched.
function testPlanFolders(ctx, row) {
  const own = testPlanFolder(ctx);
  const all = own ? [own, ...listMatches(`${own}*/`, ctx)] : listMatches('test-plans/*/', ctx).concat(listMatches('test-plans/*/*/', ctx));
  const tid = row.trackerId && !/^(—|-|LOCAL|TBD)?$/i.test(row.trackerId) ? row.trackerId.replace(/^#/, '') : null;
  return all.filter((f) => ctx.src.isDir(f) || ctx.src.list().includes(f)).filter((f) => {
    const name = f.slice(0, -1).split('/').pop();
    return (tid && name.toLowerCase().startsWith(tid.toLowerCase() + '-'))
      || new RegExp(`^story-${esc(row.story)}(?:-|$)`, 'i').test(name)
      || new RegExp(`-story-${esc(row.story)}$`, 'i').test(name);
  });
}

function evalJson(ctx) {
  try { return JSON.parse(read(ctx, `reports/eval-evidence/${ctx.unit}/eval.json`)); } catch (_) { return null; }
}

// Cross-file checks referenced by name from doc-checks.json (`cross`). Each returns problem messages.
const CROSS = {
  // Every live REQ-ID in requirements.md is referenced in stories.md.
  'req-covered-by-stories'(ctx) {
    const stories = read(ctx, 'spec/plans/stories.md');
    const gaps = liveReqIds(ctx).filter((r) => !new RegExp(`\\b${r}\\b`).test(stories));
    return gaps.length ? [`spec/plans/stories.md: no story covers ${gaps.join(', ')} (requirements-traceability Rule 3)`] : [];
  },

  // Every REQ-ID a story cites exists in requirements.md.
  'covers-ids-exist'(ctx) {
    const req = read(ctx, 'spec/plans/requirements.md');
    const cited = uniq((read(ctx, 'spec/plans/stories.md').match(/^.*\*\*Covers\*\*:.*$/gm) || []).join('\n').match(/REQ-(?:F|NF)-\d{2,}/g) || []);
    const bad = cited.filter((r) => !req.includes(r));
    return bad.length ? [`spec/plans/stories.md: **Covers** cites ${bad.join(', ')}, which requirements.md does not define`] : [];
  },

  // `## Multi-Repo` (common/multi-repo.md): a repo workspace names itself and the shared epic; a PM workspace
  // lists unique, well-formed repos. Projects without the section are not checked.
  'multi-repo-state'(ctx) {
    const sec = section(ctx.state, 'Multi-Repo');
    if (sec === null) return [];
    const out = [];
    const f = 'runtime-artifacts/aire-state.md';
    const field = (k) => { const m = new RegExp('^-\\s*' + k + ':\\s*(.*\\S)\\s*$', 'mi').exec(sec); return m ? m[1] : ''; };
    const name = /^[a-z0-9][a-z0-9-]*$/;
    const role = field('Role');
    if (!/^(pm|repo)$/.test(role)) out.push(`${f}: ## Multi-Repo needs "- Role: pm" or "- Role: repo"`);
    if (!field('Epic ID')) out.push(`${f}: ## Multi-Repo needs "- Epic ID: <shared epic or feature ID>"`);
    if (role === 'repo') {
      const me = field('This Repo');
      if (!name.test(me)) out.push(`${f}: ## Multi-Repo "This Repo" must be a lowercase [a-z0-9-] name`);
      if (!field('PM Workspace')) out.push(`${f}: ## Multi-Repo needs "- PM Workspace: <path or remote>"`);
    }
    if (role === 'pm') {
      const rows = sec.split(/\r?\n/).filter((l) => /^\s*\|/.test(l) && !/^\s*\|\s*:?-/.test(l)).slice(1)
        .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
      if (!rows.length) out.push(`${f}: a pm ## Multi-Repo needs a repo table (Repo | Path | Remote | Role | Base Branch)`);
      const seen = new Set();
      for (const r of rows) {
        if (!name.test(r[0] || '')) out.push(`${f}: Multi-Repo repo "${r[0]}" must be a lowercase [a-z0-9-] name`);
        else if (seen.has(r[0])) out.push(`${f}: Multi-Repo repo "${r[0]}" is listed twice`);
        seen.add(r[0]);
        if (!r[1]) out.push(`${f}: Multi-Repo repo "${r[0]}" has no Path`);
      }
    }
    return out;
  },

  // Story Tracker Status values are one of the three defined statuses.
  'tracker-statuses'(ctx, d, files) {
    const out = [];
    const valid = /^(Ready for Development|In Development|Ready for Testing)$/;
    const sources = files.length ? files : [STATE];
    for (const f of sources) {
      for (const r of trackerRows(read(ctx, f))) if (r.status && !valid.test(r.status)) out.push(`${f}: story ${r.story} has Status "${r.status}" — only Ready for Development / In Development / Ready for Testing`);
    }
    return out;
  },

  // dependency-graph.yml names exactly the Story Tracker stories; requires point at known stories; no cycle.
  'graph-matches-tracker'(ctx) {
    const graph = parseGraph(read(ctx, 'spec/plans/dependency-graph.yml'));
    const ids = Object.keys(graph);
    const rows = trackerRows(ctx.state).map((r) => r.story);
    const out = [];
    if (!ids.length) return ['spec/plans/dependency-graph.yml: no "- id:" entries under stories:'];
    const miss = rows.filter((s) => !ids.includes(s));
    const extra = rows.length ? ids.filter((s) => !rows.includes(s)) : [];
    if (miss.length) out.push(`spec/plans/dependency-graph.yml: no entry for story ${miss.join(', ')} (in the Story Tracker)`);
    if (extra.length) out.push(`spec/plans/dependency-graph.yml: story ${extra.join(', ')} has no Story Tracker row`);
    for (const [k, v] of Object.entries(graph)) {
      for (const r of v.requires) {
        if (r === k) out.push(`spec/plans/dependency-graph.yml: ${k} requires itself`);
        else if (!ids.includes(r)) out.push(`spec/plans/dependency-graph.yml: ${k} requires unknown story ${r}`);
      }
    }
    const cyc = findCycle(Object.fromEntries(Object.entries(graph).map(([k, v]) => [k, v.requires])));
    if (cyc) out.push(`spec/plans/dependency-graph.yml: dependency cycle ${cyc.join(' -> ')}`);
    return out;
  },

  // architecture.md has the System Context and Component Architecture diagrams, and its Section 10 has
  // 3-8 ARCH entries with weights summing to 1.0.
  'architecture-shape'(ctx) {
    const a = read(ctx, 'spec/plans/architecture.md');
    const out = [];
    if (!/```mermaid\s*\n\s*C4Context\b/.test(a)) out.push('spec/plans/architecture.md: no System Context diagram (a ```mermaid block starting C4Context) — architecture-doc.md Section 2.1');
    if (!/```mermaid\s*\n\s*flowchart\s+TB\b[\s\S]*?subgraph[\s\S]*?```/.test(a)) out.push('spec/plans/architecture.md: no Component Architecture diagram (```mermaid flowchart TB with subgraph) — architecture-doc.md Section 2.1');
    const cs = archConstraints(a);
    if (cs === null) return out.concat('spec/plans/architecture.md: no "## 10. Verifiable Constraints" section');
    if (cs.length === 0) {
      // An empty Section 10 is accepted when it contains an explanation.
      const body = (section(a, '10. Verifiable Constraints') || '').replace(/<!--[\s\S]*?-->/g, '');
      if (!body.trim()) out.push('spec/plans/architecture.md: Section 10 has no "### ARCH-NN — <title>" entries and no statement of why it cannot be populated');
      return out;
    }
    if (cs.length < 3 || cs.length > 8) out.push(`spec/plans/architecture.md: Section 10 has ${cs.length} constraints — need 3-8`);
    for (const c of cs) {
      if (c.weight === null || Number.isNaN(c.weight)) out.push(`spec/plans/architecture.md: ${c.id} has no "- **Weight**:" line`);
      if (!c.verifiable) out.push(`spec/plans/architecture.md: ${c.id} has no "- **Verifiable as**:" line`);
      if (!c.source) out.push(`spec/plans/architecture.md: ${c.id} has no "- **Source**:" line`);
    }
    const sum = cs.reduce((s, c) => s + (c.weight || 0), 0);
    if (!near(sum, 1)) out.push(`spec/plans/architecture.md: Section 10 weights sum to ${+sum.toFixed(6)}, not 1.0`);
    const dup = cs.map((c) => c.id).filter((x, i, a2) => a2.indexOf(x) !== i);
    if (dup.length) out.push(`spec/plans/architecture.md: duplicate constraint id ${uniq(dup).join(', ')}`);
    return out;
  },

  // Every design doc that exists is listed in architecture.md "Derived from".
  'architecture-derived-from'(ctx) {
    const a = read(ctx, 'spec/plans/architecture.md');
    const line = (/^>\s*\*\*Derived from\*\*:(.*)$/m.exec(a) || [])[1] || '';
    const docs = ['spec/plans/functional-design.md', 'spec/plans/nfr.md', 'spec/plans/infrastructure-design.md', 'spec/plans/application-design.md'];
    const miss = docs.filter((p) => ctx.src.read(p) !== null && !line.includes(p) && !line.includes(path.posix.basename(p)));
    return miss.length ? [`spec/plans/architecture.md: "Derived from" does not list ${miss.join(', ')}`] : [];
  },

  // architecture-rubric.json matches architecture.md Section 10 one-to-one: ids, weights, titles,
  // prompts, sources and version.
  'rubric-matches-section-10'(ctx) {
    const a = read(ctx, 'spec/plans/architecture.md');
    let r; try { r = JSON.parse(read(ctx, 'tests/.evals/rubrics/architecture-rubric.json')); } catch (_) { return []; }
    const cs = archConstraints(a) || [];
    const crit = Array.isArray(r.evalCriteria) ? r.evalCriteria : [];
    const F = 'tests/.evals/rubrics/architecture-rubric.json';
    const out = [];
    const byId = new Map(cs.map((c) => [c.id, c]));
    const ids = crit.map((c) => c.id);
    for (const c of cs) if (!ids.includes(c.id)) out.push(`${F}: no criterion for ${c.id} — regenerate the rubric from Section 10, never hand-edit it`);
    for (const c of crit) {
      const s = byId.get(c.id);
      if (!s) { out.push(`${F}: criterion ${c.id} is not in architecture.md Section 10`); continue; }
      if (!near(c.weight, s.weight)) out.push(`${F}: ${c.id} weight ${c.weight} != Section 10 weight ${s.weight}`);
      if (norm(c.metric) !== norm(s.title)) out.push(`${F}: ${c.id} metric "${c.metric}" != Section 10 title "${s.title}"`);
      if (normProse(c.prompt) !== normProse(s.verifiable)) out.push(`${F}: ${c.id} prompt is not the Section 10 "Verifiable as" text verbatim`);
      if (s.source && norm(c.source) !== norm(s.source)) out.push(`${F}: ${c.id} source != Section 10 source`);
    }
    const sum = crit.reduce((t, c) => t + Number(c.weight || 0), 0);
    if (crit.length && !near(sum, 1)) out.push(`${F}: weights sum to ${+sum.toFixed(6)}, not 1.0`);
    const v = archVersion(a);
    if (v && String(r.rubricVersion) !== v) out.push(`${F}: rubricVersion ${r.rubricVersion} != architecture.md version ${v}`);
    return out;
  },

  // security-rubric.json: SEC-NN ids, OWASP 2025 categories, weights sum to 1.0.
  'security-rubric'(ctx) {
    let r; try { r = JSON.parse(read(ctx, 'tests/.evals/rubrics/security-rubric.json')); } catch (_) { return []; }
    const F = 'tests/.evals/rubrics/security-rubric.json';
    const crit = Array.isArray(r.evalCriteria) ? r.evalCriteria : [];
    const out = [];
    if (!crit.length) out.push(`${F}: evalCriteria is empty`);
    for (const c of crit) {
      if (!/^SEC-\d{2}$/.test(c.id || '')) out.push(`${F}: id "${c.id}" is not SEC-NN`);
      if (!/^A(0[1-9]|10):2025$/.test(c.owasp || '')) out.push(`${F}: ${c.id} owasp "${c.owasp}" is not A01:2025–A10:2025`);
    }
    const sum = crit.reduce((t, c) => t + Number(c.weight || 0), 0);
    if (crit.length && !near(sum, 1)) out.push(`${F}: weights sum to ${+sum.toFixed(6)}, not 1.0`);
    return out;
  },

  // A story's .feature has an @AC-n scenario for each AC the story defines (when stories.md numbers them AC-n).
  'feature-covers-acs'(ctx) {
    const f = `spec/behavior/story-${ctx.story}.feature`;
    const feature = ctx.src.read(f);
    if (feature === null) return [];
    const block = storyBlock(read(ctx, 'spec/plans/stories.md'), ctx.story);
    const acs = block ? acIds(block) : [];
    const tags = uniq((feature.match(/@AC-(\d+)\b/g) || []).map((t) => t.slice(4)));
    const out = [];
    const gaps = acs.filter((a) => !tags.includes(a));
    if (gaps.length) out.push(`${f}: no @AC-<n> scenario for AC-${gaps.join(', AC-')}`);
    const extra = acs.length ? tags.filter((t) => !acs.includes(t)) : [];
    if (extra.length) out.push(`${f}: @AC-${extra.join(', @AC-')} — story ${ctx.story} has no such acceptance criterion`);
    return out;
  },

  // Every Scenario in a .feature file carries an @AC-<n> tag on the line(s) above it.
  'scenarios-tagged'(ctx, d, files) {
    const out = [];
    for (const f of files) {
      const lines = read(ctx, f).split(/\r?\n/);
      lines.forEach((l, i) => {
        if (!/^\s*Scenario( Outline)?:/.test(l)) return;
        let j = i - 1; let tags = '';
        while (j >= 0 && /^\s*(@|#|$)/.test(lines[j])) { tags += ' ' + lines[j]; j--; }
        if (!/@AC-\d+/.test(tags)) out.push(`${f}:${i + 1}: Scenario has no @AC-<n> tag`);
      });
    }
    return out;
  },

  // A test-plan folder exists for the story (by Tracker ID, or story-N.M for local-only stories).
  'test-plan-folder'(ctx) {
    const row = { story: ctx.story, trackerId: ctx.trackerId || '' };
    return testPlanFolders(ctx, row).length ? [] : [`${testPlanFolder(ctx) || 'test-plans/'}: no test-plan folder for story ${ctx.story} (expected <TICKET-ID>-<title>/ or story-${ctx.story}-<title>/)`];
  },

  // audit.md: every entry with a **Timestamp** uses ISO 8601 UTC and has a **User Email** field, and
  // entries are in chronological order. Order is not checked after the "Work-Unit Audit Trails (folded
  // at cycle close)" heading, where folded entries keep their original timestamps.
  'audit-entries'(ctx, d, files) {
    const out = [];
    for (const f of files) {
      const text = read(ctx, f);
      const fold = text.search(/^## Work-Unit Audit Trails \(folded at cycle close\)/m);
      const entries = text.split(/^(?=## )/m).filter((e) => e.startsWith('## '));
      let prev = null; let badTs = 0; let noEmail = 0; let disorder = 0; let at = 0;
      for (const e of entries) {
        const folded = fold !== -1 && text.indexOf(e, at) >= fold;
        at = text.indexOf(e, at) + e.length;
        const ts = /^\*\*Timestamp\*\*:\s*(.*?)\s*$/m.exec(e);
        if (!ts) continue;
        const v = ts[1].replace(/^"|"$/g, '');
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)) badTs++;
        else if (!folded) { if (prev && v < prev) disorder++; prev = v; }
        if (!/^\*\*User Email\*\*:\s*\S/m.test(e)) noEmail++;
      }
      if (badTs) out.push(`${f}: ${badTs} **Timestamp** value(s) not ISO 8601 UTC (YYYY-MM-DDTHH:MM:SSZ)`);
      if (noEmail) out.push(`${f}: ${noEmail} entr${noEmail === 1 ? 'y has' : 'ies have'} no **User Email**: field`);
      if (disorder) out.push(`${f}: ${disorder} entr${disorder === 1 ? 'y is' : 'ies are'} out of chronological order — audit is append-only`);
    }
    return out;
  },

  // aire-state.md contains no email address. A legacy "## Session Identity" section is ignored.
  'state-no-identity'(ctx, d, files) {
    const out = [];
    for (const f of files) {
      const legacy = section(read(ctx, f), 'Session Identity');
      const t = legacy === null ? read(ctx, f) : read(ctx, f).replace(legacy, '');
      const m = /[\w.+-]+@[\w-]+\.[\w.-]+/.exec(t.replace(/https?:\/\/\S+/g, ''));
      if (m) out.push(`${f}: contains an email address ("${m[0]}") — emails go in audit.md only`);
    }
    return out;
  },

  // reverse-engineering-timestamp.md lists the 8 RE files and each exists next to it.
  're-files-listed'(ctx, d, files) {
    const out = [];
    for (const f of files) {
      const dir = path.posix.dirname(f);
      for (const m of read(ctx, f).matchAll(/^- \[x\] ([\w-]+\.md)\s*$/gm)) if (ctx.src.read(`${dir}/${m[1]}`) === null) out.push(`${f}: lists ${m[1]}, which does not exist in ${dir}/`);
    }
    return out;
  },

  // UI/UX mockups: self-contained screens; index.html links every screen.
  'mockups-self-contained'(ctx) {
    const out = [];
    const screens = listMatches('spec/plans/ui-ux/SCR-*.html', ctx);
    const index = read(ctx, 'spec/plans/ui-ux/index.html');
    for (const s of screens) {
      const t = read(ctx, s);
      const ext = /<(?:link|script|img)[^>]+(?:href|src)=["']https?:\/\//i.exec(t);
      if (ext) out.push(`${s}: loads an external resource — mockups must be self-contained`);
      if (!/Screen:\s*SCR-\d{2}/.test(t)) out.push(`${s}: no "Screen: SCR-NN" header comment`);
      if (index && !index.includes(path.posix.basename(s))) out.push(`spec/plans/ui-ux/index.html: does not link ${path.posix.basename(s)}`);
    }
    return out;
  },

  // eval.json: gate statuses agree with the evidence folders, a PASS verdict has no failing gate, and
  // gates that may never be N/A are not N/A.
  'eval-consistency'(ctx) {
    const e = evalJson(ctx);
    if (!e) return [];
    const k = ctx.unit; const g = e.gates || {}; const out = []; const F = `reports/eval-evidence/${k}/eval.json`;
    const st = (id) => (g[id] ? String(g[id].status) : undefined);
    const has = (dir) => listMatches(dir + '**', ctx).length > 0;
    const pairs = { behaviorB2: `reports/behavior-test-evidence/${k}/b2/`, behaviorB3: `reports/behavior-test-evidence/${k}/b3/`, apiContract: `reports/api-contract-test-evidence/${k}/` };
    for (const [id, dir] of Object.entries(pairs)) {
      if (st(id) === 'N/A' && has(dir)) out.push(`${dir}: exists, but ${id} is N/A in ${F} (work-unit-artifacts.md Section 4 rule 5)`);
      if (st(id) === 'PASS' && !has(dir)) out.push(`${dir}: missing, but ${id} is PASS in ${F}`);
    }
    const allOk = Object.values(g).every((v) => v && (v.status === 'PASS' || v.status === 'N/A'));
    if (e.verdict === 'PASS' && !allOk) out.push(`${F}: verdict is PASS but a gate is not PASS or N/A`);
    // Gates that may never be N/A; testImpact additionally on change, bugfix and CR stories. With the Gherkin
    // Behaviour Tests extension disabled (gherkin-behavior.md Section 3) B1-B3 must be N/A instead, and the
    // unit has no behaviour evidence at all.
    const gherkinOn = evalCond('gherkinOn', ctx);
    for (const id of ['unitCoverage', 'behaviorB1', 'regression', 'J2_security']) if (st(id) === 'N/A' && (gherkinOn || id !== 'behaviorB1')) out.push(`${F}: ${id} can never be N/A`);
    if (!gherkinOn) {
      for (const id of ['behaviorB1', 'behaviorB2', 'behaviorB3']) if (st(id) !== undefined && st(id) !== 'N/A') out.push(`${F}: ${id} is ${st(id)}, but Gherkin Behaviour Tests is disabled (Extension Configuration: No) — it must be N/A`);
      if (has(`reports/behavior-test-evidence/${k}/`)) out.push(`reports/behavior-test-evidence/${k}/: exists, but Gherkin Behaviour Tests is disabled (Extension Configuration: No)`);
    }
    if (st('testImpact') === 'N/A' && ['changeStory', 'bugfixStory', 'crStory'].some((c) => evalCond(c, ctx))) out.push(`${F}: testImpact can never be N/A on a change, bugfix or CR story`);
    if (e.key && e.key !== k) out.push(`${F}: "key" is ${e.key}, folder is ${k}`);
    return out;
  },

  // eval-summary.md agrees with eval.json: verdict in the header, one row per gate.
  'summary-matches-eval'(ctx) {
    const e = evalJson(ctx); if (!e) return [];
    const F = `reports/eval-evidence/${ctx.unit}/eval-summary.md`;
    const s = read(ctx, F); const out = [];
    const head = /^###\s*Eval Scorecard\b.*\*\*(\w+)\*\*\s*$/m.exec(s);
    if (head && e.verdict && head[1] !== e.verdict) out.push(`${F}: header verdict ${head[1]} != eval.json verdict ${e.verdict}`);
    const rows = (s.match(/^\|(?!\s*Gate\s*\|)(?!\s*:?-).*\|\s*(PASS|FAIL|ERROR|N\/A)\s*\|\s*$/gm) || []).length;
    const gates = Object.keys(e.gates || {}).length;
    if (gates && rows && rows < gates) out.push(`${F}: ${rows} gate rows, eval.json has ${gates} gates — one row per gate`);
    return out;
  },

  // changed-lines-coverage.json agrees with the unitCoverage gate in eval.json.
  'coverage-matches-eval'(ctx) {
    const e = evalJson(ctx); if (!e || !e.gates || !e.gates.unitCoverage) return [];
    const F = `reports/unit-test-evidence/${ctx.unit}/coverage/changed-lines-coverage.json`;
    let c; try { c = JSON.parse(read(ctx, F)); } catch (_) { return []; }
    const out = [];
    if (c.status && e.gates.unitCoverage.status && c.status !== e.gates.unitCoverage.status) out.push(`${F}: status ${c.status} != eval.json unitCoverage ${e.gates.unitCoverage.status}`);
    const v = e.gates.unitCoverage.value;
    if (typeof v === 'number' && typeof c.lineCoverage === 'number' && !near(v, c.lineCoverage)) out.push(`${F}: lineCoverage ${c.lineCoverage} != eval.json unitCoverage.value ${v}`);
    if (c.key && c.key !== ctx.unit) out.push(`${F}: key ${c.key} != folder ${ctx.unit}`);
    return out;
  },

  // Review reports: versions v1..vX contiguous; the latest has a valid Status; its security report exists.
  'review-versions'(ctx) {
    const reviews = listMatches(`reports/reviews/${ctx.unit}-code-review-v*.md`, ctx);
    if (!reviews.length) return [];
    const nums = reviews.map((f) => +/-v(\d+)\.md$/.exec(f)[1]).sort((a, b) => a - b);
    const out = [];
    nums.forEach((n, i) => { if (n !== i + 1) out.push(`reports/reviews/: ${ctx.unit} review versions are not contiguous (${nums.join(', ')})`); });
    const latest = nums[nums.length - 1];
    const t = read(ctx, `reports/reviews/${ctx.unit}-code-review-v${latest}.md`);
    if (!/^\*\*Status\*\*:\s*(APPROVED WITH COMMENTS|APPROVED|CHANGES REQUESTED)\b/m.test(t)) out.push(`reports/reviews/${ctx.unit}-code-review-v${latest}.md: **Status** is not APPROVED / APPROVED WITH COMMENTS / CHANGES REQUESTED`);
    if (ctx.src.read(`reports/code-security-reviews/${ctx.unit}-security-review-v${latest}.md`) === null) out.push(`reports/code-security-reviews/${ctx.unit}-security-review-v${latest}.md: missing — one security report per review version`);
    return uniq(out);
  },

  // The latest review is clean: Status APPROVED and no Blocker/High (done-level: before commit).
  'review-latest-clean'(ctx) {
    const reviews = listMatches(`reports/reviews/${ctx.unit}-code-review-v*.md`, ctx);
    if (!reviews.length) return [];
    const latest = reviews.map((f) => +/-v(\d+)\.md$/.exec(f)[1]).sort((a, b) => b - a)[0];
    const F = `reports/reviews/${ctx.unit}-code-review-v${latest}.md`;
    const t = read(ctx, F);
    const counts = /\*\*Counts\*\*:.*Blockers?:\s*(\d+).*High:\s*(\d+)/i.exec(t);
    if (counts && (+counts[1] > 0 || +counts[2] > 0)) return [`${F}: latest review still has ${counts[1]} Blocker / ${counts[2]} High — remediate before committing`];
    if (/^\*\*Status\*\*:\s*CHANGES REQUESTED/m.test(t)) return [`${F}: latest review is CHANGES REQUESTED`];
    return [];
  },

  // change-request.md has exactly one "CR-BUILDS-STORY: <N.M>|none" line.
  'cr-builds-story'(ctx, d, files) {
    const out = [];
    for (const f of files) {
      const n = (read(ctx, f).match(/^CR-BUILDS-STORY:[ \t]*(\d+\.\d+|none)[ \t]*$/gm) || []).length;
      if (n !== 1) out.push(`${f}: needs exactly one "CR-BUILDS-STORY: <N.M>|none" line, found ${n}`);
    }
    return out;
  },

  // Delta Folder values in a stitch ledger are unique (the column is the idempotency key). Story rows
  // in the local ledger carry "—" there and are excluded.
  'ledger-unique-delta'(ctx, d, files) {
    const out = [];
    for (const f of files) {
      const lines = read(ctx, f).split(/\r?\n/).filter((l) => /^\|/.test(l) && !/^\|\s*:?-/.test(l)).slice(1);
      const folders = lines.map((l) => (l.split('|')[3] || '').trim()).filter((x) => x && !/^(—|-)$/.test(x));
      const dup = folders.filter((x, i) => folders.indexOf(x) !== i);
      if (dup.length) out.push(`${f}: Delta Folder ${uniq(dup).join(', ')} appears more than once — the ledger is append-only and idempotent`);
    }
    return out;
  },
};

function context(root, src, unit, manifest) {
  const ctx = { root, src, manifest, unit: unit || null, nm: null, story: null, state: '' };
  ctx.state = src.read(STATE) || '';
  if (ctx.unit) ctx.nm = (/^story-(\d+\.\d+)/.exec(ctx.unit) || [])[1] || null;
  return ctx;
}

const withBind = (ctx, b) => {
  const c = { ...ctx };
  if (b.unit) { c.unit = b.unit; c.nm = (/^story-(\d+\.\d+)/.exec(b.unit) || [])[1] || null; }
  if (b.nm) { c.nm = b.nm; if (!b.unit) c.unit = `story-${b.nm}`; }
  if (b.story) {
    c.story = b.story;
    const row = trackerRows(ctx.state).find((r) => r.story === b.story);
    c.trackerId = row ? row.trackerId : '';
  }
  return c;
};

function isAireWorkspace(root) { return fs.existsSync(path.join(root, STATE)) || docsInWorktree(root); }

// Problems for the documents `rels` belong to: prerequisites and/or shape, plus completion when `done`.
function checkPaths(manifest, ctx, rels, { prereqs = true, shape = true, done = false } = {}) {
  const problems = [];
  const seen = new Set();
  for (const rel of rels) {
    for (const { d, bind } of docsForPath(manifest, ctx, rel)) {
      const c = withBind(ctx, bind);
      const sig = d.id + '|' + (c.unit || '') + '|' + (c.story || '');
      if (seen.has(sig)) continue;
      seen.add(sig);
      // Documents that do not apply to this cycle type, or whose stage is skipped, are not checked.
      if (!evalCond(d.when, c) || (d.skipWhen && evalCond(d.skipWhen, c))) continue;
      if (prereqs) for (const p of prerequisiteProblems(manifest, d, c)) problems.push(`${d.title} needs: ${p}`);
      if (shape && !d.codeRoot) {
        const res = evaluate(d, c, done ? 'done' : 'shape');
        if (res.state === 'invalid') problems.push(...res.problems);
      }
    }
  }
  return uniq(problems);
}

function stageProblems(manifest, ctx, stage) {
  const out = [];
  for (const d of Object.values(manifest.docs)) {
    if (d.stage !== stage || d.marker) continue;
    const res = evaluate(d, ctx, 'done');
    if (res.state === 'missing' || res.state === 'invalid') out.push(...res.problems.map((p) => `${d.id}: ${p}`));
  }
  return out;
}

function selftest(manifest) {
  const problems = [];
  const stages = new Set((manifest.stages || []).map((s) => s.id));
  const ctx = { manifest, state: '', src: { list: () => [], read: () => null, isDir: () => false } };
  for (const d of Object.values(manifest.docs)) {
    if (!d.title) problems.push(`${d.id}: no title`);
    if (!d.path && !d.paths && !d.codeRoot) problems.push(`${d.id}: no path`);
    if (!d.stage) problems.push(`${d.id}: no stage`);
    else if (!stages.has(d.stage)) problems.push(`${d.id}: stage "${d.stage}" is not in stages[]`);
    if (!d.source) problems.push(`${d.id}: no source (the rule file:line it implements)`);
    for (const r of d.requires || []) if (!manifest.docs[r]) problems.push(`${d.id}: requires unknown doc ${r}`);
    for (const c of [...(d.cross || []), ...((d.done && d.done.cross) || [])]) if (!CROSS[c]) problems.push(`${d.id}: unknown cross-check ${c}`);
    for (const p of [...docPaths(d), ...(d.alsoPaths || []), ...(d.exceptPaths || [])]) { try { templateToRegex(p); } catch (e) { problems.push(`${d.id}: bad path ${p}`); } }
    const rules = [d, d.done || {}];
    for (const r of rules) {
      for (const h of [...(r.headings || []), ...(r.headingsAny || [])]) { try { new RegExp(h); } catch (e) { problems.push(`${d.id}: bad heading regex ${h}`); } }
      for (const p of [...(r.patterns || []), ...(r.forbid || [])]) { try { new RegExp(p.re); } catch (e) { problems.push(`${d.id}: bad regex ${p.re}`); } }
    }
    try { evalCond(d.when, ctx); if (d.skipWhen) evalCond(d.skipWhen, ctx); } catch (e) { problems.push(`${d.id}: ${e.message}`); }
  }
  const cyc = findCycle(Object.fromEntries(Object.values(manifest.docs).map((d) => [d.id, d.requires || []])));
  if (cyc) problems.push(`requires cycle: ${cyc.join(' -> ')}`);
  return problems;
}

// Marker docs whose state file is `rel` (aire-state.md, or a work-unit state fragment).
function markersFor(manifest, ctx, rel) {
  const out = [];
  for (const d of Object.values(manifest.docs)) {
    if (!d.marker) continue;
    const m = templateToRegex(d.path).exec(rel);
    if (m) out.push({ d, ctx: withBind(ctx, { unit: m.groups && m.groups.key }) });
  }
  return out;
}

// Stage markers present in `after` but not in `before` (newly added to a state file).
function newMarkers(manifest, ctx, rel, before, after) {
  if (after === null || after === undefined) return [];
  const out = [];
  for (const m of markersFor(manifest, ctx, rel)) {
    if (!evalCond(m.d.when, m.ctx)) continue;
    const rx = new RegExp(substRe(m.d.marker, m.ctx), 'm');
    if (rx.test(after) && !rx.test(before || '')) out.push(m);
  }
  return out;
}

// Problems for newly added stage markers: the stage's required documents must be present and done.
function newMarkerProblems(manifest, ctx, rel, before, after) {
  const problems = [];
  for (const { d, ctx: c } of newMarkers(manifest, ctx, rel, before, after)) {
    for (const p of prerequisiteProblems(manifest, d, c)) problems.push(`${d.title}: ${p}`);
  }
  return uniq(problems);
}

// Documents in doc-checks.json that `rel` is and that apply to this cycle (their `when` holds and no
// `skipWhen` does).
function applicableDocs(manifest, ctx, rel) {
  return docsForPath(manifest, ctx, rel)
    .map(({ d, bind }) => ({ d, c: withBind(ctx, bind) }))
    .filter(({ d, c }) => evalCond(d.when, c) && !(d.skipWhen && evalCond(d.skipWhen, c)));
}

// Claude Code hook handlers. The hook configuration lives in .claude/settings.json; helix-aire and the
// distribution workflow merge it into a project's settings. A passing check prints nothing. Exit 1
// means the checker failed; PreToolUse is configured with onFailure "block", so a failure never lets a
// write through. Every event runs the document checks and check-security.js (which judges only the
// lines a change adds).
//
//   PreToolUse   Write|Edit  deny (JSON permissionDecision) when the file's prerequisites are not met, a
//                            stage marker added by the write is missing documents, the write adds a
//                            secret, or a work-unit branch edits architecture.md Section 12
//   PostToolUse  Write|Edit  exit 2 with the problems on stderr when the written file is malformed or the
//                            code it adds breaks a security rule; the write is kept. (Claude Code passes
//                            PostToolUse stderr to the model; a JSON "block" decision is not shown to it.)
//   Stop                     JSON "block" for problems in files changed since HEAD, stage markers added
//                            since HEAD and code lines added since HEAD, including changes made through
//                            shell commands; skipped while stop_hook_active is set
//   SessionStart             JSON additionalContext listing documents whose prerequisites are missing
//
// Each event that ran a check also appends a row to the hook log (reports/hooks-log/, below).

const H = 'AIRE document check';
const HS = 'AIRE security check';
const MAX_LISTED = 25;
const OUTPUT_LIMIT = 9500; // Claude Code caps hook output at 10,000 characters

// One block of a hook message: { head, lead, problems, width (max characters per item), more (command
// that lists the items left out) }.
const docSection = (lead, problems) => ({ head: H, lead, problems, width: 300, more: 'node aire-workflow/hooks/check-docs.js status' });
const securitySection = (lead, problems) => ({ head: HS, lead, problems, width: 700, more: 'node aire-workflow/hooks/check-security.js scan' });

function renderSection(s, max) {
  const shown = s.problems.slice(0, max).map((p) => (p.length > s.width ? `${p.slice(0, s.width - 3)}...` : p));
  const more = s.problems.length - shown.length;
  const tail = more > 0 ? `\n- ...and ${more} more; run: ${s.more}` : '';
  return `${s.head}: ${s.lead}\n- ${shown.join('\n- ')}${tail}`;
}

// Joins the non-empty blocks into one message within Claude Code's 10,000-character hook output limit,
// listing fewer items per block until it fits. Returns null when there are no problems.
function reasons(...sections) {
  const live = sections.filter((s) => s.problems.length);
  if (!live.length) return null;
  for (let max = MAX_LISTED; ; max--) {
    const text = live.map((s) => renderSection(s, max)).join('\n\n');
    if (text.length <= OUTPUT_LIMIT || max === 1) return text;
  }
}

// Required lazily, after the aire-workflow/hooks/ exemption, so a syntax error in the security rules
// cannot block edits to the hook files themselves.
const security = () => require('./check-security');

// Content of `text` after applying an Edit; null when old_string is not found (the Edit tool rejects it).
function applyEdit(text, oldStr, newStr, all) {
  if (typeof oldStr !== 'string' || typeof newStr !== 'string') return null;
  if (oldStr === '') return text === null ? newStr : null;
  if (text === null) return null;
  for (const lf of [false, true]) {
    const n = (s) => (lf ? s.replace(/\r\n/g, '\n') : s);
    const t = n(text); const o = n(oldStr); const r = n(newStr);
    if (t.includes(o)) return all ? t.split(o).join(r) : t.replace(o, () => r);
  }
  return null;
}

// File a Write or Edit call targets, with its content before and after the call.
function toolWrite(ev, root, ctx) {
  const input = ev.tool_input || {};
  const rel = relToRoot(root, input.file_path);
  if (!rel) return null;
  const before = ctx.src.read(rel);
  let after = null;
  if (ev.tool_name === 'Write') after = typeof input.content === 'string' ? input.content : null;
  else if (ev.tool_name === 'Edit') after = applyEdit(before, input.old_string, input.new_string, input.replace_all === true);
  return { rel, before, after };
}

// Context in which `rel` already contains `text`. PreToolUse evaluates prerequisites in it, because a
// stage marker and the section it depends on can be written to aire-state.md in the same call.
function withWrite(ctx, rel, text) {
  if (text === null) return ctx;
  const base = ctx.src;
  const src = {
    kind: base.kind,
    read: (r) => (r === rel ? text : base.read(r)),
    isDir: (r) => base.isDir(r),
    list: () => { const l = base.list(); return l.includes(rel) ? l : [...l, rel]; },
  };
  return { ...ctx, src, state: rel === STATE ? text : ctx.state };
}

// architecture.md whose "## 12. Security Decisions" apply. With a work unit recorded for the current
// branch it is read from the cycle branch named in ## Branching (falling back to HEAD), so edits made on
// the work-unit branch have no effect. Otherwise it is read from the working tree.
function approvedArchitecture(root, ctx) {
  const rel = 'spec/plans/architecture.md';
  if (!ctx.unit) return ctx.src.read(rel);
  const cycle = (/^\s*-\s*(?:Epic|Bug|Enhancement) Branch:\s*`?([^\s`]+)/m.exec(section(ctx.state, 'Branching') || '') || [])[1];
  for (const ref of [cycle, 'HEAD']) {
    if (!ref) continue;
    try { return git(root, ['show', `${ref}:./${rel}`]); } catch (_) { /* not on that branch: try the next */ }
  }
  return null;
}

// ------------------------------------------------------------------ hook log
//
// Every hook event that ran a check appends one row (time, session, event, file, stage, checks, result,
// reason) to a Markdown log, so a run's passes and failures can be reviewed without its transcript:
//   reports/hooks-log/hooks-log.md             cycle-level work while no work unit is recorded: planning
//                                              and design, or a bug/enhancement cycle's analysis phase
//   reports/hooks-log/<unit-key>/hooks-log.md  one work unit: story-1.2, bug-AT-1157, enhancement-AT-1155
// The unit is the one recorded for the branch (check-work-unit.sh --install), else the unit folder of the
// path written (runtime-artifacts/stories/<key>/, reports/<type>/<key>/). A story run (documents in
// .aire-docs/) never writes the cycle-level log, so parallel clones never append to one file. The log is
// committed with the audit trail of its scope (common/audit-logging.md Section 4). Only the hooks write
// it: a Write/Edit to it is refused, and Stop does not check it. Writing it never changes a hook's
// answer. AIRE_HOOK_LOG=0 turns it off.

const HOOK_LOG_DIR = 'reports/hooks-log';
const UNIT_PATH_RX = new RegExp(`^(?:runtime-artifacts/stories|reports/[^/]+)/(${UNIT_RX})/`);
const isHookLog = (rel) => rel === HOOK_LOG_DIR || rel.startsWith(`${HOOK_LOG_DIR}/`);
const HOOK_LOG_LOCKED = `${HOOK_LOG_DIR}/ is written only by the AIRE hooks — never edit it; it records every check they run.`;
const LOG_COLUMNS = ['Time (UTC)', 'Session', 'Event', 'Target', 'Stage', 'Checks', 'Result', 'Reason'];
const LOG_ITEM = 600;
const LOG_ITEMS = 20;

// Work unit whose log an event goes to; null for the cycle-level log.
function logUnit(ctx, rels) {
  if (ctx.unit) return ctx.unit;
  const units = uniq(rels.map((r) => (UNIT_PATH_RX.exec(r) || [])[1]).filter(Boolean));
  return units.length === 1 ? units[0] : null;
}

function logHeader(unit) {
  const scope = unit ? `work unit \`${unit}\`` : 'cycle-level work (planning and design, or a bug or enhancement cycle\'s analysis phase)';
  return `# AIRE Hook Log — ${unit || 'cycle'}\n\n`
    + `Every check the AIRE hooks ran for ${scope}, one row per hook event, oldest first. Written by \`aire-workflow/hooks/check-docs.js\`; never edit it by hand.\n\n`
    + 'Result: `PASS` · `BLOCKED` (PreToolUse: the write was refused) · `FAIL` (PostToolUse: the write was kept and the agent told to fix it) · '
    + '`BLOCKED-STOP` (Stop: the agent was sent back to fix it) · `WARN` (SessionStart: the inconsistencies were given to the agent) · '
    + '`ERROR` (the checker failed; on PreToolUse the write was refused)\n\n'
    + `| ${LOG_COLUMNS.join(' | ')} |\n|${LOG_COLUMNS.map(() => '---').join('|')}|\n`;
}

const logCell = (s) => String(s === null || s === undefined ? '' : s).replace(/\r?\n/g, '<br>').replace(/\|/g, '\\|').trim() || '—';

function logReason(docs, sec) {
  const all = [...docs.map((p) => `[docs] ${p}`), ...sec.map((p) => `[security] ${p}`)];
  const shown = all.slice(0, LOG_ITEMS).map((p) => (p.length > LOG_ITEM ? `${p.slice(0, LOG_ITEM - 3)}...` : p));
  return shown.join('\n') + (all.length > shown.length ? `\n...and ${all.length - shown.length} more` : '');
}

// Appends one row; creates the file with its header first (atomically: a parallel hook call never sees
// a file without one).
function appendHookLog(root, unit, e) {
  if (process.env.AIRE_HOOK_LOG === '0') return;
  if (!unit && docsInWorktree(root)) return; // a story-run clone: the cycle-level log is not this run's
  try {
    const p = physical(root, unit ? `${HOOK_LOG_DIR}/${unit}/hooks-log.md` : `${HOOK_LOG_DIR}/hooks-log.md`);
    const file = path.join(p.dir, p.rel);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, logHeader(unit));
      try { fs.linkSync(tmp, file); } catch (err) { if (err.code !== 'EEXIST') throw err; } finally { fs.rmSync(tmp, { force: true }); }
    }
    const row = [new Date().toISOString().replace(/\.\d+Z$/, 'Z'), String(e.session || '').slice(0, 8), e.event, e.target, (e.stages || []).join(', '), (e.checks || []).join(', '), e.result, e.reason];
    fs.appendFileSync(file, `| ${row.map(logCell).join(' | ')} |\n`);
  } catch (_) { /* logging never changes the hook's answer */ }
}

// Handles one hook event. Returns null when there is nothing to report, else { code, stdout, stderr }.
function hookMain(raw) {
  const text = String(raw || '').replace(/^﻿/, '').trim();
  const ev = text ? JSON.parse(text) : {};
  const cwd = ev.cwd || process.cwd();
  const file = ev.tool_input && typeof ev.tool_input.file_path === 'string' ? path.resolve(cwd, ev.tool_input.file_path) : null;
  // The root comes from the written file's path, not from the session's working directory.
  const root = findRoot(file ? path.dirname(file) : cwd);
  if (!isAireWorkspace(root)) return null;
  // Writes to the hook files are always allowed, so a broken doc-checks.json can still be fixed.
  if (file && (relToRoot(root, file) || '').startsWith('aire-workflow/hooks/')) return null;
  const manifest = loadManifest();
  const ctx = context(root, worktreeSource(root), recordedUnit(root), manifest);
  const architecture = () => approvedArchitecture(root, ctx);
  const log = (rels, e) => appendHookLog(root, logUnit(ctx, rels), { session: ev.session_id, event: ev.hook_event_name, ...e });

  switch (ev.hook_event_name) {
    case 'PreToolUse': {
      const w = toolWrite(ev, root, ctx);
      if (!w) return null;
      const sec = security();
      const deny = (reason) => ({ code: 0, stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }) });
      const entry = { event: `PreToolUse ${ev.tool_name || ''}`.trim(), target: w.rel };
      if (isHookLog(w.rel)) {
        log([w.rel], { ...entry, checks: ['hook log lock'], result: 'BLOCKED', reason: HOOK_LOG_LOCKED });
        return deny(`${H}: ${HOOK_LOG_LOCKED}`);
      }
      // architecture.md Section 12 cannot be changed while a work unit is recorded.
      if (ctx.unit && w.rel === sec.ARCHITECTURE && w.after !== null
        && sec.decisionsSection(w.before) !== sec.decisionsSection(w.after)) {
        log([w.rel], { ...entry, checks: ['security decisions lock'], result: 'BLOCKED', reason: sec.DECISIONS_LOCKED });
        return deny(`${HS}: ${sec.DECISIONS_LOCKED}`);
      }
      const next = withWrite(ctx, w.rel, w.after);
      const docs = applicableDocs(manifest, next, w.rel);
      const marks = newMarkers(manifest, next, w.rel, w.before, w.after);
      const p = uniq([
        ...checkPaths(manifest, next, [w.rel], { prereqs: true, shape: false }),
        ...newMarkerProblems(manifest, next, w.rel, w.before, w.after),
      ]);
      const added = w.after === null ? new Set() : sec.newLines(w.before, w.after);
      const s = w.after === null ? [] : sec.review([{ rel: w.rel, text: w.after, isNew: (n) => added.has(n) }], ctx.src.read, { only: (r) => r.secret, architecture });
      const text = reasons(
        docSection("blocked — an earlier stage's document is missing, malformed or unfinished. Generate or fix it first:", p),
        securitySection(sec.LEAD_SECRET, s),
      );
      const checks = [docs.length && 'prerequisites', marks.length && 'stage marker', w.after !== null && sec.isScanned(w.rel) && 'secrets'].filter(Boolean);
      if (checks.length) {
        log([w.rel], { ...entry, stages: uniq([...docs, ...marks].map(({ d }) => d.stage)), checks, result: text ? 'BLOCKED' : 'PASS', reason: logReason(p, s) });
      }
      return text ? deny(text) : null;
    }
    case 'PostToolUse': {
      const rel = relToRoot(root, file);
      if (!rel || isHookLog(rel)) return null;
      const p = checkPaths(manifest, ctx, [rel], { prereqs: false, shape: true });
      const sec = security();
      let s = [];
      if (sec.isScanned(rel)) {
        const text = ctx.src.read(rel);
        const input = ev.tool_input || {};
        // Lines added by this call: an Edit is reversed in memory to get the previous content; a Write is
        // compared with HEAD.
        const undone = ev.tool_name === 'Edit' ? sec.textBeforeEdit(text, input.old_string, input.new_string, input.replace_all === true) : null;
        const added = sec.newLines(undone !== null ? undone : headText(root, rel), text);
        s = sec.review([{ rel, text, isNew: (n) => added.has(n) }], ctx.src.read, { architecture });
      }
      const text = reasons(docSection(`${rel} does not have its required shape — fix it now:`, p), securitySection(sec.LEAD, s));
      const docs = applicableDocs(manifest, ctx, rel);
      const checks = [docs.some(({ d }) => !d.codeRoot) && 'shape', sec.isScanned(rel) && 'security'].filter(Boolean);
      if (checks.length) {
        log([rel], { event: `PostToolUse ${ev.tool_name || ''}`.trim(), target: rel, stages: uniq(docs.map(({ d }) => d.stage)), checks, result: text ? 'FAIL' : 'PASS', reason: logReason(p, s) });
      }
      return text ? { code: 2, stderr: `${text}\n` } : null;
    }
    case 'Stop': {
      if (ev.stop_hook_active) return null;
      const rels = changedFiles(root);
      const marked = rels.filter((rel) => markersFor(manifest, ctx, rel).length);
      const p = uniq([
        ...checkPaths(manifest, ctx, rels, { prereqs: true, shape: true }),
        ...marked.flatMap((rel) => newMarkerProblems(manifest, ctx, rel, headText(root, rel), ctx.src.read(rel))),
      ]);
      const sec = security();
      const code = rels.filter(sec.isScanned);
      let s = [];
      if (code.length) {
        const added = sec.addedSinceHead(root, git);
        s = sec.review(code.map((rel) => ({ rel, text: ctx.src.read(rel), isNew: sec.isNewIn(added, rel) })), ctx.src.read, { architecture });
      }
      const text = reasons(
        docSection('documents changed since the last commit are incomplete — fix them before finishing:', p),
        securitySection(sec.LEAD, s),
      );
      const docs = rels.flatMap((rel) => applicableDocs(manifest, ctx, rel));
      const marks = marked.flatMap((rel) => newMarkers(manifest, ctx, rel, headText(root, rel), ctx.src.read(rel)));
      const checks = [docs.length && 'documents', marks.length && 'stage markers', code.length && 'security'].filter(Boolean);
      if (checks.length) {
        const listed = rels.slice(0, 5).join(', ') + (rels.length > 5 ? `, +${rels.length - 5} more` : '');
        log(rels, { target: `${rels.length} changed since HEAD: ${listed}`, stages: uniq([...docs, ...marks].map(({ d }) => d.stage)), checks, result: text ? 'BLOCKED-STOP' : 'PASS', reason: logReason(p, s) });
      }
      return text ? { code: 0, stdout: JSON.stringify({ decision: 'block', reason: text }) } : null;
    }
    case 'SessionStart': {
      const p = [];
      for (const d of Object.values(manifest.docs)) {
        if (d.marker || d.codeRoot || d.scope === 'unit') continue;
        if (evaluate(d, ctx, 'exists').state !== 'present') continue;
        for (const x of prerequisiteProblems(manifest, d, ctx)) p.push(`${d.title} exists, but needs: ${x}`);
      }
      const text = reasons(docSection('inconsistencies in this workspace:', uniq(p)));
      log([], { event: `SessionStart ${ev.source || ''}`.trim(), target: 'workspace', checks: ['existing documents'], result: text ? 'WARN' : 'PASS', reason: logReason(uniq(p), []) });
      return text ? { code: 0, stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }) } : null;
    }
    default:
      return null;
  }
}

// Logs a checker failure (the hook then exits 1) to the log the event would have gone to. Best effort.
function logHookError(raw, err) {
  try {
    const ev = JSON.parse(String(raw || '').replace(/^﻿/, '').trim() || '{}');
    const cwd = ev.cwd || process.cwd();
    const file = ev.tool_input && typeof ev.tool_input.file_path === 'string' ? path.resolve(cwd, ev.tool_input.file_path) : null;
    const root = findRoot(file ? path.dirname(file) : cwd);
    if (!isAireWorkspace(root)) return;
    const rel = file ? relToRoot(root, file) : null;
    appendHookLog(root, logUnit({ unit: recordedUnit(root) }, rel ? [rel] : []), {
      session: ev.session_id, event: `${ev.hook_event_name || 'hook'} ${ev.tool_name || ''}`.trim(), target: rel || 'workspace', checks: ['checker'], result: 'ERROR', reason: err.message,
    });
  } catch (_) { /* the event itself may be unreadable */ }
}

// Workspace files that differ from HEAD (staged, unstaged or untracked), excluding deletions, SKIP_DIRS
// and the hook log. Includes changes inside the .aire-docs/ and .aire-test-plans/ worktrees.
function changedFiles(root) {
  const files = changedIn(root);
  // Changes in the extra worktrees, limited to the paths each one holds.
  for (const [tree, own] of [[DOCS_WORKTREE, DOC_ROOT_RX], [PLANS_WORKTREE, /^test-plans[/]/]]) {
    if (fs.existsSync(path.join(root, tree, '.git'))) for (const rel of changedIn(path.join(root, tree))) if (own.test(rel) && physical(root, rel).dir !== root) files.push(rel);
  }
  return files.filter((rel) => !isHookLog(rel));
}

function changedIn(root) {
  let out;
  try { out = git(root, ['status', '--porcelain=v1', '-z', '-uall', '--', '.']); } catch (_) { return []; }
  const prefix = gitPrefix(root);
  const entries = out.split('\0');
  const files = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.length < 4) continue;
    const xy = e.slice(0, 2);
    if (/[RC]/.test(xy)) i++; // -z puts a rename's or copy's source path in the next entry
    if (xy.includes('D')) continue;
    const p = e.slice(3);
    if (!p.startsWith(prefix)) continue;
    const rel = p.slice(prefix.length);
    if (!rel.split('/').some((s) => SKIP_DIRS.has(s))) files.push(rel);
  }
  return files;
}

function headText(root, rel) {
  const p = physical(root, rel);
  try { return git(p.dir, ['show', `HEAD:./${p.rel}`]); } catch (_) { return null; } // ":./" resolves the path relative to the workspace, not the repository root
}

function main(argv) {
  const [cmd, ...args] = argv;
  if (cmd === 'hook') {
    let raw = '';
    try {
      raw = fs.readFileSync(0, 'utf8');
      const res = hookMain(raw);
      if (!res) return 0;
      if (res.stdout) process.stdout.write(res.stdout);
      if (res.stderr) process.stderr.write(res.stderr);
      return res.code;
    } catch (e) {
      logHookError(raw, e);
      process.stderr.write(`${H} could not run: ${e.message}\n`);
      return 1;
    }
  }
  const manifest = loadManifest();
  if (cmd === 'selftest') {
    const p = selftest(manifest);
    if (p.length) { console.log(p.join('\n')); return 1; }
    return 0;
  }
  const root = findRoot(process.cwd());
  if (!isAireWorkspace(root)) return 0;
  const unitArg = args.find((a) => a.startsWith('--unit='));
  const rest = args.filter((a) => !a.startsWith('--'));
  const src = cmd === 'staged' ? indexSource(root) : worktreeSource(root);
  const ctx = context(root, src, unitArg ? unitArg.slice('--unit='.length) : recordedUnit(root), manifest);
  const rels = () => rest.map((p) => relToRoot(root, path.resolve(p))).filter(Boolean);
  let problems = [];
  if (cmd === 'check') problems = checkPaths(manifest, ctx, rels(), { prereqs: true, shape: true, done: true });
  else if (cmd === 'before') problems = checkPaths(manifest, ctx, rels(), { prereqs: true, shape: false });
  else if (cmd === 'stage') {
    if (!rest[0] || !(manifest.stages || []).some((s) => s.id === rest[0])) { console.log('stages: ' + (manifest.stages || []).map((s) => s.id).join(', ')); return 1; }
    problems = stageProblems(manifest, ctx, rest[0]);
  } else if (cmd === 'staged') {
    const staged = git(root, ['diff', '--cached', '--name-only', '--relative', '--diff-filter=ACMR', '-z']).split('\0').filter(Boolean);
    problems = uniq([
      ...checkPaths(manifest, ctx, staged, { prereqs: true, shape: true, done: true }),
      ...staged.flatMap((rel) => (markersFor(manifest, ctx, rel).length ? newMarkerProblems(manifest, ctx, rel, headText(root, rel), src.read(rel)) : [])),
    ]);
  } else if (cmd === 'status') {
    const rows = [];
    for (const d of Object.values(manifest.docs)) {
      if (d.codeRoot) continue;
      let res; try { res = evaluate(d, ctx, 'done'); } catch (e) { res = { state: 'error', problems: [e.message] }; }
      rows.push([d.stage, d.id, res.state, res.problems.slice(0, 2).join('; ')]);
    }
    const w = [0, 0, 0];
    for (const r of rows) for (let i = 0; i < 3; i++) w[i] = Math.max(w[i], r[i].length);
    for (const r of rows) console.log(`${r[0].padEnd(w[0])}  ${r[1].padEnd(w[1])}  ${r[2].padEnd(w[2])}  ${r[3]}`.trimEnd());
    return rows.some((r) => r[2] === 'invalid' || r[2] === 'error') ? 1 : 0;
  } else {
    console.log('usage: check-docs.js hook | check <path..> | before <path..> | stage <stage> | staged | status | selftest  [--unit=<key>]');
    return 1;
  }
  if (problems.length) { console.log(problems.join('\n')); return 1; }
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = {
  main, hookMain, logHookError, applyEdit, loadManifest, evaluate, CROSS, templateToRegex, archConstraints, parseGraph, trackerRows, section, selftest,
  reasons, docSection, securitySection,
  // used by check-security.js's command line
  git, findRoot, relToRoot, changedFiles, isAireWorkspace, approvedArchitecture, context, worktreeSource, recordedUnit,
};
