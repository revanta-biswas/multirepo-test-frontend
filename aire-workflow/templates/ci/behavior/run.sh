#!/usr/bin/env bash
# behavior/run.sh — the SINGLE entry point for the Gherkin tiers. The developer, AIRE's local gate and
# CI all call `./tests/.evals/behavior/run.sh <tier>` so tier membership can never drift (Section 4.1b).
#
#   b1  this work unit's feature file only
#   b2  every OTHER ACTIVE feature file under spec/behavior/
#   b3  the whole ACTIVE cycle plus spec/behavior.feature (cross-story journeys) — last unit / base-branch PR
#
# NO STUBS. A tier that cannot resolve any feature files exits NON-ZERO with the reason — it never
#    prints "ok" and exits 0 (Section 5.0). Tier membership is read from the spec/ layout here, never
#    duplicated in YAML.
#
# THE ACTIVATION RULE (behavior-spec.md Section 6.0). EVERY work unit's .feature file is authored at
#    the STOP CHECKPOINT, before ANY code is generated (CLAUDE.md Step 1.7). So spec/behavior/ is fully
#    populated from the start, including units nobody has begun. Running those would fail the gate for
#    work never claimed to be done — a false negative, not a regression. Started is not enough either:
#    a story branch is cut from the Base Branch, so another unit's code is on THIS branch only once its
#    PR has merged and that merge is in HEAD. A unit with an open PR, or one a teammate is still
#    building, has its contract in spec/behavior/ but no code or step definitions here.
#    A unit is ACTIVE when:
#      - it is the unit under test (AIRE_STORY_KEY) — always; B1 is exempt and B3 must include it; or
#      - its row in the RESOLVED Story Tracker has moved past "Ready for Development" AND its code is on
#        this branch: its CI manifest fragment tests/.evals/ci-manifest.d/<unit>.json is in the working
#        tree (it rides the story PR, so it reaches the Base Branch only on merge), or the invoking
#        workflow named it in AIRE_MERGED_UNITS (live-resolved: PR merged AND merge commit in HEAD).
#    The resolved Story Tracker is ONLY the "## Story Tracker" section of runtime-artifacts/aire-state.md
#    plus the "## Story Tracker Row" section of every runtime-artifacts/stories/*/state.md fragment
#    (parallel-work-state.md Section 4), matched on the Story or Tracker ID column. Other tables in those
#    files (the dependency graph's edges, PR feedback rounds, ...) also carry story keys and never count.
#    A unit with no row anywhere, or no state file at all, counts as ACTIVE (conservative, legacy).
#    B2/B3 run only ACTIVE files and PRINT the excluded ones with the reason.
#
# exit 3 = N/A, in exactly these cases:
#    - spec/behavior/ contains ZERO feature files of ANY kind (no cycle in flight, or no docs worktree:
#      the feature files live on the epic branch, so the Base Branch and CI find none); or
#    - NO file is ACTIVE — the epic-level pre-handoff smoke test runs before any unit is started
#      (ci-pipeline-generation.md Section 4.0.6's documented "does NOT validate" scope), so every tier
#      is N/A there rather than a false ERROR; or
#    - the run's key is not a work unit at all (ci-*, ve-*) — all tiers N/A.
#    A tier that finds none of ITS OWN files while OTHER ACTIVE feature files exist is still a real
#    contract violation and stays exit 2 (ERROR).
set -uo pipefail

TIER="${1:-}"
# Document root (common/branching-strategy.md Section 4): ".aire-docs" in a story run, "." otherwise.
# spec/ and runtime-artifacts/ are read under it; step definitions and code stay in the working tree.
DOCS_PREFIX=""
case "${AIRE_DOCS_DIR:-.}" in .|./|"") ;; *) DOCS_PREFIX="${AIRE_DOCS_DIR%/}/" ;; esac
BEHAVIOR_DIR="${DOCS_PREFIX}spec/behavior"
CROSS_STORY="${DOCS_PREFIX}spec/behavior.feature"

[ -n "$TIER" ] || { echo "run.sh: no tier supplied (b1|b2|b3)" >&2; exit 2; }
# A story run that forgot AIRE_DOCS_DIR (e.g. no -e into Podman) would find no feature file and report a
# false N/A. Refuse it: unset is only legitimate where no docs worktree exists.
if [ -z "${AIRE_DOCS_DIR+x}" ] && [ -d .aire-docs/spec/behavior ]; then
  echo "run.sh: ERROR — .aire-docs/ is present but AIRE_DOCS_DIR is not set; set AIRE_DOCS_DIR=.aire-docs (and pass it into the container with -e)" >&2
  exit 2
