# Technology Stack

Verified against code at HEAD `aa74bac4c3d872746c6893e1d1b394ee53f73355` (2026-12-16).

## Programming Languages
- JavaScript (CommonJS, `'use strict'`) - Node: no version declared; local `node -v` = v24.11.1 - `src/serve.js`
- JavaScript (browser, no modules, uses `fetch`/`async`) - `public/app.js`
- HTML5 - `public/index.html`

## Frameworks
- none (no UI framework, no web framework; raw Node `http`)

## Infrastructure
- none defined; runs as a local Node process on port 3000 (`PORT` env override)

## Build Tools
- npm (scripts only: `start`) - no bundler, no lockfile

## Testing Tools
- none configured (no test runner, linter, formatter or CI workflow tracked)
