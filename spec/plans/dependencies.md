# Dependencies

## Internal Dependencies
```mermaid
flowchart LR
  FE[demo-frontend] -->|runtime HTTP, from the browser| BE[backend repo]
```
### demo-frontend depends on the backend service
- **Type**: Runtime (network)
- **Reason**: `public/app.js:13` posts to `window.API_URL + '/invoices'`. The backend codebase is a separate repo (sibling `../backend`) and was not analysed here.

## External Dependencies
None. `package.json` declares no `dependencies` or `devDependencies`; there is no `node_modules/` or lockfile. Node built-ins only (`http`, `fs`, `path`). Licence field: not declared in `package.json`.
