#!/usr/bin/env node
'use strict';
// playwright-tools.cjs — deterministic helpers for the /playwright-automate skill
// (extensions/testing/playwright-automation/playwright-automation.md). No dependencies. Every command
// prints JSON.
//
//   probe <url>                      HTTP GET, 15 s timeout, redirects followed, TLS errors reported.
//                                    Exit 0 when the final status is below 500.
//   hash-case <plan-file> <TC-ID>    SHA-256 of the normalised case text (PW-09).
//   hash-body <spec-file>            SHA-256 of the normalised spec file without its marker line (PW-09).
//   markers <spec-file|dir>          every aire:playwright marker and its file's state: clean (body hash
//                                    matches), hand-edited, or no-marker. Exit 1 only on no-marker.
//   scan <dir>                       a story folder's spec and fixture files: forbidden patterns, URL
//                                    literals, a missing marker, a test title without its TC-ID, an
//                                    import other than @playwright/test and ./fixtures (PW-07, PW-08).
//                                    Exit 1 on findings.
//   guard <before-file> <after-file> the assertions a Healer or fix round removed or changed, and any
//                                    test.skip it added (PW-12). Exit 1 when one was weakened.
//   results <results.json> <story-dir>
//                                    the Playwright JSON report mapped to TC-IDs through the markers:
//                                    state, fixme reason, first two error lines and attachments, per case.
//                                    Exit 1 when a failed test has no TC-ID.
//   lists --plans <file> --prs <file.json> --board <file.json> --eligible <status> [--recheck <dir>]
//                                    the /playwright-automate menu lists (PW-19): A automatable stories
//                                    (and merged ones whose TO CONFIRM cases are answered, from <dir>),
//                                    B open Automation PRs with unanswered comments, C merged ones.
//
// Hashes, scans, guards, results and the menu lists are computed here, never by the model.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MARKER = 'aire:playwright';
const MARKER_RX = /^\s*\/\/\s*aire:playwright\s+(\S+)\s+case=([0-9a-f]{64})\s+body=([0-9a-f]{64})\s*$/;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'test-results', 'playwright-report', 'blob-report']);
// Story support files: the fixtures and the seed(s) — one seed per role, seed.spec.ts or seed-<role>.spec.ts.
const SUPPORT_RX = /^(?:fixtures\.ts|seed(?:-[a-z0-9-]+)?\.spec\.ts)$/;
const isSeed = (f) => /^seed(?:-[a-z0-9-]+)?\.spec\.ts$/.test(path.basename(f));
const ALLOWED_IMPORTS = new Set(['@playwright/test', './fixtures']);
const TLDS = new Set(['com', 'net', 'org', 'io', 'dev', 'app', 'cloud', 'ai', 'co', 'local', 'internal', 'test']);

