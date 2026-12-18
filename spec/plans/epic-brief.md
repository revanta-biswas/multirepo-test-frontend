# Epic Brief - EPIC-1: Robust invoice validation and error display

Source: GitHub tracking issue https://github.com/revanta-biswas/multirepo-test-frontend/issues/7

The backend accepts invalid invoice lines (a non-numeric or negative qty or price gives 201 with a null total) and the web page shows nothing useful when a call fails. This epic makes the backend refuse bad lines with 400 and the page explain every outcome in plain words.

This repo's stories: 2.1, 2.2, 2.3. The full picture across repos is in spec/plans/cross-repo-context.md.
