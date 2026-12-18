# API Documentation

## REST APIs
### Served by this repo
#### GET /config.js
- **Method**: GET. **Path**: `/config.js`. **Purpose**: expose backend URL. **Response**: `200 text/javascript`, body `window.API_URL = "<url>";`.
#### GET /  and GET /<file>
- **Purpose**: static files from `public/`. `/` maps to `index.html`. Success returns `200` with NO `Content-Type` header (measured with curl: `/` and `/app.js` return an empty content type). Missing/unreadable file returns `404` body `not found`.
- **Verified behaviour** (server run on port 3917, curl): `/`=200, `/config.js`=200, `/app.js`=200, `/?a=1`=404 (the query string is part of `req.url` and is not stripped), `/nope`=404.

### Consumed from the backend (contract as the frontend assumes it)
#### POST {API_URL}/invoices
- **Request**: header `Content-Type: application/json`; body
  `{ "customerId": string, "lines": [ { "description": string, "qty": number, "price": number } ] }`
  (always exactly one line; qty/price from `Number(...)`, so an empty field becomes `0`).
- **Response**: the UI reads the status code and `await res.json()`; the shape is not interpreted. A non-JSON response would throw in `res.json()` and nothing is shown (no try/catch).
- **Not verified here**: the backend's real schema, validation and auth live in the backend repo.

## Internal APIs
None (no modules/exports; scripts run as globals in the browser).

## Data Models
### Invoice request (client side only)
- **Fields**: `customerId` (string), `lines[]` of `description` (string), `qty` (number), `price` (number).
- **Validation**: HTML only: `customer` and `desc` are `required`; `qty` min 1; `price` min 0. No JS validation.
