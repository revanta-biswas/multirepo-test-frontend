# Architecture — Invoice web page (frontend), EPIC-1

> **Version**: 1.0.0 · **Generated**: 2026-12-18T07:46:30Z · **AIRE**: v1.0
> **Derived from**: spec/plans/atlas-deep-dive.md, spec/plans/code-structure.md, spec/plans/component-inventory.md, spec/plans/requirements.md, spec/plans/stories.md, spec/plans/executions.md, spec/plans/cross-repo-context.md
> **Existing-system baseline**: none from Atlas (no Atlas in this project); the local reverse-engineering docs in `spec/plans/` are the baseline.

Design stages Application Design, Functional Design, NFR Requirements, NFR Design and Infrastructure Design were **skipped** (`spec/plans/executions.md`). The sections below say what the system does by default; no decision was invented to fill them.

## 1. System Context

A clerk opens the invoice page served by this repo's static server (port 3000). The page calls the backend `POST /invoices` (owned by the backend repo). This epic changes only how the page reacts to the reply. Existing / new / modified is marked on every element.

```mermaid
C4Context
  title System Context - Invoice web page (EPIC-1)
  Person(clerk, "Invoice Clerk", "Creates invoices in the browser")
  System(page, "Invoice web page (modified)", "Static page and small script; shows the outcome of every submit")
  System_Ext(backend, "Backend invoice API (existing, changed by backend story 1.1)", "POST /invoices answers 201, 400 with error, or fails")
  Rel(clerk, page, "Fills the form, reads the message")
  Rel(page, backend, "POST /invoices (request unchanged)")
```

## 2. Component Inventory

| Component | Responsibility | Status | Source |
|---|---|---|---|
| `src/serve.js` (static server) | Serves `public/` and `/config.js` (sets `window.API_URL`) | existing (unchanged) | spec/plans/code-structure.md |
| `public/index.html` | The form and the result area | existing (modified: adds `<p id="msg">`) | spec/plans/cross-repo-context.md (Touchpoints) |
| `public/app.js` | Submit handler: builds the request, calls the backend, shows the message | existing (modified) | spec/plans/stories.md 2.1-2.3 |
| `public/messages.js` | Pure function that turns an outcome (status, parsed body, or failure kind) into message text; no DOM, no network | new | spec/plans/cross-repo-context.md (Touchpoints: "small pure function") |
| `tests/unit/public/messages.test.js` | `node --test` unit tests for the pure function | new | spec/plans/cross-repo-context.md |

```mermaid
flowchart TB
  subgraph Server["Static server (existing)"]
    Serve["src/serve.js - existing"]
  end
  subgraph Browser["Presentation (browser)"]
    Html["public/index.html - modified"]
    App["public/app.js - modified"]
    Msg["public/messages.js - new (pure)"]
  end
  Backend[("Backend POST /invoices - external, existing")]
  Serve --> Html
  Serve --> App
  Serve --> Msg
  App --> Msg
  App --> Backend
```

## 3. Layering and Boundaries

- `public/app.js` is the only place that touches the DOM and the network (`fetch`).
- `public/messages.js` is pure: it may not read `document`, `window`, `fetch`, timers or globals, and it returns a plain string. It loads in the browser (a `<script>` tag) and in Node (`module.exports`) without a build step.
- `src/serve.js` is not changed by this epic.
- Forbidden: a library, a bundler or a framework; message wording duplicated outside `messages.js`.

## 4. Data Architecture

No store, schema or model is introduced or changed. The page keeps no state beyond the text of two elements. No ER diagram is needed.

## 5. API and Integration Contracts

Consumed: `POST {API_URL}/invoices`, `Content-Type: application/json`, body `{customerId, lines:[{description, qty, price}]}` (unchanged). Replies handled:

