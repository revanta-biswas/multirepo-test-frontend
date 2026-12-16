# bug-fix-implement — Step 6.5 API & Contract Testing Gate

**Loaded by `workflows/bug-fix-implement.md` Step 6.5**, only when that step applies — its Applicability
there decides (the fix plan touches an API endpoint, route, controller or handler). Carry it out in full.

1. Generate automated tests against the actual affected endpoint(s) — via the stack's standard integration-test mechanism (in-process test client or a spun-up test server) — that reproduce the defect at the API level where applicable, plus the full checklist for every endpoint the fix touches:
   - **Functional / happy path** — the documented correct behavior once fixed
   - **Response Code Validation** — correct HTTP status code for every documented success and failure path
   - **Authorization Testing (role-based access)** — unauthenticated → `401`; authenticated with insufficient role → `403`; correct role → success (N/A only for a genuinely public endpoint)
   - **Error Response Validation** — standard error envelope/format and correct error code for each documented error condition
   - **Request Validation** — required fields, data types, and enum constraints on the request payload are enforced (N/A only for an endpoint with no request body)
   - **Response Contract Validation** — the response payload matches its declared schema/contract (required fields, types, enum values)
2. RUN them; fix failures; iterate in the SAME run until every applicable checklist item passes. (SH-LOOP-2.)
3. Capture evidence to `reports/api-contract-test-evidence/bug-<TICKET-ID>/` (`api-contract-test-run.log`, the mandatory machine-readable `api-contract-test-report.*` — invoke the runner with its report-emitting flag/plugin, e.g. `pytest --junitxml=...` / `jest --json --outputFile=...`; a raw log alone does NOT satisfy the gate unless the runner genuinely has no such capability (documented, surfaced exception) — and `evidence-manifest.md` with the per-endpoint checklist) and reference it in `bug-<TICKET-ID>-summary.md` + runtime-artifacts/audit.md. This gate is separate from and does not replace ve's `/ve-implement` MANUAL API/Contract test steps.
