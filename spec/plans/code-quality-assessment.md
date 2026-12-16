# Code Quality Assessment

Verified against code at HEAD `aa74bac4c3d872746c6893e1d1b394ee53f73355` (2026-12-16).

## Test Coverage
- **Overall**: None
- **Unit Tests**: None (no test files or test script; `git ls-files | grep -iE 'test|spec'` outside the framework finds nothing)
- **Integration Tests**: None

## Code Quality Indicators
- **Linting**: Not configured (no ESLint/Prettier config tracked)
- **Code Style**: Consistent (small codebase: 56 lines across `src/serve.js` 20, `public/app.js` 19, `public/index.html` 17)
- **Documentation**: Fair (2-line README, header comments in `serve.js` and `app.js`)
- **CI/CD**: none tracked (no `.github/workflows`)

## Technical Debt
- **Path traversal in static server** — `src/serve.js:15` joins the raw `req.url` into a filesystem path. Verified: `curl --path-as-is http://localhost:3199/../src/serve.js` returned the file with 200. Any file readable by the process can be fetched.
- **Query strings break asset loading** — `/app.js?v=1` returns 404 (`src/serve.js:15` uses `req.url` unparsed).
- **No `Content-Type` on static responses** — `src/serve.js:18` `res.writeHead(200)`; relies on browser sniffing.
- **No error handling in the page** — `public/app.js:13-18`: a network failure rejects the async handler (unhandled rejection, nothing shown); a non-JSON response throws at `res.json()`.
- **Silent coercion of numbers** — `Number('')` is `0`, so cleared qty/price submit `0` rather than being rejected (`public/app.js:9-10`).
- **Single line only, no success/failure presentation** — the raw status and JSON are dumped into a `<pre>`.
- **No declared Node version / lockfile / licence.**
- **Request method ignored** by the static handler (any method serves files).

## Patterns and Anti-patterns
- **Good Patterns**: zero dependencies; runtime-configurable backend URL via `/config.js`; `'use strict'` in both scripts.
- **Anti-patterns**: unsanitised path construction (`src/serve.js:15`); no tests; no error handling around `fetch`.
