# Gherkin Behaviour Tests

## 1. Overview

This extension is the on/off switch for AIRE's Gherkin layer: the cycle-level `spec/behavior.feature`,
the per-unit `spec/behavior/<unit>.feature` contracts, the step definitions under `tests/behavior/`,
the behaviour gate (B1 / B2 / B3) in its Podman sandbox, and the CI `behavior-gherkin` job.

The layer itself is defined in `common/behavior-spec.md`. This file does not repeat it. It defines
only **when the layer runs** and **what every workflow does when it does not**.

**Enforcement**: with `Enabled: Yes`, every rule of `common/behavior-spec.md` applies exactly as written
and is blocking. With `Enabled: No`, none of them applies, and the substitutions in Section 3 apply
instead.

---

## 2. The switch

| Item | Rule |
|---|---|
| **Where it is asked** | Requirements Analysis, with the other opt-in questions (`gherkin-behavior.opt-in.md`). Epic, bug and enhancement cycles all ask it, because all three run Requirements Analysis. |
| **Where it is recorded** | `runtime-artifacts/aire-state.md`, `## Extension Configuration`, row `\| Gherkin Behaviour Tests \| Yes/No \| Requirements Analysis \|` |
| **Missing row** | Treated as **Yes**. A cycle that started before this extension existed keeps the Gherkin layer, unchanged. |
| **How a workflow reads it** | From the shared `aire-state.md` (on an epic cycle through `.aire-docs/`). Work-unit runs only read it; they never write it. |
| **Changing the answer** | Allowed until MANDATORY STOP Step 1.3 runs (a `Request Changes` on Requirements Analysis, or editing the row before the STOP). After that it is fixed for the cycle: the contracts either exist for every unit or for none. A change takes effect from the next cycle. |
| **Canonical N/A reason** | `Gherkin Behaviour Tests disabled (Extension Configuration: No)` — used verbatim for `behaviorB1`, `behaviorB2` and `behaviorB3`. It passes the forbidden-reason check of `common/eval-framework.md` Section 2.5.2. |

Every file that touches the Gherkin layer carries a one-line **Gherkin switch** check that points here.
A workflow does not need to load this file to obey the switch; it loads it only when the answer is Yes
(deferred loading, `common/extensions-loading.md` Section 2).

---

## 3. What `Enabled: No` turns off, and what replaces it

| Point in the flow | With `Enabled: Yes` (unchanged) | With `Enabled: No` |
|---|---|---|
| MANDATORY STOP Step 1.3 | Write `spec/behavior.feature` | Not written. Record `spec/behavior.feature: N/A — Gherkin Behaviour Tests disabled` in the STOP audit entry. |
| MANDATORY STOP Step 1.7 Part A (`implementation/specs-and-test-plans.md`) | One `spec/behavior/<unit>.feature` per unit | No `.feature` file. Part B (manual test plans) runs unchanged. The coverage check becomes "every AC has ≥1 test case". The completion message omits the behaviour-contract lines. |
| Bug / enhancement STOP (`bug-fix.md`, `enhancement-implement-analysis.md` Step 8.5) | `spec/behavior.feature` + the ticket's `.feature` | Neither is written; the test plan is written as usual. |
| `dev-implement` Step 4.5, `bug-fix-implement` Step 4.5, `enhancement-implement-build` Step 11.5 | Verify (backfill only if absent) the unit's `.feature` | Skipped. Never backfill a `.feature` file. |
| Code generation | Step definitions in `tests/behavior/steps/` and runner config | None. Nothing is written under `tests/behavior/`. |
| Behaviour gate (`dev-implement` 6.1, `bug-fix-implement` 6.2, `enhancement-implement-build` 13.2) | B1 / B2 / B3 in Podman, SH-LOOP-7 / SH-LOOP-8 | Not run. `eval.json` records `behaviorB1`, `behaviorB2`, `behaviorB3` as `N/A` with the canonical reason. No `reports/behavior-test-evidence/<key>/` folder. SH-LOOP-7 and SH-LOOP-8 are never entered. |
| Podman | Required for the behaviour gate | Not required by AIRE for this project (other gates that use it, such as the D-gate install chain's last rung, are unchanged). |
| Mid-epic workflows (`epic-enhance`, `epic-bugfix`, `epic-change-request`) and `pr-fix` | Amend, add or supersede scenarios with the specs | No scenario edits. Acceptance-criteria and test-plan edits are unchanged. Coverage checks count test cases only. |
| Code review (`implementation/code-review.md`) and `pr-review` | Evidence check includes B1–B3 | B1–B3 are expected to be `N/A` with the canonical reason; their absence is not a finding. |
| CI generation (`common/ci-pipeline-generation.md`) | `tests/.evals/behavior/{Containerfile,run.sh}` generated; `behaviorB1..3` in `ci.gates` | `tests/.evals/config.json` gets `"behavior": { "enabled": false }`; `behaviorB1..3` are left out of `ci.gates`; the `behavior/` files are not generated. The `behavior-gherkin` job stays in the workflow (structural fidelity, V27) and is skipped because `detect-stage-scopes` reports `has_behavior_tests=false`. |
| Work-unit guard (`templates/hooks/check-work-unit.sh`) | `behaviorB1` never N/A; `b1/` evidence required | All three behaviour gates must be `N/A`; no `behavior-test-evidence/<key>/` folder may exist. |
| Document hooks (`hooks/doc-checks.json`) | `.feature` files and the CI `behavior/` files are required documents | Those documents are not required (condition `gherkinOn` is false). |

**What is NOT turned off**: the manual test plans and their AC coverage gate, unit tests with
changed-line coverage, API and contract tests, full regression, D1–D7, J1/J2, the code review and the
Verification Engineer sign-off. These remain the acceptance evidence for every unit.

---

## 4. Compliance summary

At each stage completion where the layer applies, report one line:

- `Gherkin Behaviour Tests: enabled — <n> feature file(s), B1/B2/B3 per common/behavior-spec.md`, or
- `Gherkin Behaviour Tests: disabled (Extension Configuration: No) — behaviour gate N/A for every unit`.
