# System Architecture

Verified against code at HEAD `aa74bac4c3d872746c6893e1d1b394ee53f73355` (2026-12-16). Generated locally by `reverse-engineering-root`; no Atlas/Helix MCP sync was performed.

## System Overview
`demo-frontend` is a two-part, zero-dependency Node.js app: a tiny static file server (`src/serve.js`) and a vanilla-JS browser page (`public/`). The server serves `public/` on port 3000 and exposes a generated `/config.js` that tells the browser where the backend API is. The browser then calls the backend directly (cross-origin).

## Architecture Diagram

```mermaid
flowchart LR
    subgraph Browser
        HTML["public/index.html"]
        CFG["/config.js\n(window.API_URL)"]
        APP["public/app.js"]
    end
    subgraph Node["Node process: src/serve.js (port 3000)"]
        SRV["http.createServer handler"]
    end
    BE["Backend API\n(sibling repo, default http://localhost:4000)"]
    HTML --> CFG
    HTML --> APP
    Browser -->|"GET /, /app.js"| SRV
    Browser -->|"GET /config.js"| SRV
    SRV -->|"reads files"| FS[("public/ on disk")]
    APP -->|"POST /invoices"| BE
```

## Component Descriptions
### Static server (`src/serve.js`)
- **Purpose**: Serve `public/` and the runtime config script.
- **Responsibilities**: route `/config.js` to a generated script; map `/` to `index.html`; read any other URL as a file under `public/`; return 404 on read error.
- **Dependencies**: Node built-ins `http`, `fs`, `path`. Env: `PORT` (default 3000), `API_URL` (default `http://localhost:4000`).
- **Type**: Application

### Browser page (`public/index.html`, `public/app.js`)
- **Purpose**: Invoice creation form and result display.
- **Responsibilities**: collect `customer`, `desc`, `qty`, `price`; build the request body; `fetch` the backend; print status and JSON.
- **Dependencies**: `window.API_URL` from `/config.js`; backend `POST /invoices`.
- **Type**: Application

### Backend (external, not in this repo)
- **Purpose**: Owns invoice creation. Contract confirmed by reading the sibling repo `../backend/src/server.js`: `POST /invoices` body `{ customerId: string, lines: [{description, qty, price}] }`; 400 if `customerId` missing or `lines` empty/not an array; 201 with the created invoice otherwise; responses carry `Access-Control-Allow-Origin: *`, and `OPTIONS` returns 204 (so the browser preflight succeeds).
- **Type**: external dependency

## Data Flow

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser
    participant S as serve.js :3000
    participant A as Backend :4000
    U->>B: open http://localhost:3000/
    B->>S: GET /
    S-->>B: index.html
    B->>S: GET /config.js
    S-->>B: window.API_URL = "..."
    B->>S: GET /app.js
    S-->>B: app.js
    U->>B: submit form
    B->>A: OPTIONS /invoices (preflight, application/json)
    A-->>B: 204 + CORS headers
    B->>A: POST /invoices {customerId, lines[1]}
    A-->>B: 201 (or 400) + JSON
    B-->>U: status + JSON in <pre id="out">
```

## Integration Points
- **External APIs**: Backend invoice API, `POST /invoices` only (`public/app.js:13`).
- **Databases**: none.
- **Third-party Services**: none.

## Runtime Behaviours Verified by Running the Server
Commands run against `PORT=3199 node src/serve.js` on 2026-12-16 (server stopped afterwards):
- `GET /` → 200; `GET /config.js` → `window.API_URL = "http://localhost:4000";`
- `GET /app.js?v=1` → **404** (the query string is not stripped, so cache-busted URLs fail).
- `curl --path-as-is /../src/serve.js` → **200 with the file's contents**: the path is built with `path.join(__dirname, '..', 'public', req.url)` and `req.url` is not sanitised, so files outside `public/` are reachable (path traversal). Flagged in `code-quality-assessment.md`.
- Static responses are sent with `res.writeHead(200)` and no `Content-Type` header (`src/serve.js:18`).

## Infrastructure Components
- **CDK Stacks**: none.
- **Deployment Model**: none defined; run locally with `npm start` (`node src/serve.js`). No Dockerfile, no CI workflow tracked.
- **Networking**: plain HTTP; frontend :3000 → backend :4000 directly from the browser (cross-origin, relies on backend CORS `*`).

## Workspace Layout Note
`spec/context-project/existing-knowledge/` is present (created empty by this run). It is a human-curated context folder used as optional input to the AIRE workflow — it is not application source.
