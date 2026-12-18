# API & Contract Testing Gate — Scope and Mechanics

**Loaded by `implementation/code-generation.md` Step 11a.5**, only when that step applies — its
Applicability there decides (the plan has an API Layer Generation step). Carry out everything below for
every endpoint the work unit adds or changes, in the same run.

### Scope — the checklist (for EVERY new/changed endpoint this story touches)
Generate automated tests that call the actual endpoint (in-process test client — e.g. supertest, httpx/TestClient, RestAssured, MockMvc — or a spun-up test server; whichever is the stack's standard integration-test mechanism) and assert. HARD RULE — these test files live in `tests/api/` at the repo root, never in `tests/unit/` and never colocated with the endpoint's unit tests (`common/directory-structure.md` rule 4b):
1. **Functional / happy path** — the documented success behavior per acceptance criterion, end to end through the real endpoint.
2. **Response Code Validation** — the correct HTTP status code for every documented success AND failure path (2xx variants, 4xx, 5xx as applicable) — not just 200-on-success.
3. **Authorization Testing — role-based access** — for every endpoint requiring auth: an unauthenticated request → `401`; an authenticated request with an insufficient role/permission → `403`; an authenticated request with the correct role → success. 401 and 403 must be distinguished correctly — never collapse them into one behavior. N/A only for a genuinely unauthenticated/public endpoint (state why).
4. **Error Response Validation** — every documented error condition returns the codebase's/design docs' standard error envelope/format AND the correct error code — assert the error *schema*, not just the status code.
5. **Request Validation (inbound contract)** — required fields, data types, and enum constraints on the request payload are enforced: a missing required field, a wrong type, or an invalid enum value each produce the expected validation error. N/A only for an endpoint with no request body (state why).
6. **Response Contract Validation (outbound contract)** — the response payload matches its declared schema/contract (from Application Design, an OpenAPI/DTO/interface definition, or the API's own schema): required fields present, correct types, enum values within the declared set.

This is "API Testing along with Contract Testing" as **ONE gate**: functional behavior AND schema/contract compliance of both the request and the response. It is schema/contract validation of THIS service's own API — not consumer-driven cross-service contract testing (e.g. Pact); that remains out of scope unless the project already practices it elsewhere.

### Mechanics (mirrors the Unit Test & Coverage gate)
- [ ] **Generate** the tests per the checklist above for every new/changed endpoint.
- [ ] **RUN** them with the project's standard test runner / API-testing library (reuse the unit-test runner if it can drive HTTP/in-process calls, e.g. jest+supertest, pytest+httpx, JUnit+RestAssured).
- [ ] **Iterate within the SAME run** until every applicable checklist item passes — fix defects the tests expose in the implementation (never weaken the assertion to force a pass).
- [ ] **Pass criterion**: every new/changed endpoint has a passing test for EACH applicable checklist item. An item is inapplicable only when it genuinely does not apply to that endpoint (e.g., a public endpoint skips Authorization Testing, a GET with no body skips Request Validation) — state why per endpoint in the evidence manifest.
- [ ] If a checklist item genuinely cannot be satisfied (e.g., the stack defines no schema/contract to validate the response against), surface this to the user explicitly with the reason — never silently skip it.
- [ ] **Capture PROOF artifacts** to `reports/api-contract-test-evidence/story-[N.M]/`:
  - [ ] **`api-contract-test-run.log`** — the raw, unedited stdout/stderr of the final passing run.
  - [ ] **`api-contract-test-report.*`** — the test runner's own machine-readable report from the same run. This file is MANDATORY, not best-effort. You MUST invoke the runner with the flags/plugin that emit a real report file — do NOT rely on the raw log alone:
    - **Node/JS (jest)**: `jest --json --outputFile=api-contract-test-report.json` (built into jest, no extra package needed) — or `jest-junit` for JUnit XML if the project already uses it
    - **Python (pytest)**: `pytest --junitxml=api-contract-test-report.xml` (built into pytest, no plugin needed)
    - **Java (JUnit/RestAssured/MockMvc)**: the `TEST-*.xml` JUnit report Surefire/Gradle already emits (`target/surefire-reports/` or `build/test-results/test/`) — copy it into the evidence folder
    - **Go**: `go test -json ./... > api-contract-test-report.json` (built into `go test`) — or `gotestsum --junitfile=...`
    - **.NET**: `dotnet test --logger "trx;LogFileName=api-contract-test-report.trx"` (or `--logger junit`)
    - **Any other stack**: use that stack's standard test-report flag/plugin to emit a machine-readable file (JUnit XML / JSON)
    Copy the emitted report into the evidence folder so it survives independent of the build workspace. GATE FAILURE — if the stack's test runner supports a machine-readable report but none is produced and stored, the API & Contract Testing Gate is NOT satisfied: STOP and surface it to the user (the raw log in `api-contract-test-run.log` alone is NOT sufficient proof).
    - **Narrow exception — only when the runner genuinely has NO way to emit a machine-readable report at all** (after actually checking for the standard flag/plugin above): this is a documented, surfaced exception — NOT a silent skip. Record in `evidence-manifest.md` which report mechanism(s) were checked and why none is available, keep the mandatory `api-contract-test-run.log`, and explicitly surface the exception to the user for acknowledgment. This exception NEVER applies to the common stacks above (pytest, jest, JUnit/Surefire/Gradle, `go test -json`, dotnet trx) — there the report file remains strictly mandatory.
  - [ ] **`evidence-manifest.md`** — a per-endpoint checklist table: endpoint + method, each of the 6 checklist items → Pass / N/A + one-line reason, and the overall tests-passing count.
- [ ] **Cite the proof, not just a claim**: in the story summary, Code Review, and PR/tracker comment, reference `reports/api-contract-test-evidence/story-[N.M]/` — the numbers reported downstream MUST match these saved artifacts.
