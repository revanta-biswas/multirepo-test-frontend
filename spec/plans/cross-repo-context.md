# Cross-Repo Context - EPIC-1: Robust invoice validation and error display

## Epic Summary
Today the backend accepts invoice lines with bad values (a non-numeric `qty` or `price` gives `201` with `"total": null`; negative and zero values are accepted) and the frontend shows nothing useful when a call fails (a network failure or non-JSON body throws inside the submit handler; a `400` is printed as raw JSON). "Done" across both repos means: the backend refuses invalid lines with `400 {"error": "<message>"}`, and the web page tells the clerk in plain words what happened for every outcome (created, rejected with a reason, or failed to send). A valid invoice still returns `201` with the unchanged Invoice shape.

## Story Map
| Story | Repo | Needs (External Requires) | Used by (Consumed By) | Build order |
|-------|------|---------------------------|-----------------------|-------------|
| 1.1 Backend rejects invalid invoice line values | backend | none | frontend#2.1 | 1 (provider; can run in parallel with all frontend stories) |
| 2.1 Frontend shows the backend validation error | frontend | backend#1.1 (interface) | none | 1 in parallel, built against the contract below; end-to-end check after 1.1 merges |
| 2.2 Frontend shows a message when the request fails | frontend | none | none | 1 (independent) |
| 2.3 Frontend shows the created invoice | frontend | none | none | 1 (independent) |

## End-to-End Flow
1. Clerk opens `GET /` on the frontend (port 3000); the page loads `GET /config.js` which sets `window.API_URL` (default `http://localhost:4000`). Evidence: frontend:src/serve.js:8-15
2. Clerk submits the form; `public/app.js` sends `POST {API_URL}/invoices` with `Content-Type: application/json` and one line (browser sends an `OPTIONS` preflight first). Evidence: frontend:public/app.js:5-17
3. Backend validates `customerId`, then `lines`, then each line's `description`, `qty`, `price` (story 1.1). Evidence: backend:src/server.js:29-36
4. Outcomes the frontend must handle:
   - `201` with the Invoice: show "Invoice <id> created, total <total>" (story 2.3).
   - `400` with `{"error": "<message>"}`: show `<message>` (story 2.1).
   - Network failure, non-JSON reply, or any other status: show a readable failure message (story 2.2).

## Contracts
### POST /invoices (validation failure) - provider backend#1.1, consumer frontend#2.1
- Method and path: `POST {API_URL}/invoices`, `Content-Type: application/json`. Auth: none.
- Request body (unchanged):

  | Field | Type | Required | Rule after this epic |
  |-------|------|----------|----------------------|
  | customerId | string | yes | rejected if falsy (unchanged) |
  | lines | array | yes | non-empty array (unchanged) |
  | lines[].description | string | yes | non-empty string, else `400` |
  | lines[].qty | number | yes | a number greater than 0, else `400` |
  | lines[].price | number | yes | a number of 0 or more, else `400` |

- Response `201` (unchanged): Invoice `{id: number, customerId: string, lines: array, total: number, createdAt: ISO 8601 string}`. Today `total` can be `null`; after story 1.1 it cannot, because invalid values are rejected.
- Response `400`: header `Content-Type: application/json`, body `{"error": "<message>"}`, `<message>` is a plain-English string. Existing `400` messages stay: `invalid json` and `customerId and at least one line are required`. New messages name the field and line, format `lines[<index>].<field> <rule>`, for example `lines[0].qty must be a number greater than 0`, `lines[0].price must be a number of 0 or more`, `lines[0].description must be a non-empty string`. Only the first offending field is reported. No invoice is created on `400`.
- Other statuses the frontend may see: `404 {"error":"not found"}` for a wrong path. Everything else is a network failure from the browser's point of view.
- CORS: `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: Content-Type`; unchanged.
- Sample request: `{"customerId":"c1","lines":[{"description":"a","qty":0,"price":5}]}`
- Sample response `400`: `{"error":"lines[0].qty must be a number greater than 0"}`
- Sample valid request / `201`: `{"customerId":"c1","lines":[{"description":"a","qty":2,"price":5}]}` / `{"id":1,"customerId":"c1","lines":[{"description":"a","qty":2,"price":5}],"total":10,"createdAt":"2026-12-18T07:16:05.000Z"}`
- Evidence: backend:src/server.js:29-36 (current handler), backend:src/store.js:6-11 (Invoice shape), reference doc backend.md (stamp 676d757) and frontend.md (stamp f271b17).

## Touchpoints per Repo
### backend
- `src/server.js`: add line validation in the `POST /invoices` branch, before `store.create`; reply with the existing `send(res, 400, { error })` helper. A small pure `validateLines(lines)` in its own file (for example `src/validate.js`) keeps it testable.
- Pattern: plain Node, no dependencies, `'use strict'`, CommonJS.
- Tests: `node --test`. Existing `src/store.test.js` must keep passing. Add unit tests for the validator and an HTTP test that starts the exported `server` (`module.exports = server`) on an ephemeral port.
### frontend
- `public/app.js`: replace the unconditional `res.json()` print with outcome handling (`try/catch` around `fetch` and `res.json()`, branch on status). Put the message-building in a small pure function so it can be tested with `node --test` without a browser.
- `public/index.html`: add a message element (for example `<p id="msg">`) next to `#out`, if needed.
- Pattern: plain browser JS, no libraries, no build step. No test suite exists today; a first `node --test` file for the pure function is in scope.
- Request body sent to the backend must not change.

## Sequencing
- No story must merge before another to start. Backend 1.1 and frontend 2.1 are built in parallel against the contract above (`interface`).
- Merge order recommended: backend 1.1 first, then frontend 2.1, then do one manual end-to-end check (a form submit with `qty` 0 shows the backend's message). After either repo merges, run `/cross-repo-stitch`.

## Risks and Open Questions
- The browser form already blocks `qty` below 1 and `price` below 0, so `400` is only reachable by editing the form or by another client. A manual test should call the backend directly, or remove the `min` attributes temporarily.
- The form field `qty` allows decimals as a number; the backend rule is "greater than 0", so `0.5` is accepted. Open question for the owner: should `qty` be a whole number? Not blocking: both repos follow "greater than 0" for this epic.
- Evidence gap: the error message wording is decided here, not read from code. The frontend must show `error` verbatim and never parse it.
