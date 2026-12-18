# Repo Context - EPIC-1

## frontend
- Where this epic lands: `public/app.js` (the submit handler, lines 3-18: no error handling, prints `status` plus raw JSON into `#out`); `public/index.html` (form, `<pre id="out">`). Source: frontend deep dive `code-structure.md`, reference doc `frontend.md`.
- Patterns: plain browser JS, no build step, no libraries; `window.API_URL` comes from `/config.js`.
- Tests: none exist. New logic should be small pure functions that can be tested with `node --test` without a browser.
- Fragile: a network failure or non-JSON body throws inside the handler and shows nothing.
