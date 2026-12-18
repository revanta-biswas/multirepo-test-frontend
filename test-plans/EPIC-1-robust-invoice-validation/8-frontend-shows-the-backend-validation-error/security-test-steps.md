# Security Test Steps - Story 2.1 (8)

**Purpose**: Check that server-supplied text is shown as text, never as markup (Security Baseline).

## System Under Test
| Item | Value |
|------|-------|
| Branch | `main` (the branch story 2.1 / #8's `[STORY]` PR merges into, unless the developer chose another target) |
| This story's PR | Not yet raised |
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

### TC-SEC-01 — Reason that looks like markup is shown as plain text

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-02 (Security Baseline: output handling) |
| **Type** | Security |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"<b>bad</b>"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- The page shows the characters `<b>bad</b>` literally, tags included.
- The word `bad` is not rendered in bold.

**Pass/Fail criteria**: Literal `<b>bad</b>` visible, no bold text.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-SEC-02 — Script in the reason is not executed (negative)

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-02 (Security Baseline: output handling) |
| **Type** | Security |
| **Priority** | P1 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"<img src=x onerror=alert(1)>"}` |

**Steps**
1. Start the stub with the status and body above.
2. Submit the form.

**Expected result**
- No alert dialog appears.
- The page shows the characters `<img src=x onerror=alert(1)>` as text, and no broken-image icon.

**Pass/Fail criteria**: No script runs; text shown literally.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.
