# backend — Cross-Repo Reference
Read at commit `95308f35a24d9958a3967a3a0f6c1214bb793d59`.

## Offers
- `GET /health` -> `200 {"status":"ok"}`. Evidence: backend/src/server.js:26
- `POST /invoices` body `{customerId, lines:[{description,qty,price}]}` -> `201` invoice; `400 {"error":...}` on invalid JSON or missing `customerId` / empty `lines`. Evidence: backend/src/server.js:29-36
- `GET /invoices/:id` (id `\d+`) -> `200` invoice or `404 {"error":"not found"}`. Evidence: backend/src/server.js:39-43
- `OPTIONS` any path -> `204 {}` (CORS preflight). Evidence: backend/src/server.js:25
- Every response carries `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Headers: Content-Type`. Evidence: backend/src/server.js:8-12
- Any other method/path -> `404 {"error":"not found"}`. Evidence: backend/src/server.js:45
- Routing compares `req.url` exactly: a query string yields 404. Evidence: backend/src/server.js:26,29,39

## Consumes
none

## Shared Data Shapes
- Invoice: `{ id: integer from 1, customerId, lines, total = sum(qty*price), createdAt: ISO 8601 }`. Evidence: backend/src/store.js:6-9
- Not validated: types of `customerId`, `description`, `qty`, `price`; non-numeric `qty`/`price` make `total` `null` in JSON. Evidence: backend/src/server.js:32, backend/src/store.js:7

## Shared Settings and Libraries
- `PORT` (default 4000). Evidence: backend/src/server.js:5
- No runtime dependencies. Evidence: backend/package.json
