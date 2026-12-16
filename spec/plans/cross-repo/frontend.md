# frontend — Cross-Repo Reference
Read at commit `ac4230b9154d364d78628fc39542cb31ff0d7186`.

## Offers
- `/config.js` (any method) -> `200 text/javascript`, body `window.API_URL = "<API_URL>";`. Evidence: frontend/src/serve.js:11-14
- Static files from `public/` (`/` -> `index.html`). Evidence: frontend/src/serve.js:15-19

## Consumes
- backend `POST /invoices` at `window.API_URL + '/invoices'`, JSON body `{customerId, lines:[{description, qty, price}]}` with exactly one line; prints the status and JSON returned. Provider: backend (`backend.md`, Offers). Evidence: frontend/public/app.js:5-18

## Shared Data Shapes
- Invoice request: `customerId` string, `lines[0].description` string, `lines[0].qty` number, `lines[0].price` number (`Number(...)` of inputs). Evidence: frontend/public/app.js:5-12

## Shared Settings and Libraries
- `API_URL` env (default `http://localhost:4000`) must point at the backend's `PORT` (default 4000). Evidence: frontend/src/serve.js:8
- `PORT` env (default 3000). Evidence: frontend/src/serve.js:7
- No runtime dependencies. Evidence: frontend/package.json