| Reply | Page shows |
|---|---|
| `201` with `{id, total, ...}` | `Invoice <id> created, total <total>` |
| `400` with `{"error": "<message>"}` | `<message>` verbatim, as text |
| `400` with no usable `error` | `The server rejected the invoice` |
| network failure | `Could not reach the server` |
| body not valid JSON | `The server sent an unreadable reply` |
| any other status | `Unexpected server response (<status>)` |

The `400` contract is owned by backend story 1.1 (`spec/plans/cross-repo-context.md`, Contracts; backend stamp 676d757). The page never parses or rewrites the `error` text.

## 6. Cross-Cutting Decisions

- **Error handling**: no exception leaves the submit handler; every failure path ends in a message.
- **Untrusted input**: server-supplied text is written with `textContent` only.
- **Logging**: none added. Nothing from the form or the reply is logged.
- **Configuration**: `window.API_URL` from `/config.js`, unchanged.
- **AuthN/AuthZ, resilience, concurrency**: not applicable (no auth in scope; a submit that is still pending is not cancelled, out of scope).

## 7. Non-Functional Targets

| Concern | Target | Source | How it is verified |
|---|---|---|---|
| Existing behaviour | The request body and URL are unchanged | REQ-NF-01 | behaviour scenario Story 2.3 AC-3 and a manual test case |

## 8. Infrastructure and Deployment

Unchanged: one Node process (`npm start`) serving static files; the browser runs the scripts. No new runtime dependency, no build step.

## 9. Delta from the Existing System

| Area | Before | After | Reason |
|---|---|---|---|
| Submit handler | prints `status` and raw JSON; throws on network failure or non-JSON | branches on outcome; always ends in a plain-words message | REQ-F-02, REQ-F-03, REQ-F-04 |
| Result area | `<pre id="out">` only | adds `<p id="msg">` for the message | stories 2.1-2.3 |
| Tests | none | first `node --test` file for `public/messages.js` | cross-repo-context.md |

## 10. Verifiable Constraints

### ARCH-01 — Pure message logic
- **Constraint**: Message wording and outcome-to-message decisions live in `public/messages.js`, which has no DOM, network or global access.
- **Verifiable as**: In the diff, `public/messages.js` references none of `document`, `window`, `fetch`, `localStorage`, `setTimeout`; and `public/app.js` contains no message string literal from the table in Section 5. Score 0 if either is violated.
- **Weight**: 0.30
- **Source**: spec/plans/cross-repo-context.md (Touchpoints per Repo, frontend)

### ARCH-02 — Server text is rendered as text
- **Constraint**: Any text that came from the server is written to the page with `textContent` (or `value`), never as markup.
- **Verifiable as**: No changed line passes server-derived data to `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` or `eval`. Score 0 on any occurrence.
- **Weight**: 0.30
- **Source**: spec/plans/stories.md (2.1 AC-1), Security Baseline

### ARCH-03 — Submit handler never throws
- **Constraint**: Every `fetch` call and every `res.json()` call in the submit handler is inside a `try/catch` that ends in a shown message.
- **Verifiable as**: In the changed submit handler, find each `await fetch` and `await res.json()`; score 0 if any can reject without being caught by a `catch` that sets the message.
- **Weight**: 0.25
- **Source**: spec/plans/stories.md (2.2 AC-4)

### ARCH-04 — Request contract unchanged
- **Constraint**: The request the page sends to `POST /invoices` (URL, method, headers, body fields and types) stays as it is today.
- **Verifiable as**: Compare the request-building code in the diff with the current `public/app.js` lines 5-17; score 0 if a URL, header, field name or the `Number(...)` conversions changed or a field was added.
- **Weight**: 0.15
- **Source**: spec/plans/requirements.md (REQ-NF-01), spec/plans/stories.md (2.3 AC-3)

## 11. Explicitly Out of Scope

No framework, bundler, package dependency, client-side validation, retry logic, request cancellation, authentication, invoice list or lookup screen, or change to `src/serve.js`.

## 12. Security Decisions

None.

| Rule | Applies to | Decision | Source |
|---|---|---|---|