fi

# THIS FILE IS COPIED BYTE-FOR-BYTE. The ONLY region a generated repo may fill is between the
#    STACK-RESOLVED BEHAVIOUR RUNNER markers below. Editing anything else here is template drift
#    (ci-pipeline-generation.md Section 1): the fix lives in ONE repo, the next regeneration deletes
#    it, and every other project keeps the bug. A behaviour change belongs in templates/ci/behavior/run.sh.
#
# Environment:
#   AIRE_STORY_KEY  (optional but STRONGLY preferred for b1) — this work unit's key, e.g. "story-1.10",
#                   resolving to spec/behavior/story-1.10.feature. Set by the invoking implement
#                   workflow and by the CI behaviour step. Without it, b1 accepts a single feature file
#                   and ERRORS when several exist rather than guessing which unit is under test.
#   AIRE_DOCS_DIR   (optional, default ".") — where the document roots are checked out: ".aire-docs" in
#                   a story run (common/branching-strategy.md Section 4). spec/behavior/,
#                   spec/behavior.feature and runtime-artifacts/ are read under it. Inside Podman pass
#                   it with -e; .aire-docs/ sits inside the mounted repo, so the relative path holds.
#   AIRE_MERGED_UNITS (optional) — space- or comma-separated work-unit keys ("story-1.2 story-1.4", or
#                   "1.2,1.4") whose code is proven on this branch: PR merged AND its merge commit an
#                   ancestor of HEAD, resolved live by the invoking workflow (behavior-spec.md Section
#                   6.0). A fact handed in, not a rule: membership is still decided only here. Without
#                   it, a started unit with no manifest fragment in the working tree is excluded and
#                   named — never run against code that is not on this branch.
#
# The generator resolves the concrete runner invocation for this stack (cucumber-js / pytest-bdd /
# mvn verify / godog / reqnroll) between the markers below (Section 3). It MUST fail the process on a
# scenario failure and MUST NOT be replaced by an `echo ok`.
run_features() { # $@ = feature files
  [ "$#" -gt 0 ] || { echo "run.sh: tier ${TIER} resolved zero feature files" >&2; return 2; }
  # >>> STACK-RESOLVED BEHAVIOUR RUNNER START <<<
  echo "run.sh: no behaviour runner resolved for this stack — generation defect (ERROR, not a pass)" >&2
  return 2
  # >>> STACK-RESOLVED BEHAVIOUR RUNNER END <<<
}

no_stories_yet() { # true iff the behaviour dir has literally zero *.feature files (not just zero for this tier)
  [ -z "$(ls -1 "${BEHAVIOR_DIR}"/*.feature 2>/dev/null || true)" ]
}

# --- ACTIVATION RULE (behavior-spec.md Section 6.0) ------------------------------------------------
# Every work unit's contract is authored at the STOP CHECKPOINT, before any code exists, so
# spec/behavior/ holds files for units nobody has started, and for units started but not yet merged into
# this branch. Both are EXCLUDED from b2/b3 (and reported), because failing them would penalise code
# that is not on this branch.
STATE_FILE="${DOCS_PREFIX}runtime-artifacts/aire-state.md"
# The fragments ride the story branch (code side), so they are read from the working tree, never DOCS_PREFIX.
MANIFEST_DIR="tests/.evals/ci-manifest.d"
ACTIVE=()
EXCLUDED=()
NOT_STARTED=()
NOT_ON_BRANCH=()
INACTIVE_REASON=""

not_a_work_unit() { # true iff the supplied key belongs to an infrastructure run, not a work unit
  case "${1:-}" in ci-*|ve-*) return 0 ;; *) return 1 ;; esac
}

unit_key_of() { # spec/behavior/story-1.10.feature -> 1.10 ; bug-PROJ-123.feature -> PROJ-123
  local base
  base="$(basename "$1" .feature)"
  base="${base#story-}"
  base="${base#bug-}"
  base="${base#enhancement-}"
  base="${base#enh-}"
  printf '%s' "$base"
}

is_unit_under_test() { # $1 = feature file path. True iff it is the AIRE_STORY_KEY unit.
  [ -n "${AIRE_STORY_KEY:-}" ] || return 1
  [ "${AIRE_STORY_KEY}" = "$(basename "$1" .feature)" ] || [ "${AIRE_STORY_KEY}" = "$(unit_key_of "$1")" ]
}

