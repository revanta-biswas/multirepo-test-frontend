# Business Overview

## Business Context Diagram
```mermaid
flowchart LR
  User[Invoice clerk in a browser] -->|fills the form| FE[demo-frontend: invoice page]
  FE -->|POST /invoices JSON| BE[Backend API: API_URL, default localhost:4000]
  BE -->|created invoice + status| FE
  FE -->|shows status and JSON| User
```

## Business Description
- **Business Description**: A tiny invoice UI. It lets a user create one invoice for a customer with a single line item (description, quantity, unit price) by calling a separate backend service. (Source: `README.md`, `public/app.js`.)
- **Business Transactions**:
  - *Create invoice*: the form submit in `public/app.js:3-19` sends `POST {API_URL}/invoices` and displays the HTTP status and response body. This is the only transaction in the code at HEAD.
- **Business Dictionary**:
  - *customerId*: free-text customer identifier typed into the form (`public/index.html:7`).
  - *line*: one `{description, qty, price}` entry. The UI can only ever send exactly one line.
  - *qty / price*: numbers from the form. Price has no currency or unit in the UI.

## Component Level Business Descriptions
### demo-frontend (single module, repo root)
- **Purpose**: Browser entry point for invoice creation.
- **Responsibilities**: serve the static page; tell the page where the backend is (`/config.js`); post the invoice and echo the raw result. It does no validation of backend rules, no listing, no auth and no formatting of totals.
