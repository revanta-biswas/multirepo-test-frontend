# API Documentation

Verified against code at HEAD `aa74bac4c3d872746c6893e1d1b394ee53f73355` (2026-12-16).

## REST APIs
### Served by this repo (`src/serve.js`)
#### Config script
- **Method**: any (method is not checked)
- **Path**: `/config.js` (exact match on `req.url`)
- **Purpose**: expose the backend base URL to the browser.
- **Request**: none.
- **Response**: 200, `Content-Type: text/javascript`, body `window.API_URL = "<API_URL env or http://localhost:4000>";`

#### Static files
- **Method**: any (method is not checked)
- **Path**: `/` → `public/index.html`; any other `req.url` → file at `path.join(<repo>/public, req.url)`
- **Purpose**: serve the page assets.
- **Request**: none.
- **Response**: 200 with file bytes and no `Content-Type` header; 404 `not found` on any read error. Query strings are not parsed (`/app.js?v=1` → 404); `req.url` is not sanitised (see `code-quality-assessment.md`).

### Consumed by this repo (backend, not implemented here)
#### Create invoice
- **Method**: POST
- **Path**: `{window.API_URL}/invoices` (`public/app.js:13`)
- **Purpose**: create an invoice.
- **Request**: `Content-Type: application/json`, body `{ "customerId": string, "lines": [ { "description": string, "qty": number, "price": number } ] }`. The UI always sends exactly one line; `qty` and `price` are `Number(...)` of the input values (so an empty input becomes `0`).
- **Response** (per `../backend/src/server.js`, sibling repo): 201 with the created invoice; 400 `{ "error": ... }` for invalid JSON or missing `customerId`/empty `lines`. The page prints whatever status and JSON come back.

## Internal APIs
### Browser globals
- `window.API_URL` (string) — set by `/config.js`; read by `public/app.js:13`.
### DOM contract between `index.html` and `app.js`
- Element ids: `f` (form), `customer`, `desc`, `qty`, `price` (inputs), `out` (`<pre>` output).
- No exported functions or modules.

## Data Models
### Invoice request (built in `public/app.js:5-12`)
- **Fields**: `customerId` (string from `#customer`), `lines[0].description` (string), `lines[0].qty` (number), `lines[0].price` (number).
- **Relationships**: one customer id, one line.
- **Validation**: HTML only — `#customer` and `#desc` are `required`; `#qty` `min=1`, `#price` `min=0` (defaults 1 and 10). No JS validation.
