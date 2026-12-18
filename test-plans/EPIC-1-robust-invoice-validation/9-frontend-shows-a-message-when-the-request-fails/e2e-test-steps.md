# E2E Test Steps - Story 2.2 (9) Frontend shows a message when the request fails

**Purpose**: Check that every way the call can fail ends in a readable message, per AC-1 to AC-4.

## System Under Test
| Item | Value |
|------|-------|
| Branch | `main` (the branch story 2.2 / #9's `[STORY]` PR merges into, unless the developer chose another target) |
| This story's PR | Not yet raised |
| Confirm the story is in the build | `git log --oneline | grep "2.2 / #9"` |
| How to build & run it | **Follow the project's own build docs** (README). This plan does not restate them. |
| Local base URL / port | Page: `http://localhost:3000` (frontend). Backend address comes from `API_URL`, default `http://localhost:4000` |
| Local services that must be up | The frontend. For a controlled server reply, a **stub** on port 4000 (below) instead of the real backend |
| Test data / accounts to seed | none |

> If the build or local run fails, that is a **blocker on the dev team** - report it and do not log functional failures against a system that never started.

### Stub server used by the cases below (test tooling, not part of the product)
Run it in a separate terminal, replacing `<status>` and `<body>` as each case says; stop it with Ctrl+C afterwards. The page needs no change; the frontend keeps its default `API_URL` (`http://localhost:4000`).
```
STATUS=<status> BODY='<body>' node -e "require('http').createServer((q,r)=>{r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','Content-Type');if(q.method==='OPTIONS'){r.writeHead(204);return r.end()}r.writeHead(+process.env.STATUS,{'Content-Type':'application/json'});r.end(process.env.BODY)}).listen(4000)"
```
In the form, use customer `c1`, description `a`, quantity `2`, price `5` unless a case says otherwise, then press **Create**.

---

### TC-E2E-01 — Backend not running

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend on port 3000; **nothing listening on port 4000** |
| **Test data** | customer `c1`, description `a`, quantity `2`, price `5` |

**Steps**
1. Make sure no process listens on port 4000.
2. Open `http://localhost:3000`, fill the form and press **Create**.

**Expected result**
- The page shows `Could not reach the server`.
- The page is not left blank and shows no raw error or stack trace.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Reload the page.

### TC-E2E-02 — Wrong API address

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend started with `API_URL=http://localhost:9` (nothing listens there), per the README |
| **Test data** | same as TC-E2E-01 |

**Steps**
1. Open `http://localhost:3000`, fill the form and press **Create**.

**Expected result**
- The page shows `Could not reach the server`.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Restart the frontend without the override.

### TC-E2E-03 — Reply is not valid JSON on a created invoice

| Field | Value |
|-------|-------|
| **Traces to** | AC-2 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `201`, body `<html>oops</html>` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `The server sent an unreadable reply`.
- The HTML text `oops` is not shown.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-04 — Rejection whose body is not valid JSON

| Field | Value |
|-------|-------|
| **Traces to** | AC-2 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `not json` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `The server sent an unreadable reply`.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-05 — Server error status

| Field | Value |
|-------|-------|
| **Traces to** | AC-3 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `500`, body `{"error":"boom"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `Unexpected server response (500)`.
- The word `boom` is not shown.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-06 — Not found status

| Field | Value |
|-------|-------|
| **Traces to** | AC-3 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `404`, body `{"error":"not found"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `Unexpected server response (404)`.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-07 — Server error with an empty body (boundary)

| Field | Value |
|-------|-------|
| **Traces to** | AC-3, AC-4 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `503`, body empty (`BODY=` with nothing after the equals sign) |

**Steps**
1. Start the stub with the status and an empty body.
2. Submit the form.

**Expected result**
- The page shows `Unexpected server response (503)`, not `The server sent an unreadable reply` and not a blank area.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-08 — No error escapes the page in any failure

| Field | Value |
|-------|-------|
| **Traces to** | AC-4 / REQ-F-03 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend on port 3000; browser developer tools open on the **Console** tab, cleared |
| **Test data** | cases from TC-E2E-01, TC-E2E-03 and TC-E2E-05 |

**Steps**
1. Run TC-E2E-01 (nothing on port 4000) and watch the Console.
2. Run TC-E2E-03 (unreadable 201) and watch the Console.
3. Run TC-E2E-05 (500) and watch the Console.
4. After each, press **Create** once more.

**Expected result**
- No `Uncaught` error or unhandled promise rejection is listed in the Console for any of the three.
- The form stays usable: pressing **Create** again produces a message again each time.

**Pass/Fail criteria**: The Console shows no uncaught error or unhandled rejection from the page, and the form keeps working.  (A browser-generated network-failure line for the refused connection is normal and is not a FAIL.)
**Cleanup**: Stop the stub (Ctrl+C); reload the page.
