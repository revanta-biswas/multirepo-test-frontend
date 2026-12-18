# Story Generation Plan - EPIC-1

## Plan
- [x] Record team_size: 2 (fixed default, not asked) and story_creation_mode: all-at-once
- [x] Slice with SPIDR: Rules (backend validation), Paths (400, request failure, happy path), Interfaces (backend API vs frontend form)
- [x] Generate stories.md with Parent Epic header, Repo, External Requires, Consumed By, Covers
- [x] Generate personas.md
- [x] Requirements coverage check and granularity check
- [ ] GATE 1 approval, then push to tracker

## Questions and Answers
How many user stories should I create for this work?

   Recommended: 4 stories  (suggested range: 4-5)

   Why 4:
   - 4 requirements groups SPIDR-sliced: one Rules story (backend validation) and three Paths stories (400 message, request failure, created invoice)
   - keeps at least 2 stories runnable in parallel (team_size 2): 1.1, 2.2 and 2.3 are independent
   - each story stays within the sizing ceilings (5 ACs or fewer, one layer, one scenario class)

   Reply with a number to override, or "ok"/"use recommended" to accept 4.
[Answer]: Use recommended: 4

Tracker and where stories live.
[Answer]: GITHUB; each repo in its own GitHub issues, stories kept locally and tracked there too (own repo each).

Validation limits for line values.
[Answer]: Match the browser limits (description non-empty; qty > 0; price >= 0).
