# E2E Test Steps - Story 2.1 (8) Frontend shows the backend validation error

**Purpose**: Check from the browser that a `400` from the server is explained in plain words, per AC-1 to AC-4.

## System Under Test
| Item | Value |
|------|-------|
| Branch | `main` (the branch story 2.1 / #8's `[STORY]` PR merges into, unless the developer chose another target) |
| This story's PR | Not yet raised (merged for epic stories before execution) |
| Confirm the story is in the build | `git log --oneline | grep "2.1 / #8"` |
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

### TC-E2E-01 — Server reason is shown near the form

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"lines[0].qty must be a number greater than 0"}` |

**Steps**
1. Start the stub with the status and body above.
2. Open `http://localhost:3000`.
3. Fill the form as in the block above and press **Create**.

**Expected result**
- The text `lines[0].qty must be a number greater than 0` appears on the page, next to or just under the form.

**Pass/Fail criteria**: The exact text is visible without opening the browser tools.  Anything else is a FAIL.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-02 — Reason is shown exactly as written (price rule)

| Field | Value |
|-------|-------|
| **Traces to** | AC-1, AC-4 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"lines[0].price must be a number of 0 or more"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows exactly `lines[0].price must be a number of 0 or more` - same characters, no extra words before or after, no changed case.

**Pass/Fail criteria**: Text is character-for-character equal to the `error` value.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-03 — An existing server message is shown as written

| Field | Value |
|-------|-------|
| **Traces to** | AC-1, AC-4 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"customerId and at least one line are required"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows exactly `customerId and at least one line are required`.

**Pass/Fail criteria**: Exact text shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-04 — Raw JSON and bare status code are not shown

| Field | Value |
|-------|-------|
| **Traces to** | AC-2 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"lines[0].qty must be a number greater than 0"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.
3. Look at the whole page, including below the form.

**Expected result**
- No `{` or `}` character, no `"error"` key text, and no number `400` appears anywhere on the page.
- Only the reason text is shown for the failure.

**Pass/Fail criteria**: None of `{`, `}`, `"error"`, `400` is visible on the page.  Any of them is a FAIL.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-05 — 400 without an error field gets the generic message (negative)

| Field | Value |
|-------|-------|
| **Traces to** | AC-3 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"detail":"x"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `The server rejected the invoice`.
- The text `x` and `detail` are not shown.

**Pass/Fail criteria**: Generic message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-06 — 400 with an empty error gets the generic message (boundary)

| Field | Value |
|-------|-------|
| **Traces to** | AC-3 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":""}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `The server rejected the invoice`; it does not show an empty message or `undefined`.

**Pass/Fail criteria**: Generic message shown, nothing blank.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-07 — Agreed interface works against the real backend

| Field | Value |
|-------|-------|
| **Traces to** | AC-4 / REQ-F-02 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend on port 3000 and the real backend on port 4000, **after backend story 1.1 has merged** (TO CONFIRM: backend `main` contains story 1.1) |
| **Test data** | customer `c1`, description `a`, price `5`; quantity `0` |

**Steps**
1. Open `http://localhost:3000`. Do not start the stub.
2. The form blocks quantity below 1, so open the browser tools, select the quantity field and remove its `min` attribute (Elements panel).
3. Enter quantity `0` and press **Create**.

**Expected result**
- The page shows the backend message `lines[0].qty must be a number greater than 0` as plain text (this is the end-to-end check from the Sequencing section of `spec/plans/cross-repo-context.md`).

**Pass/Fail criteria**: The backend wording appears unchanged.  If the backend is not yet merged, record this case as Blocked, not Fail.
**Cleanup**: Reload the page.
