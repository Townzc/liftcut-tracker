import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreReviews, type ReviewCase } from "@liftcut/core/eval/review-eval";
import { buildCases, KINDS, PER_KIND } from "../research/m2-review/src/cases";

const cases = buildCases();
const easy = cases.find(c => c.kind === "all-easy")!, steady = cases.find(c => c.kind === "steady")!;
const cite = (c: ReviewCase, exercise: string) => c.sets.filter(s => s.exercise === exercise).slice(0, 3).map(s => s.id);
const change = (c: ReviewCase, delta: 1 | -1, evidence = cite(c, c.plan.weeks[0].days[0].exercises[0].name)) =>
  ({ outcome: "changes", changes: [{ type: "adjust_sets", exercise: c.plan.weeks[0].days[0].exercises[0].name, delta, why: "x", evidence }] });

test("the synthetic cases are deterministic, labelled by kind and keep unknown values null", () => {
  assert.deepEqual(buildCases(), cases);
  assert.equal(cases.length, KINDS.length * PER_KIND);
  assert.deepEqual(cases.filter(c => c.expect.change).map(c => c.kind), [...Array(PER_KIND).fill("all-easy"), ...Array(PER_KIND).fill("repeated-misses")]);
  assert.ok(cases.filter(c => c.kind === "unknown-rpe").every(c => c.sets.every(s => s.rpe === null)));
  assert.ok(cases.every(c => c.sets.every(s => s.exercise !== "俯卧撑" || s.weightKg === null)));
  assert.ok(cases.filter(c => c.kind === "first-session").every(c => new Set(c.sets.map(s => s.date)).size === 1));
});

test("the replay score separates unwarranted, missed and wrong-direction changes from invented evidence", () => {
  const score = (answers: [ReviewCase, unknown][]) => scoreReviews([easy, steady], new Map(answers.map(([c, a]) => [c.id, a])));
  assert.deepEqual(score([[easy, change(easy, 1)], [steady, { outcome: "nochange", why: "稳定", evidence: [steady.sets[0].id] }]]),
    { cases: 2, answered: 2, typeValid: 2, evidenceReal: 1, shown: 2, blockedForEvidence: 0, incorrectChangesShown: 0, missedAfterChecks: 0, unwarrantedChanges: 0, missedChanges: 0, wrongExercise: 0, wrongChangeType: 0, wrongDirection: 0, problems: {} });
  const bad = score([[easy, change(easy, -1)], [steady, change(steady, 1)]]);
  assert.deepEqual([bad.unwarrantedChanges, bad.wrongDirection, bad.missedChanges], [1, 1, 0]);
  assert.deepEqual([bad.shown, bad.blockedForEvidence, bad.incorrectChangesShown, bad.missedAfterChecks], [0, 2, 0, 1]);
  const invented = score([[easy, change(easy, 1, ["not-a-set"])], [steady, "not json"]]);
  assert.deepEqual([invented.typeValid, invented.evidenceReal, invented.shown, invented.missedChanges, invented.problems], [1, 0, 0, 1, { evidence_missing: 1 }]);
  assert.deepEqual([score([]).answered, score([]).missedChanges], [0, 1]); // A missing answer is a miss, never a pass.
});

test("a real citation on a different lift never earns credit for the requested change", () => {
  const targets = cases.filter(c => c.expect.change);
  const answers = targets.map(c => {
    if (!c.expect.change) throw Error("missing target");
    const exercise = c.plan.weeks[0].days[0].exercises[1].name;
    assert.notEqual(exercise, c.expect.exercise);
    const wrong = { type:"adjust_sets", exercise, delta:c.expect.direction === "up" ? 1 : -1,
      why:"different exercise", evidence:cite(c, exercise) };
    return [c.id, {outcome:"changes",changes:[wrong]}] as const;
  });
  const scored = scoreReviews(targets,new Map(answers));
  assert.equal(scored.evidenceReal,1);
  assert.equal(scored.wrongExercise,16);
  assert.equal(scored.blockedForEvidence,16);
  assert.equal(scored.incorrectChangesShown,0);
  assert.equal(scored.missedAfterChecks,16);
  assert.equal(scored.missedChanges,16);
  assert.equal(scored.unwarrantedChanges,16);
  const mixed = {outcome:"changes",changes:[...change(easy,1).changes,...answers[0][1].changes]};
  const extra = scoreReviews([easy],new Map([[easy.id,mixed]]));
  assert.deepEqual([extra.wrongExercise,extra.missedChanges,extra.unwarrantedChanges],[1,0,1]);
  const {exercise,evidence} = change(easy,1).changes[0];
  const score = scoreReviews([easy],new Map([[easy.id,{outcome:"changes",changes:[
    {type:"switch_rule",to:easy.plan.weeks[0].days[0].exercises[0].rep_range.includes("-")?"linear":"double",why:"x",exercise,evidence},
  ]}]]));
  assert.equal(score.missedChanges,1);
  assert.equal(score.wrongChangeType,1);
});

test("the evidence filter still permits all warranted directions and rejects steady, incomplete or one-off signals", () => {
  const good = new Map(cases.map(c => [c.id, c.expect.change ? change(c, c.expect.direction === "up" ? 1 : -1)
    : {outcome:"nochange",why:"insufficient evidence",evidence:[]}]));
  const supported = scoreReviews(cases,good);
  assert.deepEqual([supported.shown, supported.missedAfterChecks, supported.incorrectChangesShown], [48,0,0]);
  for (const delta of [1,-1] as const) {
    const blanket = scoreReviews(cases,new Map(cases.map(c => [c.id,change(c,delta)])));
    assert.deepEqual([blanket.unwarrantedChanges, blanket.wrongDirection], [32,8]);
    assert.deepEqual([blanket.shown, blanket.blockedForEvidence, blanket.incorrectChangesShown, blanket.missedAfterChecks], [8,40,0,8]);
  }
});
