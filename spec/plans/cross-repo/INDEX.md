# Cross-Repo Reference — EPIC-1

## Repos
| Repo | Commit | Read At |
|------|--------|---------|
| frontend | ac4230b9154d364d78628fc39542cb31ff0d7186 | 2026-12-16T10:58:34Z |
| backend | 5220ff5e66b8666dcf91a0c55ac14eded7923c44 | 2026-12-16T10:58:34Z |

## Journeys
| Journey | Repos (in order) | Interfaces used |
|---------|------------------|-----------------|
| Create an invoice from the UI | frontend, backend | frontend `/config.js` (gives `window.API_URL`) -> backend `POST /invoices` |

## Open questions
- The frontend only calls `POST /invoices`; backend `GET /invoices/:id` and `GET /health` have no consumer in this project.
- Backend defect (valid JSON that is not an object, e.g. `null`, crashes the process) affects the frontend journey only if a client sends such a body; the frontend UI always sends an object.
