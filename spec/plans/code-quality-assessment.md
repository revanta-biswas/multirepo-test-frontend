# Code Quality Assessment

## Test Coverage
- **Overall**: None
- **Unit Tests**: none exist (no test files, no test script)
- **Integration Tests**: none

## Code Quality Indicators
- **Linting**: Not configured
- **Code Style**: Consistent (2-space, single quotes, `'use strict'`) across the 3 source files
- **Documentation**: Fair (header comment per file plus a 2-line README)

## Technical Debt (each verified in code at HEAD)
- **Path traversal in static server** - `src/serve.js:15` joins the raw `req.url` onto `public/`. `curl --path-as-is http://localhost:3917/../package.json` returned `200`, so files outside `public/` can be read. Security Baseline relevant.
- **Query strings break routing** - `/?a=1` returned 404 because `req.url` is not parsed (`src/serve.js:15`).
- **No `Content-Type` on static files** - `writeHead(200)` at `src/serve.js:18` sends none (curl showed an empty type for `/` and `/app.js`).
- **No error handling in the page** - `public/app.js:13-18` has no try/catch; a network failure or non-JSON reply leaves the output blank with an unhandled rejection.
- **Single hard-wired invoice line** - UI cannot add multiple lines; no client-side checks beyond HTML attributes.
- **No tests, lint, CI, lockfile or `engines` field.**
- **Plain HTTP, no security headers, no CORS handling** here.

## Patterns and Anti-patterns
- **Good Patterns**: zero dependencies; runtime backend URL via env instead of hard-coding.
- **Anti-patterns**: unsanitised URL-to-path mapping (`src/serve.js:15`); `textContent` is used for output (safe from injection), which is good.
