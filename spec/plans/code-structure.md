# Code Structure

## Build System
- **Type**: npm (no build step, no bundler, no transpiler).
- **Configuration**: `package.json` with one script, `start` = `node src/serve.js`. No dependencies, no devDependencies, no lockfile.

## Key Classes/Modules
```mermaid
flowchart TD
  P[package.json start] --> S[src/serve.js]
  S -->|serves| I[public/index.html]
  S -->|serves| A[public/app.js]
  S -->|generates| C[/config.js/]
  I --> C
  I --> A
```

### Existing Files Inventory
Application source (3 files, 56 lines; `wc -l src/serve.js public/*`):
- `src/serve.js` (20 lines) - HTTP server and `/config.js` route
- `public/index.html` (17 lines) - invoice form page
- `public/app.js` (19 lines) - form submit handler, calls backend
Repo/config files:
- `package.json`, `README.md`, `.gitignore` (ignores `node_modules/`, `.DS_Store`), `.gitattributes`, `.aire-version`, `CLAUDE.md`
AIRE tooling (not application code): `aire-workflow/`, `.claude/`, and `spec/` (this document set). `spec/context-project/existing-knowledge/` is present and empty; it is human-curated context, not source.

## Design Patterns
### Runtime config injection
- **Location**: `src/serve.js:11-14`, `public/index.html:14`
- **Purpose**: let the same static page point at different backends via the `API_URL` env var.
- **Implementation**: server emits a JS file setting a global; page script reads `window.API_URL`.

## Critical Dependencies
None beyond Node built-ins. Node on this machine is v24.11.1 (`node --version`); no `engines` field is declared.
