# Code Structure

Verified against code at HEAD `aa74bac4c3d872746c6893e1d1b394ee53f73355` (2026-12-16).

## Build System
- **Type**: npm (no build step, no bundler, no transpiler).
- **Configuration**: `package.json` only — name `demo-frontend`, version `1.0.0`, `main: src/serve.js`, one script `"start": "node src/serve.js"`. No `dependencies`, `devDependencies`, `engines` or lockfile.

## Key Classes/Modules

```mermaid
flowchart TD
    pkg["package.json"] --> serve["src/serve.js"]
    serve -->|"serves"| html["public/index.html"]
    serve -->|"serves generated"| cfg["/config.js (not a file)"]
    serve -->|"serves"| app["public/app.js"]
    html --> cfg
    html --> app
```

No classes; code is top-level scripts and anonymous functions.

### Existing Files Inventory
Application files (tracked, line counts via `wc -l`):
- `package.json` (7 lines) - npm manifest and `start` script
- `src/serve.js` (20 lines) - HTTP static server + `/config.js` generator
- `public/index.html` (17 lines) - form `#f` (inputs `#customer`, `#desc`, `#qty`, `#price`), output `<pre id="out">`, loads `/config.js` then `/app.js`
- `public/app.js` (19 lines) - submit handler: builds body, `fetch` POST `/invoices`, writes status + JSON to `#out`
- `README.md`, `.gitignore` (`node_modules/`, `.DS_Store`), `.gitattributes` (AIRE-managed block), `CLAUDE.md`, `.aire-version` - repo/framework metadata

Non-application: `aire-workflow/` and `.claude/` (164 tracked files together; `git ls-files -- aire-workflow .claude | wc -l`) are the Helix AIRE framework. Total tracked files: 173 (`git ls-files | wc -l`); 4 of them are application code/manifest (`git ls-files -- src public package.json | wc -l`).

`spec/context-project/existing-knowledge/` is a human-curated context folder (empty at generation); it is read by the AIRE workflow only when the user opts in, and is not application source.

## Design Patterns
### Runtime config injection
- **Location**: `src/serve.js:11-14`, `public/index.html:14`
- **Purpose**: let the same static assets point at different backends without a build.
- **Implementation**: server answers `/config.js` with `window.API_URL = <JSON-stringified env API_URL>;`; the page loads it before `app.js`, which reads `window.API_URL` at submit time.

No other patterns (no modules, no state management, no framework).

## Critical Dependencies
None. Only Node built-ins `http`, `fs`, `path` (`src/serve.js:3-5`). Local runtime observed: Node v24.11.1 (`node -v`); no minimum version is declared.
