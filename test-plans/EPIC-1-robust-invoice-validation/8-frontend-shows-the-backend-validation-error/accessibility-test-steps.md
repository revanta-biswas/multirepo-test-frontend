# Accessibility Test Steps - Story 2.1 (8)

**Purpose**: Check the failure message is perceivable. The message area is delivered by this story.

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

### TC-A11Y-01 — Failure message can be reached and read without a mouse

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-02 (WCAG 2.1 SC 1.3.1, 4.1.3) |
| **Type** | Accessibility |
| **Priority** | P2 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below; a screen reader switched on (TO CONFIRM which one the team uses) |
| **Test data** | status `400`, body `{"error":"lines[0].qty must be a number greater than 0"}` |

**Steps**
1. Start the stub with the status and body above.
2. Using only the keyboard (Tab, Enter), fill the form and activate **Create**.
3. Listen to the screen reader / read the page in reading order.

**Expected result**
- The reason text is in the reading order directly after the form.
- TO CONFIRM: whether the message must be announced automatically without moving focus (the acceptance criteria do not say). Record what happens.

**Pass/Fail criteria**: The message is readable by keyboard and screen reader; the automatic-announcement result is recorded for the product owner.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.

### TC-A11Y-02 — Failure message is legible at 200% zoom

| Field | Value |
|-------|-------|
| **Traces to** | AC-1 / REQ-F-02 (WCAG 2.1 SC 1.4.4) |
| **Type** | Accessibility |
| **Priority** | P3 |
| **Preconditions** | Frontend running locally on port 3000; stub on port 4000 started with the status and body below |
| **Test data** | status `400`, body `{"error":"lines[0].qty must be a number greater than 0"}` |

**Steps**
1. Start the stub with the status and body above.
2. Zoom the browser to 200%.
3. Submit the form.

**Expected result**
- The whole message is visible and not cut off; no horizontal scrolling is needed to read it.

**Pass/Fail criteria**: Full message readable at 200%.
**Cleanup**: Stop the stub (Ctrl+C); reload the page.
