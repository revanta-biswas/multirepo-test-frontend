# System Architecture

> Local, code-derived deep dive (no Atlas source used). Verified against HEAD `035ff68fde74531eb48dc248c2ac88137d213d4e` on 2026-12-18.

## System Overview
One Node.js process (`src/serve.js`, port `PORT` or 3000) serves the static files in `public/` and one dynamic route, `/config.js`, which injects `window.API_URL`. The browser page then calls the backend directly (cross-origin) with `fetch`. The backend is a different repo (sibling folder `../backend` on this machine; not analysed here).

## Architecture Diagram
```mermaid
flowchart LR
  subgraph Browser
    HTML[public/index.html] --> CFG[/config.js/]
    HTML --> APP[public/app.js]
  end
  subgraph Node[src/serve.js : node http server]
    R1[route /config.js] 
    R2[static file read from public/]
  end
  CFG --> R1
  HTML --> R2
  APP --> R2
  APP -->|fetch POST API_URL/invoices| BE[(Backend service, other repo)]
```

## Component Descriptions
### src/serve.js
- **Purpose**: static file server + runtime config endpoint.
- **Responsibilities**: `GET /config.js` returns `window.API_URL = "<API_URL env or http://localhost:4000>";` (`src/serve.js:11-14`); every other URL is mapped to `public/<url>` (`/` to `index.html`) and read with `fs.readFile`; read error gives 404 `not found` (`src/serve.js:15-18`).
- **Dependencies**: Node built-ins `http`, `fs`, `path` only.
- **Type**: Application

### public/index.html
- **Purpose**: the form (customer id, description, qty default 1 min 1, price default 10 min 0) and an output `<pre id="out">`. Loads `/config.js` then `/app.js`.
- **Type**: Application (static asset)

### public/app.js
- **Purpose**: submit handler building `{customerId, lines:[{description, qty, price}]}` and POSTing it as JSON; prints `status\n<pretty JSON>` into `#out`.
- **Type**: Application (static asset)

## Data Flow
```mermaid
sequenceDiagram
  participant B as Browser
  participant S as serve.js
  participant A as Backend API
  B->>S: GET /
  S-->>B: index.html
  B->>S: GET /config.js
  S-->>B: window.API_URL = ...
  B->>S: GET /app.js
  S-->>B: app.js
  B->>A: POST /invoices (JSON)
  A-->>B: status + JSON body
  B->>B: render status and body in pre#out
```

## Integration Points
- **External APIs**: Backend `POST {API_URL}/invoices` (see `api-documentation.md`).
- **Databases**: none.
- **Third-party Services**: none.

## Infrastructure Components
- **CDK Stacks**: none. No Terraform, CloudFormation, Dockerfile or deployment scripts at HEAD.
- **Deployment Model**: none defined; run locally with `npm start`.
- **Networking**: plain HTTP, no TLS, no CORS handling in this repo (the backend must allow the page origin).

## Workspace note
`spec/context-project/existing-knowledge/` is a human-curated context folder used as optional input to the AIRE workflow. It is not application source.