in_merged_units() { # $1 = feature basename, $2 = unit key. True iff AIRE_MERGED_UNITS names the unit.
  local t list="${AIRE_MERGED_UNITS:-}"
  for t in ${list//,/ }; do
    [ "$t" = "$1" ] || [ "$t" = "$2" ] && return 0
  done
  return 1
}

tracker_rows() { # $1 = unit key, $@ = state files. Prints the unit's Story Tracker rows, and nothing else.
  # Only rows under a "## Story Tracker" / "## Story Tracker Row" heading count, matched on the Story or
  # Tracker ID column (from the table's header row; the first column when no header names them). Every
  # other table in these files — the dependency graph's "Inferred edges", PR feedback rounds — also has
  # story keys in its cells; matching those marked every unit in the graph as started.
  local k="$1"; shift
  awk -v k="$k" '
    function norm(s) { gsub(/[[:space:]]+/, "", s); gsub(/\*/, "", s); gsub(/`/, "", s); return s }
    FNR == 1 { in_t = 0; hdr = 0 }
    /^##?[[:space:]]/ { in_t = ($0 ~ /^##?[[:space:]]+Story Tracker/); hdr = 0; next }
    in_t && /^[[:space:]]*\|/ {
      n = split($0, c, "|")
      if (!hdr) {
        si = 2; ti = 0
        for (i = 2; i <= n; i++) { h = norm(c[i]); if (h == "Story") si = i; else if (h == "TrackerID") ti = i }
        hdr = 1; next
      }
      if (norm(c[si]) ~ /^:?-+:?$/) next
      if (norm(c[si]) == k || (ti && norm(c[ti]) == k)) print $0
    }' "$@" 2>/dev/null || true
}

is_active() { # $1 = feature file path. Sets INACTIVE_REASON (not-started | not-on-branch) when it returns 1.
  local key base rows f
  local files=()
  INACTIVE_REASON=""
  is_unit_under_test "$1" && return 0         # the unit being built is active by definition
  [ -f "$STATE_FILE" ] && files+=("$STATE_FILE")
  for f in "${DOCS_PREFIX}"runtime-artifacts/stories/*/state.md; do [ -f "$f" ] && files+=("$f"); done
  [ "${#files[@]}" -gt 0 ] || return 0        # no state file anywhere -> everything active
  base="$(basename "$1" .feature)"
  key="$(unit_key_of "$1")"
  rows="$(tracker_rows "$key" "${files[@]}")"
  [ -n "$rows" ] || return 0                  # no row for this unit -> active (conservative)
  # Statuses only advance, so the unit has started as soon as ANY row (normally the fragment's) has moved on.
  if ! printf '%s\n' "$rows" | grep -qv "Ready for Development"; then
    INACTIVE_REASON="not-started"; return 1
  fi
  # Started. Its contract may run here only once its code is on this branch.
  [ -f "${MANIFEST_DIR}/${base}.json" ] && return 0
  in_merged_units "$base" "$key" && return 0
  INACTIVE_REASON="not-on-branch"; return 1
}

partition_active() { # $@ = feature files -> fills ACTIVE[] and EXCLUDED[], reports the exclusions
  ACTIVE=()
  EXCLUDED=()
  NOT_STARTED=()
  NOT_ON_BRANCH=()
  local f
  for f in "$@"; do
    if is_active "$f"; then
      ACTIVE+=("$f")
    else
      EXCLUDED+=("$f")
      if [ "$INACTIVE_REASON" = "not-on-branch" ]; then NOT_ON_BRANCH+=("$f"); else NOT_STARTED+=("$f"); fi
    fi
  done
  if [ "${#NOT_STARTED[@]}" -gt 0 ]; then
    echo "run.sh: ${TIER} excluding ${#NOT_STARTED[@]} not-yet-started work unit(s) per the activation rule (behavior-spec.md Section 6.0): ${NOT_STARTED[*]}" >&2
  fi
  if [ "${#NOT_ON_BRANCH[@]}" -gt 0 ]; then
    echo "run.sh: ${TIER} excluding ${#NOT_ON_BRANCH[@]} started work unit(s) whose code is not on this branch (PR not merged, or merged after this branch was cut; no manifest fragment here and not in AIRE_MERGED_UNITS='${AIRE_MERGED_UNITS:-}'): ${NOT_ON_BRANCH[*]}" >&2
  fi
}

case "$TIER" in
  b1)
    # B1 MUST RUN *THIS* WORK UNIT'S CONTRACT — never a neighbouring one.
    #    AIRE_STORY_KEY names it (e.g. "story-1.10" -> spec/behavior/story-1.10.feature). It is set by
    #    the invoking dev-implement / bug-fix-implement / enhancement-implement run, and by the CI
    #    behaviour step from the already-resolved EVAL_KEY.
    #    Without it this took `ls -1 story-*.feature | tail -n1` — the LEXICOGRAPHICALLY last file.
    #    That is wrong the moment an epic passes nine work units: "story-1.10" sorts BEFORE "story-1.9",
    #    so tail -n1 returns 1.9 and B1 runs an ALREADY-MERGED unit's contract instead of the one being
    #    built — and PASSES, having never tested this unit. A silent pass, and it gets likelier as the
    #    epic grows.
    #    So: use the key when given; accept a lone feature file when there is exactly one; and when
    #    several exist with no key, ERROR rather than guess.
    if [ -n "${AIRE_STORY_KEY:-}" ] && not_a_work_unit "${AIRE_STORY_KEY}"; then
      # An infrastructure run (the epic smoke test's scratch PR, a ve/** docs PR): no work unit is under
      # test, so no behaviour tier can mean anything here. N/A, never ERROR.
      echo "run.sh: b1 N/A — AIRE_STORY_KEY='${AIRE_STORY_KEY}' is not a work unit (infrastructure run)" >&2
      exit 3
    fi
    if [ -n "${AIRE_STORY_KEY:-}" ]; then
      unit_feature="${BEHAVIOR_DIR}/${AIRE_STORY_KEY}.feature"
      if [ ! -f "$unit_feature" ]; then
        # AIRE_STORY_KEY is ALWAYS set in CI (the workflow passes the resolved eval key), so this
        #    branch is the ONLY one CI ever takes — the no_stories_yet() N/A exception below MUST be
        #    reachable from here too, not just from the no-key fallback branch at line ~82, or every
        #    epic-level pre-handoff smoke test (zero feature files, by design) reports a false ERROR
        #    instead of the earned N/A. Observed in production (ci-pipeline-generation.md Section 4.0.6).
        if no_stories_yet; then
          echo "run.sh: b1 N/A — ${BEHAVIOR_DIR}/ has zero feature files (no cycle in flight)" >&2
          exit 3
        fi
        mapfile -t all_b1 < <(ls -1 "${BEHAVIOR_DIR}"/*.feature 2>/dev/null || true)
        partition_active "${all_b1[@]}"
        # N/A only when NOTHING has started; a started-but-unmerged unit means a cycle is in flight.
        if [ "${#ACTIVE[@]}" -eq 0 ] && [ "${#NOT_ON_BRANCH[@]}" -eq 0 ]; then
          # Every unit's contract exists but none has been started -- the epic-level pre-handoff smoke
          # test (ci-pipeline-generation.md Section 4.0.6). Earned N/A, not a false ERROR.
          echo "run.sh: b1 N/A — no work unit has been started yet (all ${#all_b1[@]} feature file(s) inactive per behavior-spec.md Section 6.0)" >&2
          exit 3
        fi
        echo "run.sh: b1 ERROR — AIRE_STORY_KEY='${AIRE_STORY_KEY}' but ${unit_feature} does not exist. B1 must run THIS unit's own contract; refusing to fall back to another unit's feature file." >&2
        exit 2
      fi
    else
      mapfile -t unit_candidates < <(ls -1 "${BEHAVIOR_DIR}"/story-*.feature 2>/dev/null || true)
      if [ "${#unit_candidates[@]}" -eq 1 ]; then
        unit_feature="${unit_candidates[0]}"
      elif [ "${#unit_candidates[@]}" -gt 1 ]; then
        echo "run.sh: b1 ERROR — ${#unit_candidates[@]} story feature files exist and AIRE_STORY_KEY is not set, so THIS unit's contract cannot be identified. Not guessed: the lexicographically last file is story-1.9 when story-1.10 is the unit under test, which passes B1 without testing it. Set AIRE_STORY_KEY=<work-unit-key> (e.g. story-1.10)." >&2
        exit 2
      else
        unit_feature=""
      fi
    fi
    if [ -z "$unit_feature" ]; then
      if no_stories_yet; then
        echo "run.sh: b1 N/A — ${BEHAVIOR_DIR}/ has zero feature files (no cycle in flight)" >&2
        exit 3
      fi
      mapfile -t all_b1 < <(ls -1 "${BEHAVIOR_DIR}"/*.feature 2>/dev/null || true)
      partition_active "${all_b1[@]}"
      if [ "${#ACTIVE[@]}" -eq 0 ] && [ "${#NOT_ON_BRANCH[@]}" -eq 0 ]; then
        echo "run.sh: b1 N/A — no work unit has been started yet (all ${#all_b1[@]} feature file(s) inactive per behavior-spec.md Section 6.0)" >&2
        exit 3
      fi
      echo "run.sh: b1 found no story feature file (other feature files exist — this story's own contract is missing)" >&2
      exit 2
    fi
    run_features "$unit_feature" ;;
  b2)
    if [ -n "${AIRE_STORY_KEY:-}" ] && not_a_work_unit "${AIRE_STORY_KEY}"; then
      echo "run.sh: b2 N/A — AIRE_STORY_KEY='${AIRE_STORY_KEY}' is not a work unit (infrastructure run)" >&2
      exit 3
    fi
    mapfile -t all_b2 < <(ls -1 "${BEHAVIOR_DIR}"/*.feature 2>/dev/null || true)
    if [ "${#all_b2[@]}" -eq 0 ]; then
      echo "run.sh: b2 N/A — ${BEHAVIOR_DIR}/ has zero feature files (no cycle in flight)" >&2
      exit 3
    fi
    # B2 is every OTHER active file: the unit under test is B1's, not B2's.
    others=()
    for f in "${all_b2[@]}"; do is_unit_under_test "$f" || others+=("$f"); done
    if [ "${#others[@]}" -eq 0 ]; then
      echo "run.sh: b2 N/A — no feature file other than this unit's own exists" >&2
      exit 3
    fi
    partition_active "${others[@]}"
    if [ "${#ACTIVE[@]}" -eq 0 ]; then
      echo "run.sh: b2 N/A — no other work unit's code is on this branch yet (${#NOT_STARTED[@]} not started, ${#NOT_ON_BRANCH[@]} started but not merged into this branch; behavior-spec.md Section 6.0)" >&2
      exit 3
    fi
    run_features "${ACTIVE[@]}" ;;
  b3)
    if [ -n "${AIRE_STORY_KEY:-}" ] && not_a_work_unit "${AIRE_STORY_KEY}"; then
      echo "run.sh: b3 N/A — AIRE_STORY_KEY='${AIRE_STORY_KEY}' is not a work unit (infrastructure run)" >&2
      exit 3
    fi
    mapfile -t all < <(ls -1 "${BEHAVIOR_DIR}"/*.feature 2>/dev/null || true)
    if [ "${#all[@]}" -eq 0 ]; then
      if [ -f "$CROSS_STORY" ]; then
        run_features "$CROSS_STORY"
        exit $?
      fi
      echo "run.sh: b3 N/A — ${BEHAVIOR_DIR}/ has zero feature files and no cross-story ${CROSS_STORY} exists" >&2
      exit 3
    fi
    partition_active "${all[@]}"
    if [ "${#ACTIVE[@]}" -eq 0 ]; then
      echo "run.sh: b3 N/A — no work unit is active (${#NOT_STARTED[@]} not started, ${#NOT_ON_BRANCH[@]} started but not merged into this branch; behavior-spec.md Section 6.0)" >&2
      exit 3
    fi
    if [ "${#NOT_ON_BRANCH[@]}" -gt 0 ]; then
      # B3 claims the whole cycle. A started unit whose code is not on this branch would be silently
      # missing from that claim, so refuse rather than report a partial B3 as the epic gate.
      echo "run.sh: b3 ERROR — ${#NOT_ON_BRANCH[@]} started unit(s) are not merged into this branch: ${NOT_ON_BRANCH[*]}. B3 runs only when every other unit's code is here: bring the Base Branch in (or wait for the open PRs), re-resolve AIRE_MERGED_UNITS, then re-run (behavior-spec.md Section 6.1)." >&2
      exit 2
    fi
    [ -f "$CROSS_STORY" ] && ACTIVE+=("$CROSS_STORY")
    run_features "${ACTIVE[@]}" ;;
  *)
    echo "run.sh: unknown tier '${TIER}' (expected b1|b2|b3)" >&2; exit 2 ;;
esac
