# Cross-Repo Reference - backend

Read at commit `676d7576d593ad6b649b8f2e643fe346d3976427` on 2026-12-18T07:16:05Z.

## Overview
Invoice API. Plain Node `http` server, no dependencies, in-memory store (data is lost on restart).
- Entry point: `src/server.js` (`npm start`). Evidence: backend:package.json:5, backend:src/server.js:48
- Base URL: `http://localhost:4000`; port from the `PORT` environment variable, default 4000. Evidence: backend:src/server.js:5
- Only one environment is defined in the repo (local). No versioning prefix on paths.
- Reached by HTTP and JSON from any origin (CORS is open).

## Offers
### POST /invoices
- Purpose: create an invoice. Evidence: backend:src/server.js:29-36
- Auth: none.
- Request: header `Content-Type: application/json`; body

  | Field | Type | Required | Rule |
  |-------|------|----------|------|
  | customerId | string | yes | rejected if falsy |
  | lines | array | yes | must be a non-empty array |
  | lines[].description | string | no check | stored as supplied |
  | lines[].qty | number | no check | stored as supplied |
  | lines[].price | number | no check | stored as supplied |

- Response `201`: Invoice (see Shared Data Shapes). Evidence: backend:src/store.js:6-11
- Errors: `400 {"error":"invalid json"}` for an unparseable body; `400 {"error":"customerId and at least one line are required"}` for a missing `customerId` or empty or missing `lines`. Evidence: backend:src/server.js:31-34
- Not validated: line fields. A non-numeric `qty` or `price` gives `201` with `"total": null`. Negative and zero values are accepted. No body size limit.
- Pagination: none. Idempotency: none (each call creates a new invoice). Side effect: appends to the in-memory list.
- Sample request: `{"customerId":"c1","lines":[{"description":"a","qty":2,"price":5}]}`
- Sample response `201`: `{"id":1,"customerId":"c1","lines":[{"description":"a","qty":2,"price":5}],"total":10,"createdAt":"2026-12-18T07:16:05.000Z"}`

### GET /invoices/:id
- Purpose: fetch one invoice. `:id` is digits only. Evidence: backend:src/server.js:38-43
- Auth: none. Response `200`: Invoice. Error `404 {"error":"not found"}` for an unknown id.
- Routing matches the full `req.url`, so a query string (`/invoices/1?x=1`) returns `404`.

### GET /health
- Purpose: liveness. Response `200 {"status":"ok"}`. Evidence: backend:src/server.js:26

### OPTIONS (any path)
- CORS preflight. Response `204`, body `{}`. Evidence: backend:src/server.js:25

### Any other method or path
- `404 {"error":"not found"}`. Evidence: backend:src/server.js:45

## Consumes
none (the backend calls no other repo).

## Shared Data Shapes
### Invoice (owner: backend)
| Field | Type | Required | Notes |
|-------|------|----------|-------|
| id | number | yes | sequential from 1, resets on restart |
| customerId | string | yes | as supplied |
| lines | array of {description, qty, price} | yes | as supplied, unvalidated |
| total | number or null | yes | sum of qty * price; `null` when any value is not numeric |
| createdAt | string | yes | ISO 8601, server clock |

Evidence: backend:src/store.js:6-11

## Cross-Cutting Rules
- Every response is `application/json` and carries `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Headers: Content-Type`. `Access-Control-Allow-Methods` is not set. Evidence: backend:src/server.js:7-14
- Error body format: `{"error": "<message>"}`.
- No authentication, rate limiting or request size limit.
- Dates: ISO 8601 strings. Ids: integers. Money: plain numbers, no currency field.

## Shared Settings and Libraries
- `PORT` (default 4000). No libraries (Node standard library only). Tests: `node --test`.
- The frontend's `API_URL` must point at this port.

## Where to Change
| Interface | Files | Tests |
|-----------|-------|-------|
| POST /invoices, GET /invoices/:id, /health, CORS | backend:src/server.js | none for the HTTP layer |
| Invoice creation and lookup, total | backend:src/store.js | backend:src/store.test.js (total only) |