// Forbidden constructs (PW-07). Each: id, where it is looked for ('code' = strings and comments
// blanked; 'string' = inside string literals), the pattern, and why.
const FORBIDDEN = [
  { id: 'fixed-wait', on: 'code', rx: /\bwaitForTimeout\s*(?:\?\.\s*)?\(/, why: 'a fixed pause — wait on a locator or a web-first assertion instead' },
  { id: 'networkidle', on: 'string', rx: /^networkidle$/, why: '"networkidle" is discouraged by Playwright — wait for what the step needs' },
  { id: 'pause', on: 'code', rx: /\bpage\s*\.\s*pause\s*\(/, why: 'page.pause() stops an unattended run' },
  { id: 'only', on: 'code', rx: /\.\s*only\s*\(/, why: '.only() skips every other test' },
  { id: 'force', on: 'code', rx: /\bforce\s*:\s*true\b/, why: '{ force: true } acts where a user could not' },
  { id: 'positional', on: 'code', rx: /\.\s*nth\s*\(/, why: 'a position-based locator — use getByRole, getByLabel, getByTestId or getByText, narrowed with filter() when needed' },
  { id: 'positional', on: 'string', rx: /:nth-(?:child|of-type)|>>\s*nth=|^\s*xpath=|^\s*\/\/|^\s*\(\s*\/\//, why: 'a position-based or XPath selector — use getByRole, getByLabel, getByTestId or getByText' },
  { id: 'storage', on: 'code', rx: /\b(?:localStorage|sessionStorage)\b|\bdocument\s*\.\s*cookie\b|\.\s*(?:cookies|storageState|addCookies|clearCookies)\s*\(/, why: 'browser storage and cookies are never read or set (PW-05)' },
  { id: 'soft-only', on: 'code', rx: /\bexpect\s*\.\s*soft\s*\(/, why: 'a soft assertion lets the test pass while a check fails' },
];

// ---------------------------------------------------------------------------------------------------
// Normalisation and hashing

function normalise(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t]+$/, ''));
  const out = [];
  for (const line of lines) {
    if (line === '' && out.length && out[out.length - 1] === '') continue;
    out.push(line);
  }
  while (out.length && out[0] === '') out.shift();
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function escapeRx(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The text of one manual case: its "### <TC-ID>" heading up to the next "### " or "## " heading.
function caseText(planText, tcId) {
  const lines = String(planText).replace(/\r\n?/g, '\n').split('\n');
  const start = new RegExp('^### ' + escapeRx(tcId) + '(?=\\s|$)');
  const i = lines.findIndex((l) => start.test(l));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && !/^(### |## )/.test(lines[j])) j++;
  return lines.slice(i, j).join('\n');
}

function hashCase(planFile, tcId) {
  const text = caseText(fs.readFileSync(planFile, 'utf8'), tcId);
  if (text === null) return { ok: false, error: `case ${tcId} not found in ${planFile}` };
  return { ok: true, tc: tcId, hash: sha256(normalise(text)) };
}

// A spec file's body: the file without its marker line(s), normalised.
function specBody(src) {
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n').filter((l) => !new RegExp('^\\s*//\\s*' + MARKER + '\\b').test(l));
  return normalise(lines.join('\n'));
}

function hashBody(specFile) {
  let src;
  try { src = fs.readFileSync(specFile, 'utf8'); } catch (e) { return { ok: false, error: `cannot read ${specFile}: ${e.code || e.message}` }; }
  return { ok: true, file: specFile, hash: sha256(specBody(src)) };
}

// ---------------------------------------------------------------------------------------------------
// TypeScript/JavaScript lexing: blank strings and comments so patterns only see code, and collect the
// string literals (with their line numbers) for the URL check.

function lexTs(src) {
  const s = String(src);
  let code = '';
  const strings = [];
  let line = 1;
  let i = 0;
  const keep = (ch) => { code += ch; if (ch === '\n') line++; };
  const blank = (ch) => { code += ch === '\n' ? '\n' : ' '; if (ch === '\n') line++; };
  while (i < s.length) {
    const c = s[i];
    const n = s[i + 1];
    if (c === '/' && n === '/') {
      while (i < s.length && s[i] !== '\n') blank(s[i++]);
      continue;
    }
    if (c === '/' && n === '*') {
      blank(s[i++]); blank(s[i++]);
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) blank(s[i++]);
      if (i < s.length) { blank(s[i++]); blank(s[i++]); }
      continue;
    }
    if (c === '\'' || c === '"' || c === '`') {
      const quote = c;
      const startLine = line;
      keep(s[i++]);
      let value = '';
      while (i < s.length && s[i] !== quote) {
        if (s[i] === '\\' && i + 1 < s.length) { value += s[i] + s[i + 1]; blank(s[i++]); blank(s[i++]); continue; }
        if (quote === '`' && s[i] === '$' && s[i + 1] === '{') {
          // Template expression: keep it as code until its closing brace.
          let depth = 0;
          while (i < s.length) {
            const ch = s[i];
            if (ch === '{') depth++;
            if (ch === '}') { depth--; if (depth === 0) { keep(s[i++]); break; } }
            keep(s[i++]);
          }
          value += '${…}';
          continue;
        }
        if (quote !== '`' && s[i] === '\n') break;
        value += s[i];
        blank(s[i++]);
      }
      if (i < s.length && s[i] === quote) keep(s[i++]);
      strings.push({ value, line: startLine });
      continue;
    }
    keep(s[i++]);
  }
  return { code, strings };
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function looksLikeHost(value) {
  const v = value.trim();
  if (v.includes('@') || /\s/.test(v)) return false;
  const m = v.match(/^([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d+)?(\/.*)?$/i);
  if (!m) return false;
  const last = m[1].split('.').pop().toLowerCase();
  return TLDS.has(last) || /^[a-z]{2}$/.test(last);
}

// A string literal that names a URL, an IPv4 address or a host name (an email address is fine — PW-14).
function urlProblem(value) {
  if (/^[^\s@]+@[^\s@]+$/.test(value.trim())) return null;
  if (/https?:\/\//i.test(value)) return 'url';
  if (/(^|[^\d.])(\d{1,3}\.){3}\d{1,3}(?![\d.])/.test(value)) return 'ipv4';
  if (looksLikeHost(value)) return 'host';
  return null;
}

// ---------------------------------------------------------------------------------------------------
// Markers (PW-09)

function markerOf(src) {
  for (const l of String(src).replace(/\r\n?/g, '\n').split('\n')) {
    const m = MARKER_RX.exec(l);
    if (m) return { tc: m[1], caseHash: m[2], bodyHash: m[3] };
  }
  return null;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), out); continue; }
    out.push(path.join(dir, e.name));
  }
  return out;
}

const isSpec = (f) => /\.spec\.[cm]?[jt]s$/.test(f) && !SUPPORT_RX.test(path.basename(f));

function specFiles(target) {
  const st = fs.statSync(target);
  return (st.isDirectory() ? walk(target) : [target]).filter(isSpec).sort();
}

function markersIn(target) {
  let files;
  try { files = specFiles(target); } catch (e) { return { ok: false, error: `cannot read ${target}: ${e.code || e.message}` }; }
  const out = files.map((f) => {
    const src = fs.readFileSync(f, 'utf8');
    const m = markerOf(src);
    if (!m) return { file: f, state: 'no-marker' };
    return { file: f, tc: m.tc, case: m.caseHash, body: m.bodyHash, state: sha256(specBody(src)) === m.bodyHash ? 'clean' : 'hand-edited' };
  });
  return { ok: out.every((r) => r.state !== 'no-marker'), markers: out };
}

// ---------------------------------------------------------------------------------------------------
// Scan (PW-06, PW-07, PW-08)

function scanFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const base = path.basename(file);
  const { code, strings } = lexTs(src);
  const findings = [];
  const add = (line, rule, detail) => findings.push({ file, line, rule, detail });
  for (const f of FORBIDDEN) {
    if (f.on === 'string') {
      for (const s of strings) if (f.rx.test(s.value)) add(s.line, f.id, f.why);
      continue;
    }
    const rx = new RegExp(f.rx.source, 'g');
    let m;
    while ((m = rx.exec(code))) add(lineOf(code, m.index), f.id, f.why);
  }
  for (const s of strings) {
    const p = urlProblem(s.value);
    if (p) add(s.line, `literal-${p}`, `a ${p === 'url' ? 'URL' : p === 'ipv4' ? 'IP address' : 'host name'} literal — navigate relative to baseURL; the URL reaches the run only through .env.playwright (PW-08)`);
  }
  // Imports: only @playwright/test and the story's ./fixtures.
  const importRx = /\b(?:import\b[^;]*?\bfrom\s*|import\s*\(\s*|require\s*\(\s*)(['"])([^'"]+)\1/g;
  let m;
  while ((m = importRx.exec(src))) {
    if (!ALLOWED_IMPORTS.has(m[2])) add(lineOf(src, m.index), 'import', `import of "${m[2]}" — only @playwright/test and ./fixtures are allowed (PW-07)`);
  }
  if (base !== 'fixtures.ts' && /\bprocess\s*\.\s*env\b/.test(code)) {
    add(lineOf(code, code.search(/\bprocess\s*\.\s*env\b/)), 'env', 'process.env is read only in fixtures.ts — tests take credentials from the fixture (PW-08)');
  }
  if (isSpec(file)) {
    if (!markerOf(src)) add(1, 'marker', `no "// ${MARKER} <TC-ID> case=… body=…" marker line (PW-09)`);
    if (!/from\s*['"]\.\/fixtures['"]/.test(src)) add(1, 'fixtures', 'the test must import test and expect from ./fixtures (PW-06)');
    const mk = markerOf(src);
    const titleRx = /\btest\s*(?:\.\s*(?:fixme|fail))?\s*\(\s*(['"`])([^'"`]*)\1/g;
    let t;
    let tests = 0;
    while ((t = titleRx.exec(src))) {
      tests++;
      if (mk && !t[2].startsWith(mk.tc)) add(lineOf(src, t.index), 'title', `test title "${t[2]}" does not start with ${mk.tc} (PW-06)`);
    }
    if (tests !== 1) add(1, 'one-test', `${tests} tests in the file — exactly one per case (PW-06)`);
  }
  return findings;
}

function scanDir(dir) {
  let files;
  try { files = walk(dir).filter((f) => /\.[cm]?[jt]s$/.test(f)).sort(); } catch (e) { return { ok: false, error: `cannot read ${dir}: ${e.code || e.message}` }; }
  const findings = files.flatMap(scanFile);
  return { ok: findings.length === 0, files: files.length, findings };
}

// ---------------------------------------------------------------------------------------------------
// Guard (PW-12): what a Healer or fix round did to the assertions.

// Every assertion statement, normalised: from "expect(" (not expect.soft) to the end of its statement.
function assertions(src) {
  const { code } = lexTs(src);
  // Use the original text for the statement, the blanked code only to find where statements start.
  const text = String(src).replace(/\r\n?/g, '\n');
  const out = [];
  const rx = /\bexpect\s*(?:\.\s*poll\s*)?\(/g;
  let m;
  while ((m = rx.exec(code))) {
    let j = m.index;
    let depth = 0;
    for (; j < code.length; j++) {
      const ch = code[j];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      if (ch === ')' || ch === ']' || ch === '}') depth--;
      if (depth <= 0 && (ch === ';' || ch === '\n') && j > m.index) {
        const rest = code.slice(j + 1).trimStart();
        if (ch === '\n' && rest.startsWith('.')) continue; // chained on the next line
        break;
      }
    }
    // Split into the subject — expect(<what is checked>) — and the check itself (matcher and expected
    // values). A Healer may re-point the subject (a better locator); it may never change the check.
    let k = code.indexOf('(', m.index);
    let d = 0;
    for (; k < j; k++) {
      if (code[k] === '(') d++;
      if (code[k] === ')') { d--; if (d === 0) break; }
    }
    const norm = (x) => x.replace(/\s+/g, ' ').trim();
    out.push({ subject: norm(text.slice(m.index, k + 1)), check: norm(text.slice(k + 1, j)).replace(/^\s*\.\s*/, '.') });
  }
  return out;
}

function guard(beforeFile, afterFile) {
  let before;
  let after;
  try { before = fs.readFileSync(beforeFile, 'utf8'); after = fs.readFileSync(afterFile, 'utf8'); } catch (e) { return { ok: false, error: `cannot read: ${e.message}` }; }
  // Checks are compared as a multiset: each check before must still be there after (its subject may
  // have changed). A check that is gone or whose matcher or expected value changed is "removed".
  const a = assertions(before);
  const b = assertions(after);
  const remaining = b.slice();
  const removed = [];
  for (const x of a) {
    const k = remaining.findIndex((y) => y.check === x.check);
    if (k >= 0) remaining.splice(k, 1); else removed.push(`${x.subject}${x.check}`);
  }
  const added = remaining.map((y) => `${y.subject}${y.check}`);
  const resubjected = a.filter((x) => b.some((y) => y.check === x.check && y.subject !== x.subject) && !b.some((y) => y.check === x.check && y.subject === x.subject)).map((x) => `${x.subject}${x.check}`);
  const skipRx = /\btest\s*\.\s*skip\s*\(|\btest\s*\.\s*fail\s*\(/;
  const skipAdded = !skipRx.test(lexTs(before).code) && skipRx.test(lexTs(after).code);
  const fixme = /\btest\s*\.\s*fixme\s*\(/.test(lexTs(after).code) && !/\btest\s*\.\s*fixme\s*\(/.test(lexTs(before).code);
  return { ok: removed.length === 0 && !skipAdded, removed, added, resubjected, skipAdded, fixmeAdded: fixme };
}

// ---------------------------------------------------------------------------------------------------
// Results (PW-12): the JSON reporter's report, case by case.

function collectSpecs(suite, out) {
  for (const s of suite.specs || []) out.push(s);
  for (const c of suite.suites || []) collectSpecs(c, out);
  return out;
}

// The title of the first test.step that failed, searched depth-first.
function failedStep(steps) {
  for (const st of steps || []) {
    const inner = failedStep(st.steps);
    if (inner) return inner;
    if (st.error) return st.title || null;
  }
  return null;
}

function firstLines(message, n = 2) {
  return String(message || '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, n).join(' · ');
}

function resultsIn(reportFile, storyDir) {
  let report;
  try { report = JSON.parse(fs.readFileSync(reportFile, 'utf8')); } catch (e) { return { ok: false, error: `cannot read ${reportFile}: ${e.message}` }; }
  const root = path.resolve(storyDir);
  const rootDir = report.config && report.config.rootDir ? report.config.rootDir : process.cwd();
  const specs = (report.suites || []).flatMap((s) => collectSpecs(s, []));
  const cases = [];
  const unmapped = [];
  const seeds = [];
  for (const sp of specs) {
    const file = path.resolve(rootDir, sp.file || '');
    if (!file.startsWith(root + path.sep)) continue;
    const t = (sp.tests || [])[0] || {};
    const results = t.results || [];
    const last = results[results.length - 1] || {};
    const annotations = (t.annotations || []).concat(last.annotations || []);
    const fixme = annotations.find((a) => a.type === 'fixme' || a.type === 'fail');
    let state;
    if (fixme) state = 'fail';
    else if (t.status === 'skipped' || last.status === 'skipped' || last.status === 'interrupted') state = 'skip';
    else if (last.status === 'passed' && (t.status === 'expected' || t.status === undefined)) state = 'pass';
    else state = 'fail';
    const error = firstLines((last.error && last.error.message) || ((last.errors || [])[0] || {}).message);
    const attachments = (last.attachments || []).filter((x) => x.path).map((x) => ({ name: x.name, path: x.path }));
    const step = state === 'fail' && !fixme ? failedStep(last.steps) : null;
    if (isSeed(file)) { seeds.push({ file: path.relative(root, file).replace(/\\/g, '/'), state, error }); continue; }
    let tc = null;
    try { const m = markerOf(fs.readFileSync(file, 'utf8')); tc = m && m.tc; } catch (_) { /* file gone */ }
    if (!tc) { const m = /^(TC-[A-Z0-9]+-\d+)/.exec(sp.title || ''); tc = m && m[1]; }
    const row = { tc, file: path.relative(root, file).replace(/\\/g, '/'), title: sp.title, state, fixme: fixme ? (fixme.description || 'marked test.fixme') : null, failedStep: step, precondition: !!(step && /^Precondition:/.test(step)), error, attachments };
    if (!tc && state === 'fail') unmapped.push(row);
    cases.push(row);
  }
  const count = (s) => cases.filter((c) => c.state === s).length;
  return { ok: unmapped.length === 0, seeds, counts: { pass: count('pass'), fail: count('fail'), skip: count('skip') }, cases, unmapped };
}

// ---------------------------------------------------------------------------------------------------
// Probe

function probe(url, { timeoutMs = 15000, maxRedirects = 5 } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const go = (target, redirects) => {
      let u;
      try { u = new URL(target); } catch (e) { resolve({ ok: false, url, error: `invalid URL: ${target}` }); return; }
      const lib = u.protocol === 'https:' ? require('https') : u.protocol === 'http:' ? require('http') : null;
      if (!lib) { resolve({ ok: false, url, error: `unsupported protocol: ${u.protocol}` }); return; }
      const remaining = timeoutMs - (Date.now() - started);
      if (remaining <= 0) { resolve({ ok: false, url, error: 'timeout' }); return; }
      const req = lib.get(u, { timeout: remaining, headers: { 'User-Agent': 'aire-playwright-probe' } }, (res) => {
        res.resume();
        const status = res.statusCode;
        if (status >= 300 && status < 400 && res.headers.location && redirects < maxRedirects) {
          go(new URL(res.headers.location, u).toString(), redirects + 1);
          return;
        }
        resolve({ ok: status < 500, url, finalUrl: u.toString(), status });
      });
      req.on('timeout', () => { req.destroy(new Error('timeout')); });
      req.on('error', (e) => resolve({ ok: false, url, error: e.code === 'ECONNRESET' && /timeout/.test(e.message) ? 'timeout' : (e.code || e.message) }));
    };
    go(url, 0);
  });
}

// ---------------------------------------------------------------------------------------------------
// Menu lists (PW-19): which stories Options A, B and C offer. Inputs are files the agent writes from
// git, the repo host and the board; this function only sorts them.

const AUTOMATION_TITLE = '[AUTOMATION]';
const AUTOMATION_TAG = 'automation-verified';
const OWN_REPLY = 'AIRE playwright-automate:';

const eqi = (a, b) => String(a == null ? '' : a).trim().toLowerCase() === String(b == null ? '' : b).trim().toLowerCase();

// A ticket ID as AIRE names test-plan folders and automation branches (common/tracker-sync.md Section 11):
// a JIRA key (PROJ-102), an ADO or GitHub number (4821, 42), a LOCAL story ID (story-1.2) or a LOCAL
// enhancement ID (ENH-LOCAL-3). The JIRA form is tried first, so PROJ-102-title gives PROJ-102.
const TICKET = '(?:[A-Z][A-Z0-9]+-\\d+|story-\\d+\\.\\d+|(?:BUG|ENH)-LOCAL-\\d+|\\d+)';
const FOLDER_ID_RX = new RegExp(`^(${TICKET})-`);
const BRANCH_ID_RX = new RegExp(`^automation\\/(${TICKET})-`);

// "<ref>\t<path>" lines (git ls-tree -r --name-only output, prefixed with its ref). A plan folder is a
// directory holding a *-test-steps.md file whose name starts with a ticket ID and a hyphen. The first
// ref listed wins when two refs hold the same ID.
function planFolders(text) {
  const out = new Map();
  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const tab = line.indexOf('\t');
    const ref = tab >= 0 ? line.slice(0, tab).trim() : '';
    const file = (tab >= 0 ? line.slice(tab + 1) : line).trim().replace(/\\/g, '/');
    if (!/-test-steps\.md$/.test(file)) continue;
    const folder = file.slice(0, file.lastIndexOf('/'));
    const m = FOLDER_ID_RX.exec(folder.slice(folder.lastIndexOf('/') + 1));
    if (!m || out.has(m[1])) continue;
    out.set(m[1], { ref, folder });
  }
  return out;
}

function prTicket(pr) {
  const m = BRANCH_ID_RX.exec(String(pr.head || ''));
  if (!m || !String(pr.title || '').startsWith(AUTOMATION_TITLE)) return null;
  return m[1];
}

function prRound(pr) {
  const m = /-r(\d+)$/.exec(String(pr.head || ''));
  return m ? Number(m[1]) : 1;
}

// Unanswered review comments: not resolved, not empty, not the skill's own reply, and newer than the
// skill's newest reply (every fix round replies to every comment it read).
function unansweredComments(pr) {
  const comments = Array.isArray(pr.comments) ? pr.comments : [];
  const time = (c) => { const t = Date.parse(c.at || ''); return Number.isNaN(t) ? 0 : t; };
  const own = comments.filter((c) => String(c.body || '').trim().startsWith(OWN_REPLY));
  const lastReply = own.reduce((max, c) => Math.max(max, time(c)), 0);
  return comments.filter((c) => {
    const body = String(c.body || '').trim();
    return body && !c.resolved && !body.startsWith(OWN_REPLY) && time(c) > lastReply;
  }).length;
}

// The tracker read, normalised by the agent for every tracker type (JIRA, ADO, GITHUB, LOCAL —
// playwright-automate-agent.md Step 1a): an array of { id, type, status, title, labels }, where status is
// AIRE's own name for it (common/tracker-sync.md Section 4: Ready for Development, In Development,
// Ready for Testing) and type is Story, Enhancement or Bug. Labels may also be a ';'-separated string.
function boardItems(json) {
  const list = Array.isArray(json) ? json : (json && (json.value || json.items)) || [];
  const out = new Map();
  for (const w of list) {
    if (!w || w.id == null) continue;
    const labels = Array.isArray(w.labels) ? w.labels : String(w.labels || '').split(';');
    out.set(String(w.id), {
      type: String(w.type || ''),
      status: String(w.status || ''),
      title: String(w.title || ''),
      tags: labels.map((t) => String(t).trim()).filter(Boolean),
    });
  }
  return out;
}

function hasStatus(item, status) {
  return eqi(item.status, status);
}

// The cases a merged summary (tests/e2e/automation/<ID>.md) recorded as not-automated with the reason
// TO CONFIRM: [{ tc, planFile }] from its "## Cases" table.
function toConfirmCases(summaryText) {
  const lines = String(summaryText || '').replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((l) => /^## Cases\s*$/.test(l));
  if (start < 0) return [];
  const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim().replace(/^`|`$/g, '').trim());
  let header = null;
  const out = [];
  for (let i = start + 1; i < lines.length && !/^## /.test(lines[i]); i++) {
    const l = lines[i].trim();
    if (!l.startsWith('|')) { if (header && l) break; continue; }
    const row = cells(l);
    if (!header) { header = row.map((c) => c.toLowerCase()); continue; }
    if (row.every((c) => /^:?-+:?$/.test(c))) continue;
    const col = (name) => row[header.indexOf(name)] || '';
    if (!eqi(col('state'), 'not-automated') || !col('reason').includes('TO CONFIRM')) continue;
    const tc = col('tc');
    const planFile = col('plan file').replace(/\\/g, '/').split('/').pop();
    if (tc && planFile) out.push({ tc, planFile });
  }
  return out;
}

function answeredToConfirm(recheckDir, id) {
  if (!recheckDir) return [];
  const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
  const summary = read(path.join(recheckDir, id, 'summary.md'));
  if (summary === null) return [];
  const answered = [];
  for (const { tc, planFile } of toConfirmCases(summary)) {
    const plan = read(path.join(recheckDir, id, 'plans', planFile));
    if (plan === null) continue;
    const text = caseText(plan, tc);
    if (text !== null && !text.includes('TO CONFIRM')) answered.push(tc);
  }
  return answered;
}

function menuLists({ plansText, prs, board, eligible, recheckDir }) {
  if (!eligible) return { ok: false, error: 'the eligible status is required (Ready for Testing)' };
  const plans = planFolders(plansText || '');
  const items = boardItems(board);
  const byTicket = new Map();
  for (const pr of Array.isArray(prs) ? prs : []) {
    const id = prTicket(pr);
    if (!id) continue;
    if (!byTicket.has(id)) byTicket.set(id, []);
    byTicket.get(id).push(pr);
  }
  const ids = [...new Set([...plans.keys(), ...byTicket.keys()])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const lists = { A: [], B: [], C: [], waiting: [], notes: [] };
  for (const id of ids) {
    const item = items.get(id);
    if (!item) { lists.notes.push(`${id}: not found on the tracker`); continue; }
    if (eqi(item.type, 'Bug')) continue;
    if (!hasStatus(item, eligible)) continue;
    const status = item.status;
    const tagged = item.tags.some((t) => eqi(t, AUTOMATION_TAG));
    const own = (byTicket.get(id) || []).slice().sort((a, b) => prRound(a) - prRound(b) || Number(a.number) - Number(b.number));
    const open = own.filter((p) => p.state === 'OPEN').pop();
    const merged = own.filter((p) => p.state === 'MERGED').pop();
    const pr = (p, extra = {}) => ({ number: p.number, url: p.url, head: p.head, ...extra });
    const base = { id, title: item.title, type: item.type, status };
    if (open) {
      const n = unansweredComments(open);
      (n ? lists.B : lists.waiting).push({ ...base, pr: pr(open, { openComments: n }) });
      continue;
    }
    if (merged && plans.has(id)) {
      const resolved = answeredToConfirm(recheckDir, id);
      if (resolved.length) lists.A.push({ ...base, plan: plans.get(id), round: prRound(merged) + 1, resolved });
    }
    if (tagged) continue;
    if (merged) { lists.C.push({ ...base, pr: pr(merged) }); continue; }
    if (plans.has(id)) lists.A.push({ ...base, plan: plans.get(id) });
  }
  return { ok: true, ...lists };
}

function parseListFlags(args) {
  const names = { '--plans': 'plans', '--prs': 'prs', '--board': 'board', '--eligible': 'eligible' };
  const optional = { '--recheck': 'recheck' };
  const out = {};
  for (let i = 0; i < args.length; i++) {
    const key = names[args[i]] || optional[args[i]];
    if (!key || i + 1 >= args.length) return { error: `unknown or incomplete option: ${args[i]}` };
    out[key] = args[++i];
  }
  const missing = Object.entries(names).filter(([, k]) => !out[k]).map(([f]) => f);
  return missing.length ? { error: `missing ${missing.join(', ')}` } : out;
}

// ---------------------------------------------------------------------------------------------------
// CLI

function print(obj) { process.stdout.write(JSON.stringify(obj, null, 2) + '\n'); }

async function main(argv) {
  const [cmd, a, b] = argv;
  const usage = (detail) => { print({ ok: false, error: `${detail ? detail + ' — ' : ''}usage: probe <url> | hash-case <plan> <TC-ID> | hash-body <spec> | markers <spec|dir> | scan <dir> | guard <before> <after> | results <results.json> <story-dir> | lists --plans <file> --prs <file> --board <file> --eligible <status> [--recheck <dir>]` }); return 2; };
  switch (cmd) {
    case 'probe': {
      if (!a) return usage();
      const r = await probe(a);
      print(r);
      return r.ok ? 0 : 1;
    }
    case 'hash-case': { if (!a || !b) return usage(); const r = hashCase(a, b); print(r); return r.ok ? 0 : 2; }
    case 'hash-body': { if (!a) return usage(); const r = hashBody(a); print(r); return r.ok ? 0 : 2; }
    case 'markers': { if (!a) return usage(); const r = markersIn(a); print(r); return r.ok ? 0 : 1; }
    case 'scan': { if (!a) return usage(); const r = scanDir(a); print(r); return r.ok ? 0 : 1; }
    case 'guard': { if (!a || !b) return usage(); const r = guard(a, b); print(r); return r.ok ? 0 : 1; }
    case 'results': { if (!a || !b) return usage(); const r = resultsIn(a, b); print(r); return r.ok ? 0 : 1; }
    case 'lists': {
      const flags = parseListFlags(argv.slice(1));
      if (flags.error) return usage(flags.error);
      let input;
      try {
        input = {
          plansText: fs.readFileSync(flags.plans, 'utf8'),
          prs: JSON.parse(fs.readFileSync(flags.prs, 'utf8')),
          board: JSON.parse(fs.readFileSync(flags.board, 'utf8')),
          eligible: flags.eligible,
          recheckDir: flags.recheck,
        };
        if (flags.recheck && !fs.statSync(flags.recheck).isDirectory()) throw new Error(`${flags.recheck} is not a folder`);
      } catch (e) { print({ ok: false, error: `cannot read the inputs: ${e.message}` }); return 2; }
      const r = menuLists(input);
      print(r);
      return r.ok ? 0 : 2;
    }
    default: return usage();
  }
}

module.exports = {
  MARKER, FORBIDDEN, normalise, sha256, caseText, hashCase, specBody, hashBody, lexTs, urlProblem,
  markerOf, markersIn, scanFile, scanDir, assertions, guard, resultsIn, probe, main,
  planFolders, unansweredComments, boardItems, hasStatus, toConfirmCases, answeredToConfirm, menuLists, parseListFlags,
};

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { print({ ok: false, error: e.message }); process.exitCode = 2; });
}
