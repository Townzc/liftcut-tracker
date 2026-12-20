import type { AiTrainingPlan } from "../ai-schemas";
import type { Equipment } from "../exercise-catalog";
import { reviewProblems, reviewSupportProblems, reviewSchema, type ReviewChange } from "../review-changes";
import type { ReviewSet } from "../review-prompt";

/**
 * Replay scoring for post-workout reviews (M2-5). A case's `expect` is fixed by the
 * synthetic generator before any model answer is seen: whether the sets show a pattern
 * that warrants a change, and in which direction.
 */
export type ReviewCase = { id: string; kind: string; plan: AiTrainingPlan; sets: ReviewSet[]; equipment: Equipment[];
  expect: { change: false } | { change: true; exercise: string; direction: "up" | "down" } };
export type ReviewScore = {
  cases: number; answered: number; typeValid: number;
  /** Cited set ids that exist and belong to the cited exercise, over all citations in schema-valid answers; null when nothing was cited. */
  evidenceReal: number | null;
  /** Candidate answers passing both structural checks and the live evidence check. */
  shown: number;
  blockedForEvidence: number;
  /** End-to-end errors. Evidence filtering can hide both a wrong and a correct change. */
  incorrectChangesShown: number;
  missedAfterChecks: number;
  /** Model errors are counted before evidence filtering so a refusal cannot hide them. */
  unwarrantedChanges: number;
  /** Each metric counts cases once, so one case can be both missed and unwarranted. */
  wrongExercise: number;
  /** A structural change cannot satisfy a directional sets/RPE label. */
  wrongChangeType: number;
  /** No directional change was proposed for the warranted exercise. */
  missedChanges: number;
  /** A proposed sets/RPE change on the warranted case that goes the other way. */
  wrongDirection: number;
  problems: Record<string, number>;
};

const direction = (c: ReviewChange) => c.type === "adjust_sets" || c.type === "adjust_rpe" ? (c.delta > 0 ? "up" : "down") : null;

export function scoreReviews(cases: readonly ReviewCase[], answers: ReadonlyMap<string, unknown>): ReviewScore {
  const score: ReviewScore = { cases: cases.length, answered: 0, typeValid: 0, evidenceReal: null, shown: 0, blockedForEvidence: 0, incorrectChangesShown: 0, missedAfterChecks: 0, unwarrantedChanges: 0, missedChanges: 0, wrongExercise: 0, wrongChangeType: 0, wrongDirection: 0, problems: {} };
  let cited = 0, real = 0;
  for (const c of cases) {
    if (answers.has(c.id)) score.answered++;
    const parsed = reviewSchema.safeParse(answers.get(c.id));
    if (!parsed.success) { if (c.expect.change) { score.missedChanges++; score.missedAfterChecks++; } continue; }
    score.typeValid++;
    const sets = new Map(c.sets.map(s => [s.id, s.exercise])), review = parsed.data;
    for (const x of review.outcome === "nochange" ? [{ exercise: null, evidence: review.evidence }] : review.changes)
      for (const id of x.evidence) { cited++; if (sets.has(id) && (x.exercise === null || sets.get(id) === x.exercise)) real++; }
    const problems = reviewProblems(c.plan, review, { sets, equipment: c.equipment });
    for (const p of problems) { const kind = p.split(":")[0]; score.problems[kind] = (score.problems[kind] ?? 0) + 1; }
    if (problems.length) { if (c.expect.change) { score.missedChanges++; score.missedAfterChecks++; } continue; }
    // Synthetic cases have one session per date, newest first. Production uses exact session IDs.
    const current = new Set(c.sets.filter(row => row.date === c.sets[0]?.date).map(row => row.id));
    const blocked = reviewSupportProblems(c.plan, review, c.sets, current).length > 0;
    if (blocked) score.blockedForEvidence++;
    else score.shown++;
    const changes = review.outcome === "changes" ? review.changes : [];
    if (!c.expect.change) {
      if (changes.length) {
        score.unwarrantedChanges++;
        if (!blocked) score.incorrectChangesShown++;
      }
      continue;
    }
    const {exercise, direction: expected} = c.expect;
    const targeted = changes.filter(x => x.exercise === exercise);
    if (targeted.length !== changes.length) {
      score.wrongExercise++;
      score.unwarrantedChanges++;
    }
    if (targeted.some(x => direction(x) === null)) score.wrongChangeType++;
    const adjustments = targeted.map(direction).filter(d => d !== null);
    if (!adjustments.length) score.missedChanges++;
    const opposite = adjustments.some(d => d !== expected);
    if (opposite) score.wrongDirection++;
    if (blocked || !adjustments.includes(expected)) score.missedAfterChecks++;
    if (!blocked && (opposite || targeted.length !== changes.length || targeted.length !== adjustments.length)) score.incorrectChangesShown++;
  }
  score.evidenceReal = cited ? Math.round(real / cited * 1000) / 1000 : null;
  return score;
}
