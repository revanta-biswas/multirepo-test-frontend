EPIC TICKET: https://github.com/revanta-biswas/multirepo-test-frontend/issues/7

# Stories - EPIC-1 (frontend slice): Robust invoice validation and error display


## Story 2.1: Frontend shows the backend validation error
**Repo**: frontend
**Tracker ID**: 8 (https://github.com/revanta-biswas/multirepo-test-frontend/issues/8)
**Persona**: Invoice Clerk
**Covers**: REQ-F-02
**External Requires**: backend#1.1 (interface)

As an invoice clerk, I want to see why the server refused my invoice, so that I know what to fix.

**Acceptance Criteria**
- AC-1: When the backend answers `400` with `{"error": "<message>"}`, the page shows `<message>` as plain text near the form (REQ-F-02).
- AC-2: The raw JSON and the bare status code are not shown for a `400` (REQ-F-02).
- AC-3: A `400` whose body has no `error` field shows a generic "The server rejected the invoice" message (REQ-F-02).
- AC-4: The interface is the one agreed in `spec/plans/cross-repo-context.md` (Contracts): `400`, body `{"error": "<message>"}`, stamp backend 676d757 (REQ-F-02).

## Story 2.2: Frontend shows a message when the request fails
**Repo**: frontend
**Tracker ID**: 9 (https://github.com/revanta-biswas/multirepo-test-frontend/issues/9)
**Persona**: Invoice Clerk
**Covers**: REQ-F-03

As an invoice clerk, I want a clear message when the invoice could not be sent, so that I am never left looking at a blank page.

**Acceptance Criteria**
- AC-1: When the network request fails (backend down, wrong `API_URL`), the page shows "Could not reach the server" (REQ-F-03).
- AC-2: When the reply is not valid JSON, the page shows "The server sent an unreadable reply" (REQ-F-03).
- AC-3: When the status is neither `201` nor `400`, the page shows "Unexpected server response (<status>)" (REQ-F-03).
- AC-4: No exception is thrown out of the submit handler in any of these cases (REQ-F-03).

## Story 2.3: Frontend shows the created invoice
**Repo**: frontend
**Tracker ID**: 10 (https://github.com/revanta-biswas/multirepo-test-frontend/issues/10)
**Persona**: Invoice Clerk
**Covers**: REQ-F-04, REQ-NF-01

As an invoice clerk, I want to see the id and total of the invoice I created, so that I can confirm it was saved.

**Acceptance Criteria**
- AC-1: When the backend answers `201`, the page shows "Invoice <id> created, total <total>" using the response `id` and `total` (REQ-F-04).
- AC-2: A previous error message is cleared when a new submit succeeds, and a previous success message is cleared when a new submit fails (REQ-F-04).
- AC-3: The request body sent to `POST /invoices` is unchanged from today (REQ-NF-01).

## Requirements Coverage Matrix
| REQ-ID | Covering stories | Status |
|--------|------------------|--------|
| REQ-F-02 | 2.1 | Full |
| REQ-F-03 | 2.2 | Full |
| REQ-F-04 | 2.3 | Full |
| REQ-NF-01 | 2.3 | Full |
