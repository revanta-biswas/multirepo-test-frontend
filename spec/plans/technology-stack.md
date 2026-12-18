# Technology Stack

## Programming Languages
- JavaScript (CommonJS on the server via `require`; plain browser script on the client, `'use strict'`) - no TypeScript.
- HTML5 (`<!doctype html>`).

## Frameworks
- None. No server framework, no UI framework.

## Infrastructure
- None defined (no Docker, IaC, or CI under the repo; `.github/` absent).

## Build Tools
- npm scripts only (`start`). No bundler or compiler.

## Testing Tools
- None. No test files, no test script, no linter config (checked with `git ls-files`).

## Runtime
- Node.js built-ins `http`, `fs`, `path`. Node v24.11.1 installed locally (`node --version`); no `engines` constraint.
- Env vars: `PORT` (default 3000), `API_URL` (default `http://localhost:4000`).
