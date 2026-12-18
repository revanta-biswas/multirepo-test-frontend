# Execution Plan - EPIC-1 (frontend slice): Robust invoice validation and error display

## Detailed Analysis Summary

### Transformation Scope (Brownfield Only)
- **Transformation Type**: Single component change (the browser form script `public/app.js`, plus one message element in `public/index.html`).
- **Primary Changes**: replace the unconditional `res.json()` print with outcome handling for `201`, `400`, network failure, unreadable reply and any other status; put the message-building in a small pure function that `node --test` can run without a browser.
- **Related Components**: none. `src/serve.js` (static server) is not touched; the backend repo changes in its own epic cycle (story 1.1).

### Change Impact Assessment
- **User-facing changes**: Yes - the clerk sees a plain-words message for every outcome instead of raw JSON or nothing.
- **Structural changes**: No.
- **Data model changes**: No.
- **API changes**: No change to the request. The page starts to depend on the `400 {"error": "<message>"}` contract owned by backend story 1.1 (see `spec/plans/cross-repo-context.md`, Contracts).
- **NFR impact**: No. Security Baseline still applies: the message is written with `textContent`, never `innerHTML`, so a server-supplied `error` cannot inject markup.

### Component Relationships (Brownfield Only)
- **Primary Component**: `public/app.js` (browser script)
- **Supporting Components**: `public/index.html` (adds a `<p id="msg">`)
- **Dependent Components**: none
- **External Component**: backend `POST /invoices` (read-only interface for this repo)

| Component | Change Type | Reason | Priority |
|-----------|-------------|--------|----------|
| `public/app.js` | Major | outcome handling | Critical |
| `public/index.html` | Minor | message element | Important |
| `src/serve.js` | none | static serving unchanged | - |

### Risk Assessment
- **Risk Level**: Low
- **Rollback Complexity**: Easy
- **Testing Complexity**: Simple (one pure function, first `node --test` file in the repo)

## Module Update Strategy
- **Update Approach**: Parallel. All three stories have `requires: []`.
- **Shared file**: all three stories edit `public/app.js` (`shared_files` in `dependency-graph.yml`). The second and third story to merge pull the Base Branch first (`dev-implement` Section D Step 2.2) and keep both changes.
- **Cross-repo**: story 2.1 is built against the agreed `400` interface (`interface`, not `wait`). One manual end-to-end check after backend 1.1 merges.

## Workflow Visualization

```mermaid
flowchart TD
    Start(["User Request"])

    subgraph PLANNING["PLANNING PHASE"]
        WD["Workspace Detection<br/><b>COMPLETED</b>"]
        RE["Reverse Engineering<br/><b>COMPLETED</b>"]
        RA["Requirements Analysis<br/><b>COMPLETED</b>"]
        US["User Stories<br/><b>COMPLETED</b>"]
        DG["Dependency Graph<br/><b>COMPLETED</b>"]
        WP["Workflow Planning<br/><b>COMPLETED</b>"]
        AD["Application Design<br/><b>SKIP</b>"]
    end

    subgraph IMPLEMENTATION["IMPLEMENTATION PHASE"]
        FD["Functional Design<br/><b>SKIP</b>"]
        NFRA["NFR Requirements<br/><b>SKIP</b>"]
        NFRD["NFR Design<br/><b>SKIP</b>"]
        ID["Infrastructure Design<br/><b>SKIP</b>"]
        SPECS["Behaviour Specs and Test Plans<br/>(every work unit, before code)<br/><b>ALWAYS</b>"]
        CG["Code Generation<br/>(per story, dev-implement)<br/><b>EXECUTE</b>"]
    end

    subgraph veTRACK["Verification Engineer TRACK - parallel"]
        BT["Test Plan execution per story<br/><b>manual</b>"]
        QS["Sign-off<br/><b>ve-list-work</b>"]
    end

    Start --> WD
    WD --> RE
    RE --> RA
    RA --> US
    US --> DG
    DG --> WP
    WP --> SPECS
    SPECS --> CG
    SPECS -.->|plans already approved| BT
    BT --> QS
    CG --> QS
    QS --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RE fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style US fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style DG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style AD fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style FD fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style ID fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style SPECS fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style CG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style QS fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style PLANNING fill:#BBDEFB,stroke:#1565C0,stroke-width:2px
    style IMPLEMENTATION fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px

    linkStyle default stroke:#333,stroke-width:2px
```

## Phases to Execute

### PLANNING PHASE
- [x] Workspace Detection (COMPLETED)
- [x] Reverse Engineering (COMPLETED - before this epic)
- [x] Requirements Analysis (COMPLETED)
- [x] User Stories (COMPLETED)
- [x] Dependency Graph (COMPLETED)
- [x] Workflow Planning (COMPLETED)
- [ ] Application Design - SKIP
  - **Rationale**: no new components or services; the change stays inside `public/app.js`. The one new function (message-building) is fully specified by the acceptance criteria of stories 2.1 to 2.3.

### IMPLEMENTATION PHASE
- [ ] Functional Design - SKIP
  - **Rationale**: no new data model; the outcome-to-message rules are written as acceptance criteria and covered by the behaviour specs.
- [ ] NFR Requirements - SKIP
  - **Rationale**: no performance, scalability or stack decision. The Security Baseline (always enforced) covers the one security point: render `error` as text, not markup.
- [ ] NFR Design - SKIP
  - **Rationale**: NFR Requirements skipped.
- [ ] Infrastructure Design - SKIP
  - **Rationale**: no infrastructure change; the static server and `API_URL` config are unchanged.
- [ ] Behaviour Specs and Test Plans - EXECUTE (ALWAYS, at the STOP CHECKPOINT, ONE approval)
  - **Rationale**: every work unit's `.feature` contract and manual test plan are written and approved before any code is generated (`implementation/specs-and-test-plans.md`).
- [ ] Code Generation - EXECUTE (ALWAYS, per story through `dev-implement`)
  - **Rationale**: three independent stories (2.1, 2.2, 2.3).

### Verification Engineer TRACK (parallel - ve-initiated, NOT planned or executed by this workflow)
- Test Plan - authored for every work unit at the STOP CHECKPOINT; the Verification Engineer executes it once the story PR merges.
- Verification Engineer Sign-off - run with `ve-list-work` once story PRs merge.

## Package Change Sequence (Brownfield Only)
Single module. No sequence needed. Cross-repo order (recommended in `cross-repo-context.md`): backend 1.1 merges first, then frontend 2.1, then one manual end-to-end check.

## Estimated Timeline
- **Total Phases**: 3 remaining before code (Behaviour Specs and Test Plans, STOP, then per-story Code Generation)
- **Estimated Duration**: small - three short stories, each one `dev-implement` session

## Success Criteria
- **Primary Goal**: the page explains every outcome of `POST /invoices` in plain words.
- **Key Deliverables**: `public/app.js` outcome handling, `public/index.html` message element, first `node --test` file for the pure function, behaviour specs and test plans for 2.1, 2.2, 2.3.
- **Quality Gates**: unit tests with coverage at or above `unitTestCoverageMin`, B1/B2/B3 behaviour gates, static eval D1-D7, J1/J2 judge gates, code review with security review, Security Baseline.
