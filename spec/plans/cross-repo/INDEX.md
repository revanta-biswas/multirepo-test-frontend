# Cross-Repo Reference - EPIC-1

## Repos
| Repo | Commit | Read At |
|------|--------|---------|
| frontend | f271b177f8dc6f3046d8a61332e3559604992b18 | 2026-12-18T07:16:05Z |
| backend | 676d7576d593ad6b649b8f2e643fe346d3976427 | 2026-12-18T07:16:05Z |

## Journeys
| Journey | Repos (in order) | Interfaces used |
|---------|------------------|-----------------|
| Create an invoice from the web page | frontend, backend | GET /config.js (frontend), POST /invoices (backend) |

### Journey: Create an invoice from the web page
1. Browser loads `GET /` on the frontend (port 3000). It returns `public/index.html`. Evidence: frontend:src/serve.js:15
2. The page loads `GET /config.js` from the frontend, which sets `window.API_URL` (default `http://localhost:4000`, override with the `API_URL` environment variable). Evidence: frontend:src/serve.js:8,11-13
3. The user submits the form. `public/app.js` sends `POST {API_URL}/invoices` with `Content-Type: application/json` and one invoice line. Evidence: frontend:public/app.js:5-17
4. The backend answers a CORS preflight (`OPTIONS`, 204), then validates `customerId` and `lines`, creates the invoice and returns `201` with the invoice. Evidence: backend:src/server.js:25,29-35
5. The page prints the status code and the response body. It does not interpret the fields. Evidence: frontend:public/app.js:18

## Unmatched Interfaces
- Backend offers `GET /invoices/:id` and `GET /health`; no repo consumes them today.
- Frontend consumes only `POST /invoices`; every consumer entry has a provider.
