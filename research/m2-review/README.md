# M2-5 post-workout review replay

Scores post-workout review answers (M2-3) offline, so CI can check review quality
without calling a paid model. Plan: [M2 split](../../docs/product/M2_SPLIT.md), M2-5.

- `src/cases.ts`: 48 synthetic cases, 8 of each kind. Each case has a three-exercise plan
  and the sets of the finished workout plus up to two earlier ones. The label comes from
  the kind alone and was written before any model answer existed (see the comment in the file).
  A change is warranted only for `all-easy` (direction up) and `repeated-misses` (direction down).
  `steady`, `one-bad-day`, `first-session` and `unknown-rpe` (every RPE null) warrant `nochange`.
  The data is synthetic; no real health records.
- `scripts/record.ts --name <name>`: one paid call per case. It uses the live prompt
  (`@liftcut/core/review-prompt`) and writes `recordings/<name>.jsonl`, keyed to the
  cases' hash.
- `scripts/evaluate.ts` (`npm run m2:review`): replays every recording and two fixed
  bounds, and writes `results/summary.json`. CI runs it with `--check`, so a changed
  generator, scorer or recording fails until its new summary is committed.

## Metrics

[The scorer](../../packages/core/src/eval/review-eval.ts) separates proposal errors
from what a person could see or approve. Counts are per case and can overlap.

| Metric | Meaning |
| --- | --- |
| `typeValid` | Answers accepted by the closed schema. Set deltas are limited to ±1 and RPE deltas to ±0.5. |
| `evidenceReal` | Fraction of cited set IDs that exist and match the cited exercise across schema-valid answers. |
| `problems` | Structural, plan, range or citation failures before judging direction. |
| `unwarrantedChanges` | Structurally valid changes on a no-change case, or edits to an unintended exercise. |
| `wrongExercise` | A warranted case includes an edit to a different exercise, even alongside a correct edit. |
| `wrongChangeType` | A structural edit to the intended exercise on a case requiring a directional change. |
| `missedChanges` | No structurally valid directional adjustment for the intended exercise. |
| `wrongDirection` | A proposed sets or RPE adjustment for that exercise goes the wrong way. |
| `blockedForEvidence` | The [runtime evidence checks](../../packages/core/src/review-changes.ts) reject a structurally valid answer. |
| `shown` | Answers passing both stages, including valid no-change answers. |
| `incorrectChangesShown` | A wrong, extra or unwarranted edit passes both stages. |
| `missedAfterChecks` | No correct directional change for the intended exercise survives both stages. |

## Current results

The [48-case replay](results/summary.json) contains two deterministic baselines.
The always-no-change baseline misses all 16 warranted cases. Always adding a set
produces 32 unwarranted changes and eight wrong directions. The evidence checks
block 40 answers. Eight changes pass, zero incorrect edits reach the user, and
eight useful changes are still missing.

The [wrong-target regression](../../tests/review-eval.test.ts) gives the correct
direction and a real set ID for the wrong exercise in every warranted case.
All 16 are flagged and blocked even though the citation metric alone is perfect.

These labels describe synthetic patterns. Each date represents one session here.
Production identifies the reviewed session by ID and checks its prescription.
The labels accept either a sets or an RPE change of the permitted size. Equipment
is empty, so replacement quality is unmeasured. No paid model answers were
recorded for this replay. A separate model evaluation requires explicit budget
approval, a fixed version and a recorded sample.
