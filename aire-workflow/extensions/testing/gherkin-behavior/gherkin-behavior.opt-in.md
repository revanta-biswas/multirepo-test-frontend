# Gherkin Behaviour Tests — Opt-In

**Extension**: Gherkin Behaviour Tests

## Opt-In Prompt

The following question is automatically included in the Requirements Analysis clarifying questions when this extension is loaded:

```markdown
## Question: Gherkin Behaviour Tests Extension
Should Gherkin behaviour specifications and the behaviour test gate be used for this project?

A) Yes — write a Gherkin `.feature` contract for every story (one `@AC-<n>` scenario per acceptance criterion) and a cycle-level `spec/behavior.feature` before any code, generate step definitions with the code, and run the behaviour gate (B1 this story, B2 every other started story, B3 the whole epic on the last story) in a Podman sandbox locally and in CI (recommended for products with user-visible behaviour across several stories, where an executable cross-story regression net matters)

B) No — no Gherkin at all: no `.feature` files, no step definitions, no B1/B2/B3 gate, no Podman behaviour image and no CI behaviour job. Acceptance is still proven by the approved manual test plans, unit tests with changed-line coverage, API and contract tests and the code review (suitable for libraries, internal services, small cycles, or teams that do not use Gherkin)

X) Other (please describe after [Answer]: tag below)

[Answer]: 
```

## Recording

Record the answer under `## Extension Configuration` as the row `| Gherkin Behaviour Tests | Yes/No | Requirements Analysis |`.
A cycle with no such row (for example one that started before this extension existed) is treated as
**Yes** — see `gherkin-behavior.md` Section 2.
