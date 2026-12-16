# Business Overview

Verified against code at HEAD `aa74bac4c3d872746c6893e1d1b394ee53f73355` (2026-12-16).

## Business Context Diagram

```mermaid
flowchart LR
    User["Browser user"] -->|"fills form, clicks Create"| FE["demo-frontend\n(invoice page, port 3000)"]
    FE -->|"POST /invoices (JSON)"| BE["backend invoice API\n(sibling repo, port 4000)"]
    BE -->|"status + created invoice JSON"| FE
    FE -->|"raw status + JSON shown on page"| User
```

## Business Description
- **Business Description**: A minimal, dependency-free invoice UI. A user enters a customer id and one invoice line and the page asks the backend invoice API to create the invoice, then shows the raw response. (`public/index.html`, `public/app.js`; `package.json` description: "Sample invoice UI (no dependencies)".)
- **Business Transactions**:
  - **Create invoice** — submit the form; the page sends `POST {API_URL}/invoices` with `{ customerId, lines: [{ description, qty, price }] }` and renders `<status>\n<pretty JSON>` into `<pre id="out">` (`public/app.js` lines 3-18).
  - That is the only transaction. The frontend does not call `GET /invoices/:id` or `GET /health` (verified: `grep -rn "fetch" public src` finds a single call, `public/app.js:13`).
- **Business Dictionary**:
  - **Invoice** — billing document created on the backend; the frontend never stores one.
  - **Customer id** — free-text identifier typed into `#customer`; no lookup or validation beyond `required`.
  - **Line** — one `{ description, qty, price }` item; the UI can only submit exactly one line per invoice.
  - **API_URL** — base URL of the backend, injected into the page at runtime through `/config.js`.

## Component Level Business Descriptions
### demo-frontend (single module, whole repo)
- **Purpose**: Let a person create an invoice against the backend without crafting HTTP calls by hand.
- **Responsibilities**: serve the static page; tell the page where the backend lives; collect form input; call the backend; display the result unmodified.

### Non-application content in the repo
`aire-workflow/` and `.claude/` (164 tracked files) are the Helix AIRE framework distribution (`.aire-version`: helix-aire@1.0.0). They are tooling, not part of the product.
