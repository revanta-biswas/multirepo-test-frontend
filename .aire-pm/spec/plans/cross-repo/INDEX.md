# Cross-Repo Reference — EPIC-1

## Repos
| Repo | Commit | Read At |
|------|--------|---------|
| frontend | 3c6d6022a3f2d6238d0ff2e1e9bd3fc535c268dc | 2026-12-16T10:48:49Z |
| backend | 95308f35a24d9958a3967a3a0f6c1214bb793d59 | 2026-12-16T10:48:49Z |

## Journeys
| Journey | Repos (in order) | Interfaces used |
|---------|------------------|-----------------|
| Create an invoice from the UI | frontend, backend | frontend `/config.js` (gives `window.API_URL`) -> backend `POST /invoices` |

## Open questions
- The frontend only calls `POST /invoices`; backend `GET /invoices/:id` and `GET /health` have no consumer in this project.
- Backend defect (valid JSON that is not an object, e.g. `null`, crashes the process) affects the frontend journey only if a client sends such a body; the frontend UI always sends an object.
