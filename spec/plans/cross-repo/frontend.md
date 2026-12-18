# Cross-Repo Reference - frontend

Read at commit `f271b177f8dc6f3046d8a61332e3559604992b18` on 2026-12-18T07:16:05Z.

## Overview
Invoice web page. A plain Node `http` server serves static files from `public/`; the browser runs `public/app.js`. No dependencies, no build step.
- Entry point: `src/serve.js` (`npm start`). Evidence: frontend:package.json:5, frontend:src/serve.js:10
- Base URL: `http://localhost:3000`; port from the `PORT` environment variable, default 3000. Evidence: frontend:src/serve.js:7
- No other repo calls the frontend.

## Offers
### GET /config.js
- Purpose: tell the page where the backend is. Response `200 text/javascript`, body `window.API_URL = "<url>";`. Evidence: frontend:src/serve.js:11-13
- `<url>` is the `API_URL` environment variable, default `http://localhost:4000`.

### GET / and GET /<file>
- Static files from `public/`; `/` returns `index.html`. Success has no `Content-Type` header. Missing file: `404` body `not found`. A query string is not stripped, so `/?a=1` returns `404`. Evidence: frontend:src/serve.js:15-19

## Consumes
### POST {API_URL}/invoices  (provider: backend)
- Why: create an invoice from the form. Made in frontend:public/app.js:13-17.
- Sends: header `Content-Type: application/json`; body `{customerId, lines:[{description, qty, price}]}` with exactly one line. `qty` and `price` come from `Number(...)`, so an empty field is `0`. Evidence: frontend:public/app.js:5-12
- Reads: the HTTP status and `await res.json()`; prints both as text. It does not read individual response fields. Evidence: frontend:public/app.js:18
- Errors, timeouts, retries: none. A network failure or a non-JSON body throws inside the submit handler and nothing is shown. There is no timeout and no retry.
- Browser-side validation only: `customer` and `desc` required, `qty` min 1, `price` min 0 (frontend:public/index.html:7-10).

## Shared Data Shapes
### Invoice request (owner: backend, as sent by frontend)
| Field | Type | Required | Notes |
|-------|------|----------|-------|
| customerId | string | yes | from the `customer` input |
| lines | array of 1 | yes | frontend always sends one line |
| lines[].description | string | yes | from the `desc` input |
| lines[].qty | number | yes | `Number(...)` of the `qty` input |
| lines[].price | number | yes | `Number(...)` of the `price` input |

The Invoice response shape is owned by the backend (see backend.md).

## Cross-Cutting Rules
- Calls the backend directly from the browser, so the backend's CORS headers must allow the frontend origin (today: `*`).
- Sends `Content-Type: application/json`, which makes the browser send an `OPTIONS` preflight first.
- No authentication headers are sent.

## Shared Settings and Libraries
- `API_URL` (default `http://localhost:4000`) must equal the backend's address. `PORT` (default 3000).
- No libraries. No test suite in the repo.

## Where to Change
| Interface | Files | Tests |
|-----------|-------|-------|
| Call to POST /invoices, result display | frontend:public/app.js | none |
| Form fields | frontend:public/index.html | none |
| /config.js and static serving | frontend:src/serve.js | none |
