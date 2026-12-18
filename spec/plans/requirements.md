# Requirements - EPIC-1 (frontend slice): Robust invoice validation and error display

Source: `spec/plans/problem-statement.md`. Depth: Standard.

## Intent Analysis
- Request: make invoice creation reject bad data on the server and explain every outcome to the user on the web page.
- Type: enhancement across two existing repos (backend: validation; frontend: result and error display).
- Scope: `POST /invoices` and the form that calls it. Clarity: high. Risk: low (valid invoices keep the same `201` shape).

## Functional Requirements
- **REQ-F-02** (frontend): when the backend answers `400`, the page shows the backend's `error` message to the user in plain words (not raw JSON).
- **REQ-F-03** (frontend): when the request cannot be completed (network failure, a reply that is not JSON, or a status other than `201` and `400`), the page shows a readable failure message instead of nothing.
- **REQ-F-04** (frontend): when the backend answers `201`, the page shows the new invoice `id` and `total`.

## Non-Functional Requirements
- **REQ-NF-01**: A valid invoice still returns `201` with the unchanged Invoice shape (`id`, `customerId`, `lines`, `total`, `createdAt`). Existing behavior (`GET /invoices/:id`, `/health`, CORS headers) is unchanged.

## Cross-Repo Interface (agreed)
(agreed)
- `POST /invoices` `400` error contract: `{"error": "<message>"}`; the frontend displays `error` verbatim. Source: `spec/plans/cross-repo/backend.md` (stamp 676d757).

## Out of Scope
Authentication, rate limiting, request size limits, persistence, invoice list or lookup UI, multiple lines per invoice, any change to the `201` Invoice shape.

The remaining requirements are owned by other repos; see the PM workspace.
