# Design Grounding Steps — Code Generation Steps 1.5, 1.6 and 1.7

**Loaded by `implementation/code-generation.md`** Steps 1.5, 1.6 and 1.7, and only for a step that
applies — that step's "Applies when" line in `code-generation.md` decides. Carry out the section of the
step being run, in full. Like those steps, nothing here asks the user a question.

---

## Step 1.5: RE-CONSULT the Design References

**Load `common/design-reference-grounding.md`** and read `## Design References` in `runtime-artifacts/aire-state.md`.

**This step adds NO question, NO gate, and NO checkpoint to code generation.** It runs silently as part of analysing story context.

- [ ] **FIRST, read the `### Reconciliations` table** in `## Design References` (rule DR-8) — the resolved table, including every story fragment's `## Design Reference Reconciliations` rows (`common/parallel-work-state.md` Section 4); this run records its own new reconciliations in its fragment, never in the shared table (DR-8). Every point listed there is a settled decision taken deliberately against the reference by an earlier design stage — an excluded capability, a narrowed scope, a locally-scoped stylesheet, an NFR or accessibility constraint. Those points are closed: follow the framework artifact, NOT the raw reference, and do not re-report them as contradictions. The design docs the framework generated are the reconciled source of truth wherever they have actually considered a point.
- [ ] **Re-open** every reference whose `Governs` covers a component THIS story builds or modifies, and ground only the points the reconciliations table does NOT settle. A fresh read for THIS story's scope is required — *"it was read at Requirements Analysis / Application Design"* does not count, because those stages read only what was in their own scope.
- [ ] For a UI prototype, open the real `*.component.html` / `*.ts` / `*.css` (or equivalent) for this story's components and extract: actual control types (plain `<select>` vs searchable grouped combobox; single- vs multi-select), grouping/ordering, labels and icons, interaction behaviour (search/filter, click-outside-to-close, keyboard, empty states), and custom CSS classes — checking whether those classes exist in the live app's global styles.
- [ ] For a `Figma design` or `Figma design (AIRE-generated)` row, resolve the Figma provider (`extensions/design/ui-ux/ui-ux-mockups.md` Section F0) and load its design-to-code guidance (the official Figma MCP's `figma-design-to-code` skill). For every frame governing this story — every state and size frame too — read its design context and a screenshot, and extract the same points as above plus layout (auto-layout direction, gaps, padding, sizing), the bound variables, and the components used. The design context is a reference to adapt to this project's components and theme, never code to paste. Compare the frame with `spec/plans/ui-ux-design.md`; a difference (the page was edited after approval) is reported per DR-6 in the plan, and the frame is followed unless a recorded reconciliation says otherwise. No Figma provider in this session → the reference cannot be read, and the Figma page is its only copy. HALT before the plan with: `This story's design is in Figma, and Figma is not connected in this session.`, followed by the How to connect Figma to Claude Code steps from `extensions/design/ui-ux/ui-ux-mockups.md` Section F0 (steps 1 to 7), and then `Once connected, type dev-implement again.` This is the one stop this step can make: it is a missing precondition, not a question, and nothing has been written yet. Log it. For a `Figma design (exact match)` row, also read the file's variables (`get_variable_defs`) and its Code Connect map (`get_code_connect_map`), and follow `common/design-reference-grounding.md` DR-9 and Step 1.7 below instead of the DR-8 bullets that follow.
- [ ] **On any remaining difference, apply DR-8 precedence — do NOT blanket-prefer the reference:**
   - **Reconciled** (the artifact recorded a decision on this point) → follow the artifact; note in one line that the reference differs here by prior decision. Never reintroduce something a design stage deliberately excluded.
   - **Unreconciled** (no artifact ever addressed this point — the AC is simply generic or silent) → follow the reference, state plainly in the plan what the AC said versus what the design shows, amend the AC / `requirements.md` / the tracker item per `common/requirements-traceability.md`, and record the reconciliation.
   - Either way: do NOT stop, do NOT ask an A/B question — it is stated in the announced plan like everything else in it.
- [ ] A capability the prototype shows that is outside this story's ACs → check the reconciliations table first: if it is already recorded as excluded, honour that silently. If it is new, note in the plan that you saw it and excluded it as out of scope, and record the reconciliation so no later story re-adds it. Never silently build it, never silently drop it, never ask about it.
- [ ] Any reference still `Read? Pending` — read it now (DR-2/DR-3/DR-4) and carry on.
- [ ] Log in `runtime-artifacts/audit.md` which references were re-opened, for which components, what was extracted, and any deviation reported.

---

## Step 1.6: Apply the UI/UX design standards

**Load `common/ui-ux-design-standards.md`** and read the Design system section of
`spec/plans/ui-ux-design.md`, which holds the agreed answers and token values. Then, for the frontend
code this unit writes:

- [ ] **Tokens become real theme values.** Map the agreed tokens (Section 2) into the project's
      existing theme mechanism, such as CSS custom properties, the CSS framework config, or the
      component library theme. Components use those tokens, never hard-coded colour, size or spacing
      values. On brownfield, reuse the existing theme; add only the tokens the existing theme lacks.
      In the Figma modes, the token source is the Figma variable collection named under **Design
      system** in `ui-ux-design.md`: keep the variable names recognisable in the theme names (for
      example `brand/default` → `--brand-default`).
- [ ] **Accessibility** at the agreed level, WCAG 2.2 AA minimum (Section 3): semantic elements and
      landmarks, visible labels linked to inputs, errors linked with `aria-describedby`, keyboard
      operability, visible focus, accessible names for icon-only controls, target sizes,
      `role="status"` or `role="alert"` for messages, and `prefers-reduced-motion`.
- [ ] **Responsive behaviour** for every supported screen size (Section 4): the agreed breakpoints,
      reflow at 320px, relative units, and each component's small-screen rule.
- [ ] **UX patterns** as agreed (Section 5): validation, feedback, loading, empty and
      destructive-action behaviour.
- [ ] Before the Frontend Components Summary, run the Section 7 checklist against the components this
      unit changed (the items that apply to running code, not to the mockup files) and fix any gap.

The plan states, under the Frontend Components Generation step:

```
UI/UX design standards: applied — level <WCAG 2.2 AA | AAA>, sizes <desktop | desktop+tablet | all>, tokens mapped to <theme file>
```

The Frontend Components Summary records the checklist result. This step never relaxes an approved
mockup: where the mockup and the standards agree, both are followed. A mockup point that would breach
the Section 3 floor is fixed to meet the floor and noted in the plan. **Exception**: for a component
governed by a `Figma design (exact match)` row, Step 1.7 applies instead. The frame's values replace
the agreed tokens, breakpoints and patterns, and a visual accessibility gap is reported, not fixed
(DR-9).

---

## Step 1.7: Build exact-match Figma designs 100%

- [ ] **Values are taken from the frame, never approximated.** Colours, font family, size, weight,
      line height and letter spacing, spacing and padding, widths and heights, radii, borders and
      shadows come from the frame's design context. A value bound to a Figma variable becomes a theme
      token with a recognisable name (`brand/default` → `--brand-default`). An unbound value is used
      exactly, never rounded to the nearest spacing step. On brownfield, an existing theme token is
      reused only when its value is identical.
- [ ] **Components**: where the Code Connect map links a Figma component to a code component, use that
      code component. Otherwise reuse an existing project component only when it can render the frame
      exactly. If it cannot, build a new one rather than bending the design.
- [ ] **Text** is copied verbatim from the frame, including case and punctuation.
- [ ] **Icons and images** are the file's own assets, downloaded through the Figma provider
      (`download_assets`), never substitutes from an icon library. Fonts are the frame's families,
      loaded through the project's font mechanism.
- [ ] **Every state and size frame** governing the unit is built (hover, focus, disabled, error,
      empty, loading, and each drawn width). Anything the frames do not draw is listed in the plan as
      `not drawn in Figma`, per DR-9.
- [ ] **Fidelity check (blocking), after Frontend Components Generation and before the Frontend
      Components Summary.** Start the app locally. For every
      governing frame, do the following:
      1. Render the matching screen in a headless browser at the frame's width, in the frame's state, with
         the same content as the frame.
      2. Take a screenshot and compare it with the frame's screenshot from the Figma provider.
      3. For every element in the frame, compare its design-context values with the computed styles
         of the matching DOM element.
      A difference is any missing, extra or reordered element, any text that differs, any colour,
      font or shadow value that differs, or any size, spacing or radius that is more than 1px off.
      Font anti-aliasing differences are not counted. Fix each difference and check the frame again.
      This loop is capped at 3 attempts (Bounded Self-Healing). If differences remain after the
      third attempt, HALT with the Self-Heal Limit message (`common/self-heal-limit-guidance.md`),
      listing each remaining difference by frame and element. The screenshots are internal to the
      check and are never saved as files.
- [ ] Record the result in the Frontend Components Summary, one row per frame:
      `| Frame | Link | Elements checked | Differences found | Fixed | Remaining |`.
      Below the table, list every DR-9 accessibility gap and every `not drawn in Figma` item. Log the
      result in the unit's audit fragment.

The plan states, under the Frontend Components Generation step:

```
Figma exact match: applied — <n> frames from <file link>, fidelity check after generation
```
