# E2E Test Steps - Story 2.3 (10) Frontend shows the created invoice

**Purpose**: Check that a created invoice is confirmed in plain words, that old messages are cleared and that the request is unchanged, per AC-1 to AC-3.

## System Under Test
| Item | Value |
|------|-------|
| Branch | `main` (the branch story 2.3 / #10's `[STORY]` PR merges into, unless the developer chose another target) |
| This story's PR | Not yet raised |
| Confirm the story is in the build | `git log --oneline | grep "2.3 / #10"` |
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

### TC-E2E-01 — Created invoice id and total are shown

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-04 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `201`, body `{"id":1,"customerId":"c1","lines":[{"description":"a","qty":2,"price":5}],"total":10,"createdAt":"2026-12-18T07:16:05.000Z"}` |

**Steps**
1. Start the stub with the status and body above.
2. Open `http://localhost:3000`, fill the form and press **Create**.

**Expected result**
- The page shows `Invoice 1 created, total 10`.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-02 — Total with decimals is shown as sent

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-04 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `201`, body `{"id":7,"customerId":"c1","lines":[],"total":12.5,"createdAt":"2026-12-18T07:16:05.000Z"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows `Invoice 7 created, total 12.5`.

**Pass/Fail criteria**: Exact message shown.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-03 — Earlier error is cleared by a later success

| Field | Value |
|-------|-------|
| **Traces to** | AC-2 / REQ-F-04 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend on port 3000; stub on port 4000 that can be restarted between submits |
| **Test data** | first reply status `400` body `{"error":"lines[0].qty must be a number greater than 0"}`; second reply status `201` body `{"id":3,"total":10}` |

**Steps**
1. Start the stub with the first reply and submit the form: the error text is shown.
2. Stop the stub (Ctrl+C) and start it with the second reply.
3. Without reloading the page, press **Create** again.

**Expected result**
- The page shows `Invoice 3 created, total 10`.
- The text `lines[0].qty must be a number greater than 0` is no longer anywhere on the page.

**Pass/Fail criteria**: Only the success message remains.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-04 — Earlier success is cleared by a later failure

| Field | Value |
|-------|-------|
| **Traces to** | AC-2 / REQ-F-04 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | as TC-E2E-03 |
| **Test data** | first reply status `201` body `{"id":3,"total":10}`; second reply status `400` body `{"error":"lines[0].qty must be a number greater than 0"}` |

**Steps**
1. Start the stub with the first reply and submit: `Invoice 3 created, total 10` is shown.
2. Stop the stub and start it with the second reply.
3. Without reloading, press **Create** again.

**Expected result**
- The page shows `lines[0].qty must be a number greater than 0`.
- `Invoice 3 created, total 10` is no longer on the page.

**Pass/Fail criteria**: Only the error message remains.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-05 — Request sent to the server is unchanged

| Field | Value |
|-------|-------|
| **Traces to** | AC-3 / REQ-NF-01 |
| **Type** | E2E |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below; browser developer tools open on the **Network** tab |
| **Test data** | stub `201` with body `{"id":1,"total":10}`; form values customer `c1`, description `a`, quantity `2`, price `5` |

**Steps**
1. Start the stub, open the Network tab and press **Create**.
2. Select the `invoices` request with method POST and open its Headers and Payload.

**Expected result**
- URL is `http://localhost:4000/invoices`, method `POST`, request header `Content-Type: application/json`.
- Payload is exactly `{"customerId":"c1","lines":[{"description":"a","qty":2,"price":5}]}`: `qty` and `price` are numbers (no quotes) and there are no other fields.

**Pass/Fail criteria**: URL, method, header and payload match exactly.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-E2E-06 — Request payload for different values (boundary)

| Field | Value |
|-------|-------|
| **Traces to** | AC-3 / REQ-NF-01 |
| **Type** | E2E |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below; Network tab open |
| **Test data** | customer `c2`, description `item two`, quantity `3`, price `2.5` |

**Steps**
1. Start the stub with a `201` reply and submit the values above.
2. Open the POST payload in the Network tab.

**Expected result**
- Payload is exactly `{"customerId":"c2","lines":[{"description":"item two","qty":3,"price":2.5}]}`.

**Pass/Fail criteria**: Payload matches exactly.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.
