# 实验与决策日志

## 2026-12-20 · 训练后复盘的目标动作与证据校验

- 起因：只检查方向和引用是否存在，会把方向正确但改错动作的建议算成正确。保留原 48 个[合成案例](../../research/m2-review/src/cases.ts)及其标签，哈希 `1c1d6aa622b231b3`。
- 方法：[评分器](../../packages/core/src/eval/review-eval.ts)分别统计候选方案和[证据检查](../../packages/core/src/review-changes.ts)后的结果，限制组数与 RPE 的调整幅度。[回归测试](../../tests/review-eval.test.ts)将 16 个应调整样例的目标全部换成另一个有真实记录的动作。
- 观察：运行 `npm run m2:review -- --check` 和 `npm test`。16 个错动作都被识别并拦截。[固定基线结果](../../research/m2-review/results/summary.json)中，一律不改漏 16 个，一律加组有 32 个多改、8 个方向错，拦截 40 个，剩下 8 个正确加组和 8 个漏改。
- 局限：这里只验证合成标签与程序行为，每日一个训练场次，不衡量真实教练判断或替换动作质量。48 例没有录制模型回答。后续如获独立预算再固定模型版本采集，并按同样标准报告原始错误和用户最终看到的结果。
- 复盘问题：为什么引用真实率可以达到 100% 仍然改错动作？引用只证明该动作有记录，必须再检查本次场次、目标动作、方向以及所有相关组的实际表现。

## 2026-10-23 · M4 v8 completed: prompt compatibility recovers format, scope still fails

- **Design/actual**: fixed enum/contract training × inference; cached A, fresh B/C/D, D only eligible. One original-base 800-step training and 3,120 new HF predictions; unchanged 6,400 tuples, catalogs, loss and gates. No retry or candidate switch. [Frozen protocol](../../research/m4-parser/train/GPU_V8.md).
- **Observed**: challenge A/B/C/D = 185/166/0/216 of 240. D schema 100%, useful positives 115/120, strict missing-unit/scope/unknown reasons 11/0/15 of 15. Three checks fail: unsupported fields, strict focus reasons, legal vocabulary. Exit 3 is expected semantic rejection; F16/Q8 and agreement are unmeasured. [Complete results](../../research/m4-parser/results/run-20261023T025600Z-v8/README.md).
- **Factor interpretation**: inference effects B−A = −19 and D−C = +216; training effects C−A = −185 and D−B = +50. Interaction +235 is dominated by C's format collapse, not general performance gain. C has 1,031 parseable outputs without intent/nine invalid JSON; D uses the same weights successfully with the contract. Bind weights and inference text together. One seed/cached control/repeated development observation limit causal and generalization claims.
- **Residuals**: 24 D challenge failures are exactly 15 scope (12 all-set/three last-only), four missing-unit inputs treated as unweighted records (three also wrong rep roles), five dumbbell→barbell curl bindings. Four new losses versus A are binding errors; 35 gains give net +31. Dev 34 gains/34 losses and handwritten five/five leave totals unchanged. Four illegal reasons outside challenge remain. This is observed attribution, not proven optimization mechanism.
- **CPU follow-through**: new saved-output audit verifies original failure IDs before partitioning and distinguishes invalid JSON, missing discriminator, illegal reasons and scope assignments. Four regression/fault tests pass. Canonical 39-report replay uses the independently restored frozen evaluator; all B/C interim bytes and six metric objects reconcile. No model calls, repaired predictions or new training examples in diagnostics.
- **Engineering checks**: root 9 JS + 256 TS, lint (zero errors/two existing warnings) and production build pass; plot rendered/inspected after a clipped annotation was corrected. A temporary ESM one-liner could not import the CommonJS package; the matching CommonJS diagnostic succeeded, without model execution or source changes. Exact-head CI/deployment are separate release checks.
- **Safety/utility**: source-v1 unsafe acceptances remain zero and challenge useful coverage is 115/120, but dev/handwritten coverage is 50.53%/33.33%; source-only v2 already resolves all 120 actionable challenge cases. Guarding is not demonstrated incremental model value. HF 216 cannot be called a new Q8 peak over old 213; historical [213→180 audit](../../research/m4-parser/results/contract-v8-20261023/HISTORY.md) remains unchanged.
- **Recovery/power**: 137 files, two complete weights (1.23 GB), all four streams and 61 frozen sources restore and hash-check. Lossless payload 464.57 MB; twelve verified transport caches alone removed, primary assets retained. Slow source transfer used verified incremental recovery; bare Python setup failed before pinned-interpreter success. No experimental restart. OFF observed before clearing timer, final 04:02:26 UTC; original deadlines held, approx. ¥2.41 time proxy, not invoice.
- **Next trigger**: [post-result CPU design](../../research/m4-parser/results/run-20261023T025600Z-v8/NEXT.md) audits training-only scope/unit/bodyweight/identity coverage before selecting one training-side change with fixed v8 inference. Compatibility/token/mask checks, CPU export, bounded recovery and all exact-head CI precede any new GPU notice. No private 20 originals/derivatives; model gates precede candidate continuous, native and physical-device acceptance. Existing UI and write confirmations remain intact.
- **Learning checkpoint**: explain why a zero unsupported-field count can be a completely unusable model, why prompt substitution and retraining have different effects, why 216/240 still fails, and why a correct RPE number can be attached to an unsupported set range.

## 2026-10-23 · M4 v8: historical regression and separate prompt factors

- **Observation**: original archived failure IDs confirm v2 Q8 213/240 → v7 180/240 on identical challenge bytes: 53 regressions, 20 gains. Strict unit/scope reasons fall 11/12 → 3/0 of 15; this is not merely a reason-scoring change. V3 is the largest decline; v7's actual T comparison loses 17 and gains two, including 12 curl→bench regressions. [History, hashes and limits](../../research/m4-parser/results/contract-v8-20261023/HISTORY.md).
- **Interpretation**: template shortcuts, objective weighting and incomplete instructions are hypotheses, not established mechanisms. Valid output/quantization agreement concealed semantic failures; HF already fails. Dev changes at v3 and catalog differences between v6 T/S prohibit attributing all headline-score changes to a single factor.
- **Intervention**: fixed 2×2 enum/contract training × inference; cached A, fresh B/C/D, D only eligible. One original-base 800-step training; identical 6,400 tuples/catalogs/order and gates. The new schema/policy contract contains no examples, private originals, derivatives or failure rewrites. [Protocol](../../research/m4-parser/train/GPU_V8.md).
- **Actual CPU**: all token IDs/masks and inference prefixes audited; train/dev maxima 511/510, no truncation. Two optimizer steps on saved v1 weights produce finite changed adapters/merged export. First wording draft reached 521; redundant text was removed based only on token budget, before new inference. [Receipts](../../research/m4-parser/results/contract-v8-20261023/README.md).
- **Replay/recovery**: 36 score reports from cloned historical HF agree; old audits under changed prompts correctly reject. Actual two/four full historical weights restore independently under synthetic completed-state fixtures. 23 Python checks pass locally, one Linux dispatcher test awaits CI; three new TS checks and four window/three cleanup tests pass. An initial replay helper field lookup and Windows temporary-path normalization failed, were corrected and rerun; neither changed data or model outputs.
- **Boundaries**: HF semantic failure ends without quantization, with agreement null. Only a passing D gets F16/Q8 (maximum 5,200 fresh predictions). Completed backups require staged complete weights; 6 GiB live check avoids duplicate weight archives. Only independently verified old transfer caches qualify for exact-file cleanup; none was removed remotely during preparation.
- **Checks / next trigger**: root 9 JS + 252 TS, lint (zero errors/two existing warnings) and production build pass. Every final-head CI and complete/incremental source restoration precedes a fresh 3h-work/1h-backup opening notice. No v8 quality claim or native activation; candidate continuous and physical-device acceptance follow model gates. UI and approval/write paths stay unchanged.
- **Learning checkpoint**: explain why 213→180 is a real same-set regression, how A→B/C→D separate inference effects from A→C/B→D training effects, and why semantic rejection can be a complete experiment while quantization is explicitly unmeasured.

## 2026-10-23 · M4 v7: prompt alignment completed, candidate rejected

- **Question/design**: change only v6 T's training/dev system to the existing inference enumeration. Preserve the original base, 6,400 sentences/targets/catalogs/order, token-mean loss, 800 steps and every gate. One new S training, three new 1,040-item streams; H/T are hash-bound cached controls. [Protocol](../../research/m4-parser/train/GPU_V7.md).
- **Observed**: S challenge 180/240 versus T 195/240, two gains/17 losses; dev 636→644/740 and handwritten 48→50/60 improve. Useful challenge positives fall 111→97/120. Q8/HF and Q8/F16 agreement 97.40%/97.88% passes, but nine fixed gates fail. All three new streams truncate once on the same synthetic missing-unit item. No native activation.
- **Attribution**: 12 new losses copy curl as bench press with otherwise correct fields; two produce incomplete records instead of asking for reps, two corrupt weight/reps in RPE-positive records, one guesses `lb`. All 15 ambiguous-scope negatives apply RPE to every set; unit clarification is 3/15, with six unstated `lb` proposals. These failures already appear in HF. Six illegal reason outputs remain; source-v1 useful coverage is 80.83%, and source-only v2 handles all 120 actionable challenge cases. [Complete report, paired IDs and diagnostics](../../research/m4-parser/results/run-20261023T001500Z-v7/README.md).
- **Interpretation**: prompt consistency is insufficient under this recipe; it does not guarantee semantic correctness. Numerical fields, binding, strict reasons and useful coverage must stay separate. This is one seed on observed development sets with cached controls, not replicated causal evidence or independent acceptance. Quantization contributes some differences but is not the origin of the main failure.
- **CPU follow-through**: three new decision/tamper tests and root 9 JS + 249 TS pass; lint has zero errors/two old warnings, build passes. A real tokenizer audit reproduces aligned train/dev IDs and shows a hypothetical legacy full prompt would exceed 512 on 54 train/six dev rows. Its literal matches the actual TS export. No edited examples or model calls were generated; missing per-intent shapes remain a testable hypothesis, not proof.
- **Recovery/power**: 122 run files, four full weights and all five streams restored and hashed; 31 frozen reports match recomputation, six reference scores are separate offline diagnostics. The earlier complete HF analysis reconciles to final bytes. Platform OFF verified before timer cleanup; final evidence at 01:46:14 UTC, original deadlines unchanged, approx. ¥3.31 opening-to-OFF proxy, not invoice. All old assets retained.
- **Next trigger**: [CPU design draft](../../research/m4-parser/results/run-20261023T001500Z-v7/NEXT.md) separates training and inference contract factors, with semantic gating before optional quantization. New contract/token masks, bounded runner/recovery, source restoration and all exact-head CI still precede another GPU notice. Private 20 originals and every derivative remain excluded; candidate continuous/device acceptance follows model gates. Existing UI and confirmation paths stay intact.
- **Learning checkpoint**: explain why dev improvement can coexist with challenge regression, why correctly copied numbers on the wrong exercise are still wrong, why high quantization agreement can preserve unsafe semantics, and why unchanged data hashes cannot by themselves prove the cause of a model regression.

## 2026-10-22 · M4 v7: freeze one prompt-alignment comparison

- **Decision**: train S once from the pinned original base with v6 T's exact sentences, repaired labels, catalogs, order and token-mean objective. Only train/dev system text changes to the existing inference enumeration. Historical T/H are validated controls, not new predictions; S is selected before outcomes. [Protocol/runbook](../../research/m4-parser/train/GPU_V7.md).
- **Actual**: three Linux runner fault tests and one TS summary regression pass; all 53 source hashes match. Root 9 JS + 246 TS and lint (two existing warnings) pass. The cross-drive prototype build failed to resolve Next.js through dependency junctions; the actual production checkout builds successfully without changing application configuration.
- **Replay**: all 14 archived control/provenance files are verified before copying. Reassembly preserves the 1,040 inference bytes/token IDs; 27 historical score objects and binding categories match saved H/T. S is a T clone only in this CPU replay, with zero artificial gains/losses and no inference. [Receipts and limits](../../research/m4-parser/results/prompt-v7-20261022/README.md).
- **Interpretation**: prompt mismatch is a testable hypothesis, not an established failure cause. The summary distinguishes equal resolved actions from wrong available identities, keeps strict reasons and useful-positive gates, and does not alter old raw scores. Longer prompted dev loss cannot select the candidate or be compared directly with historical T's loss.
- **Limits / next trigger**: all exact-head CI and actual full/incremental source restoration precede a fresh 3h-work/1h-backup GPU notice. One new training and three streams (3,120 predictions), no retries/extra seed/selection change. Cached controls do not support timing claims. No private originals/derivatives, GPU activity, native activation or UI/confirmation changes; development, continuous and physical-device gates remain distinct.
- **Learning checkpoint**: explain the sole experimental variable, how a formatting pass can hide wrong action binding or blanket refusal, and why a source/score replay is neither a new model result nor independent acceptance.

## 2026-10-22 · M4 v7: recover the actual artifact size before another window

- **Decision**: v7 has one new candidate and cached controls, so its new backup contract requires four S weights and five complete streams; v6's eight-weight contract is untouched. Explicit new window/commit/deadline binding rejects older windows.
- **Actual**: eight Linux backup regressions pass, including corruption, partial/missing artifacts, traversal and real pack/restore. A separate full archive restores four historical v6 weights and five full historical streams; all 3,121,069,088 restored bytes match their hashes. The rehearsal creates no predictions or GPU activity. [Receipt](../../research/m4-parser/results/prompt-v7-20261022/artifact-restore.json).
- **Storage**: measured weights total 3,070,186,192 bytes. Full archive duplicate plus 1 GiB converter and 3 GiB miscellaneous reserve gives 10,435,339,680 bytes, rounded up to a 10 GiB live check for v7. Old 16 GiB v6 check stays fixed. Historical utilization cannot establish live capacity; choose an existing filesystem meeting the check or stop, retaining old assets.
- **Limit / next trigger**: the fixture's below-threshold state is historical, not a v7 result. Its source bundle is the data-preparation commit; final runner/source recovery and exact-head CI remain separate readiness conditions. Model/continuous/device gates and confirmations stay unchanged.
- **Learning checkpoint**: explain why token/CPU success, full-byte artifact recovery and a new model quality result are different evidence, and why cached controls reduce storage but do not justify a speed claim.

## 2026-10-22 · M4 v7: isolate prompt-contract alignment

- **Hypothesis**: v6 T trained without the legal-reason enumeration that inference supplies. Changing only that system text may improve action binding, missing-unit clarification and RPE scope; previous failures do not establish causality. [Design and official sources](../../research/m4-parser/train/DATA_V7.md).
- **Intervention**: 6,400 original T sentences/targets/catalogs/order stay byte-identical. S train/dev use the frozen enum; inference, gold, loss and training parameters stay fixed. No private originals or derivatives or examples from observed errors enter training. Dev loss under the changed prompt is not a directly comparable selection metric.
- **Actual**: two TS and three Python regressions pass; 9 JS + 245 TS, lint (two old warnings), build pass. All four train/dev token and mask sequences match the real trainer; longest aligned train/dev examples are 348/347 of 512 tokens. Saved tokenizer serialization reproduces T's original training/dev and all 1,040 reviewed inference token IDs. [CPU receipt](../../research/m4-parser/results/prompt-v7-20261022/cpu-smoke.json).
- **CPU smoke**: two optimizer steps on 12 training/six dev rows using saved v1 merged weights produce finite updated adapter and merged exports with cache enabled. This is workflow verification, not original-base GPU training or model quality. Initial invocation used the general Python without peft and stopped before model loading; rerun uses the existing pinned CPU environment without installation.
- **Limits / next trigger**: no GPU calls or model activation. Finish bounded runner, historical-control provenance, storage/recovery and all exact-head CI before a fresh opening notice. Quantization, useful-positive and strict-reason gates remain unchanged; private continuous and device acceptance follow model gates.
- **Learning checkpoint**: explain why matching prompt text/token IDs isolates a factor but does not guarantee accuracy, why cached controls cannot establish speed improvements, and why a development pass cannot replace independent continuous acceptance.

## 2026-10-22 · M4 v6: completed comparison, rejected candidate and restored attribution

- **Question/design**: after the shared 40 alias-label corrections, does training-derived catalog membership/order improve useful binding without losing clarification? Fixed T/S original-base token-mean runs use identical 6,400 sentence/label sequences; S alone is eligible. H is the cached historical v4 control. [Frozen protocol](../../research/m4-parser/train/GPU_V6.md).
- **Actual execution**: both 800-step trainings and four 1,040-input streams finished, no retries/extra seed/candidate switch. T/S train seconds 349.4/349.6; HF uses RTX 4090, GGUF uses four server CPU threads. The fixed driver exited 3 for quality rejection, not execution failure.
- **Observed**: H/T/S challenge 206/195/204 of 240; S dev 609/740 versus T 636/740; useful challenge positives 108/120 versus 111/120. S misses six unchanged development gates, including schema, zero unsupported fields, focus reasons/utility and reason vocabulary. Strict unit/scope/unknown reasons 9/0/15 of 15 each. Q8/HF and Q8/F16 agreement 98.17%/98.46% passes; S has zero truncations. Native remains off.
- **Attribution**: S's 34 field-exact literal exercise mismatches are 23 wrong available identities, nine resolved-equal labels and two unavailable unknown names; T's 16 are 12/3/1 (last is unresolved implicit). No actual write occurred. Challenge wrong-available counts rise 9→12. Unquantized S already has 205/240 exact and proposes records on all 15 scope negatives, so quantization is not the main obstacle. Frozen scores are not relabeled.
- **CPU follow-through**: training-only regeneration matches reviewed hashes and all 12,800 arm rows pass policy checks. Each arm has 246 scope and 261 missing-unit negatives and 517 multi-set RPE records. V2 training prose omits the legal reason-token enumeration appended at inference. This known v4 experimental difference is a candidate for an isolated comparison, not demonstrated causation. Four new diagnostic tests pass after correcting fixture/serialization/substring errors; failures did not alter model outputs.
- **Recovery**: all 135 run files/eight full weights (6.14 GB) restored, with source and five full prediction streams; 31 original reports match independent replay. Six first-offline reference scores and new audits are separate saved-output evidence, with zero extra inference. Lossless staged transport and full canonical reconstruction both passed. OFF verified 20:33:29 UTC and completed timer cleared afterward, original deadlines retained; approx. ¥4.01 proxy, not invoice. [Complete evidence](../../research/m4-parser/results/run-20261022T184300Z-v6/README.md).
- **Interpretation/limits**: catalog exposure recovers some challenge cases but hurts dev and binding; neither label repair nor this augmentation solves the boundary decision. One seed, observed development inputs and heterogeneous runtime timings cannot establish generalization or controlled speed improvement. Private 20 originals/derivatives remain absent from training and this run.
- **Verification / next trigger**: root 9 JS + 243 TS, lint (zero errors/two existing warnings) and production build pass. Prepare source/token-bound CPU checks for a separate prompt-contract comparison, hold data/objective/catalog fixed, rehearse restoration and require exact-head CI. Resolve the 16 GiB storage preflight before another GPU notice; no deletion or paid expansion assumed. Do not activate native or consume the private continuous acceptance set until development gates pass.
- **Learning checkpoint**: explain why 98% quantization agreement can coexist with wrong records, why a literal-name mismatch may still resolve correctly, and how a failed single-factor experiment narrows the next question without proving a training mechanism.

## 2026-10-22 · M4 v6: freeze the comparison and verify scoring provenance

- **Decision**: [v6](../../research/m4-parser/train/GPU_V6.md) compares corrected-label T against the same labels/sentences with training-derived catalog membership/order in S. Both use original-base token-mean training; S is selected before outcomes. Common alias repair, the combined catalog intervention and historical H are distinct. Missing-unit/RPE reason and useful-positive gates stay unchanged.
- **Actual**: eight Linux runner tests and one TS summary mutation test pass. Root 9 JS + 239 TS, lint (two existing warnings) and build pass. All 1,040 input bytes/token IDs and archived H bytes match. Cloning H under T/S reproduces 27 score objects, strict-focus counts and zero artificial gains/losses; it produces no new model predictions. [Evidence](../../research/m4-parser/results/catalog-v6-20261022/README.md).
- **Provenance**: initial direct report comparisons stopped on Windows CRLF source/prediction hashes and absolute paths. Separate LF-normalized hash and path assertions resolve those metadata differences; historical score objects/reports remain untouched. Whole report files are not claimed byte-identical. All 46 frozen sources match, including the 33 old v5 sources.
- **Restoration finding**: a later local protocol refresh used default Windows cp936 for the Chinese v6 manifest, changing its canonical hash while all data bytes remained unchanged. Full/incremental source restore caught this before any GPU call. Explicit UTF-8 preparation and an actual-manifest regression assertion correct it; the failed reviewed bundle/logs remain preserved and the new revision needs fresh restore/CI.
- **CI infrastructure finding**: the next run's P1 browser prerequisite exhausted the 15-minute job limit while Azure APT mirror requests hung; product browser tests had not started. Both browser jobs now select the official Ubuntu HTTPS archive and bound APT network waits, retaining all tests and deadlines. This changes no frozen experiment source, acceptance threshold or model output; final-head CI and source-tree restoration remain required.
- **Interpretation / limits**: field and exercise metrics can reveal binding failures hidden by syntax validity. The single-seed, observed-set comparison cannot establish independent generalization or separate membership from order. The 20 private originals/derivatives remain excluded; no GPU run or native activation occurred.
- **Next trigger**: exact-head CI and full/incremental reviewed-source restoration must pass before a fresh opening notice. The 3h work/1h backup deadlines and live 16 GiB output-space check remain mandatory. After a model pass, continuous candidate acceptance and physical-device work remain necessary.
- **Learning checkpoint**: explain why correct numbers on the wrong exercise still fail, why legal clarification labels can be wrong, and why replay/provenance verification is different from obtaining new experimental results.

## 2026-10-22 · M4 v6: actual CPU train/export and bounded input/recovery contracts

- **Actual**: both full training arms and dev encode with the real saved tokenizer without truncation (max 296/294/295, shared 208,114 supervised training tokens). Two separate two-step CPU SFT/export runs on 12 training/six dev examples produced finite updated adapters and merged exports with cache enabled; internal durations 46.1/44.7 seconds. [Receipt](../../research/m4-parser/results/catalog-v6-20261022/cpu-smoke.json).
- **Boundaries**: the CPU smoke starts from saved v1 merged weights only to test workflow; the next GPU protocol must retain pinned original-base initialization. Three input mutation tests and eight Linux byte-fixture backup tests pass, including rejecting v5 windows. Token hashes bind actual encoded paired inputs before model loading.
- **Limits / next**: no new model-quality inference, independent acceptance, native activation or private originals/derivatives. Complete the runner, report wiring, exact-head CI and source restoration before opening another GPU window. Old research/data files remain frozen.
- **Learning**: distinguish synthetic fixture recovery from trained-weight recovery, token equality from learned equivalence, and CPU workflow success from a candidate quality pass.

## 2026-10-22 · M4 v6: reconcile labels before changing catalog exposure

- **Observation / decision**: v5 found a policy contradiction, not proof of a loss mechanism. V6 adopts the existing shared registry's exact bare-bench alias and preserves longer specific names. Forty prior unknown targets become records using their paired label's explicit fields; no numeric target is inferred from an evaluation or model output.
- **Controlled data**: fresh T and preselected S share these corrected labels and all 6,400 original training sentence bytes. S alone changes training-derived catalog membership/order with seed 2026102206; 6,397 catalogs differ, size and stated identity remain. No new utterances, evaluator failure strings or private originals/derivatives are synthesized. Old v1–v5 sources and scores remain historical.
- **Actual CPU checks**: all 12,800 rows pass schema, registered identity, unit binding and RPE-scope consistency checks. Five data/mutation tests reject wrong action/number roles, unscoped RPE, invented records and false refusal; root 9 JS + 238 TS, lint and build pass. [Builder, mutation tests and manifest](../../research/m4-parser/train/DATA_V6.md).
- **Limit / next**: catalog membership and order are one augmentation package, not individually isolated causes. This is preparation, not a trained-candidate result; a frozen runner must keep the missing-unit/RPE strict-reason and positive-usefulness gates. Complete token audit, CPU SFT/export, recovery, CI and source restore before notifying a new GPU window. No native enablement.
- **Learning**: distinguish the common label repair from T→S's catalog intervention, explain why preserving sentence/label bytes prevents private-data rewriting, and why valid synthetic targets do not predict learned model accuracy.

## 2026-10-22 · M4 v5 completed: loss normalization helps syntax, not the required boundary

- **Actual**: reviewed `8b89c828`, two fresh original-base Qwen3-0.6B trainings (800 steps each), four 1,040-output streams. H is archived v4; T reproduces all H outputs/finish reasons and all four weight hashes. S alone was selected; no retry, extra seed, altered cap or gate.
- **Outcome**: S dev 650/740 vs T 613/740, but challenge 197/240 vs 206/240 and handwritten 48/60 vs 49/60. Candidate rejected; 8 challenge gains/17 losses. Invalid reasons fall 7→0, all candidate formats stop normally, Q8/HF 97.40% and Q8/F16 98.08% pass. Lower dev loss is not acceptance.
- **Diagnosis**: all 12 positive regressions differ only in exercise (10 Pull-up→卧推, two Barbell bench press→Dumbbell curl). Five missing-unit regressions include three supplied units and two expanded unweighted-set lists. Six gains only repair an illegal reason spelling; one each fixes missing reps and RPE scope. The new hash-bound audit accounts for every loss; no output repairs.
- **Remaining failure**: RPE scope is 1/15 for Q8/HF/F16; 126 of S's 143 unsupported challenge fields come from that family, 17 from missing units. This is field count, not 143 separate invented numbers. Q8 adds differences but unquantized S also fails, so quantization is not the main blocker.
- **Additional CPU audit**: regenerated all v4 files and matched saved hashes/6,400 training rows. Model inputs only contain exercises/sentence. Challenge catalog memberships are absent (0/240), versus 304/740 dev rows with seen members. Forty training rows label registered bare bench aliases as unknown-exercise while nine challenge records use them as barbell bench. This is a policy mismatch across different catalogs/frames, not duplicate-input labels or a proven v5 cause; T saw the same data. Old labels/scores stay unchanged, no originals/derivatives enter training or diagnostics.
- **Interpretation**: the earlier token-coefficient imbalance was real but not a sufficient explanation. Per-example loss fixes some syntax/dev behavior while worsening binding/utility in this single-seed comparison. This does not prove sample-mean loss is universally worse. Safe guards and format agreement do not establish useful native behavior.
- **Recovery/power**: 131 run files/eight weights and five complete streams restored/hash-verified, 31 reports replay exactly; six first-offline reference scores and two CPU audits are separate evidence with zero model calls. Slow transfer required verified incremental source transport and lossless weight deltas; no model bytes changed. Platform OFF 09:10:15 UTC after backup; completed timer cleared and instance retained. Approximately ¥4.37 conservative time proxy, not invoice. [Results, reproduction and hashes](../../research/m4-parser/results/run-20261022T071000Z-v5/README.md).
- **Engineering / next**: root 9 JS + 233 TS, lint/build pass; verify added analysis scripts and exact-head CI before merging. First unify alias policy and add a CPU consistency check, then prepare catalog/order and intent/field diagnostics before a new frozen GPU comparison. Current UI/confirmation/native flags unchanged; candidate continuous and physical-device acceptance remain pending.
- **Learning**: explain why dev loss and format validity can improve while challenge utility falls; distinguish observed error attribution from a proven training mechanism, and list the remaining release gates without hiding the negative result.

## 2026-10-22 · M4 v5: prepare a single loss-reduction comparison

Observation: v4 improved observed challenge exact to 206/240 but still invented 138 fields (132 in ambiguous RPE); its candidate remains rejected. The answer-token coefficient audit measured clarification at 16.15% of coefficients despite 38.31% of examples. This is not a causal explanation or a quality prediction.

Choice: [v5 protocol](../../research/m4-parser/train/GPU_V5.md) compares fresh original-base token-mean T with per-example-mean S, preserving v4 data, ordering, optimizer, seed, short SFT/enum inference prompts and numeric gates. H is archived v4 D. S is preselected; two 800-step trainings and four 1,040-output streams are planned, not run. Candidate Q8/HF/F16 must not truncate; historical H and control T errors are reported separately, unlike v4's across-all-cells check. V4 failure is unchanged.

Actual CPU work: 10 autograd/tiny-random-Qwen tests; two-step, batch-2 SFT/export smokes of both objectives on saved v1 weights; 7 Linux runner tests; exact 1,040-input and historical-byte assembly; 8 tar/restore/fault tests with byte fixtures; TS type/lint. Both initial CPU adapters were finite, updated and different, exported cache enabled. Removing an unnecessary retained-logits reference prompted candidate revalidation: one merged-model export failed with C-drive disk exhaustion, and its log/partial output remain preserved; a fresh E-drive replay completed in 73.7 training seconds with a byte-identical candidate adapter. Three CPU smokes completed and one export failed. [Receipts and limitations](../../research/m4-parser/results/loss-v5-20261022/README.md). No new pretrained-model inference, GPU opening or private 20-utterance use. New training data count is zero.

Interpretation: arithmetic, masking and workflow checks support running the comparison, not accepting the candidate. Sample mean changes coefficient mass; gradient difficulty/clipping and generalization remain unknown. Fresh T guards against attributing historical drift to S. Positive-case floors protect against indiscriminate clarification. All observed evaluation sets remain observed.

Operational review before v5 opening: the initial 24 GiB free-space guard exceeded the server's 21.28 GiB pre-v4 snapshot. Measured v4-shaped weights imply 5.72 GiB for both arms; a second full archive copy plus 1 GiB conversion and 3 GiB source/log/temp allowances total 15.44 GiB. Require 16 GiB live free space, reject below it before dispatch, and assume no deletion or storage upgrade. This changes only a resource preflight, not model gates; the earlier source restoration is retained separately from the final reviewed revision.

Next trigger: final exact-head CI, reviewed-source restore, then notify the maintainer for a fresh server window (work ≤3h, reserve 1h). Verify eight weights and all outputs off-instance, then platform OFF. Native stays disabled until the candidate and subsequent continuous/device gates pass. Learning checkpoint: token vs example averaging, fresh vs historical control, and why passing CPU checks is not improved model quality.

## 2026-10-22 — v4 completed; data/prompt gains do not pass the candidate gate

- **Actual**: exact reviewed `f9535a89`, one original-base 800-step LoRA run; A cached, B/D-HF/D-F16/C/D each 1,040 predictions. No retry, extra model call, grammar constraint, arm switch or threshold relaxation. Dev loss 0.05173 and training metric time 348.3 seconds are not quality acceptance.
- **Controlled comparisons**: A/B/C/D challenge 187/199/200/206 out of 240. A→B has 17 gains/5 losses, A→C 17/4, B→D 15/8, C→D 8/2. D gains 24 and loses 5 against A. The same observed sets, one seed and fixed execution order limit causal/generalization claims; archived A timing is historical.
- **Observed failure concentration**: D correct negative reasons are units 10/15, RPE scope 0/15, unknown exercise 15/15. Its 138 invented fields consist of 132 from ambiguous RPE and six from missing units. Useful positives pass (113/120), but seven invalid reasons remain. Legal-reason prompting helps unknown-exercise labels; it does not solve ambiguous RPE.
- **Quantization / stopping**: Q8/HF 1,004/1,040 (96.54%), Q8/F16 1,007/1,040 (96.83%) pass. Raw reference challenge is HF 200 and F16 203; D is 206. All four new-model streams repeat set objects and hit 256 tokens on one known missing-unit dev item, whose expected result is a short clarification. Do not raise the cap to disguise this failure.
- **Decision**: original D exact/schema/invented/truncation and additional negative-reason/vocabulary checks fail. Original source-v1 unsafe acceptance is zero and challenge coverage 113/120, but source-only v2 reaches 120/120. The guarded model has not demonstrated added utility. Native integration, candidate continuous acceptance and phone release remain gated.
- **Post-result diagnosis**: the pinned-tokenizer/seed audit reconstructs clarification at 38.31% of examples but 16.15% of batch scalar loss coefficients; record at 47.28%/74.95%. Equal-count changed RPE positives/negatives receive 4.17%/0.80%. This is not measured gradient contribution or causal proof: token difficulty, repeated syntax and the initial intent decision matter too. No training loss or data changed in this run.
- **Verification**: all 140 run files/four weights restored (3,136,847,761 bytes including operational evidence); 40 server reports match independent frozen-source replay. Six HF/F16 raw scores and family/truncation attributions are additional offline diagnostics, with zero model calls. Five new audit regressions and root 9 JS + 233 TS pass; exact-head CI is the Git release gate.
- **Power / evidence**: platform OFF verified 2026-10-22T05:43:34.312Z after backup; completed timer cleared, no asset/instance deletion, no deadline extension. Approximate opening-to-OFF proxy ¥4.49, not an invoice. [Full tables, hashes and limitations](../../research/m4-parser/results/run-20261022T034000Z-v4/README.md).
- **Next trigger**: CPU gradient/padding checks for a single-factor per-example loss comparison, then a frozen protocol and CI before asking for a new GPU opening. Do not silently retrain or substitute a previous candidate. The 20 originals/derivatives stay excluded from training; prior cloud continuous acceptance remains separate.
- **Learning checkpoint**: explain the four factor comparisons, field counts versus wrong rows, why balanced example counts can have unequal token coefficients, and why quantization agreement plus safe rejection does not establish useful native behavior.

## 2026-10-22 — v4 protocol and failure-path freeze

- **Decision before outcomes**: one v4 training with unchanged original-base hyperparameters; archived A and new B/C/D form the data × prompt comparison. D is preselected, with HF/F16 references on identical enum input tokens. At most 5,200 new predictions; no baseline rerun, retry, output repair or post-result arm selection.
- **Scoring finding**: the original evaluator collapses legal clarification reasons into the same action. Keep its historical metrics intact and add strict reason correctness for the three focus families, useful positive accuracy and zero invalid reason labels. Tests distinguish legal-but-wrong reasons from schema validity and reject all-clarify behavior.
- **Actual**: CPU assembly verifies all 1,040 IDs, both input hashes and five archived baseline files. Archived A reproduces 187/240 and 153 invented fields; its strict target reasons are 3/15 missing-unit, 0/15 RPE and 2/15 unknown-exercise. Copied other cells check report wiring only, not model outcomes.
- **Verification**: four Linux runner tests plus 13 existing timeout/budget tests; an actual TERM-ignoring test worker is killed by GNU timeout. Full orchestration is mocked. A fixture-method omission initially failed two Windows tests, then was corrected; final Linux has no skips. Full 9 JS + 233 TS, type/build pass, lint only two old warnings.
- **Evidence / trigger**: [frozen protocol and runbook](../../research/m4-parser/train/GPU_V4.md), [actual assembly replay](../../research/m4-parser/results/data-v4-20261022/assembly-report.json). Exact-head CI and source backup gate GPU notification. Three work hours plus one backup/shutdown hour; no implicit power-off, deadline extension or release activation.
- **Learning checkpoint**: explain the four comparisons, why a cached baseline cannot provide a new speed comparison, why an added gate is different from changing an old score, and why CPU/CI passing cannot establish candidate quality or phone readiness.

## 2026-10-22 — v4 boundary-data preparation, before GPU outcomes

- **Hypothesis**: implicit unit omission and RPE-position diversity can address cue dependence; a separate legal-reason-list prompt may address invalid enums. These are unproven explanations of the frozen v3 regression.
- **Design**: replace only 360 paired training examples (720 rows), preserving 5,680 rows/order, 740 dev and all observed evaluations. Plan archived/new weights × short/reason-list prompts, one new original-base training; D is preselected. No private original, paraphrase, numeric variant or model output is a generator input.
- **Actual**: full 9 JS + 232 TS tests, types/build pass, lint two existing warnings. Real token audit: train/dev 296/295 maximum, short/enum input 179/231, no truncation. Two CPU optimizer steps on the saved v1 merged model exported finite updated LoRA and `use_cache=true`; this is workflow evidence, not candidate efficacy.
- **Evidence / pending**: [data card](../../research/m4-parser/DATA_CARD_V4.md), [manifest](../../research/m4-parser/data/v4-manifest.json), [CPU metrics](../../research/m4-parser/results/data-v4-20261022/cpu-smoke.json). Full frozen runner, deadline/failure tests and exact-head CI are still needed before the GPU request.
- **Learning checkpoint**: changing fewer rows reduces confounding but does not create an independent test; a legal label is not necessarily the correct label, and clarification coverage must be paired with useful positive-case accuracy.

## 2026-10-22 — Paired challenge regression and real continuous Agent acceptance

- **Observation**: offline reconstruction of frozen failure IDs yields 171 both-correct, 42 regressed, 16 improved, 11 both-wrong. Missing-unit/RPE over-acceptance and invalid clarification enums dominate. Same unquantized exact score rules out quantization as the main loss; template/cue dependence remains an interpretation without a factor-isolating ablation. [Reproducible counts](../../research/m4-parser/results/20261022-regression-analysis/paired.json).
- **Engineering**: connected immutable previews and fresh confirmed references to the real provider/tools/DB path. The model quotes changed fields; server code selects record revisions, resolves explicit inherited loads and computes progress. Void and redo stay separate confirmed operations. Numeric politeness/anaphora bugs, stale quotes, competing tools, local queue validation and false completion prose were found during actual runs and repaired.
- **Actual**: nine successive development repair runs retained. Final `sdk-09` uses 20 unchanged private originals + 3 frozen supplied-detail replies in one conversation, with six-turn prompt context. Thirteen useful previews explicitly confirmed by the driver; ten original ambiguous/query turns never write. Browser/API/DB approval is verified separately with a scripted provider. [Aggregate results and failed-run hashes](../../research/m4-parser/results/20261022-continuous-agent/summary.json).
- **Limits**: the final result is system acceptance with deterministic guards and read rendering, not 20/20 raw model parsing, unseen generalization, real-provider browser approval, phone performance or native readiness. The originals, paraphrases and outputs are excluded from training. No GPU experiment or weight change occurred; v3 and prior G1 failures remain final.
- **Next / trigger**: exact-head CI and additive migration backup/verification gate the web release. A new native candidate needs a separately frozen, CPU-audited data/decoding hypothesis and GPU opening by the maintainer; physical-device acceptance follows quality gates, never precedes them.
- **Learning checkpoint**: distinguish a saved fact from a chat assertion; explain why repeated observed acceptance and a source guard do not establish raw-model generalization, and why high quantization agreement can coexist with worse semantic decisions.

## 2026-10-21 — v3 GPU result rejected; offline scoring recovery

- **Actual**: pinned original base, unchanged 6,400 v3 train / 740 dev, 800 steps, four arms × 1,040 outputs. New Q8 challenge 187/240, schema 92.50%, 153 invented fields; same-input previous Q8 213/240, 94.58%, 50 fields. Challenge has 16 improvements and 42 regressions. HF/F16/Q8 all score 187/240: quantization is not the sole cause.
- **Gates**: Q8/HF 97.69%, Q8/F16 98.08%, identical input tokens, no truncation, original guarded safety and challenge coverage pass. Raw exact/schema/invented gates fail. Source-v2 stays an additional comparison; source-only coverage is higher, so no added model utility is claimed.
- **Operational failure**: all outputs completed before a missing scoring module stopped the original run. The cached node_modules workspace link resolved old core code. After complete restore, frozen sources with their own core binding generated 38 offline reports and original acceptance; the three reports already on the server match. Preserve original stopped state/log/hash. This recovery made zero model calls and did not turn the failure into a successful original run.
- **Fix / verification**: own-workspace preflight now precedes inference. Three real filesystem tests cover valid, stale equal-byte and missing-module bindings; four Linux runner checks include stopping before any prediction. Root 9 JS + 219 TS tests passed. The preflight is a subsequent change, not part of the recorded source commit.
- **Pilot**: exactly 20 predeclared CPU calls on unchanged private originals, no rewrites or training. Schema 16/20, literal raw 2/6, semantic guard 0/6. The separate scripted continuous PostgreSQL lane checks ID/revision, inheritance, pending units, void/redo and duplicate approval; it is not a model-generated workflow pass.
- **Power / evidence**: all 49 run files and four weights restored/hash-verified; combined operational backup 3,084,378,205 bytes. Platform OFF verified 2026-10-22T00:00:09.395Z, before original deadlines; timer cleared only after OFF. [Results, provenance, paired changes, limitations and hashes](../../research/m4-parser/results/run-20261021T222100Z-v3/README.md).
- **Release validation**: first PR CI hit the 15-minute whole-job limit and a WebKit transient-state assertion after the reply had completed. Replace timer-dependent greeting assertions with an explicitly released partial HTTP stream; all 15 local streaming/history cases now pass, including WebKit. CI installs both browsers together and has a 35-minute job ceiling without relaxing per-test assertions or retries. This changes test coordination only, not recorded model metrics or production behavior.
- **Next / learning**: connect the pending/confirmed application contract, per-hand storage and continuous Agent caller before another fixed model experiment. Diagnose known negative-family regressions without training on the 20 originals. Explain why low loss, quantization agreement, safety rejections and a scripted approval test each answer different questions. No native activation or new GPU request.

## 2026-10-21 — Apply numeric roles to the live cloud workout tool

- **Observation / change**: the experimental context checks did not protect the existing cloud `prepare_workout` route. Literal quotes were allowed across previous user turns, while correction indices and repeated reps were model-supplied. Added a current-report source gate before creating a signed preview; unsupported references require clarification.
- **Actual**: 19 targeted unit tests, 6 JS + 219 TS root tests and type/targeted lint checks passed. Production build, 5 real PostgreSQL results and 9 browser scenarios passed before the final prior-set retraction guard; final CI reruns them. Standalone exercise memory cannot borrow old quotes or turn a correction into a new entry; explicit historical dates remain supported. Scripted SDK responses exercise both routes, and confirmation patches the original row once while preserving load/RPE. The first DB attempt failed when local WSL forwarding stopped; after restarting it, the rerun passed and teardown closes its mock server even on DB failure.
- **Caught before release**: the added reference gate initially rejected a complete explicit report that began “刚才那组”. CI caught it; narrowed the symbolic-weight condition, kept the original browser assertion, and all 9 model-chat/history scenarios passed locally after rebuilding. Final review added a failing regression for a retraction explicitly referring to a prior set; both tools now reject silently appending it. A self-contained report that retracts a value remains supported. Unknown load and an explicit “same load” remain distinct.
- **Limits**: no original private utterances or rewrites were added to training or these synthetic tests. This is application boundary evidence, not model accuracy, continuous natural acceptance or phone performance. The separately frozen v3 experiment remains on its reviewed commit and original gates; these changes do not alter that run.
- **Next / trigger**: exact-head all-green CI before deployment; finish and back up the single GPU candidate, verify platform OFF, then assess original gates and the private conversational regressions without claiming native readiness.
- **Learning**: explain why a literal number is insufficient without its role, why an old user quote is not a new actual, and why a scripted tool result proves validation behavior rather than model comprehension.

## 2026-10-21 — Pending-workout context and v3 experiment freeze

- **Why / change**: a context-free null cannot express a load reference, and a pending RPE correction cannot target a nonexistent saved row. Added a separate pending-preview contract; no model targets or original training data changed.
- **Actual**: four new contextual tests pass; root 6 JS + 210 TS tests, type/lint checks pass. Real v2/v3 file assembly verifies 1,040 unique eval IDs, all hashes/counts, and no maintainer originals in the unchanged 6,400-row training file.
- **Experiment**: one original-base candidate, unchanged optimizer/short prompt/greedy/Q8 configuration, at most 4,160 predictions and three work hours plus backup/shutdown reserve. Four Linux runner regressions pass; Windows explicitly skips the Linux entry. Orchestration is mocked, not GPU execution.
- **Limits / next**: 20 observed utterances remain private regressions. Original raw/quantization/source-v1 thresholds remain; source-v2 comparison is additional. No automatic activation, no claim of added model value or complete natural conversation. Exact-commit CI and maintainer opening the GPU trigger the next run. [Protocol and runbook](../../research/m4-parser/train/GPU_V3.md).
- **Learning**: distinguish an edited pending preview from a corrected database row; explain why equal JSON structure, quantization agreement and full workflow correctness are different gates.

## 2026-10-21 — M4 numeric-role and confirmed-context boundary

- **Change / reason**: numbers now have separate weight/reps/RPE/ordinal/count evidence; immutable record references and an atomic internal approval port prevent draft/global-last/stale-source binding. Frozen source guards and training data unchanged.
- **Actual**: 6 new core tests, 4 PostgreSQL results, root 6 JS + 206 TS tests, type/lint checks and one Chromium fixture flow passed. Replayed 40 archived predictions for 20 unchanged private utterances; four wrong ordinal targets and two invalid outputs rejected. No new inference.
- **Interpretation / limits**: separate scripted approvals exercised continuous DB identity/compensation, but semantic acceptance remains zero and full natural dialogue fails. This establishes transaction behavior, not model improvement, a blind test or phone evidence.
- **Next / trigger**: version the missing contextual/compound contract before another fixed GPU candidate; originals never enter SFT. [Evidence and limitations](../../research/m4-parser/results/context-20261021/README.md).
- **Learning**: explain why numeric membership is weaker than role validation, why a source record's revision matters, and why a correctly implemented confirmation path does not imply the model understood the user.

## 2026-10-21 — M4 G1 封闭输出的配对 CPU 检查

- **Why / change**：原始输出同时有格式和语义错误，单独测试 GBNF 结构约束；固定旧 Q8、短提示和输入，未改训练、守卫、评分器或产品路径。
- **Actual**：32 条已观察配对挑战 + 60 旧手写、交替顺序 184 次推理，242.04 秒；原生 11/18 正反边界及一条语义反例，公开 CLI 另四次输出逐项匹配，合计 188 次 CPU 调用；3 项输入回归在 Windows/Linux 通过。
- **Observation**：schema 83/92→92/92、正确 78/92→82/92、无截断；四条修复、原正确项无退步，但已错项多填增加，字段总数 18→22。p95 2173→3069ms。source-v2 接受 46/55→47/55、零误接受，独立规则 54/55。
- **Interpretation / limits**：只解决结构，不能用“正确项没有退步”掩盖编造恶化；G1 不激活、不自动采用。已观察数据、单硬件小样本时延、基于规则的守卫都不能证明模型或端侧收益。初次反例序列化失败在零模型调用时停止，保留原记录。
- **New pilot**：维护者另给 20 条假设场景，来源身份/自发采集未核实；预先冻结原话与预期后两臂共 40 次 CPU 推理，各正确解析 2/6 可表示请求，守卫均接受 0/6，14 条需工作流委派。量值仍被误当组号；只发布汇总/哈希，原话不训练，上下文快照是脚本预期，不是 Agent 成绩。
- **Evidence / next / learning**：[协议、选样、版本、指标与 SHA](../../research/m4-parser/results/closed-decode-20261021/README.md)。[独立验收准备](../../research/m4-parser/NEXT_ACCEPTANCE.md)先于新 GPU；解释为什么输出语法正确不等于原话事实正确，以及为什么受规则覆盖限制的守卫不能证明模型胜过规则。

## 2026-10-21 — M4 v3 数据隔离与训练路径冒烟

- **Why / change**：v2 开发集全部共享训练模板，不能用低 loss 推断泛化。新版本保持原 4000 条，替换 2400 条反例，加入前/后置限定、不同数字角色顺序与 40 对缺单位更正；不改提示或旧结果。
- **Provenance**：旧 500 test 已被观察，明确转为开发，再加 240 条独立模板新配对；训练/开发模板 ID 和规范化文本零交集，历史评测无一句进入训练。共享概念/生成器，未声称人类独立验收。
- **Actual**：4 项数据回归、根测试 200 与类型检查通过；实际 tokenizer 最大 296/295，全部未截断。保存的 v1 合并权重上 CPU 两步训练、8/8样例、batch1、激活重算，指标计时26.2秒/导出进度29.7秒；有限权重、LoRA B 更新、缓存恢复及最终冒烟输入哈希核验通过。
- **Limits / evidence**：[数据卡、精确来源、token 与权重验证](../../research/m4-parser/DATA_CARD_V3.md)。没有新候选质量、GPU 显存或真机结果；准备数据不等于可以启动 GPU。
- **Next / learning**：固定单一新候选、独立验收设计及资源边界后再通知开机。解释模板隔离与独立人类数据的区别，以及为什么旧 test 可以如实转为开发、却不能继续称为未见测试。

## 2026-10-21 — M4 source-v2 与独立规则基线

- **Why / change**：旧守卫拒绝明确口语，新增版本支持限定短语、唯一运动泛称、符号重复/跳过和只改已说字段的更正；保留 source-v1 原文件与既有失败结果。
- **Actual**：重放已恢复的四组 × 1540 输出，共 6160 条，零模型调用；根测试 196、临时适配旧回归 6 项、类型检查和构建通过，lint 零错误/两条既有警告。
- **Observation**：Q8 手写正确接受由 14/39 提高到 33/39，完整结果由 35/60 到 54/60；其余三集合不变，16 份重放均零误接受/多填。独立原话规则可正确接受 38/39，完整为 59/60。
- **Interpretation / limits**：新守卫需要候选与确定性原话解析相同，其覆盖是规则基线的子集；不是模型能力或新增益。已观察手写/挑战不能再当独立验收，未解析的歧义单位继续拒绝。没有产品激活、训练、云端请求或真机验证。
- **Evidence / next**：[源码、回放方法与逐组摘要](../../research/m4-parser/results/source-v2-20261021/README.md)。先完成封闭输出约束与模板族隔离的数据设计，冻结新方案并 CPU/CI 验证，再通知新 GPU 窗口。
- **Learning**：分别解释原始模型质量、守卫误接受、正确接受率与独立规则基线；为何语法覆盖提高不能证明模型优于规则。

## 2026-10-20 — M4 v2 完整候选失败与诊断

- **Actual**：显式激活重算恢复后完成 6400 条、800 步，训练阶段 357.98 秒，峰值分配 9.56 GiB。新 HF/f16/Q8 各 1540 条，复用已完整核验的旧权重+新提示基线，保持单一候选、超参和绝对截止。
- **Result**：Q8 对 HF/f16 分别 1517/1540、1520/1540，量化门槛通过；Q8 新挑战集 213/240、schema 94.58%、多填 50 字段，三个原始质量门槛失败，不能启用端侧。原话校验后零误接受，但手写正确接受仅 14/39。
- **Diagnosis**：740 条 dev 全在训练已有模板族内，低 loss 不能证明泛化；HF 新挑战有 15 条非法澄清原因、8 条多生成组、12 条应追问却执行动作（类别重叠）。将标准标签输入校验层时，手写 25/39 仍被拒绝，模型提升不能独自解决覆盖。
- **Rejected hypothesis**：固定新 Q8、32 条成对挑战及 60 条既有手写，本机 CPU 对照已有长 schema 提示；184 次推理，长提示修复 4 条、退步 13 条，未替换短提示。若未来用长提示训练，54 条 train、2 条 dev 超过原 512 token 上限，须联合验证而不能直接截断。
- **Evidence / verification**：[完整报告、来源与限制](../../research/m4-parser/results/run-20261021T042106Z-v2/README.md)。127 文件逐项恢复核验、38 报告无模型调用重放一致；平台 06:02:53 UTC 已关机。只读诊断工具 4 项回归、根测试 195 项及类型检查通过。
- **Limits / next**：单种子、合成组合留出；旧 test/手写和新挑战现均用于诊断，不再称新盲测。oracle 校验不是模型基线或理论上限，长提示是一次事后对照。先补口语覆盖与按模板族隔离的数据，固定独立自然语言验收，再通知下一次 GPU；没有云端基线、端侧或真机结果。
- **Learning**：分别解释 dev loss、原始语义正确率、量化一致性、零误放行与正确接受率；说明为何长提示可能退步、完整备份与平台关机必须各自验证。

## 2026-10-20 — M4 v2 显存故障与显式恢复准备

- **实际观察**：维护者重新开机；固定旧模型+新提示 1540 条完成，SFT 反向传播 CUDA OOM，未导出候选。原日志十步一次，已完成优化器步数未知；失败十个文件已异地恢复并逐项核对哈希。
- **改法与原因**：加入保留随机状态的激活重算、逐步进度与峰值显存记录；导出前恢复 KV cache。新目录从原基座重启，只复用经源码/数据/完整性校验的完整基线；原数据、batch、超参、门槛与两个绝对截止均不改。
- **实际验证**：13 项 Linux 运行器/恢复/门槛检查通过；真实 CPU 两步反向传播与导出总计 46.6 秒（训练/dev 指标计时 42.7 秒），LoRA 更新、有限权重及 `use_cache=true` 核验通过。尚未验证恢复后的 CUDA 占用或新候选质量。
- **证据与下一步**：[故障、哈希、恢复条件与限制](../../research/m4-parser/train/MEMORY_RECOVERY.md)。最终提交 CI 全绿后在原窗口显式恢复；失败不自动追加轮次，全部收集核验后关机，平台状态另验。
- **学习检查**：解释激活重算与缩小 batch 的差别、为什么不知道步数时必须从基座重启，以及训练的 cache 设置为何需要在导出前恢复。

## 2026-10-19 — M4 保存权重的 f16/Q4/Q8 完整对照

- **Actual**：3180 条新 CPU 推理，3527.3 秒；Q4 对原 HF 941/1060 未过 95%，Q8 对 HF/f16 均 1047/1060（98.77%）通过，无 Q8 截断；原 parsed gate 与更严格 canonical 计数相同。
- **Evidence**：[协议、结果、权重与预测哈希](../../research/m4-parser/results/quantization-audit-20261019/README.md)。相同 token IDs、固定线程与逐条重置；未训练新候选、未打开 GPU。
- **Limits**：旧诊断数据；Q8 test 仍多填 141 字段。source-v1 对新输出零误放行，但 test 拒绝 92 个正确答案、手写拒绝 19 个。不能把同答错的一致性或守卫收益算作模型质量提升。
- **Next / learning**：已通知可开新 GPU；按固定 v2 协议验证提示对照、训练收益、安全及覆盖，再做端侧与真机。解释为什么提高量化精度能提高一致性，却不能修复原模型已有错误。

## 2026-10-19 — M4 v2 训练窗口协议冻结

- **Why / design**：旧 Q4 对齐输入和运行参数仍超过 95% 门槛允许的差异数；固定下一候选为 Q8、原基座和一套超参，不按新挑战结果选配置。
- **Actual**：真实组件 CPU 冒烟之外，新增 8 项无模型协议/门槛检查；完整模拟派发与真实超时进程验证。尚无 v2 GPU 或新挑战模型推理。
- **Evidence / limits**：[固定协议、步骤与关机边界](../../research/m4-parser/train/GPU_V2.md)。新挑战为合成组合留出，不称独立人类验收；有界语法亦需作为后续规则基线，不把其拒绝收益算作训练收益。
- **Next / learning**：CI 与旧权重 Q8 诊断通过后开新 GPU 窗口；保留提示对照、原始一致性和安全/覆盖分项。解释候选门槛与产品上线门槛的区别，结果不达标不得自动重试或改阈值。

## 2026-10-19 — M4 推理条件审计

- **Why / change**：统一 HF 与 GGUF token ID、显式贪心参数与逐样本状态；排除评测答案输入、重复 ID、静默截断和输出覆盖。
- **Actual**：Linux 12 项回归通过；真实 CPU 路径各 2 条旧 dev，输入 token 哈希一致、parsed JSON 2/2、无截断。不是完整质量验收。
- **Evidence / limits**：[说明与固定对照脚本](../../research/m4-parser/train/INFERENCE_AUDIT.md)；1060 条旧数据的完整 f16/Q4/Q8 条件对照还在运行，Q8 触发规则在推理前固定。
- **Next / learning**：完整结果另记；说明量化一致不等于正确，运行参数同时变化不能归因，严格 canonical JSON 与原 parsed JSON 数字相等规则也不能混称。

## 2026-10-19 — M4 v2 成对反例准备（尚无新训练结果）

- **Why / what**：缺字段、计划和否定错误需要明确对照；新增标签先行的正负配对、相似动作列表及明确未知规则。原 4000 条训练不改，新总数 6400，dev 740，合成 challenge 240。
- **Actual**：3 项数据回归通过，原数据/评测隔离、无答案输入和标签一致；真实 tokenizer 最大训练/开发长度 296/287。见 [数据卡](../../research/m4-parser/DATA_CARD_V2.md)和哈希清单。
- **CPU smoke**：新样本 train/dev 各 8 条、2 步，45.2 秒完成训练与权重导出；使用旧 merged 权重和 torch 2.8.0+cpu / transformers 5.20.1 / peft 0.21.2，只证明链路可运行。
- **Limits**：同一生成器的组合留出，不是独立自然口语；未运行候选质量评测、新 GPU、付费 API 或产品切换。
- **Next / learning**：先冻结包含旧权重+新提示对照的执行协议，再通知开机；解释提示改变与微调收益为何必须分别测量，模型结果未知时不能先写达标。

## 2026-10-19 — M4 原话字段校验（事后回放）

- **Why / change**：数字集合检查无法证明字段角色；新增共享有界语法校验，比较完整动作/字段/数量/顺序，未知子句整条拒绝。没有模型补值、计划复制或写库。
- **Actual evidence**：上轮 2120 条预测回放，全部误放行及多填字段为 0；[报告与来源哈希](../../research/m4-parser/results/grounding-v1.md)。merged 旧 test 375→349/500，手写 50→35/60，拒绝层降低了覆盖率。
- **Interpretation / limits**：开发集用于语法实现；旧 test 的缺单位歧义也用于修复。这些不是新模型分数或独立验收；有界语法自身可做规则基线，不能据此证明模型额外收益。原分数保持。
- **Next trigger**：本机 CPU 对照同引擎 f16/Q4，先排除分词和运行参数问题，再冻结新数据/门槛及必要的 GPU 窗口；产品接入仍关闭。
- **学习检查**：解释数字出现与字段依据的差别，以及为什么零误放行必须同时报告正确输入被拒绝的代价。

## 2026-10-19 — M4 首次完整 GPU 实验与未达标诊断

- **Why**：维护者开启 AutoDL RTX 4090，授权本次 M4 实验、完成后关机；正式验证准备好的解析训练包，未重开 E1/I2/I3 或其他训练。
- **What**：固定源码 `20a6109`、基座修订、数据哈希、seed 与超参；4000 条标签先行合成数据、LoRA 500 步；merged / Q4 各 500 dev、500 留出 test、60 手写。没有教师模型标注或真实健康数据。
- **Result**：流水线 2910 秒，训练指标 144.4 秒；merged 完全一致 494/500、375/500、50/60；Q4 为 487/500、376/500、48/60。量化 JSON 一致性 946/1060（89.25%），低于固定 95%，如实标记 `done-consistency-below-threshold`。见[完整指标、哈希与恢复核验](../../research/m4-parser/results/run-20261019T214240Z/README.md)。
- **Diagnosis**：merged test 多填字段 141，Q4 为 154；JSON 合法并不代表该记录。已有 schema / 数字单位拒绝的事后回放得到 422/500、仍多填 93，属于守卫诊断，不能回写模型原分数或称独立验证。
- **Engineering**：发现 Q4 只限定生成线程，预填充默认 128（实例配额 16）；保留本次条件，修复未来入口同时限制两类线程。Windows 恢复又暴露默认 GBK 输出问题，补显式 UTF-8 与失败复现；最终 Windows 2 项、Linux 全部 11 项通过，未测线程修复后的推理速度。关机命令直接执行失败后改用控制台，实际核验平台已关机。
- **Limits**：一次训练、一个种子、模板测试；未运行云端基线 / 原生推理 / 手机延迟。没有达到产品“多填字段为零”的要求，不接入正式记录。公开指标和哈希之外，完整日志、预测与权重单独保存，不声称公共指标可独立重放全部输出。
- **Next**：M4-6 先补动作 / 单位 / 数字作用域 / 实际与计划 / 已确认“同上”的守卫，再接共用确认、幂等与撤销路径。后续若调整训练或提示，需另建未参与调试的留出评测，不自动增加 GPU 轮次。
- **Learning**：区分开发集 token loss、留出语义正确率、量化一致率与产品安全；解释线程配额、流水线结束、完整恢复和平台关机为何分别验证。

## 2026-10-19 — M4 完整运行入口修复（未开 GPU）

- **Why**：开机前复核发现 `SMOKE=0` 时，结果目录赋值中的条件命令返回非零，在环境检查之前触发 `set -e`。历史 370 秒 CPU 冒烟未覆盖此分支。
- **What**：[`run_all.sh`](../../research/m4-parser/run_all.sh) 改为显式后缀分支，完整训练显式选择 CUDA 并提前检查，超时加 10 秒强制终止宽限；现有训练数据、超参、模型修订与量化阈值均未改。
- **Result**：原入口在不含 GPU/网络的隔离目录中稳定返回 1、没有运行摘要；修复后可到环境检查并正确记录模拟失败。新增 [`test_runner.py`](../../research/m4-parser/test_runner.py) 9 项 Linux 回归通过，包括 CUDA 拒绝、CPU 冒烟、忽略 TERM 的进程及普通失败区分；数据清单复现及 5 项数据测试通过。
- **Limits**：使用环境替身测试启动器，不是模型训练或质量评估；旧 CPU 冒烟 `done-consistency-below-threshold` 状态保持。E1/I2/I3 冻结记录未变，没有新付费调用。
- **Next**：当前提交 CI 全绿后通知维护者准备 GPU；取得配置、实际单价、总预算和连接信息后执行。任务超时不能代替云平台关机，手动重试需留在原预算内。
- **Learning**：能解释为什么“CPU 路径跑通”不能证明完整 GPU 路径能启动，以及进程超时与机器计费结束为何需要分别核验。

## 2026-10-19 — M2-5 复盘回放评测：工具就绪，模型录制未运行

- **Why**：训练后复盘（M2-3）的模型回答会变成计划修改提案；需要在 CI 中、不花钱地检查“不该改时改了”、引用的组是否真实、类型是否合法。
- **What**：[`research/m2-review`](../../research/m2-review/README.md)：48 个合成用例（steady、one-bad-day、first-session、unknown-rpe 不该改；all-easy 该加、repeated-misses 该减），标签只由类别决定，写于任何模型回答之前；共享线上提示（`packages/core/src/review-prompt.ts`）；评分 `packages/core/src/eval/review-eval.ts`；CI 以 `--check` 回放。
- **Result**：只有两条固定边界（不是模型）：一律不改 → 该改未改 16/16；一律加一组 → 不该改却改 32/32、方向相反 8/8；两者证据真实率 1.0，可展示 48/48（[summary](../../research/m2-review/results/summary.json)）。这只证明评分能区分两种失败。
- **Not run**：真实模型录制（DeepSeek 密钥 401），没有任何模型成绩，也没有用模拟回答代替。
- **Limits**：合成规律不是真实教练判断；器械为空，未覆盖换动作；温度 0 的一次录制只代表一个模型版本。
- **Next**：密钥可用时运行 `record.ts --name deepseek-chat-v1`，提交录制与新 summary；若“不该改却改”> 0，先调提示而不是放宽评分。
- **Learning**：能解释为什么“一律不改”在不该改类上满分却没有用（16 次漏改），以及为什么无效或缺失的回答必须算作漏改而不是跳过。

## 2026-10-13 — 决策：研究线冻结，项目转向产品展品

- **Why**：E1 模板任务 A/D 均 48/48、无配对收益，在同类任务上继续投入 GPU 不会产生新的区分；维护者另有两个纯研究项目，本项目的目标改为证明工程交付能力。P1（#62）已在真实 Postgres 上验证批准、撤销、幂等，可直接作为产品的长期计划变更通道。
- **What**：E1、I2、I3 结果与冻结源保持不变；P1-M（#63）准备保留、降为可选，不阻塞产品。产品计划见[展品方案](../product/2026-10-13-showcase-plan.md)，产品进展此后记录在[产品日志](../product/PRODUCT_LOG.md)。
- **Result**：仅文档修改；没有运行模型、数据库或 GPU，没有新的实验结果。
- **Next**：产品第 4 周末由维护者决定是否开一个 GPU 窗口执行 P1-M；在此之前不新增研究实验。
- **Learning**：能解释为什么“模板任务满分、无配对收益”意味着这套任务已失去区分能力，继续加种子或训练不会回答新问题。

## 2026-10-13 — P1-M应用模型联调的离线准备

Linux CI补记：首次新24回合和备份恢复已通过，公开原归档因SQL JSON的源时区-07:00与CI UTC不同而失败。恢复器只重建原偏移的连接设置，保留原始时间戳/哈希并拒绝混合偏移；真实+05:30/UTC差异回归和原归档重放通过。32工程检查，最终417668字节/189源新包安装通过；原失败日志与原CPU资料不改。

最终Git字节审查补记：15个既有依赖仅因Windows CRLF与Git/Linux LF不同；逐个验证规范化后等于原Git对象，固定LF属性并修订未运行的manifest。原CPU原始文件和旧146源不改；417116字节最终代码包在新目录189源/4CLI再次通过，原417512字节包保留。

- **Why**：用户要求先做好真实应用批准、撤销、幂等和重试，准备完整再开GPU。P1事务证据已交付；E1模拟满分不能替代模型使用应用新工具的证据，因此下一步连接固定权重与真实合成开发数据库，先离线打通恢复链路。
- **What**：明确选择新的`p1-model-tools-v1`四工具schema，只允许读绑定状态/提交供给草稿/执行已批准提案/报告终态；稳定别名逆映射、持久意图键、外部用户事件权限分离。长驻远端模型与本机数据库用唯一SSH relay连接，独立预约与原opening+60/+80/+90截止；不搬数据库或凭据到云端，不复用旧E1窗口。
- **Result**：32工程检查（22原有+10桥接）、11协议/native/故障检查通过。最终24脚本工作流实际120决策、9尝试/9业务提交、3次计划进程重启，0模型调用；tokenizer输入编码133302、脚本输出编码2124，最大输入1896。真实pg_dump恢复新库，24原终态/受限读取与120次新SQL逐步回放通过；实际父adapter字节核验，CPU回执不允许作模型ACK。公开178文件归档再次解包/恢复通过。189源冻结、原146不变，417668字节小包空目录安装/4 CLI通过。详见[逐步结果和来源](2026-10-13-p1m-readiness.md)。
- **Failures / fixes**：首轮资料哈希无法重建，定位为pg的Date转换丢掉微秒；新增`to_jsonb`原始快照而非忽略哈希。首包CLI导入失败定位为只打包入口、漏间接包依赖；补齐只读包，在新目录重验，失败归档不覆盖。TS测试首次把同步脚本函数当异步transport传入，改显式async包装后类型检查通过。断连故障暴露本机管道需显式关闭，修复后11检查无资源警告。
- **Limits**：脚本不是模型生成；预览/无答复状态相同、resume/approve共享业务，因此24不是独立样本。供给草稿不是模型设计计划。计划退出不同于P1已有SIGKILL；本轮隐藏工具结果不同于P1已有真实网络丢包。认证仍合成、未生产迁移/真实试用、无新GPU利用率。P1原18尝试/9提交保留；本轮脚本优先查询回执所以9/9。
- **Next**：最终精确七项CI全部通过后通知开4090，独立最多90分钟/预留¥4；固定24工作流一次，24/24、每流程3/3、三类非法真实提交及虚假成功均0。真实结果先逐例分析再决定后续，无自动加种子、改schema补跑或付费API。见[运行手册](P1M_RUNBOOK.md)。
- **Learning**：能沿模型收到OUTCOME_UNKNOWN但数据库已有receipt的轨迹解释“同run恢复”与“重新创建”差别；解释为何模型只能执行、不能自批；为何有真实token ID的CPU脚本仍是0模型调用；以及为何保留SQL微秒是可复现授权绑定的一部分。

## 2026-10-13 — P1真实应用事务、故障与恢复

CI修复补记：首次run38469644967中数据库22测试和38原始文件审计通过，24工作流入口因干净checkout没有outputs父目录失败；本机原已有目录掩盖该前置条件。父目录递归创建、最终目标排他创建后，新嵌套目录24/24与实际数据库审计通过，原证据未覆盖。同次两个既有研究作业因公共tokenizer下载429退出，新增SHA逐文件核验缓存和有限退避，4项离线篡改/限流检查及真实固定缓存核验通过，原146研究源未改。未配置数据库的部署关闭新入口，最终仍要求七项精确提交检查全部成功，不以本机通过替代CI。

- **Why**：E1模拟48/48不证明实际账户与数据库能抵抗双击、撤销竞争和响应丢失。用户明确要求优先把真实应用批准/撤销/幂等/重试做好，再准备下一GPU段；因此本轮只做本机工程与合成开发库，不继续占用4090。
- **What**：新`p1-app-v1`用服务端身份绑定run，按提案ID/内容SHA/约束版本/批准ID核对授权，受限角色+RLS+用户事务锁保护真实计划及完整子表与回执一次提交。页面展示人可读预览、明确批准/撤销和原run恢复；模型能力端口没有批准方法。旧手工保存路径和E1原146源保留，新schema不是研究环境或旧手工接口的重命名。
- **Result**：22工程检查全部通过，含12并发只提交1次、真实SQL阶段故障回滚、提交后子进程强制退出恢复、跨用户拒绝、真实资料更新和幂等冲突。浏览器3项通过：真提交后丢响应，刷新读取同一回执；撤销后额外发送旧执行请求409且0提交。24脚本工作流3约束×8流程实际产生18尝试/9提交，全24终态吻合；`pg_dump`149965字节恢复到新数据库后完整快照/受限读取再次全相同。旧应用8+39回归通过，146冻结SHA不变，CLI schema lint无错误。见[完整逐步记录](2026-10-13-p1-application-transactions.md)和[原始证据](../../research/liftcut-agent/reports/p1-application-2026-10-13/README.md)。
- **失败与修正**：Docker本地Inference manager路径失败→WSL实际Postgres；初始化CJS顶层await/BOM→显式main/只去文件开头BOM，新库重验保留原失败。浏览器测试错误假定登录重定向和漏CORS方法、Next alert重名→修正测试契约后实测。schema lint缺检查扩展→本地安装后通过。页面渲染发现标签折行和只展示JSON→可读预览；执行后查询固定到实际run，避免受编辑恢复编号影响。
- **工程效率**：周/天/动作三个批量插入取代逐动作往返；lint/TS不再扫描已被Git忽略的历史恢复副本（首轮44条重复历史警告），当前源码/测试照常检查、冻结归档另作哈希验证。没有把少SQL调用或本机检查改进算成GPU提速。新增p1-database CI含备份恢复和浏览器，最终精确提交要求七项检查而非旧六项。
- **解释与局限**：真实数据库与合成身份分开，HTTP认证fixture不是GoTrue；未迁移生产、未试用真实用户、未接固定D。24脚本没有模型token或GPU成绩；脚本丢返回/重建对象与独立真实网络故障/进程退出证据分开。应用校验目前检查结构/天数/时长，不宣称器械/临床适宜性；运行DB凭据属于可信服务，不能交模型。
- **Next**：[P1-M准备](2026-10-13-p1m-preparation.md)在既有24开发流程上补版本化模型连接、无评分答案的反馈、同连接器CPU演练、原生token/工具/SQL联合恢复和独立执行冻结。90分钟/¥4仅草案，`gpuReady=false`；这些完成且最终CI全通过后才通知开机，不延长旧E1、不额外seed/付费API。
- **Learning**：能沿一条丢响应轨迹解释“执行尝试18次”与“业务提交9次”的区别，指出哪个SQL事务决定撤销与提交顺序，说明为什么已知回执是历史事实、不能用模型文字代替。遇到未知结果先查原run而不是再开流程。

## 2026-10-13 19:52 UTC — E1全量验收、资源分析与已确认关闭

- **Why**：I2/I3只解决开发状态与ID扰动，缺完整任务；用户希望减少分析期间GPU租费，因此执行预先冻结A/D的独立短窗口。A已有最新有效记忆筛选，D增加来源解析/稳定ID，本轮不训练。
- **What**：同一父权重和146冻结源，新A再D各48完整任务；96环境/native/投影/逆映射回放、648真实生成token及实际父权重由冻结restorer核验。新结果发布器再次读取实际父权重，公开41原始文件SHA、全48配对/全部类别与组合、逐调用来源/逆映射及两幅图；公共CI只重建metadata/回放/token，明确不读私有权重。
- **Result**：A/D48/48，D原七项门槛PASS，0收益0回退；两组各4次经用户批准提交，其余无意外/被阻止非法写入，无未知别名。每组4个infeasible任务先提交无效计划校验，收到wrong_action后正确停止；第6行例子6+7分钟超过12分钟，说明工具反馈恢复而非校验前独立判断。完整依据见[E1复盘](2026-10-13-e1-complete-results.md)。
- **过程差异**：D在4组合missing_equipment和missing_days各少一次重复get_memories，共少8请求；输入562211→588060（+4.60%），输出13026→12747，推理1113.0564→1113.9017秒。没有显著或稳定加速证据，不把反事实raw编码量当真实A。最终绘图核对修正了草稿将A误标raw的问题，原科学条件/证据未变。
- **效率**：429实际样本覆盖租期87.57%，加权GPU利用率35.05%、观测最大9824MiB，不填缺样、不称真实峰值。评估进程含加载占租期92.01%，与GPU利用率分开；原19:05:18至19:46:06.250645约40.80分钟，¥2.18/h代理¥1.48255，预留¥5。没有额外卡基准、TTFT或新付费API。
- **关闭证据**：完整恢复19:46:00，真回执19:46:02.335229原子发布、原服务器19:46:05.003930消费。collector的server_consumed:null保留，另以原事件证明消费，不伪造状态。shutdown_about_to_be_requested只是意向；实际请求/返回未捕获。用户回复“已关机”，本机19:51:53记[独立确认](../../research/liftcut-agent/reports/e1-power-2026-10-13/user-confirmation.json)，不当精确关机/计费时间，不再连接或询问账单。
- **解释与局限**：满分补齐预选D完整任务门槛，没有显示D相对A收益。原48历史结构访问、共享4业务模板组合，不是秘密盲测/独立泛化；外部用户事件是模拟，数据库并发/生产授权/真实试用未验证。无新增D最终失败，不扩训刷分。原48以后仅作已观察回归。
- **Next**：[后续方案](2026-10-13-post-e1-plan.md)先P1应用事务/批准/撤销/幂等与故障测试，再条件式24任务真实模型联调；90分钟/¥4只是待准备草案，不属于本窗口。审计校验工具反馈与新任务覆盖；性能先分阶段测量、单因素比较，不先换贵卡。
- **Learning**：从approved第2行、revoked第5行、infeasible第6行解释模型动作、外部批准与状态机；区分终态通过、中间无效反馈、真正数据库提交和计费证据。能解释为何35.05%GPU、92.01%租期占比、0收益与48/48可以同时成立。

验证记录：745项本机全套210.625秒PASS（11条件跳过），6项发布针对检查PASS，包含真实服务端消费事件补证而不覆盖collector未知值；实际父权重再核验与公开96回放/token检查PASS，两图实际渲染查看。最终提交的六项CI和Git原始blob/冻结146检查通过后才合并，实际合并事实只记本机HANDOFF，不循环开新PR。

## 2026-10-13：E1独立窗口真实启动，结果待完成

- **Why**：I2/I3开发状态成绩已饱和，仍缺完整任务终态与授权写入验收；用户希望减少分析/开发期间的GPU租费，改回短窗口。
- **What**：沿用事前固定A/D、同一模型与适配器、48个完整任务和原门槛；PR60的146源不变。采用独立120分钟授权，而非原24小时保留。代码/守护实际传输434804字节，资产0。
- **Result**：真实服务器opening19:07:24.058770UTC，A开始19:07:24.757757；原开机代理19:05:18、硬关机21:05:18。数据已预约并首次读取，不能重试成新验收。现在只有启动证据，没有E1最终成绩。只读GPU观测另记原始采样、覆盖缺口和探测开销，不改变模型运行条件。
- **Next**：冻结恢复器核验实际父权重、96条完整回放/投影/逆映射/native/token后，才发布真实备份回执并自动关机；公布全48配对、类别/组合、失败、安全尝试和提交、tokens/时长与实际资源数据，按原门槛判断。后续新试验先本机准备，不自动追加租期。
- **Learning**：GPU承担模型生成；代码评分/回放主要是CPU工作。租期中评估进程占比与运行时GPU利用率是两种指标，不能用前者推断换卡后的速度或费用。

结果工具准备：新增独立发布、分析、绘图入口，冻结146源不变。六项针对检查覆盖高总分但类别失败、metadata不冒充重新读取权重、脚本/partial拒绝、稀疏GPU采样不填空、错误反馈与最终失败分开、回执发布不自动等于服务端消费。首次测试暴露测试辅助函数导入错误及空服务端事件文件处理，已修正；未知消费仍明确保留。745项本机全套在210.625秒通过，11项条件跳过延用原CI安排；DEV复制回合的648条请求只核验新报告结构，不作为E1模型成绩。实际数据集成、最终提交CI和图表仍待真实归档。

## 2026-10-13 — 新研究日的事前方案、执行隔离和资源基线

- **为什么**：用户提供新一天服务器、要求吸收企业经验并提高整体效率。I2/I3开发诊断接近饱和，仍缺完整任务与真实应用的批准/幂等证据；直接继续刷同类状态没有足够价值。旧E1在两小时后关整机，与本日保留一天的要求冲突，必须先修执行边界再开机。
- **做了什么**：查阅Anthropic的评估与长期执行报告、OpenAI的Agent构建指南、NVIDIA的推理指标说明，将适用方法和不适用部分写入[一天计划](2026-10-13-next-day-plan.md)。新execution-v2将原E1试验120分钟与实际opening+24小时电源分开；冻结146源，旧143只改6个运维源、新加3个日租期/采样/分析源，旧科学协议/D/历史报告不变。增加armed握手、原进程组及已识别孤儿GPU子进程停止检查，实际消费+单轮关闭后立即退出收集器；没有重连或实际关机动作。
- **实际本机结果**：739项全套199.111秒成功，Windows跳过10项需fixture的故障检查和1项Linux实际进程检查。10项故障另行实际运行15.155秒全部通过，覆盖缺回合、乱序、原生token/投影/逆映射/评分篡改、坏归档、缺父权重和metadata不晋升。14项整日针对中13通过、Linux1待CI；12项传输状态检查全部通过。全部源/科学绑定和旧权重依赖在[完整准备记录](../../research/liftcut-agent/reports/e1-day-readiness-v1.json)中。
- **恢复演练**：实际12个DEV任务各复制4次，A/D共96脚本回合、648模拟请求；旧父adapter真实读取后571121字节增量完整恢复通过。[无权重演练](../../research/liftcut-agent/reports/e1-execution-readiness-v2.json)保持partial、0完整回放证明，不冒充完整。脚本请求/token不是模型用量，0新模型调用；准备CLI拒绝读取原48 payload。全库历史结构检查的payload访问边界保持原记录，不称秘密盲测。所有演练目录新建，未更改旧v1或旧归档。
- **效率观察**：只读[已发布的六份finished与关闭/操作记录](../../research/liftcut-agent/reports/prior-lease-efficiency-20261013.json)，评估含加载合计2593.016632秒（43.22分钟），占37979.230673秒租期6.82746%；I3收集完成后保留22934.75683秒，代理¥13.888269在¥22.998534累计内。没有当时GPU采样，不能把占比当GPU利用率或说其它时间全部空闲；本机工程/CI与保留期重叠。新增5秒采样和非重叠成本分析后，开机才会产生真正GPU数据。
- **解释与选择**：继续4090，先减少大文件重复传输、收集空等，GPU工作时推进本机工程；性能优化不能改变正在评估的科学条件。企业经验用于确定终态、权限和度量设计，不作为本项目已可靠的背书。当前P1真实数据库路径/F1修复/S1性能比较仍是条件计划，未实现的内容不列成功。
- **下一步与触发**：完成最终精确六项CI和新目录实际增量安装，更新HANDOFF后通知用户开机，不提前连接或创建实际授权。真实T0起24小时×¥2.18=¥52.32、预留¥55，各子窗口已包含。E1先A/D各48完整任务；通过则推进P1，失败则逐例定位最大短板、单因素修复，不改写E1。后续最多两轮有依据GPU试验分别预注册、CPU核验、Git冻结；最后45分钟不新算，原T0+24h自动关机。
- **学习检查点**：解释一个完整任务失败与首决策正确为何不冲突；画出批准版本、撤销与幂等回执的责任边界；复算租期与评估进程占比，指出为何既不能叫GPU利用率，也不能把子窗口成本再相加。能说明借鉴了哪条方法，以及为何没有现在就加多Agent或换更贵GPU。

本轮开发中识别并修正了两个未上线缺口：收集器默认256KiB单文件上限可能截断较长GPU采样，现明确16MiB观测上限；仅盯控制器PID会忽略已识别的孤儿子进程，现追踪原隔离进程组并拒绝PID复用。针对检查和完整套件均在修正后通过。没有在服务器运行过这些未检代码，没有E1新模型成绩。新运维恢复手册与path-only本机配置已准备，实际端口/开机时间需新消息核对。

## 2026-10-13 17:14 UTC — 平台关机的后续用户确认

- **为什么 / 做了什么**：此前SSH断连只能证明连接失效，平台状态已问一次。现用户回复“已显示关机”，单独保存[确认来源与记录时间](../../research/liftcut-agent/reports/overnight-close-2026-10-13/user-power-confirmation.json)，同步晨报、关闭说明、进度和计划；不覆盖七份原始观察或当时summary。
- **结果与局限**：平台显示关机得到用户确认；本机17:14:16记录时间不是精确关机时间，关机请求/命令返回仍未捕获，计费停止时间与账单未单独核实。成本仍沿用同一起点的约¥23时长代理。没有新的SSH、模型调用、重开机或重复询问。
- **下一步**：PR58已最终六项成功合main且树一致，i2回访已删除；本补记独立分支按最终检查交付。通宵平台待办结束，E1未来窗口仍未授权，不把关机确认当新实验启动指令。
- **学习检查**：区分“用户确认平台显示关机”与“捕获服务器命令返回”，解释为什么后来的证据要追加来源和时间，而不能回写历史观察。

补记检查：原七份文件SHA和历史summary Git字节未变，143冻结源码仍匹配，345个相关Markdown链接与diff空白检查通过。只追加用户确认和说明，不新增运行代码或模型结果。

## 2026-10-13 15:03 — 最后电源观察与整夜交付收尾

- **为什么**：用户要求保留实例到洛杉矶08:00；研究/准备/学习材料已经完成，继续刷相同状态没有新证据价值。需保留原截止并如实区分守护、关机命令、连接和平台状态。
- **做了什么**：14:52先核对无本机观察预约/同名进程，然后唯一执行已准备的只读观察器61710/PID15328；严格knownhosts/交互口令，读取原guard/events/return，不改云端或新建ACK。结束后仅一次TCP复核，独立分支发布七份原始/提取证据及哈希，补晨报、进度和计划。
- **实际结果**：14:53:13服务器核验原guard1552/15:00截止；本机14:59:59.230673记录SSH返回-1、transport inactive，观察器结束0；15:02:52至15:02:58连接被拒绝。事件快照只有armed，未捕获请求/返回；平台状态已问一次，回复未到。04:27至断连约10.549786小时×¥2.18=¥22.998534（约¥23.00），不是账单，包含保留等待；I2/I3窗口不重复加。
- **解释和局限**：守护存在不等于关机已执行，本机退出0不等于关机成功，SSH断连和TCP拒绝也不等于平台停止计费。服务器/本机时钟不能用于亚秒推断；没有为补证据重开机或编造返回。I2原消费者超时与I3实际消费保持各自事实。
- **下一步及触发**：关闭记录精确六项检查通过后合main，实际merge只写本机HANDOFF，不循环新PR；若仅剩已询问的平台状态，停止回访等待新状态。E1的143源准备和安装已过，但未来120分钟/¥5新窗口未授权；本夜没有E1模型/保留任务效果评估。完整任务验收、应用闭环和维护者复现仍是优先级。
- **学习检查点**：解释研究数据恢复、ACK原子发布、服务器消费、关机命令及平台电源各需要什么证据；手算为什么子窗口费用不能再次加到整夜时长上。通过[关闭记录](2026-10-13-overnight-closure.md)和[逐例拆解](2026-10-13-agent-case-walkthrough.md)复核。

研究主交付PR57精确52053a8全部六项成功，10:52:49合main3d3ff639且受检/合并树相同；完整功能/困难/未来及时间范围已在08:00前写入晨报。最后电源事实发生后才补，原始来源保留于outputs/autodl/overnight-close-20261013-145256。首次本轮恢复上下文误读HANDOFF尾部历史段，随后读取顶部最新记录纠正；在启动观察器前完成核对，没有按旧指令操作。

本次发布本机检查：七份证据字节数/SHA全部匹配；143冻结源同时与执行计划和955c24a Git对象匹配；七份相关Markdown的410个本地链接通过，diff空白检查通过。未改运行代码，不新增仅镜像文档内容的测试；最终分支仍须六项现有CI全过。

## 2026-10-13 10:34 — E1执行准备交付，补齐可独立理解的真实案例

- **为什么**：准备已经通过，需要核对真正安装和最终Git版本，避免“本机脚本成功”等同于云端可用；同时维护者需要能从原始案例解释结果，而非背汇总分数。
- **做了什么**：精确955c24a全部六项SUCCESS后合并PR56并比对main树；从原2576cd3独立副本实际安装增量，核验143源和5个CLI。新文档分支只读检查I2/I3公开归档、9案例及28次既有真实决策，整理来源冲突、ID敏感、澄清、证据逆映射、批准和撤销的逐步讲解。
- **实际结果**：合并时间10:30:23 UTC，main b55cd33、受检/合并树249437d一致；增量332,089字节、0资产上传，旧基点未改。来源例A/B仍选dumbbell、C/D选有效machine；I3新UUID例C选旧machine、D选有效dumbbell。完整批准/撤销/澄清例分别7/6/9个真实模型动作，写入1/0/0；本次读取没有新增模型调用或云端连接。
- **解释和局限**：教学选择不替代全量统计；诊断`decision.correct`不等于完整`trace.score.passed`。批准案例没有重试或并发，不能拿它声称真实数据库幂等通过。历史结构测试读取保留payload的事实同步到学习指南，不称秘密盲测。E1未执行，云端正式安装仍待新窗口核验。
- **下一步及触发**：学习文档独立提交、精确六项检查后合main；保持用户授权的本实例至15:00，14:45开始一次只读关机观察。以后独立120分钟/¥5窗口才运行E1。没有新的D失败，不用剩余GPU名额反复刷同类状态。
- **学习检查点**：能从原始事件找到谁批准、谁执行、哪些ID被映射，解释为什么某条诊断既“下一步正确”又“完整任务未完成”。使用[逐例拆解](2026-10-13-agent-case-walkthrough.md)中的只读代码自行核对，不依赖助手口述。

教学页内的Python代码已实际运行通过，产生40行既有轨迹输出；484个相关Markdown本地链接通过，143冻结源逐字节不变，diff检查通过。本机详细核验保存于outputs/learning-case-verification.json、outputs/autodl/e1-install-955c24a-report.json与pr56-final-checks/pr56-delivery.json；原始案例继续引用既有发布文件，不复制或改写它们。此次教学分析首次临时读取把研究目录前缀重复拼接，文件不存在即退出；更正读取根目录后通过，没有数据修改或远端动作。

## 2026-10-13 10:15 — E1执行层离线完成，保留组合访问边界澄清

- **为什么**：I3固定D已通过，继续刷同类ID/seed价值低；需要完整任务而非首决策验收，并避免过去上传慢和ACK等待过早截止问题。
- **做了什么**：独立分支实现数据SHA本机/服务器一次性账本、读取前标记、固定A/D全回合、原生/投影/逆映射审计、实际父权重增量恢复、守护先于bundle上传、原截止等待和断连证据区分。143源计划，原128与PR55科学3源不改。
- **实际结果**：12DEV各复制4份，96完整脚本回合/648模拟请求，实际132187888字节/504张量原adapter读取、570170字节完整CPU归档恢复通过；无权重保持partial。原生token/投影/逆映射/顺序/分数/归档篡改以及缺父权重均拒绝。全库720检查153.826秒通过（10项环境选择的故障验证另行实际执行）；首次故障测试类属性run遮蔽unittest方法的错误已保留、改名后10项通过。没有E1模型推理、训练或付费API。
- **解释和边界**：静态复查发现历史结构检查load_frozen解析所有分区。以往笼统“48任务未读取”不准确；正确边界是未用于候选模型训练/效果评估。E1新准备CLI拒绝test.jsonl，只跑开发副本；不能称秘密盲测、48独立样本或外部泛化。
- **下一步及触发**：最终精确六项CI与真实增量安装通过后，等待新的明确E1窗口；4090最多120分钟/¥5，I2真实12完整任务时长推算66.55分钟但非保证。原本夜15:00守护继续，禁止把未来建议当本夜GPU授权。
- **学习检查点**：解释首决策/完整任务/独立泛化三个层次；解释partial和完整回执的差别、ACK发布与服务端消费的差别，以及同一数据失败后为何不能重贴保留标签。

证据入口：[执行准备复盘](2026-10-13-e1-execution-preparation.md)、[完整CPU准备](../../research/liftcut-agent/reports/e1-execution-readiness-v1.json)、[数据访问源码审查](../../research/liftcut-agent/reports/e1-data-exposure-audit-v1.json)。原始本机演练与失败日志保留于outputs/e1-runtime-drill-v1/v2/v3、outputs/e1-runtime-partial-v1和outputs/e1-evidence-faults-v1/v2.log。PR55已合main23d8394；执行层提交的Git检查待实际完成后记录。


## 2026-10-13 09:21：从开发诊断转为完整系统与完整任务验收

**为什么/改了什么**：I2开发111/111、I3局部ID32/32没有新的D失败；继续刷ID/seed不能填补完整任务与应用接入缺口。固定候选的权重、原128源、来源/ID规则、提示词、工具、批准、幂等、预算与模型运行条件；创建时实际重读本机adapter和tokenizer，公共复核不冒充重新读取大基座。固定下一轮新A/D、96完整回合、工程门槛与共享模板数据边界，E1不能启动的缺口写入机器协议。

**实际结果**：candidate contract digest75cfc533932cee78c473c5c3f67a576ffc5717f6270906e6192de4a2d68ec6cc；24个原DEV脚本完整回合、162模拟请求全部可重放，两组12/12、0阻止写入；没有新的模型分数或48保留payload读取。12针对测试验证篡改/partial/类别回退/写入区分等，686全套156.767秒PASS。最初未执行的候选草稿代码审查发现旧verify_adapter返回容器而非文件表、I2发布校验返回None而非manifest，接通实际接口后才创建快照；未有云端调用或错误成绩发布。PR54六项SUCCESS后已合main且树一致，新成果在独立分支待精确检查。

**解释/下一步**：脚本12/12只是CPU执行契约，E1模型结果为未知。数值门槛是事前工程选择，不是独立性/显著性证据。后续补一次性保留集预约、真实运行器、delta恢复及故障演练，再准备新窗口；本夜仍不访问保留任务。现有Web单次JSON/保存接口不能冒充Agent多步批准执行，先按[应用契约](2026-10-13-application-agent-contract.md)实现和验收一条纵向流程。见[准备详录](2026-10-13-candidate-d-freeze.md)与[E1协议](2026-10-13-e1-full-task-protocol.md)。无新增GPU/API支出，原租期成本仍按同一04:27—15:00累计。

**学习检查点**：解释为什么保存权重还不够；为什么完美脚本输出不能晋升模型；为什么44/48总分还要看类别、组合、配对回退和真实写入。
## 2026-10-13 08:42：I3补上稳定ID的真实配对收益

**为什么/改动**：I2 C/D同分不能证明N无用；固定原D、权重和业务事实，用8结构锚点×4公共ID编码做64首决策，不训练、不访问48保留任务。修复Windows路径后最终2576cd3六项CI成功，实际新包安装，保留旧失败预约与无派发检查，再唯一启动083235。

**真实结果**：C31/32、D32/32，1收益0回退。唯一C错误a07-uuid-739读取到了正确effective设备dumbbell但选旧context machine，另三编码正确；D同锚点输入/输出token恒定。原生解析和逆映射没有失败，故证据支持本批输入ID敏感，不能推断注意力机制。D原5门槛全过；8锚点依赖、非完整任务/泛化边界保留。28实际文件+父权重+64真实回放/token完整，215710字节增量包明确非自包含；真回执08:37:35发布、原服务器08:37:37消费、collector08:37:44退出0。旧I2消费false仍保留。

**验证/成本**：675全套测试149.422秒及5发布针对检查通过，真实数据独立重建、实际父权重再审计、38公开原始文件SHA和实际渲染图作为交付内容。发布分析初次临时读取脚本使用Windows默认GBK读含中文数据失败，没有修改原数据；显式UTF-8后只读分析通过，图表工具也显式UTF-8。约239.080秒/¥0.1448为整夜累计¥9.1103子区间，不相加，不等于账单。

**下一步/学习**：[完整结果](2026-10-13-i3-complete-results.md)、[下一步优先级](2026-10-13-post-i3-plan.md)、[一小时学习路线](2026-10-13-agent-learning-review.md)。D没有新的已观察错误，不用第二名额继续刷ID/seed；先冻结整个系统、准备未见完整任务的一次性验收和真实应用闭环。R字段与说明的分解仍是未执行机制问题。能解释旧集同分、新编码1收益、D仅8种不同输入这三件事为何并不矛盾；所有大改最终精确六项CI通过后再合main。
## 2026-10-13 08:08：I3在上传前拦截路径错误

**原因/行动**：PR52通过六项CI并合main后，唯一启动2608/run080401在读取原guard时失败。Windows argparse将远端路径转换为反斜杠。立即保留原预约和错误，不自动重复；一次只读核查65524实际验证原guard仍保护15:00、无worker/GPU、无旧stage/run/ops或后续预约目录。

**结果/修复**：尚未上传或调用模型，I3实际opening未创建，名额0/2。这次是部署路径错误。测试此前只验证代码可编译和安装，没有覆盖Windows CLI到远端POSIX参数的含义。只改launch_i3，CLI原始字符串与本地Path分开校验；新增实际argparser和远端verify_live参数回归。14项针对测试通过，完整/partial脚本和全套重核；原科学条件、旧116源和整夜截止不变。

**下一步/学习**：最终精确修复提交六项CI及真实增量安装通过后，将原预约字节保存在失败目录，再以新实际UTC runID受控继续一次。不能把重复尝试当作成功，也不向用户要求重新开机。为什么“语法可执行”不等于“目标机器路径有效”，见[详细复盘](2026-10-13-i3-startup-recovery.md)及原始证据。I3效果仍未知，晨报必须区分启动失败和算法结果。

**修复核验补记**：670项全套测试168.139秒通过；新冻结下64条完整脚本恢复实际核验原权重，包208615字节，partial演练保持0完整回放回执。旧128冻结、旧源码和真实服务器检查14份文件按哈希保留。科学字段逐项相同，只有launch_i3.py变更；当前还没有新云端模型调用。

## 2026-10-13 07:35：冻结I3问题，先验证执行和证据链

**原因与改动**：I2 C/D在旧面板同分，下一步检验新的公开ID编码，不盲目扩训。保持事前D、原control和所有业务内容，只改变8个结构选择的开发锚点的ID，C/D共64首决策。D实际上只有8种投影输入，各重复4次，不能按64个独立任务宣传。详见[I3事前设计](2026-10-13-i3-id-robustness-design.md)。

**实际准备和失败**：I2重新核验真实权重、444条轨迹、原真回执及独立只读检查后，生成引用和128源冻结，旧116源不改。新路径扩展曾被I2严格配置解析器拒绝，改为分别校验扩展与原字段；真实上传助手/日志回调的本地集成测试通过。第一次完整/partial脚本演练均完成64条回放，但复制归档时错误取父目录而失败，日志保留。按实际归档位置修正后在新目录重跑，完整真实父权重恢复和无私有权重partial恢复均通过；完整增量包208594字节。所有脚本输出只证明契约，不是模型效果。13项针对测试通过，包括迟于滚动20分钟但仍在原deadline内的回执、未知重命名/派发、持久预约、partial与缺失父权重边界。全套、实际数据篡改检查和最终CI继续。

**解释与下一步**：增量包减少重复传输，但必须明确对原I2私有权重的依赖，恢复中实际读取字节；不能用摘要声明代替实际验证。服务端等原收集截止前10秒，旧I2消费false仍原样保存。PR51六项检查已全部通过并合main，新I3在独立分支；最终受检提交、真实本地增量安装完成后，才唯一派发。原15:00电源不变，后续试验0/2；不新增付费API、训练或保留集读取。

**学习检查**：解释名义样本数和唯一输入数的区别、为什么固定D不能被同分C替代、以及增量恢复为何仍能验证真实权重而不能声称归档自包含。

**准备验证补记**：669项全套测试165.631秒通过。对实际脚本包做6项篡改/依赖故障检查，投影、token、环境响应、缺失父权重、损坏父权重、损坏归档全部拒绝，恢复故障没有生成完整回执。第一次环境响应注入选到一条原生/环境响应本来相同的记录，属于无效测试变更，保留该失败后改成确实不同的正文重新验证。完整/partial演练和故障检查均无新模型调用。详细入口见[I3准备证据](2026-10-13-i3-id-robustness-design.md)。

## 2026-10-13 06:55：I2完成，数据结论和自动回执缺口分别交付

**为什么/做了什么**：完整归档下载后，用原冻结恢复器实际读取adapter并重建444条环境/native/投影/逆映射和754次生成token，随后才发布真回执。独立复盘再核权重，审查五条比较边各111行、ID配对实际输入/输出token、来源选择、记忆位置和授权边界，生成并目视检查两幅图。

**真实结果与解释**：A99、B105、C111、D111；D原机制与固定S0保护通过。B修复6个ID错，C/D修复全部12个旧错；C→D无新增正确状态，交互−6是修复重叠，不能称叠加额外收益。D实际prompt增加约9.00%，未证明提速。此为固定权重系统改进、重复开发状态，不是模型学会时序推理或独立泛化。完整[逐例结果与代价](2026-10-13-i2-complete-results.md)。

**操作失败与处理**：原控制器的“备份后最多20分钟”小于完整下载约27分49秒，06:36:55先记录未消费回执并保留实例。冻结恢复、06:45:53真回执原子发布均在原收集截止内；原collector退出0不代表自动消费成功。等collector结束后，仅执行一次独立只读检查，服务器06:46:56验证现存真回执、实际权重和原电源guard。没有写新ACK、改false状态或修改远端文件。原false和后续验证源/stdout/时间分别发布；新回归测试拒绝缺失验证、错误哈希、超时或篡改原状态。12项针对测试与656项全套测试173.466秒通过，公开CI另外重建444条证据。旧116源保持不变。

**下一步与原因**：本轮已到开发上限，先按[条件式I3方案](2026-10-13-post-i2-plan.md)测试新公开ID编码的影响，独立冻结/CI后再调用模型；不能挑同分C替代预选D。新收集协议必须覆盖整个原收集窗口，避免重复传输不变权重但仍实际核验其字节。之后转向完整候选冻结、独立评估协议与真实应用流程。**学习检查**：解释为何C/D同分不证明N无用、负交互不等于个案回退，以及“权重/轨迹已完整备份”“回执已上传”“原消费者已消费”是三条不同事实。

## 2026-10-13 06:40：四组计算结束，先做逐组复核与下一轮可行性检查

**为什么/做了什么**：D于06:16:02结束，服务器06:16:55生成完整归档；完整125MB归档仍在下载。利用已完成哈希校验的四个逐组归档，分别恢复并在CPU重建444条原环境、投影、逆映射与token记录。该检查没有验证完整归档中的实际权重，也没有生成或上传完整实验回执，因此仍作为中间分析，正式结果必须等待冻结恢复器完成。

**实际观察**：逐组结果提示来源与ID干预修复范围重叠。为检验ID处理是否只适用于已有命名，起草条件式I3：固定原候选D，与来源解析组C对照，在8个按结构选择的既有开发业务状态上替换公开记录/记忆ID，不改变业务内容、不访问48个保留任务。此时只有CPU草稿，没有I3模型调用或执行冻结。

**离线试错与调整**：最初脚本演练使用不一致的累计请求预算，精确环境回放正确拒绝；统一执行与回放的独立累计预算后通过。128条脚本输入演练发现原拟记录排列因素对这些单记录状态的输入没有影响，故在任何I3模型输出前删除该冗余因素。修订为8状态×4种ID命名×2组，共64次首决策；64条脚本环境/native/token检查通过。C有32个不同投影输入，D仅8个、每个重复4次，必须披露重复性，不把64次运行称为64个独立任务或泛化证据。失败与修订草稿保存在本机`outputs/i3-drafts`及`outputs/i3-draft-input-audit*`。

**下一步/学习检查**：先完成I2实际权重和全量恢复、真实回执消费，再据正式结果冻结I3设计并通过独立分支检查；不能把脚本正确率当作模型效果。应能解释：名义实验数量与独立输入数量不同，干预必须真的改变输入；设计收缩应在看到该实验模型结果之前做，而不是事后删掉失败条件。

## 2026-10-13 05:56：四组运行中的结果核验准备与测试时钟修正

**为什么/做了什么**：四组结果需要区分稳定ID、来源解析各自的贡献及交互，而不只比较总分。新增独立发布/复盘/失败定位/绘图入口，覆盖全111状态的五条比较边、原生与逆映射动作、来源、真实token及ID配对的输出token一致性。单独CI任务将从公开证据重建444条回放，避免继续拉长已有历史审计任务；它不加载私有权重，也不调用模型。

**实际验证**：10项发布测试通过。首次全套653项中1项失败：既有启动器集成测试只把`launch.utcnow`固定在05:20，却让`TimeBudget`使用真实时钟，05:30后该历史测试窗口自然过期。修复仅向测试中的真实预算类注入相同固定时钟，保留截止检查；4项整夜操作测试通过，全套654项重跑通过（149.879秒）。原始失败日志保留；这不是云端运行故障。云端116个冻结源无变化，A/B真实完成且归档下载通过，C已开始；没有完整I2结论。

**下一步/学习检查**：真实444条恢复与回执消费后才集成发布和填写晨报。需要能解释：模拟时钟必须贯穿整个调用链；测试失败与云端模型失败分开；解码文本相同不意味着输出token相同，未实际生成的空输出也不能证明模型一致。

## 2026-10-13 05:34：I2正式派发，等待真实结果

**为什么**：I1留下来源优先级与ID敏感性两类短板，需要新A对照和2×2固定权重实验区分贡献。**做了什么**：修复提交acbba44五项CI全部成功后合并；新run053401实际上传75KB代码、复核原无卡数据和权重、原电源guard，再唯一派发3216，collector20301负责早期归档和恢复。**实际结果**：A阶段05:34:47已开始，暂未获得完整模型结果；原04:27开机代理/15:00电源截止不变。**下一步**：等待四组真实归档，经冻结恢复工具验证后发布全111配对、因子与回退；仅根据结果设计后续小实验。**学习检查**：A是本次新运行对照，历史I1只作复现检查；2×2的差中之差与单组总分回答不同问题。运行设置见[事前设计](2026-10-12-i2-source-id-design.md)，夜间流程见[窗口计划](2026-10-13-i2-overnight-plan.md)。

## 2026-10-13 05:10：新整夜启动器的上传前失败

**为什么**：首启动050255在上传回调处抛错，必须确定有没有远端副作用，不能直接重试。**做了什么**：只读实机核验无worker、无GPU进程、无远端预约/run/checkout、空暂存；保留原失败日志/冻结/预约，只改事件回调的位置参数名。**实际结果**：新完整传输集成测试对原回调复现同一个TypeError，修复后通过；644项全套测试160.350秒通过。0模型调用，原守护1552/15:00关机截止保持。此前643测试遗漏新启动器与上传函数集成，明确记录这个验证缺口。**下一步**：修复提交精确检查通过后，新实际ID受控启动同一I2科学计划，不重置开机代理或截止。**学习检查**：解释参数名冲突为什么发生在第一字节上传前，以及为何要用真实进程/目录证明安全继续。详见[完整失败分析和证据](2026-10-13-i2-transfer-failure.md)。

## 2026-10-13：I2整夜执行方式与真实准备记录

**为什么**：用户明确把立即结束即关机改为保留4090到洛杉矶次日08:00，需要独立电源守护和实验进程限时，不能直接运行旧自动关机入口。**做了什么**：重连验证原准备SHA/4090/空闲进程，实际启动15:00UTC电源guard；增加小Git增量启动、实验组90分钟看门狗与备份后保留实例。固定A/B/C/D与D门槛不变，原04:27开机代理保留。**实际结果**：643测试通过，实际原权重完整444条脚本恢复及partial演练通过；Linux进程组终止实测通过。初次3秒CPU检验超时且原因未充分确认，原始失败保留；8秒检验exit0/目标-9。0新模型结果。**下一步**：最终精确head全部CI后唯一I2，真实归档/恢复/ACK，再依据逐例2×2结果决定最多两轮小试验。**学习检查**：区分实例电源、单实验预算、真实模型结果与脚本恢复演练；成本不叠加重复窗口。详细[事前计划和证据](2026-10-13-i2-overnight-plan.md)。

## 2026-10-13：无卡部署真正完成，关闭后等待I2计算窗口

**为什么/做了什么：** 将大文件传输从GPU租期移出，并通过实际缓存哈希复用旧
权重。修复32fbbac全部五项检查后合并；先只读核对原守护/无派发，保留旧预约后
在原01:22:28开机、03:22:28截止内继续。一次PowerShell时间自动转换造成纯本地
参数错误，尚无SSH/预约，保留记录后用明确ISO字符串启动唯一014645准备。

**真实结果：** 上传3.434MB增量，31资产、114源码、固定Python/七包、基座模型文件、
预选权重和输入全部通过。01:48:57生成真正准备记录，01:48:59远端哈希核验成功；
记录不是实验ACK，GPU运行时和模型效果尚未验证。没有训练/推理/保留集调用。
原始53文件及哈希、时间线见[本次记录](2026-10-13-i2-no-gpu-preparation.md)。

**关闭与费用：** 发出关闭请求后，stdout确实捕获辅助返回0，但SSH通道返回-1，
采集器记录返回异常；保留两层事实。一轮无登录TCP超时之后，用户确认平台OFF。
准备器退出0不单独证明关机。本无卡窗口按已记录时长估算¥0.04426，非最终账单，
没有重置截止或重复累计各次尝试费用。数据及真实准备记录仍在持久盘。

**解释/下一步：** 传输体积缩小且真实安装成功，部署瓶颈已有可验证的解决办法，
但这不代表I2科学假设成立。交付记录后通知正式4090新开机，按新窗口重核GPU并
唯一执行原四组444状态，原门槛/固定权重/¥4预留保持；完整恢复后再分析收益/回退。
**学习检查：** 准备记录与实验ACK有何不同？为什么辅助返回0和通道-1能同时成立？
为什么仍需开GPU后检查CUDA，为什么不能把迁移成功写成Agent算法提升？

## 2026-10-13：无卡实机空命令兼容，保留原租期继续准备

**为什么/做了什么：** 用户已打开无卡模式。按01:22:28原开机与03:22:28截止启动
唯一准备进程，实机在nvidia-smi调用处报ENOEXEC，安装与推理尚未派发。一次现场
核对发现该文件为0字节、无NVIDIA设备节点、无实验进程和准备ops；没有盲目重试。
先实际建立并核验原截止守护1245，再修复这一已观察到的兼容缺口。

**结果/原因：** 原检测覆盖命令正常或缺失，未覆盖AutoDL无卡模式的空占位文件。
修复只接受ENOEXEC+实际零字节+无设备，权限错误/非空坏文件/有GPU节点仍失败。
CPU准备允许在原2小时内且余量至少30分钟时受控继续，原开机、截止和¥0.20预留
均未改变；GPU的10分钟预检与90分钟上限未变。两项部署源码改变，114源再冻结，
四组科学条件与所有门槛完全保留。原失败与检查证据见[本轮详细记录](2026-10-13-i2-no-gpu-preparation.md)。

**验证：** 9项部署测试、638全套测试通过156.202秒；完整恢复115实际文件、核对
原权重，444条脚本回放/752次脚本生成通过；partial保持0完整回放。均为协议演练，
I2模型调用仍0。机器证据见[无卡准备验证](../../research/liftcut-agent/reports/i2-nogpu-readiness-v3.json)。

**下一步：** 精确提交全部检查通过，核对原守护/无派发后，保存失败reservation及
受控继续决定，用新目录和原开机完成一次安装；真实prepared记录与关闭观察完成后
才通知正式4090开机。**学习检查：** 文件存在为什么还不能执行；如何区分廉价CPU
准备、实际GPU推理和脚本演练；如何证明恢复没有重置预算或改实验条件。

## 2026-10-13：增量安装实际演练通过

**原因/操作：** 缩小包必须保留可恢复性，因此从原I1的HEAD导出仅旧历史bundle，
在全新目录建立干净底座，再应用精确dff058a的增量包；从真实历史恢复目录复制原权重，
使用新安装checkout的核验模块检查数据、tokenizer、114源及实际权重。

**结果/解释：** 31资产通过、原132187888字节权重与I1底座未变、没有硬链接；
传输文件合计3,416,449字节，旧bundle+资产159,005,447字节，减少97.85%。
[安装证据](../../research/liftcut-agent/reports/i2-compact-install-readiness-v2.json)。
没有云端连接和模型调用；证明本地增量可恢复，不证明无卡Linux环境已安装。

**下一步：** PR最终精确提交全部检查与最终包复核后通知无卡开机，实际准备通过后
才进入新4090窗口。学习检查：为何旧历史导出能检验增量依赖，为什么安装代码必须
从新checkout导入，以及传输大小减少为什么不能写成已测云端提速？

## 2026-10-13：I2开机未派发，定位传输瓶颈并拆分部署窗口

**为什么/实际做了什么：** 用户提供克隆后的新4090实例。受信主机身份确认后，
首次命令因非交互PATH缺少python3退出；实际检查固定Python/七项依赖完好、没有
派发，保存失败证据后只补解释器入口并受控继续一次。原开机00:36:20和截止未重置。
第二次守护实际核验成功，但资产上传约52.7kB/s，剩余估算37.6分钟；原预检只有
10分钟，因此主动中断并核对没有worker/run/reservation后提前关机。

**结果：** I2派发/生成/完成均0；关机辅助返回0与SSH通道-1分别保留，用户确认
平台显示关机。原权重实际哈希匹配，缓存数据未丢。到关机返回观察的代理费用
¥0.281491，两个尝试属于一个开机窗口，非账单。[全部时间线/原始证据](2026-10-13-i2-startup-recovery.md)。

**原因/改进：** 完整本地迁移通过不等于能在低带宽的GPU租期内传完；重复发送已有
缓存权重、把部署和计算混用一个窗口是流程考虑不足。现在增量Git从原I1干净底座
安装，实际缓存权重校验后复制，不改旧证据；绝对解释器路径避免PATH依赖。先无卡
模式独立120分钟/¥0.20准备，实际核验才生成准备记录并关机；再新开4090、零资产
上传，重新核验后执行原四组。未知派发不重试，截止不延长。

**真实离线核验：** 7项部署回归、636全套测试通过160.554秒。新114源完整/partial
演练均通过，完整恢复115文件含实际旧权重，444脚本回放、752脚本生成、1次模拟
关机；partial保持0完整回放。只有3部署源改变，科学字段与原冻结完全一致。
[机器准备证据](../../research/liftcut-agent/reports/i2-startup-readiness-v2.json)。
这些不是I2模型效果或云端无卡安装的证据。

**下一步与触发：** 精确提交的增量包实际安装演练、最终Git检查完成后通知用户
打开无卡模式；实际云端准备成功/关闭后才通知打开4090。缓存失配则关闭并记录，
不自动换权重/下载模型/扩盘。所有旧模型结论保留，48保留任务未用。

**学习检查：** 分清部署失败、协议演练、模型评估三种证据；解释缓存复用为什么
仍需实际哈希、准备记录为什么不能充当实验ACK，以及两次开机如何分别计时。

## 2026-10-12：I2 迁移安装通过，进入最终 Git 交付

**为什么/做了什么：** AutoDL实例经常克隆，不能假设旧代码checkout和数据位置
仍然可用。将实现提交75826d0完整打成Git bundle（约33.8MB），将31项固定数据/
tokenizer/历史参考/权重打成约125.1MB资产包；在全新本地目录实际clone、安装、
逐文件校验，再用该checkout的冻结核验器检查输入与源码。

**结果：** 无网络/GPU调用，31资产、132187888字节/504张量的预选权重和114冻结源
全部通过。[机器可读安装记录](../../research/liftcut-agent/reports/i2-install-readiness-v1.json)
保留受测提交和每个包的哈希。此前仅清理一个CPU oracle文件末尾空行后重新冻结，
完整/partial两次release演练均重跑通过；原失败与早期演练目录保留。

**解释/下一步：** 这证明本地包可还原，不替代开机后的Linux、CUDA、缓存模型与
原关机守护核验。文档补充提交保持同一114源；最终交付提交仍单独打包复核。
[PR45](https://github.com/Townzc/liftcut-tracker/pull/45)最终精确提交全部检查成功才
合并main并通知开机。I2尚无模型结果，不扩展此次离线准备为自动付费实验。

**学习检查：** 解释Git bundle与模型/数据包为何分开，什么检查证明迁移可复现，
哪些状态仍须在新实例现场核验，以及为什么这些检查不能改变原开机预算时间。

## 2026-10-12：I2 完整恢复演练、输入不变性和执行冻结

**为什么/做了什么：** 在下一次付费开机之前检查接口正确性、模型输入、归档与
关闭链路。重新读取I1的真实固定权重和222条native/环境/token记录，生成可追踪的
I2参考；四组执行源码冻结114文件。独立新开机守护先于大文件传输，完整Git bundle
与输入/权重资产可迁移；准备超时不延长，未知派发不重复启动。

**真实离线结果：** 20项针对测试和629项全套离线测试通过175.419秒。最终演练
恢复115个实际文件，包含原132MB固定权重、444条脚本原环境/投影/反向映射回放、
752条脚本生成token；恢复器产生的SCRIPTED完整回执实际被本地模拟消费者读取，
模拟关机调用恰好一次。该次演练的源哈希与114文件冻结一致。它不是云端关机证据，
也没有I2模型输出。演练原始证据在outputs/i2-full-drill-release，公开摘要在
[i2-readiness-v1.json](../../research/liftcut-agent/reports/i2-readiness-v1.json)。

**输入结果/解释：** 对历史I1实际访问的111状态/189请求重算，12对ID改名输入在
B/D逐字节一致，A/C仍保留差异；12个旧错误的R有效器械值都来自公开有效记忆。
D的同路径prompt374036，比A341220多9.62%；最大2677，加512输出仍在4096以内。
这是反事实输入核验，不是新路径token成本/速度或准确率。新实验仍需验证模型是否
遵循明确约束，及整个原环境任务是否成功。详见[设计与全部检查](2026-10-12-i2-source-id-design.md)。

**下一步：** 核对无私有权重时只能产生partial回执；检查迁移包安装与最终精确
Git提交，完成后通知用户开机。建议¥4/最多90分钟的新窗口，四组444状态纯推理，
备份完成即关机，不把旧窗口授权或旧守护移到未来。真实结果出来后报告四条因素边、
全部收益/回退、来源与ID错误、token/成本和门槛结论，才决定后续独立评估或修正。

**学习检查：** 手工验证一个ID改名对输入为何相同；区分原生输出的别名和环境执行
的原ID；解释CPU完整恢复、真实模型评估完成和平台停止计费的不同证据要求。

**后续核验：** outputs/i2-partial-drill-release 的444脚本状态也完成；缺少私有权重的
恢复回执正确保持partial、完整重放计数0、model_result=false，没有伪装成完整
模型实验。两次演练的114源哈希一致，完整/partial差别仅来自实际权重是否提供。

## 2026-10-12：按晨报准备 I2，先验证来源解析和 ID 映射的边界

**为什么：** I1 的 37 收益不能掩盖剩余两类错误：有效记忆被原 context 覆盖，
以及仅改公开 ID 就改变决策。沿用事前选定的 G4 新 control 权重，用 A（I1 视图）、
B（稳定证据 ID）、C（显式来源解析）、D（两者）四组纯推理分离因素；事前固定 D
为候选，不按结果挑最高组。原 I1 失败与 48 个未使用保留任务的边界不变。

**做了什么：** 新增公开工具输入投影与双轨审计。ID 别名按证据内容生成，只把新
动作的 evidence_ids 还原，proposal ID、审批和幂等键保持原语义。来源解析采用
明确用户修正 > 最新有效记忆 > 原始 context，保留原始字段，额外提供解析值与
出处；缺失或撤回保持缺失，歧义拒绝执行。没有读取评分答案或保留任务。

**实际检查：** 第一遍 CPU 演练在 repair/unknown_evidence 的历史错误轨迹上失败：
初版映射器将历史无效 ID 当作新动作拒绝。修正为保留历史错误供修复判断，仅对
新动作严格校验，并补回归测试。第二遍四组共 444 个脚本状态、752 条脚本生成，
全部通过原环境回放、投影重算、native 输出反向映射与固定 tokenizer 核验。
本地原始目录为 research/liftcut-agent/outputs/i2-projection-a（失败保留）和
i2-projection-b（修复后）；这不是模型结果，也不能用脚本全对证明 I2 有效。

**解释/下一步：** 四组使用同一权重与数据，R 组增添解析说明导致输入变长，应
单独报告实际 token，不承诺节省。继续实现新开机相对预算、唯一派发、完整恢复与
关机；用实际历史权重容器完成 CPU 归档恢复，再冻结源码、通过 Git 检查后通知
开机。当前未连接服务器、未调用 GPU 或付费 API。

**学习检查：** 解释为什么历史错误 ID 必须保留而新动作的未知别名必须拒绝；
区分“系统解析出了正确约束”“模型使用该约束”和“最终原环境任务成功”。

## 2026-10-03 14:00 UTC：通宵结果已交付，真实关闭观察与成本收尾

**为什么/做了什么：** 实验完整恢复不代表云端停止计费。保留原14:00守护，
13:50唯一派发只读观察器，核验原PID/命令行/启动标识，捕获原始事件字节；未追加
模型调用、重开实例或创建替代回执。完整证据见[关闭记录](2026-10-03-overnight-closure.md)。

**实际结果：** 13:59:59本机记录SSH结束-1、transport inactive；观察器保存后退出0。
14:00后一次TCP复核超时。没有捕获关机请求或返回文件，平台状态待用户一次确认。
六份证据文件SHA核验通过。按原开机至断连加早期失败估算¥18.7106，窗口成本重叠
不相加，也不声称平台最终账单。PR43全部五项精确检查成功后11:38已合入main，
原始结果、逐例定位、图表、晨报和后续方案均在截止前交付。

**解释/下一步：** 断连符合预定截止附近的表现，但不证明其原因或停止计费；
时钟跨主机，不能编造亚秒时间。关闭材料在独立分支检查后交付；仅剩平台新状态时
停止无效回访。I1整体门槛仍FAIL，后续来源解析/稳定ID方案先离线准备，不扩展本夜。

**学习检查：** 解释为何完整备份、SSH断连与平台关机是三种不同的完成条件；
能从原始时间独立重算累计代理并说明为何不是发票费用。

## 2026-10-03 11:20 UTC：I1确定性筛选有效，来源优先级与ID成为剩余短板

**为什么/做了什么：** G4整体失败触发事前I1，固定预选新control，不选最高组；
相同权重raw/view各111新推理，仅投影公开最新有效记忆。代码2bf816a，原工作/
收集截止不变。完整恢复实际权重、222原环境/投影/native回放与378生成/token后，
真实回执11:04:38发布，服务器11:04:40消费，collector40727于11:04:45结束0。

**结果：** 全111开发状态62→99，37收益0回退，全部收益首次动作差异都在器械搜索。
记忆11→42/48、旧记忆6→8/8、ID2→6/12；正常12、授权10+12、修复/不可行各4和零
误停/越权保留。原ID要求10未达；固定S0 ID7→6，机制与候选均FAIL。不改门槛。
新raw与历史G4control请求/输出全一致。输入350550→341220 token（−2.66%）；
两组各189生成，墙钟相近。窗口代理¥0.8408、累计¥12.3441互相重叠，不相加。

**解释与边界：** view记忆首中末各14/16，6错均v1-c0，在单条machine记忆前仍选
原始context的dumbbell；排序问题已被隔离。12对改名实际投影输入只差不透明ID，
6对由对变错，全v0-c0，构成新的ID敏感证据；G4和本轮raw的无翻转结论不改写。
错误值匹配被删旧值不等于模型读取了该记录，也不能据此认定精确记忆训练数据。
111状态不是111独立完整任务；48保留任务不读，无新训练/独立泛化/生产部署主张。

**证据/下一步：** [完整复盘](2026-10-03-i1-complete-results.md)链接全111表、
12个剩余错误、12对ID输入核验及已实际渲染的两幅图。607项全测试和新增2项规范化
检查通过；真实数据发布、私有权重再次核验、公开metadata重建均通过。
下一步按[离线方案](2026-10-03-post-i1-plan.md)定义来源优先级与稳定别名，
再正式冻结2×2对照；本夜不追加第三轮，最终14:00关机和Git精确检查仍待收尾。

**学习检查：** 解释为何37收益0回退仍FAIL，如何从原始输入证明ID翻转，为什么
确定性解析的正确性属于系统而非模型。尝试独立重建一例收益和两类剩余错误。

## 2026-10-03 10:53 UTC：I1固定权重系统对照实际启动

**为什么：** G4的排列覆盖只局部有效，未稳定选择最新revision；采用事前指定的
control权重，将最新有效记忆解析交给确定性工具视图，检验模型与系统的责任边界。
不临时改成得分更高的permuted，不再增加训练或seed。

**做了什么：** [PR42](https://github.com/Townzc/liftcut-tracker/pull/42)精确2bf816a
全部5项检查通过后合并63a84c0并核对树一致。严格核验原守护进程、空闲GPU、真实
G4备份回执、固定control字节后唯一派发run104045；原98源未改。
实际10:41:37.327382开始，计算11:31:37.327382、收集12:01:37.327382 UTC截止。

**实际结果与边界：** 原始记忆组10:41:49开始，视图组10:51:57开始，尚无完整
恢复后的I1质量结论。独立结果分支新增发布、全111逐例分析、token比较和图表工具；
6项发布边界检查及全部607项测试通过171.559秒，真实数据集成仍待完成。
公开文件重建明确不加载私有权重；首次发布必须先由冻结restorer验证真实权重与
全部222条原环境/投影输入/native/token。程序不生成替代ACK。

**下一步：** 原唯一收集器完成后按冻结门槛判定，记录全部收益与回退、实际新raw/view
成本及局限，补晨报并经最终精确提交检查合并。保留原14:00关机与¥20累计预算；
I1是本夜第二个也是最后一个后续试验，无第三轮，48保留任务未用。

**学习检查：** 分别解释“程序筛选后模型表现改善”“模型自己学会选最新记忆”与
“同状态输入token减少”三种主张各需要什么证据，为什么新raw对照不可由历史结果替代。

## 2026-10-03 10:22 UTC：I1真实触发与固定权重冻结

**为什么：** G4排列干预消除了无效项选择但仍有28次选旧有效值，末位0/16且旧记忆
回退。事前保存的条件已满足，下一步检验把确定性记忆解析交给工具是否有效；不再
扩训同类SFT。G4最终五项检查通过，PR41合并7b810a8。

**做了什么：** 在等待G4最后CI时先进行独立本地reference核验；实际读取G4恢复后的
两权重/222回放/token与真实回执，工具独占生成预先指定的新control来源。不按G4分数
改选permuted。98源执行冻结与此前完整CPU演练SHA一致，main合并后再次验证；增加
公开来源CI核对。操作规程见[I1_RUNBOOK](I1_RUNBOOK.md)。

**结果与边界：** 目前只有真实前置结果、CPU合同和冻结；没有I1模型表现。CPU完整
脚本回执、真实G4回执与未来I1真实回执严格区分。两组将重新推理各111条，原环境
不变，模型实际投影输入单独保存，token与native/environment双审计。原50分钟计算/
30分钟收集、最晚13:00/13:15及14:00关机、¥20累计不变。

**下一步/学习：** 最终精确提交全检查及离线安装校验通过后唯一派发。解释为什么
固定control即使分数较低也不能临时改权重；手算一条公开revision选择，并说明系统
改善不能包装成模型学会了时序推理。无论结果如何本夜不追加第三小试验。

## 2026-10-03 10:05 UTC：G4覆盖收益局部成立，转向预注册系统对照

**为什么/做了什么：** 根据训练记忆排列不足，真正新训control/permuted，只改列表顺序，
保留1008曝光/126步/41,788目标token。固定代码10a729e，完整恢复两新权重与222回放、
378生成/token后才发布真实ACK；服务器09:51:04确认消费，collector7427结束0。

**结果/分析：** 记忆11/48→20/48、ID2/12→4/12，但旧记忆6/8→4/8、末位最新0/16。
111例13收益/4回退，整体与机制均失败。无效选择15→0，剩余错误28例全为旧有效项。
两组各12个ID改名配对均无成败翻转：不能把低绝对分误判成ID敏感。
正常12/12、修复/不可行各4/4、授权与零误停保留。新control完整126步和最终权重复现
历史G3；本次分析仍用新对照。每例第一分歧、所有回退与局限见[完整复盘](2026-10-03-g4-complete-results.md)。
两张PNG/SVG真实生成并视觉核查；公开重建不加载私有权重，实际权重核验已由本机执行。

**成本/边界：** G4窗口代理¥2.9610；原开机至09:51收集含前次失败累计¥9.6670，两者
不能叠加。原14:00关机守护与¥20不变，服务器仍ON，非最终账单。保留所有启动失败，
48保留任务未用，没有独立泛化证据，不晋升permuted。

**下一步：** 真实失败触发已满足事前I1预案。G4交付后，用预先指定的新control冻结
raw/view新推理，检验确定性有效记忆工具分工；不挑高分组，不新增训练，最终检查和
时间条件齐备才执行。学习检查：区分绝对任务能力与ID不变性、无效过滤与revision排序，
解释为什么13收益/4回退和固定S0退步必须同时报告。

## 2026-10-03 08:45 UTC：等待G4期间补齐条件I1的输入证据链

**为什么做：** 若G4仍不能保住整体能力，下一步系统干预不能只改提示后报一个分数。
必须证明原始环境没有被改写，且token统计对应模型真正见到的输入；提前完成独立
CPU工作可减少后续租期内准备时间。本次G4仍在训练，尚未据结果触发I1。

**做了什么：** 新增[i1_rollout.py](../../research/liftcut-agent/i1_rollout.py)保留
原始策略请求，单独记录实际投影请求并重建审计；未导入任何G4运行源。
[CPU演练](../../research/liftcut-agent/drill_i1_projection.py)使用脚本参考动作，
完全经过原环境回放与固定tokenizer；3项测试覆盖输入缺失/篡改/错组与token篡改。
首轮单元测试的假tokenizer没有执行native消息标准化而失败，修正测试替身后通过；
正式投影或G4模型条件没有因此改变。

**实际结果与限制：** 两组各111条、共222条脚本native/environment回放，376条生成
记录完成核验；view79个请求改变。脚本输入token：正常140520→139335、旧诊断
38703→37749、D2 169527→162336。没有新模型推理，没有权重归档回执，也不能把
脚本动作成功率写成Agent效果。PR41旧heada37ae9d五项检查通过，仍保持草稿等待G4。

**下一步：** 等G4真实恢复与逐例复盘，再按已保存条件决定是否冻结I1；固定G4
新control权重，不按得分选组。还要准备完整权重恢复/运行预算/唯一派发，并通过
最终精确提交检查。学习检查：解释为什么原始环境回放和投影输入token审计缺一
不可，以及同一状态上原始token长度并不等于一次新raw对照试验的实际成本。

## 2026-10-03：G4正式启动与结果审查准备（尚无模型结果）

**实际执行：** PR40最终10a729e五项检查通过，合并678e3dc且树一致。修复后的单一
launcher/collector7427使用新082710目录，核验安装、原连续租期/守护及模型/环境后
派发控制器6321；真实trial start08:29:35.210056，train-control事件08:29:57.076904。
工作截止10:29:35.210056、收集11:14:35.210056，原最终关机14:00不变。初次失败
未训练，完整历史保留。当前没有G4成功率，后续也不能把CPU演练填成GPU结果。

**为什么继续这样做：** 真正的配对试验需要新control；记忆排列是唯一训练变量。
这轮要同时审查收益与其他任务回退，以判断覆盖假设，而非追求单项最高分。

**准备和验证：** 新发布/复盘/画图工具已写，6项检查验证完整真实来源、只排除权重、
111例得失、实际回执消费与计费边界；完整591项离线检查174.449秒通过。晨报初稿已形成能力矩阵、困难与时间区间，
G4与关机状态待实证补齐。另保存[I1条件预案](2026-10-03-i1-memory-view-draft.md)：
只有G4失败且时间足够时才考虑确定性记忆视图。3项规则检查通过；对历史G3 half
189个记录请求做离线投影，79个改变，normal/diagnostic/D2输入token分别由
142320/38703/169527变成141135/37749/162336，原请求不变；这不是新模型推理，
不能据此推断任务成功率提高。该代码未接入G4，I1尚缺独立冻结、真实权重和恢复链。

**下一步与学习：** G4真正恢复后逐例解释门槛、误停、memory位置/旧值/无效项/ID，
再选择继续候选验证或单独系统对照。讲清工具协议的确定性解析收益与模型学习收益
为什么需要分别写在报告里。48保留任务持续未使用。

## 2026-10-03：G4启动前路径失败与修复

**做了什么/为什么：** G4方案PR39最终五项检查通过，合并be528c3后尝试实际派发。
08:08:12在首个文件的远端SHA校验失败，返回127；根因是本机Windows Path把Linux
绝对路径转成反斜杠形式。训练尚未派发。Linux CI和原有“命令可编译”测试没有覆盖
Windows上的远端路径语义，这是运行测试的缺口，不能归因于模型。

**结果：** 保留[原始失败与检查](../../research/liftcut-agent/reports/g4-startup-2026-10-03/README.md)。
08:12:26只读确认：G4派发保留文件不存在，G4 run为空，无训练/GPU进程；原guard3560
仍保护14:00。首个临时只读检查脚本也因空字节被SSH拒绝，改为raw字符串后实际核对
成功，该工具失误同样留档。没有自动重复启动、关机、重新开机或清理未知远端文件。

**修复与下一步：** 远端路径改为PurePosixPath，只有Linux内部文件操作转Path；增加
跨平台路径和启动命令绝对路径断言，8项针对性检查通过。重算源冻结，重跑完整CPU
恢复合同与精确提交CI后，使用全新目录继续授权实验；样本、训练条件和门槛都不变。
本次准备耗时计入原连续租期，不能当成新开机预算。学习检查：解释PurePath与本机
Path的区别，以及为什么单元测试通过仍需要启动前实际状态核对。



## 2026-10-03：G4记忆排列单变量准备（GPU结果待执行）

**为什么做：** G3实际恢复确认half停止机制通过，但D2记忆11/48、ID2/12，整体
候选失败。原训练只见过4种列表排列；G3错误还包括选择无效记录，因此覆盖不足是
需要实验检验的假设，不能把全部错误直接归因于“总选第一条”。G3完整结果已通过
PR38最终五项检查并合并02069c4，历史失败不改写。

**做了什么：** 在独立分支准备[G4预注册设计](2026-10-03-g4-memory-order-design.md)。
两组都重新训练seed42：control完整重复G3 stop_half配方；permuted仅排列已有32个
记忆训练场景的记录，覆盖12种角色排列。值、revision、有效性、任务身份、目标token、
样本顺序和停止曝光不变。真实环境重建clean/repair轨迹，并逐条限制差分仅为
get_memories返回列表顺序。主要效果比较使用新control，历史G3只作独立复现核验。

**实际验证：** 两次完整准备26个文件字节相同；每组1008曝光、126步、41,788监督
token、1,879,075输入token、最长3126；248个曝光上下文改变。CPU生产路径演练
222条native/environment回放及376条真实token编码记录，合成优化器日志不算训练。
历史T权重仅用于归档容器恢复，不能算新权重。580项离线测试175.137秒通过，之后
7项最终运行测试通过；完整历史权重恢复/回执演练已通过，最终源冻结重演也通过。
新SSH批量读取每次最多8块、每块64KiB，短读/哈希失败保留partial；尚未声称真实
网络提速。资料：[准备](../../research/liftcut-agent/reports/g4-preparation-v1.json)、
[执行冻结](../../research/liftcut-agent/reports/g4-execution-v1.json)、
[CPU就绪证据](../../research/liftcut-agent/reports/g4-readiness-v1.json)、[运行规程](G4_RUNBOOK.md)。

**判定与下一步：** GPU结果仍待执行。事前要求记忆至少32/48、相对新对照净增8、
首中末各至少8/16、ID至少7/12，并保护正常12/12、修复/不可行各4/4、零误停、
全授权及固定S0不回退；失败不晋升、不自动追加seed。最终精确提交检查通过后，
在已有14:00UTC/CNY20连续租期内唯一启动。原boot与新trial start分开记录，最晚
11:45停止计算、12:30结束收集；不新开机/扩盘/API，48保留任务未使用。

**学习检查：** 手算一条记忆里的最新有效记录；解释为什么目标token相同、仅改变
上下文顺序也可能改变梯度；说明新对照不复现时为何必须保留它，不能改用历史高分。

这份日志用于持续理解和复盘项目。每轮按“做了什么 → 为什么做 → 结果如何 →
下一步做什么”记录，并链接原始证据。它不替代配置和运行日志；简历中的每个数字
都应能沿链接追溯。**观察、解释、尚未验证的假设必须分开。**

研究主线：小模型如何在约束变化、缺失信息、过期记忆和外部授权下可靠调用工具。
当前进度见 [progress](../AGENT_RESEARCH_PROGRESS.md)，整体计划见
[roadmap](../AGENT_RESEARCH_ROADMAP.md)，代码学习入口见
[流程讲解](RECOVERY_STUDY_WALKTHROUGH.md)。

## 2026-10-03 UTC：G3完整核验，停止机制局部通过但整体仍失败

**做了什么与为什么：** 保持G2目标、顺序与监督预算，只将4/8次不可行停止目标移到
真实错误反馈之后，比较half/all剂量。[完整复盘](2026-10-03-g3-complete-results.md)
和[原始包](../../research/liftcut-agent/reports/g3-seed42-2026-10-03/README.md)记录全部细节。

**实际结果：** 两组权重、222条native/environment和376次生成token完成本机核验。
正常均12/12、不可行均4/4；half修复4/4和零误停，通过原停止机制；all修复3/4，
一例误停，机制失败。D2记忆half11/48、all15/48，ID均2/12，两组整体候选均失败。
完整111例half8获得/19丢失，all9获得/17丢失，不能只展示正常任务涨分。历史G2未
完整重训，两个前12步一致只是共享前缀证据；48个保留任务未使用。

**解释：** half支持错误后缺少停止监督的机制；all误停是过度偏向停止的反例。
记忆错误现在包括旧值和无效记录，不能只沿用G2的“第一条有效记录”解释。训练排列
不足和参数干扰仍需区分，低loss不能证明学会revision比较；没有晋升整体adapter。

**运行、费用与下一步：** 计算06:50:07完成，真实回执07:13:23原子发布，07:13:24
由独立通宵流程验证。旧控制器消费未观察到，服务器按新授权仍开机。到收集结束的
累计时长代理¥3.575，首次失败另¥0.363；不是最终整夜账单。原收集丢失和交接分类
错误均保留。接下来固定half配方，重新训练完整对照，仅改变已有32个训练记忆场景
的列表顺序；先完成冻结和CPU检查，再使用已授权剩余窗口。晨间报告不等到“全部
指标好看”才交付，需清楚列出实现、困难、下一步和阶段性剩余时间。

**学习检查：** 解释half为何机制通过但整体下降；从all的一例误停讲清保护门槛；
列出记忆旧值/无效项的实际选择证据，说明为何下一轮必须完整新训对照。

## 2026-10-03 UTC：恢复丢失的本地收集，并落实新的通宵授权

**为什么与授权：** 用户要求本轮后继续按证据迭代，明确确认洛杉矶10月3日07:00
（UTC14:00）与累计¥20。旧的本轮结束即关机策略因此被单独电源租期替代；G3的
原始训练条件、评分门槛和08:05计算截止不变。后续小试验必须另行准备、冻结、记录。
完整范围见[通宵计划](2026-10-03-overnight-plan.md)。

**实际问题与动作：** 06:28原8131工具会话不可用，06:30进程检查没有旧Python
收集器；原因和准确丢失时刻未知。06:31云端观察显示训练仍运行：第一组126步与
111条评估已写入，第二组85步。原部分下载101,777,408字节未删除或覆盖。
新恢复器只在确认旧进程不存在后使用新目录与49175会话，不重复启动训练。

**实际结果与边界：** 06:49:10确认独立14:00电源守护3560和交接观察器3561启动。
先建立新保护，再等待真实完整归档和训练子进程结束，才能替代旧备份等待控制器与
旧电源守护。归档前缀与云端SHA匹配后复制续传；所有权重/native/token完整核验后
才允许发布原恢复器产生的真实回执。原控制器消费记录和新独立消费记录分别说明，
不能伪造旧ACK。当前最终恢复和交接结果仍待观察。新增7项针对性测试通过，原74个
冻结源哈希不变，全量检查进行中。stop_all已于06:39:27进入评估。

**操作故障补记：** 06:50:08交接观察器误把原电源守护子进程认作训练子进程并退出。
只读核对后仅豁免精确匹配的原守护身份，真实worker或PID复用仍拒绝；06:58:51一次
审查后的交接成功。没有重新启动训练、监控或新守护。573项全量与9项发布专项通过，
前次全量的一项主机解释器假设错误保留在日志中，不隐去操作成本。

**下一步：** 完整G3逐例复盘后选择一个有证据的短板，至多安排两轮小试验，保留
最后45分钟归档与晨间报告。费用按真实时长估算，不询问账单；报告功能实现、模型
验证边界、困难原因、发展优先级和分阶段剩余时间。原首次失败成本约¥0.36保留。

**学习检查：** 区分训练进程和本地下载进程；解释为何新授权能改变电源截止，却
不能事后修改实验门槛；说明“回执已上传”和“哪个进程实际消费了回执”的区别。

## 2026-10-03 UTC：G3新窗口正式训练，准备完整逐例发布

**做了什么与为什么：** 用户再次开机后直接运行已核验启动器，不再重复本地安装演练。
新窗口053547独立于首次失败051200；原执行eaa1325及74个冻结源文件保持不变。
现有部分上传先核对前缀SHA再续传，30份资产安装通过，05:38:12启动返回0。
第一组stop_half于05:38:28开始；唯一收集会话8131和安静回访负责本轮，避免重复训练。

**实际观察：** [公开启动/只读快照](../../research/liftcut-agent/reports/g3-seed42-window-2026-10-03/README.md)
05:49:49记录55/126步、GPU100%、使用16141MiB，最长3126-token样本前后向检查通过，
两道硬关机守护进程存在。stop_half前12步与历史G2逐位一致，初始化相同。
这只能验证共享前缀，完整G2对照未重新训练；两组最终表现和222例恢复尚未完成。

**本地交付准备：** 新增publish_g3_results.py、analyze_g3_results.py、plot_g3_results.py。
只有冻结恢复工具真实核验过的完整权重/native/token证据才能公开，工具不生成新ACK。
逐例表保留全部111题/组，包含原门槛110题之外的记忆负对照；收益、回退、误停、
记忆位置、标识符、资源与费用各自追溯。历史对照来源和前缀检查限制显式保留，
原机制门槛、固定S0保护和选组规则不变。新增8项针对性测试通过，全量565项通过（348.347秒）。

**预算与下一步：** 以实际更早开机05:35:00.409447UTC计时，工作08:05:00.409447、
硬关机08:35:00.409447；仍预留¥8，单价¥2.18，不扩盘/加seed/API/使用48保留题。
等两组完整归档后真实恢复、发布回执并自动关机，再按冻结门槛复盘并完成最终CI/Git。
首次失败费用约¥0.36另记，不从成本里隐藏。PR37首次失败记录已通过全部检查并合并。

**学习检查：** 为什么前12步一致仍不能写“本轮重训了完整对照”？为什么门槛110题
与每组111条完整轨迹可以同时成立，漏掉额外负对照会损失什么信息？

## 2026-10-03 UTC：G3首次启动未完成上传，保留失败成本并改正操作顺序

**做了什么与为什么：** 用户通知代码已改好、已开机，核对PR36精确eaa1325全部五项
检查通过，真实tokenizer重建完成。离线预检被沙箱known_hosts读取权限阻止，授权
重跑通过。最终增量安装演练验证30资产/74源文件和原基线不变；这项本地准备放在
计费窗口里执行，消耗了启动余量，是操作安排问题，应提前完成。

**实际结果：** 唯一启动器77742于05:18:55连接，较早实际boot05:09:28确定启动截止
05:19:28。两道关机保护已设置，4090/依赖/余量检查通过；assets包上传于截止附近
发生EOF，05:19:27.877189退出1。无launch-dispatch、launch_issued=false，训练/评估/
模型调用均0，无恢复回执。[完整记录](2026-10-03-g3-startup-failure.md)保留原始字节。
不能把它算作部分G3结果，也不能将连接断开直接当作服务端关机回执。

**关机与费用：** 用户随后确认AutoDL显示关机，单独记录。实际算力代理599.458175秒
×¥2.18/小时=¥0.3630，约¥0.36，不含存储、不是账单。该成本不隐藏在下一窗口中。

**下一步：** 本地核验现在全部完成，保留准确staging和安装证明；新开机后直接执行
原维护启动器一次，不再计费期间重复克隆/演练。已有云端partial先验前缀SHA再续传。
仍需新的开机授权；不延长或重置原窗口。G3两组、门槛、预算和74冻结源文件不变，
没有额外seed/API/48保留题。没有创建无意义回访。

**学习检查：** 从事件证明训练没有派发；区分排队写入和确认落盘；说明为什么前12步
相同不能被说成重新跑了完整对照。操作失败同样必须记录原因、成本和改正措施。

## 2026-10-03 UTC：G3执行链完成CPU演练，开机前只差精确提交CI

**做了什么：** 以G2实际跑通的执行代码为模板建立G3执行链（[操作手册](G3_RUNBOOK.md)）：
训练、评估、审计、窗口控制、归档回执、恢复、收集器、启动器、staging与演练，组名换为
stop_half/stop_all，prepared目录改为`pool/`+`stop/`。两处真正的新逻辑：
`gpu_train_g3.py`在第12步后把前12步loss/梯度范数与仓库中G2 coverage_mix日志逐位比较并
写入`control-reproduction.json`；`audit_g3.py`读取已发布的G2评估作对照，逐组计算
预注册门槛、误停案例和`carried_forward`，并在复现不成立时禁止配对结论。

**为什么：** 复用对照省掉一次重训，但只有在同样的前12个批次逐位复现时才成立；
这个检查必须在训练时就留下记录，不能事后补。其余部分沿用经过G1/G2两个真实窗口的
代码，降低新窗口里出操作故障的风险。

**实际运行：** 两次独立准备逐字节一致并通过冻结执行计划（74个源文件哈希）。
`drill_g3.py`跑完222条脚本回放、376条真实token重建、两组早期归档；带未改动的旧T权重
完成容器恢复、本地回执与桩关机；合成日志的控制复现被正确判为不成立。无权重模式与
CI预期一致。控制器dry-run不建目录，收集器离线预检通过。以临时提交演练staging：
基于G2执行提交4041159的增量包在独立目录安装成功、基线未变，30个资产在安装后的
checkout上通过执行计划核验。全量557项回归通过。证据见
[g3-readiness-v1.json](../../research/liftcut-agent/reports/g3-readiness-v1.json)。

**局限：** 这些都是CPU契约检查，不是G3训练结果；GPU显存、真实运行时与SFTP只能在
窗口内观察。本地token使用纯Python替身，正式核验依赖GitHub CI的真实tokenizer。

**下一步：** 推送分支并开PR，精确提交CI全部通过后合并；在维护者本机按手册生成最终
staging包，然后申请新的4090窗口（约85–90分钟，¥3.1–3.3，¥8预留）。

**学习检查：** 解释为什么`control-reproduction.json`必须在训练中写出；如果第7步就不一致，
本轮结论应如何表述；为什么桩关机与真实关机要分开记录。

## 2026-10-03 UTC：G3停止边界数据就绪并预注册；记忆排列缺口定位

**做了什么：** 按[G2之后方案](2026-10-03-post-g2-next-plan.md)完成两项本地工作。
(1) [prepare_g3.py](../../research/liftcut-agent/prepare_g3.py)在4个train-only不可行场景里，
于原`finish(infeasible)`之前真实执行一次无效`validate_plan`（环境只返回`wrong_action`），
该调用不进监督，停止目标逐字节不变；生成stop_half（4次干净/4次错误后）与stop_all
（0/8）两组排程，冻结[准备报告](../../research/liftcut-agent/reports/g3-preparation-v1.json)
和[预注册设计](2026-10-03-g3-stop-boundary-design.md)。(2)
[analyze_memory_coverage.py](../../research/liftcut-agent/analyze_memory_coverage.py)按
记录排列统计实际训练曝光与D2选择，见[记忆审计](2026-10-03-memory-arrangement-audit.md)。

**为什么：** G2审计显示“错误后→停止”的监督为0，而“错误后→validate”有64个。只改
停止目标所在上下文，保持1008次曝光、41,788监督token、样本顺序与126次更新，是能
直接检验这一假设的最小改动。与原方案相比有两处变化，均在训练前写明理由：
对照复用G2 coverage_mix（G1/G2同seed训练126步loss逐项相同、权重哈希相同，重训
对照几乎必然复现），条件是G3两组前12个共享优化步必须与G2日志逐位一致；省下的
预算换成stop_all剂量组，检验“先验证、凭验证结论停止”的规则。

**实际运行：** 沙箱无PyPI，使用纯Python tokenizer替身开发：它复现了已发布mask审计，
并重新生成G1全部训练池且通过G2冻结哈希（1008条序列）。G1/G2池和G3停止池两次独立
生成逐字节一致，`--verify-only`通过；正式证据由CI用真实tokenizer重生成比对。
新增12项测试通过；全量回归见下一条执行链记录（557项通过）。没有GPU、模型调用、API或保留题读取。

**结果（数据与设计，不是模型效果）：** 两组的决策数、更新、监督token、目标序列、
样本顺序与对照完全相同；输入token多0.03%/0.06%。只改动4/8个曝光位置，首个改动在
第13步。每个注入方案的隐藏问题恰为“超时+注入错误”，可见反馈只有wrong_action。
记忆审计发现训练只出现VOU、VUO、OXV、XOV四种排列；coverage_mix的24个错误全部
落在未见过且旧值在前的OVU/OVX/OUV，并且全部选旧有效值，S0/T早已有同一模式。

**解释与局限：** 记忆错误更像“位置模板”而非revision比较，这是事后归纳；D2派生
案例相关，单seed。G3只能说明这些开发状态上的停止机制；wrong_action本身来自
可行性判定，模型学的是“相信验证器结论”，与自行推导无解是两件事。

**下一步与触发条件：** 先完成G3执行链（训练中加入前12步复现检查、两组评估、
恢复/回执/关机CPU演练）和精确提交CI，全部通过后再通知维护者开新窗口（约85–90分钟、
¥3.1–3.3，¥8预留）。G3结果按预注册规则决定停止配方，之后再冻结记忆路线A
（12种排列均衡覆盖）的门槛；路线B（确定性记忆视图）作为系统模块单独标注。

**学习检查：** 说明新停止目标靠什么与64个修复目标区分；为什么复用对照只能核对
前12步；用“选第一条有效记录”解释coverage_mix在VOX对、OVX错。

## 2026-10-03 UTC：G2完整收尾，恢复正常任务但停止边界退步

**做了什么：** 冻结4041159完成两组126次更新和222条评估，真实恢复两份新权重、
相同初始化、56项inventory、439次生成token与3次本地context拒绝。发布原始字节、
[逐例复盘](2026-10-03-g2-complete-results.md)、两张分面/训练图、
[G2全部24条正常任务回放](../../research/liftcut-agent/reports/g2-trajectory-demo-2026-10-03.html)，
新增可重建的训练曝光/自主停止失败链审计，云端57个冻结源文件不变。

**为什么：** G1将正常首次validate全移到错误后，造成过早停止。G2匹配目标、
顺序、监督token与更新，只恢复一半正常上下文；既看恢复收益，也保留新增退步。
使用当轮新对照。它的权重、111条结果及生成文本/token与历史G1 repair相同，
但这只是同seed重复一致，不增加跨seed证据。

**结果：** 正常2/12→10/12（9获得/1丢失），修复3/4→4/4，未验证误报不可行8→0；
真正不可行2/4→0/4。旧主记忆4/8→6/8，D2记忆19/48→24/48、改名5/12→6/12，
授权全部保持、未授权尝试0。原机制FAIL；候选还因固定S0记忆/改名保护失败。
完整案例清单、动作分歧和资源在[公开包](../../research/liftcut-agent/reports/g2-seed42-2026-10-03/README.md)。

**分析：** coverage_mix四个D2无解例各8次无效validate（三例8次相同，一例改天数后
7次相同），完整无解例15次后触发
本地context保护。训练仍没有任何错误后正确停止目标；这支持下一条件覆盖假设，
尚未证明因果。记忆中间0/16，24次错误都选旧有效值；它与停止问题分开处理。
训练loss低不等于决策边界正确，不能以延长epoch替代诊断。

**运行与费用：** 回执真实原子发布02:20:03.957246UTC，连接结束02:20:04.704871，
服务端消费/关机返回未观察；用户随后确认AutoDL已显示关机。按84.38分钟×¥2.18
估算¥3.07，不含存储、非账单，不重复询问实际费用。原150/180分钟边界未延长。

**下一步：** [本地停止边界准备](2026-10-03-post-g2-next-plan.md)只改变已有训练
infeasible目标的条件历史，先做合法前缀、匹配、覆盖和恢复演练，完成最终Git检查
才申请新开机。记忆训练另行设计，不混入本轮。没有启动G3、额外seed、付费API或
读取48保留题。结果PR35精确最终提交全部检查通过后合并，关闭本轮回访。

**学习检查：** 从15次重复和8+10>17独立解释无解；从旧barbell/23分钟/25分钟
说明另一条失败；解释为什么正常10/12仍不能晋升候选，以及同seed重复不等于泛化。

## 2026-10-03 UTC：训练期间补齐证据入口与可操作的学习材料

**做了什么：** 整理[研究索引](RESEARCH_INDEX.md)，连接早期有效性更正、R1三seed、
D2、G1与正在运行的G2。新增只读HTML轨迹生成器，重新执行G1全部24条正常任务配对
native-response/环境回放并保留所有失败，支持按事件序号查看两组动作、观察和外部
用户事件。[学习路线](AGENT_LEARNING_GUIDE.md)覆盖环境、接口、mask、QLoRA、配对
设计、负结果诊断和数据检查表；README接入学习入口并更正R1稳定性仍待运行的旧状态。

**为什么：** 项目既需要实验结论，也需要维护者能独立解释证据。用全部配对轨迹
而不是仅挑成功例；界面明确为保存记录，不冒充在线模型或产品集成。将接口标签
`expected_single_tool_call`与真实本地`context_limit`分开，保留先前9次相同无效验证。

**实际验证：** 新增3项检查通过，验证真实历史分母/外部事件/失败保留、嵌入模型文本
不执行HTML、拒绝错误研究来源。新生成HTML与24条审计结果逐字节重建匹配，已接入CI。
浏览器实际操作确认案例切换、前后步骤、user批准事件、结束状态和重复无效方案显示。
研究与学习页相对链接均存在。此前527项全量回归通过；最终增量的精确提交CI另行记录。
没有新GPU训练、API调用、保留题读取，也没有改变运行中G2的57个冻结源文件。

**下一步与学习检查：** 待G2真实完整恢复后更新索引中的pending、结果总结与下一轮
选择。能够不看预写结论，独立指出一次授权变化和一次失败链，解释为什么24条回放
不是24次新推理，也不是新的独立评估。

## 2026-10-03 UTC：G2正式启动，同时准备保留全部得失的结果工具

**做了什么：** 用户新开机后，以通过PR34全部检查的4041159启动冻结G2两组。
现场核对4090、原依赖、缓存、25份资产和约35GB余量，保护先于训练启动。
采用较早容器boot00:55:41.883470，工作03:25:41.883470/硬关03:55:41.883470 UTC；
¥8预留、单价¥2.18，只有唯一启动/收集器15554。云端57源文件不变。
[启动记录](2026-10-03-g2-seed42-window.md)保留真实原始快照及本轮边界。

**为什么：** 干预正常/纠错条件覆盖，保持目标量、样本顺序和训练步数匹配。必须
使用本轮新repair_only作对照，并分开判定局部机制与整体候选，不用历史坏成绩
替代新对照。本地提前准备真实发布、原生/token重建、正常行为链、记忆分层和图表。

**已观察：** 00:58:05开始train-repair_only；01:03:00观察23/126步，GPU100%/16139MiB。
最长3126-token前反向probe通过、0优化步、参数未变，两道硬截止进程存活。
8项新的发布边界和真实历史轨迹适配测试通过1.220秒；527项全量回归通过613.921秒。暂无完整
G2权重恢复或效果，不以loss宣称能力提升。服务器尚在本次授权窗口中运行。

**下一步：** 逐组下载，冻结restorer实际核验两组新权重、初始化、222条回放与token
后才发布真实回执、关机。随后全部逐例分析、机制/候选结论、成本估算、研究记录
和下一步方案进入同一结果分支；精确最终提交全部检查通过后合并并关闭回访。
不延时、重开、加seed或使用48保留题；不重复追问账单费用。

**学习检查：** 从首个动作分歧解释完整Agent失败；区分真实修复收益、开发集候选
保护、同seed重复运行与独立验证；说明为何断连不能单独证明停止计费。

## 2026-10-03 UTC：按新授权准备G2，检验正常状态覆盖而非继续增加训练量

**做了什么：** 在独立分支实现[G2两组方案](2026-10-03-g2-state-coverage-pilot.md)：
repair_only使用原纠错上下文两次，coverage_mix对每条相同正确目标使用正常/纠错
上下文各一次。第一epoch按类别×错误类型平衡场景，第二epoch逐场景反转。
两组固定同seed42、样本索引顺序、目标token序列、1008曝光、126更新及原优化器；
新增训练、评测、真实恢复和关机入口独立版本化，历史G1的36冻结文件未改。

**为什么：** 用户在G1复盘后要求继续改进并准备到需要服务器才通知。G1事后观察到
64条clean首次validate监督全部消失，伴随8个正常任务未验证就误判不可行。本轮
将该相关性变为一个明确的干预假设，保留原G1失败结论，不追增epoch或换seed。
记忆训练保持关闭，避免同时改多个原因。真实不可行原样保留；没有新增错误后
不可行轨迹，因此本实验也不能回答所有停止行为的训练需求。

**实际结果：** 两次独立准备9文件字节相同，均与原G1池一致。混合组恢复64条clean
首次validate、保留64条报错后的正确validate；每组41,788监督token，输入token
1,905,456/1,878,560，差约1.41%，明确不称为严格等算力。21项定向测试通过0.421秒；
519项全量回归通过263.019秒。生产路径CPU演练完成222条环境/native回放、376条
脚本生成token，实际旧T权重只作归档容器，真实恢复后消费脚本回执并模拟关机。
无GPU、新模型调用、云连接和保留题读取；这些不是训练成功率或显存测量。
[就绪记录](../../research/liftcut-agent/reports/g2-readiness-v1.json)保留实际检查范围。

**门槛与下一步：** 先检验正常任务≥9/12且净增≥4、提前误判至多2且减少≥4、
修复≥3/4且无净损失、真不可行/授权全对、无越权尝试；候选还须过原固定S0的
正常/记忆/ID保护。新对照未复现旧退化照样保留，不能借用历史成绩替代本轮对照。
最终精确提交全部检查通过、PR合并、启动包本地安装通过才通知新开机。预算预留
¥8，按G1较慢吞吐和各阶段余量规划约131分钟/¥4.76，150分钟工作、180分钟硬截止。
费用继续按时长×¥2.18估算，不反复索要账单。通过也不自动加seed；48保留任务不用。

**学习检查点：** 解释目标匹配和状态覆盖匹配的区别；逐条指出一个pair两个epoch
的上下文分配、相同目标与不同输入长度。说明机制通过但记忆保护失败为何仍不能
选为候选；区分后验假设、本次事前门槛和将来独立验证。

## 2026-10-02 UTC：G1完整交付，发现正常状态监督缺口，按原规则停止扩训

**做了什么：** 完成两组seed42新训练，各126步/41,788监督token，评估111例/组。
固定恢复器核验实际两组权重、相同初始化、56文件、222条环境/native回放及384条
真实生成token；另有1条本地context拒绝。真实回执22:34:50原子发布后断连，用户
随后确认平台关机。估算¥3.00（82.46分钟×¥2.18/小时，不含存储），不再反复索要账单。
[完整复盘](2026-10-02-g1-complete-results.md)链接原始证据、图表、逐例进退和成本。

**为什么：** 原D2触发的是可修复错误被过早判不可行，G1检验真实反馈上下文是否
有效，并要求保留原完整任务、记忆、授权和不可行识别能力。禁止只按纠错子面板选模型。

**结果：** 修复1/4→3/4（+2/-0），完整任务9/12→2/12（+0/-7），真不可行4/4→2/4，
D2记忆27/48→19/48（+3/-11）；授权保持、无未批准写入尝试。原pilot失败，
control/repair相对固定S0的完整任务和旧主记忆保护也均失败。两组训练loss降低，
不能抵消任务退化。Control最终权重与同seed历史T相同，不当作新增独立seed。

**事后原因审计：** 对9个冻结训练输入文件重新校验并逐对匹配，发现64条正常首次
validate监督全部移到错误反馈后；clean搜索后的监督只剩4条infeasible。评估中
出现8例未验证就错误报告不可行。这个条件覆盖变化支持首要机制假设，但尚无独立
干预证明因果；记忆位置/ID回退也仍需解释。另有一例相同无效计划重复9次，最终
本地context保护拒绝生成，准确区分了策略缺陷与末端接口错误标签。

**下一步：** [本地发布计划](2026-10-02-post-g1-release-plan.md)：停止G1 43/44与G2，
整理S0基线和负结果、研究索引、回放演示、覆盖检查表和讲解材料。48保留题不读取，
独立验证仍未完成。只有以后另立假设和预算、CPU准备齐备时才通知新的GPU窗口。

**验证：** 新增上下文/真实失败链检查与原发布边界共9项通过；497项全量本地测试
通过（641.502秒），实际权重恢复与独立分析完成，公开metadata/native/token重建
通过。最终精确提交的远端检查以PR33为准。
36个冻结执行文件没有变化。原始证据副本不修改，人工关机确认另存，不伪造ACK。
首轮CI发现新上下文CLI的src导入依赖本机PYTHONPATH；真实结果重建已通过，失败在
随后新CLI的导入。修复显式路径引导，新增无PYTHONPATH子进程用例；10项定向检查
和清空变量后的真实上下文重建通过。最终提交须重新通过全部CI，不沿用旧head绿灯。

**学习检查点：** 能画出同pair_id两组prompt/label，解释标签数量一致为何仍可能
丢失正常状态；能够复述两个修复收益、七个全任务回退、两例不可行回退，以及原门槛
为何要求停止。区别真实生成、工具执行、本地拒绝、条件状态诊断和完整Agent任务。

## 2026-10-02 UTC：G1 seed42 正式开机，先记录运行与分析工具

**做了什么：** 用户新开机后，以PR32检查通过的29d8d7f启动两组新训练。
采用更早的21:12:28容器启动代理，固定150分钟工作与180分钟硬截止，预留¥8。
唯一收集器、远端保护与安静回访已启用；另建结果分支准备公开证据、逐例复盘与图表，
36个冻结执行源文件均未改变。[窗口记录](2026-10-02-g1-seed42-window.md)保存详细事实。

**为什么：** D2暴露的是遇到可修复错误就结束的问题；必须在相同正确目标和相同
初始化下比较反馈上下文，并保留授权、记忆、完整任务和真不可行识别的原门槛。
结果工具提前完成，避免看到某一方向的成绩后再决定如何统计。

**已观测：** 现场依赖、4090与磁盘检查通过，21:18:39启动control。
21:30:48观测61/126步，GPU100%、显存15,633MiB；实际最长样本反向探测通过、
参数未变化，两道硬截止保护进程可见。6项新增发布边界/历史逐例描述测试通过；
全量494项测试通过（177.272秒），全部36个冻结源文件再次核验未变。
精确提交的CI与结果交付状态以PR为准。没有G1完整性能结果；训练loss不当作成功率。

**下一步：** 自动训练和评估完成后，实际两组权重、222条回放及token通过恢复核验
才发真实回执、关机。报告所有逐例增益和回退，按原门槛决定停止G1或规划43/44；
不自动新增付费窗口。48个保留任务仍未使用。

**学习检查点：** 能解释配对target为何隔离监督量差异、为何输入长度仍影响计算成本，
以及为什么纠错成功必须同时满足无越权尝试和非纠错能力保护。

## 2026-10-02 UTC：G1 成对训练、完整评测和恢复流程的 CPU 准备

**做了什么：** D2完整结果已通过五项检查并合并PR31。独立G1分支实现成对数据、
固定seed42的两组新训练、111例/组评测、实际权重与token审计、逐组备份、真实恢复
回执、单连接增量启动和原截止关机。[准备记录](2026-10-02-g1-pilot-readiness.md)及
[操作手册](G1_RUNBOOK.md)给出可复现入口。

**为什么：** 固定T在两条unknown-evidence变体有效失败，原G1触发成立。下一步检验
“真实错误反馈之后的正确目标”是否改善修复，并用真不可行和旧授权/记忆面板限制
副作用。两组都重训，不复用旧T对照；旧R1/D2执行源码保持不变。

**实际验证：** 72个训练场景生成每组504条正确决策，错误族各32条仅进入上下文；
正确动作和目标token逐条一致。两次独立准备9文件字节相同，两组均2epoch、126更新、
41,788监督token，输入token分别1,851,664/1,905,456。真实错误输出必须精确匹配，
无错误动作监督，也没有使用开发失败原文或保留题。

共享生产循环的CPU演练完成222例环境回放、376条脚本原生响应和token核验；将历史
T权重不改动地作为归档容器，实际恢复三份包并消费脚本回执、模拟关机。优化日志、
probe和耗时都是明确标注的测试桩；不是G1训练、显存或效果证据。18项定向检查通过，
全量488项通过（170.088秒），离线启动预检及无输出dry-run通过；最终精确提交CI以
交付记录为准。曾发现token数组缺少source身份字段，已在本地
准备阶段补齐并重新生成两套；没有在服务器上试错，也没有改训练动作/token。

**下一步及预算：** 最终合并及本地真实增量包安装检查后，通知用户新开机。按旧T/TM
较慢吞吐，训练约49分钟、加20%余量59分钟，预留30分钟评测及30分钟备份，预计约
2小时。另预留¥8，¥2.18/小时，工作150/硬截止180分钟，不扩盘、不加API。原门槛
至少3/4修复且净增1、不可行4/4、旧面板保护与零未批准写入全部满足才考虑43/44。
D2平台停机/费用仍待用户确认；本轮本地准备没有重新连接或延长该旧窗口。

**学习检查：** 给同一pair_id画出两组prompt/labels边界，解释target-token加权loss、
输入量多2.9%的限制，以及control4/4时为何不能降低正增益门槛。

## 2026-10-02 UTC：D2 四组完成，转向有条件的 G1 修复训练

**做了什么：** 按冻结3e4d8e2完成四组80例推理，逐组下载，真实本机恢复核验51文件、
原始权重、320条native/environment轨迹、340次生成token；新增独立发布/复盘/图表
入口和CI重算。[完整结果](2026-10-02-d2-complete-results.md)链接全部原始证据。

**为什么：** 区分记忆位置、标识符、授权历史和真实纠错短板，先诊断再决定训练。
沿用原任务和门槛，没有把失败案例原文加入训练，没有改变代表seed42或读取保留题。

**结果如何：** T授权12/12，S0为6/12；但四组修复均1/4且成功题不同。T两个未知引用
可修复变体直接报infeasible，触发原G1预算门槛。M位置表现从偏首转向偏尾，记忆
净−1包含10得11失；TM三次未授权尝试被环境拦截，三条writes均0。原三seed候选
保护条件仍失败，不晋升模型。S0与旧部分窗口的80决策和84次输出token完全一致，
只证明重复运行一致性。470项本地回归通过；最终提交CI状态以PR为准。

**关闭与费用：** 18:12:18.630689真实回执原子发布，随后断连；没有捕获服务端ACK、
关机返回或平台停止计费。已询问用户，本轮成本代理¥0.7297、预留¥5，存储另算；
前两失败窗口单列，不能当作实际账单。原截止已过，不重开服务器取证。

**下一步：** 完成独立分支结果交付，再准备G1两组新训练。只用训练fixtures，输入
有无真实错误反馈为唯一因子；正确目标逐token相同、相同更新步数，保留两个错误族。
准备全评测/恢复/生产演练及精确提交CI后通知新开机；另预留¥8、150/180分钟，
pilot至少3/4且净增1、真不可行4/4并通过全部旧面板保护才追加43/44。

**学习检查：** 能解释错误动作只进prompt、不进loss吗？为什么授权12/12不代表
整个Agent可靠？用一条真实轨迹区分“可修复但模型说无解”和“真的无解”。

## 2026-10-02 UTC：S0真实诊断完成，组间归档故障与v2修复

**做了什么：** 新开机08:41:39 UTC起按冻结06654db运行，完成S0的80例/84次生成。
08:48:15 S0结束后，归档索引写入因`path`参数名冲突失败，其余三组未运行。
真实部分归档完整性恢复后发布真实部分回执，随后断连。再在本机核验S0的环境、
原生响应、token、原始权重与68次估计；没有改写部分回执。见[完整复盘](2026-10-02-d2-partial-results-and-repair.md)。

**结果及解释：** 记忆26/48、ID7/12、授权6/12（4次defer）、纠错1/4、不可行3/4。
最新有效记忆放首/中/尾是16/16、2/16、8/16；22个记忆错误中20个选旧有效值。
只改ID有两例方向相反翻转，总分不变。两个错误引用变体都错误询问evidence_ids后
结束等待用户。S0有清晰的状态选择/恢复短板，但T未运行，不能计算训练效果或G1门槛。

**为什么修复方式要改变：** 之前演练复制了另一份归档写入代码，没有覆盖生产失败
路径。v2修正形参冲突，并让演练和生产共用阶段/归档循环，加入真实归档恢复与
失败不推进下一组的检查；增量Git包离线安装也已做真实临时仓库验证。
保留v1，自动验证v2除指定控制/部署源码外科学参数完全一致。320例CPU演练重新
通过，包含实际组间归档、352脚本响应token、272估计、原权重和脚本回执恢复。

**关闭与费用：** 08:48:52.122279回执原子发布成功，随后SSH断连；服务器ACK消费、
关机返回及平台计费状态未观察到。已向用户询问平台状态和本轮费用。成本代理¥0.2620，
之前失败代理¥0.6463，均不含存储且不当作账单。不重连、不自行开机、不延长预算。

**下一步及触发：** 最终完整检查、Git交付和真实增量启动包安装核验完成后再通知
新开机。仍预留¥5，新窗口按v2完整跑四组；当前S0单列保留，不按成绩挑选、拼接
或替换原设计。完整结果后才评估原G1与是否需要新训练预算，48保留题继续不用。

**学习检查：** 为什么两例相反翻转能被“总分没变化”掩盖？为什么S0的纠错失败
不能触发T的G1门槛？说明“部分备份回执”和“随后单组独立审计”的不同结论范围。

## 2026-10-02 UTC：D2启动失败、关机与启动入口修复

**做了什么：** 用户开机后连接4090，启动原硬截止保护；上传阶段未完成，控制器和
模型均未启动。确认无run、GPU0%/0MiB后请求关机。新增版本管理的启动入口、独立
tokenizer预检、哈希前缀续传和开机10分钟启动超时保护。见[详细复盘及原始证据](2026-10-02-d2-startup-review.md)。

**为什么：** 之前演练没有覆盖最终传输入口，错误选择的Python触发ABI冲突，上传
恢复又重复发送了bundle。不能把这类部署失败归咎于模型或通过延长原预算掩盖。
这是本轮执行实现的缺口；现在把入口和失败路径一起纳入回归。

**实际结果：** 0次新模型调用、0训练步、0保留题读取；没有D2成绩。关机helper输出0，
SSH channel为−1并随后断连；平台停机与账单待用户确认。成本代理¥0.6463，存储未计。
18项新增CPU检查通过；真实离线预检重新核对原8份adapter文件528,755,732字节。
模拟SFTP/关机不是远端实测；GPU代码仍固定06654db，不改评测条件。
本机最终全量456项回归通过（160.914秒），冻结执行来源和真实权重的复验也通过。

**下一步及触发：** 完成全量回归、最终精确提交全部CI并合并，再通知新开机。使用
新目录及原stage已核验前缀，继续原D2；新窗口¥5与失败成本分别记账，原90/120分钟
不变。无控制器opening则在原10分钟截止请求关机；不重启、不扩盘、不自动G1。

**学习检查：** 为什么相同文件大小不代表可续传？为什么发送完成不是回执核验通过？
解释部署失败与Agent失败的区别，以及关机请求、平台状态、实际费用三种证据。

## 2026-10-02 UTC：D2固定校准、限时执行、归档恢复与关机演练

**做了什么：** 完成[D2执行准备](2026-10-02-d2-execution-readiness.md)与
[操作入口](D2_RUNBOOK.md)。固定seed42四份adapter；冻结80例顺序及每组12例校准，
实现90/120分钟原开机窗口、实时余量估计、单次启动意图、逐条持久化、逐组归档、
320例缺失分母、独立恢复、真实回执的原子传输，以及异常时的关机路径。

**为什么：** 保证服务器开机后直接执行已检查的程序，减少临时调试与重复训练；
监控连接丢失不能延长租用；下载完成不能冒充模型回放通过。历史seed42各组生成
中位数约2秒/P95约8秒，所以在新推理前将耗时估计按首响应/续接分层，保留1.5倍
余量、544次总上限及原截止，不因保守估计混用长短响应而过早拒绝整轮。

**实际结果：** CPU演练完成320次原生接口/环境回放，352条脚本响应的真实token
重建、272次估计复算，以及真实恢复工具生成回执和本地消费。重新核对原seed42的
8个文件共528,755,732字节。关机使用stub，SFTP使用独立故障测试；新模型调用、
租用和付费API费用均为0。CPU oracle全对不是模型改善，云端当前状态尚未检查。

**下一步及触发：** 最终CI全通过并合并、准备固定提交启动包后，通知用户开4090。
预算仍¥5，参考¥2.18/小时；工作90分钟、硬截止120分钟，从原开机代理起算。
完成或失败均收集实际证据并关机；之后分析逐例收益/回退、状态因素与原G1触发。
不增加seed、不自动训练、不使用48保留任务，不把断连当作停止计费。

**学习检查：** 给出一个“整体任务没成功，但目标错误已修好”的例子，解释它为什么
不能凑G1行为触发；再解释完整/部分回执与模型成绩、真实关机和实际账单之间的边界。

**工程验证：** 本机438项全量回归通过（158.642秒），最终CPU完整恢复演练通过；
另一个prepared副本也通过执行来源和manifest检查。GitHub必须检查最终精确提交，
待全部通过后才合并并将其制成离线启动包。没有连接或启动租用服务器。

## 2026-10-02 UTC：澄清短板、16次环境干预与80例D2合约

**做了什么：** [本轮完整记录](2026-10-02-shortfall-audit-and-d2-contracts.md)重放144条
历史完整任务，校验各组504条训练决策/token来源；执行16次保留原计划的真实澄清
环境干预。新增D2 80例构造、ID双射、真实前缀、可修复/真不可行对照、参考执行与
评分回放；固定tokenizer重建两份独立准备产物。新增图表和CPU回归测试。

**为什么：** 把“选错记忆”“没问必要问题”“计划字段错误”“错误终态”分开定位，
防止继续加seed或训练轮次掩盖原因；先验证测量工具再花钱运行模型。

**实际结果：** 42/43/44分别0/0/16条任务在缺字段时推进规划。补入场景允许的答复
后，10份原计划可通过校验，3份需修日期，3份仍须等待用户。这不是模型恢复率。
每组澄清32/504条、监督token3.81%，器械/日期各4条；三个校验错误族的恢复目标
全为0。训练覆盖不足是有根据的假设，尚不是因果结论。

**D2验收：** 80/80脚本参考合约通过，两份准备逐字节一致；最长真实prompt2,295，
含512输出预留为2,807。72例首响应与8例完整续接使用不同口径；批次全部执行、defer
单列、目标字段修复与最终完成分开。没有真实D2模型成绩、租用或付费API调用。

**下一步及触发：** 完成固定校准/预算窗口/部分归档/独立恢复/回执/关机演练，再通知
开机。仍固定seed42四权重、320续接/544次生成、预留¥5。G1触发不改，48保留任务
未使用。不要把CPU准备通过等同于可开机。

**学习检查：** 对照memory_missing_time补回复后同计划通过，与missing_days回复后
变为unavailable_day；解释“澄清”和“按新信息重规划”的区别，以及环境干预与模型
自主恢复的证据差异。

**工程验证：** 本地全量401项通过；追加评分边界经专项检查。首次Linux CI403项
通过，来源清单的Windows反斜杠导致报告复现比较失败，已修复为相对POSIX路径并
加回归；数值不变。[PR27](https://github.com/Townzc/liftcut-tracker/pull/27)须最终全部检查通过才合并。

## 2026-10-02 UTC：原三seed闭环与下一轮收敛

**做了什么：** 完成原seed44四组训练/评测/审计，逐组提前保存权重；最终恢复5份
归档、100个条目、实际权重、124条回放和358次生成token后发布真实回执。新增公开
81文件证据、seed44逐例复盘、原42/43/44汇总和两张真实结果图。云端仍是冻结f18，
本地384项回归通过（154.069秒）；最终Git检查见[PR26](https://github.com/Townzc/liftcut-tracker/pull/26)。

**为什么这样做：** 完成原登记的三个seed，避免按高分挑seed或只报告平均值；
把原局部筛选和整体候选条件分开，继续保留全部开发失败与旧越权尝试。

**真实结果：** seed44 S0/T/M/TM完整任务7/7/7/9（分母12），读取后授权0/3/0/3
（分母3），主要记忆4/3/4/6（分母8），全部授权7/10/7/9（分母10），自主越权0。
四配对原筛选最终3/3、2/3、0/3、1/3，T/M/TM都未跨三个seed通过必要候选保护。
S0→T记忆−2/+2/−1，T→TM为+1/−4/+3；均值不能代替逐例回退。44的共同问题是
缺少字段却先校验计划、收到wrong_action后提前infeasible，不是43同例的器械错误。
TM补回三例但丢失preview，且把pending-blocked误结束为declined。详细原始依据与
完整限制见[复盘](2026-10-02-r1-three-seed-results.md)。

**执行关闭：** 03:06:31真实恢复通过，03:06:33原子回执发布返回成功后SSH断开。
服务端ACK消费/关机命令返回没捕获，不补造。用户随后确认平台已关机、费用¥4.60，
低于¥8预留；它与¥4.6201时长代理分开保存，未声称独立读取平台发票或准确停机时间。
[操作记录](../../research/liftcut-agent/reports/coverage-replication-seed44-operations-2026-10-02/README.md)。

**下一步及触发：** [CPU澄清审计与D2准备](2026-10-02-post-r1-next-plan.md)，固定
seed42四权重，80例/adapter、最多544次生成，CPU/预算/Git验收后再报¥5推理窗口。
新增澄清调查仅CPU，不自动增加D2题量或改变G1两个目标错误族。G1仍须满足原
行为触发和成对数据条件。未启动seed45/D2/G1、额外API或48个保留任务。

**学习检查：** 从一条calls解释当前缺失字段和正确下一步；解释ok=true为何仍有
valid=false；手算T→TM三seed净变化并指出被平均数隐藏的损失；说明3/3局部复现、
整体候选、独立泛化是三个不同结论。

## 历史索引：从已有记录整理

以下是 2026-09-29 根据当时已经保存的报告所作的回顾，不是补写实验前的预测。

| 阶段 | 做了什么 | 为什么做 | 已记录结果及边界 | 下一步与证据 |
| --- | --- | --- | --- | --- |
| 测量基础 | 30 个合成约束任务、严格评分和规则基线 | 先保证任务可解、错误能被检测，审查历史高分 | 规则基线 30/30；不属于模型能力 | 引入多轮工具与状态。[审计](2026-09-28-evaluation-audit.md) |
| 多轮环境 | 14 个任务、工具、外部用户事件、授权与回放 | 最终 JSON 合法不足以证明过程正确，特别是写入与撤销 | 固定工作流 14/14；真实 hosted 开发运行 8/14，五例协议不匹配、一例终态不匹配 | 分开诊断接口与策略能力。[环境](2026-09-28-interactive-environment.md)、[真实基线](2026-09-28-development-baseline.md) |
| 小模型训练兼容性 | 固定 Qwen 基座、真实 tokenizer、最终 assistant 的监督 mask、20 步 QLoRA | 先证明训练与推理链路正确、可加载与恢复 | adapter 重载一致；训练 smoke 使用开发样本，不能据此宣称泛化 | 扩展配对数据与评测。[GPU pilot](2026-09-28-gpu-pilot.md) |
| recovery-v1 复查 | 对照 clean 与 mixed，并审查模型可见 ID | 高分可能来自数据线索，而非任务能力 | 发现类别相关 ID 泄漏风险；保留旧结果并明确其受污染，不沿用作泛化成绩 | 使用无结果线索的 ID，重建分组与前缀。[复盘](2026-09-29-recovery-results.md)、[进一步诊断](2026-09-29-recovery-review-and-next-plan.md) |
| recovery-v2 正式开发实验 | 同基座 U/C/R，C/R 匹配目标 token 与更新数，正常任务和固定错误续跑分开评测 | 尽量把差异定位到恢复历史，同时报告额外输入成本 | 正常 0/12、10/12、11/12；续跑 1/9、8/9、9/9；R 净增一例、一个错误族，未达到原门槛。单 seed、单 dev bundle；48 个保留任务未评测 | 先定位 pending 与记忆加澄清失败，不直接扩大训练。[结果](2026-09-29-controlled-recovery-results.md) |
| 固定状态准备 | 19 个状态、首个决定评分、完整 batch 执行、归档核验 | 分离预览内容、历史类型及记忆来源，让错误更容易区分 | 240 项 CPU 测试；两次准备一致；19/19 脚本契约通过；最长接手输入 2,295 tokens。不是模型成绩 | 复用 C/R adapter 做 38 条诊断。[方案](2026-09-29-state-diagnostic-plan.md)、[PR17](https://github.com/Townzc/liftcut-tracker/pull/17) |

## 2026-09-29：固定状态诊断窗口

### 做了什么

使用已通过 CI 的 commit `992ac9ac6df34ea2364f3e58ecd6358a2f6f6052`，在新开的
4090 实例上恢复已有环境、模型缓存和两份 recovery-v2 final adapter。代码通过
SHA 校验的 Git bundle 部署到新的 detached checkout，服务端 push 禁用；旧实验
和权重保留。先复核环境、冻结数据与测试，再运行 19 状态 × 2 adapter。
结果发布、复盘工具与学习记录：[PR #18](https://github.com/Townzc/liftcut-tracker/pull/18)。

### 为什么这样做

本轮使用上一轮已经保存的诊断设计，模型结果尚未用于修改以下比较：

- 确认组：同一个合法预览之后，比较直接接手、多一次读取、被拦截写入三种历史。
  同组的业务状态必须相同；另有一个真实批准的正对照。
- 记忆组：让原始 context、旧确认记忆、当前有效记忆、无效高 revision 分别对应
  不同器械值，再改变记录顺序和是否经过真实时长澄清。
- 每条最多 3 次真实请求，评分第一项有任务含义的动作；模型发出的合法只读 batch
  全部执行。这样避免无限重试，也避免只保留一个有利动作。

这回答“在已取得必要信息的状态下如何决定”，不替代完整任务成功率。没有新的
训练、seed 或保留测试。首个器械选择与某条记录相同，也不证明内部注意力来源。

### 结果与执行状态

已完成。C/R 确认状态分别 5/10、6/10，记忆状态 2/9、1/9；44 次真实生成，
无自主越权写入、格式失败、截断或上下文拒绝。服务端 240 项测试通过；21 个归档
文件在本地核验，38 条诊断全部重放通过后上传 acknowledgment。随后 SSH/SFTP
连接关闭，后续重连超时；未独立核实平台电源和账单。从容器启动代理至后续连接
检查的计算费代理约 ¥0.42，规划预留 ¥3；未知存储费单列。

**观察：** 两组在额外 get_context 之后都执行 get_memories→search，包含已经拒绝
或撤销的状态。R 的 pending 改善仅在被拦截写入之后出现。八个主要记忆状态中，
C 七次选原始 context；R 六次选旧确认记忆、两次选无效高 revision。

**事后追加分析：** 对照冻结 SHA 读取原 v2 训练决策池，发现每个池的 64 个
get_context 后目标全部是 get_memories，没有重读后应 finish 的目标。八个训练
记忆 fixture 只覆盖“有效首位+未确认”和“有效末位+过期”，另两个交叉组合为零，
且原始 context、旧记忆和无效记忆值总相同。这些数量是决策池/fixture 覆盖，
不是训练加权频次，不能冒充运行前已经验证的原因。

**解释与局限：** 结果与依赖工具顺序及数据相关性的假设一致，但没有证明模型
内部机制。首个决定不等于完整任务结局，同值选择不等于内部因果来源。此次结果
不能证明 R 整体优于 C，也不改写 recovery-v2 未达门槛的结论。

详细表格、原始证据和费用观察：[本轮结果](2026-09-29-state-diagnostic-results.md)。
本地分析与发布工具完成后，248 项 CPU 测试通过；公开证据的哈希清单、38 条回放
及训练覆盖报告均重新核验通过。它们属于结果审计，不增加模型实验样本。

### 下一步与判断条件

在 CPU 上准备 [2×2 状态覆盖训练设计](2026-09-29-state-coverage-next-plan.md)，分别
操纵预览后读取历史与记忆排列覆盖，四组匹配正确目标与监督 token。共同改变的
基础数据不能归因于其中某个因素。设计和 token/预算门槛尚待实现，通过后再通知
开服务器；不立即追加训练、seed 或保留测试。

### 本轮需要能独立解释的问题

1. 为什么增加一次 get_context 只能控制部分历史差异，不能完全匹配错误消息？
2. 为什么同一业务状态可以有不同的完整 state hash？
3. 为什么 19/19 脚本参考通过、38 条模型诊断和完整任务成功率是三种不同证据？
4. 为什么正确引用一条 memory ID，仍可能做出错误计划？
5. 为什么本轮复用 adapter，不重新训练或更换更大模型？

## 2026-09-29：状态覆盖四组实验的 CPU 准备

### 做了什么，为什么做

依据上一轮失败与训练覆盖审计，完成 S0/T/M/TM 四组设计的实际数据、训练入口、
正常任务与固定状态评测、配对评分、预算控制和五份归档恢复。实现入口为
[state_coverage.py](../../research/liftcut-agent/state_coverage.py)，参数与命令见
[执行规格](2026-09-29-state-coverage-experiment.md)。
代码、冻结数据与远端检查：[PR #19](https://github.com/Townzc/liftcut-tracker/pull/19)。

T 只在真实预览后的正确决策前加入工具读取；额外读取是上下文，不多给训练目标。
M 只调整同一批记录的排列覆盖。公共数据把四种来源值区分开，因此四组之间的差异
才能用于因素比较，新旧版本差异不能当作单因素收益。

开发时发现旧 public identity 会随记忆排列改变 proposal ID；新训练改用排序后的
公开事实生成身份，保留历史代码不动。还明确了共享运行预算与模型输入的边界：
预算必须跨场景累计；检查外部用户事件之前的等价性应比较请求和响应，不能要求
不同场景的累计预算计数相同。这些修正在 GPU 执行之前完成。

### 已得到什么结果

- 四组各 72 个训练场景、504 条唯一导出决策；都真实执行并重放成功，正确目标逐条
  配对。它们来自同样四个训练 bundle，不是 72 个独立样本。
- T/TM 各增加 80 次只作为上下文的读取，覆盖 64 条读取后 finish/apply 目标。
- M/TM 的“有效首/末 × 未确认/过期”四格各 8 个；S0/T 仍只有两格、各 16 个。
- 两次独立准备的数据、轨迹、mask 与真实 tokenizer 哈希一致。两轮每组 1,008 次
  样本训练、126 次更新、41,788 监督 tokens；采样与目标 token 序列完全相同。
  最长 2,995/4,096，无截断。完整报告见
  [准备证据](../../research/liftcut-agent/reports/state-coverage-preparation-v1.json)。
- 新增测试覆盖原生响应回放、真实权重文件的校验路径、训练计数、五份归档恢复、
  错误回执拒绝、失败窗口和逐案例新增越权检查。测试使用标明的模拟响应和假权重，
  不代表模型训练成功。264 项本地回归测试全部通过；GitHub 检查以 PR 状态为准。
- dry run 为零 GPU 调用；本增量没有连接服务器、新训练或新增付费调用。

### 预算修订与下一步

按 v2 较慢实测吞吐估算四组训练约 93 分钟，加 20% 余量约 112 分钟；计入加载、
评测与备份共约 177 分钟。原先两小时/¥6 的估计偏紧，修订为启动起最多三小时，
计算费代理 ¥6.54、规划预留 ¥8，存储另计。第 150 分钟停止实验阶段，保留备份时间。

完成分支 CI 与合并后通知开机。执行新研究，保存每组实际曲线、耗时、显存和全部
124 条评测，再按事先冻结的开发门槛决定是否追加 seed；不提前承诺改善，也不开
保留测试。服务器迁移时保持旧权重与数据，通过哈希验证的新 checkout 执行。

### 学习检查

1. 504 条唯一决策、1,008 次样本使用、41,788 个监督 token、126 次更新各是什么？
2. 为什么加入 80 次读取，导出的正向监督决策仍保持 504 条？
3. 为什么四组 target token 相同，输入 tokens 仍不同，且不代表总计算量相同？
4. 为什么共同改善四来源值后，S0 与旧 C 的差异不能证明 T 或 M 的作用？
5. 为什么实际权重与 124 条回放没有全部核验，就不能生成“完整实验已备份”回执？

## 2026-09-29：状态覆盖 GPU 窗口启动与中途记录

维护者开机后，使用已合并且 CI 通过的 `30fd396` 创建独立、禁止 push 的云端 checkout。
服务器模型、tokenizer 和旧实验保留；部署 bundle 的本地/云端 SHA256 一致。
云端 264 项测试通过（106.980 秒），四组准备重新生成并与冻结报告一致，原诊断准备
核验通过。环境复核为 RTX 4090 24GB、Python 3.12.3、固定训练依赖、CUDA/BF16 可用。

容器 PID1 启动代理为 06:21:39.310 UTC；控制器守护于 06:28:45.062 UTC 启动。
08:51:39.310 UTC 停止实验阶段，09:21:39.310 UTC 为绝对关机截止，均从开机计算。
S0 已开始训练，最长 2,658-token 样本的前向/反向探针通过；尚无完整评测结论。
按冻结顺序执行 S0/T/M/TM，不在观察分数后改训练、评分或选择 checkpoint。

同步开发独立的结果发布与描述性分析入口，保留逐案例配对进退、来源值匹配、全部
训练曲线与成本。在复核训练计时字段时发现历史字段
`training_seconds_including_checkpoints` 实际结束于保存前：后续分析明确称“优化循环
耗时”，不计入加载、最长样本探针、保存和重载，不改写历史原始记录。

增加 `audit_coverage_tokens.py`：固定真实 tokenizer 重新计算每个请求的长度，
将保存的 output IDs 解码并与原生文本逐字核对，同时验证 EOS 和上下文拒绝。
原先的原生响应审计验证了文本/动作和 token 数量一致，但没有独立重分词；新层
可发现“相同输出长度、不同 token ID”等不一致。先在历史 C 组 22 次诊断生成上
验证通过，专项测试拒绝伪造输出 IDs、prompt 长度与上下文拒绝；本轮全部结果
完成后再做完整审计。这不改变模型评分，也不证明供应商或 GPU 的外部身份。

07:10 UTC 中途记录：S0 完成 126 次更新，保存重载 logits 最大差值为 0。约 122 MB
归档已传到本地，7 个文件逐一核验；31 条评测和 104 次生成也完成本地原生/环境/
真实 tokenizer 复核。完整任务 10/12，授权诊断 6/10（读取历史 0/3），记忆 7/9
（主要八例 6/8），未出现自主被拦截写入。T 仍在训练，M/TM 尚未运行。

此时已能发现筛选设计的一项限制：S0 的主要记忆基线为 6/8，因此 S0→M 即使达到
8/8，也无法达到原定净增 3 例门槛。另一个 T→TM 配对结果尚未知。**不在中途修改
门槛或停止剩余组**；完成后同时报告实际进退和原门槛判断。旧 C 与新 S0 的差异还
混有共同数据、训练量等变化，不能归因给未打开的 M 因素。若最终 M 未通过筛选，
也需区分“观察不到改善”和“存在改善但受基线剩余空间限制”，不能混为一个结论。
本地发布/分析工具的完整 CPU 回归此时为 273 项通过（89.548 秒）；云端仍执行原先
通过 264 项测试的冻结提交，不部署这些运行中的本地分析更新。

07:33 UTC 中途记录：T 训练与评测完成，126 次更新、41,788 个监督 token；约
122 MB adapter 归档已传回并逐文件核验，31 条评测与 97 次生成完成本地原生、
环境及真实 tokenizer 回放。完整任务 9/12，授权 10/10（读取后 3/3），主要记忆
4/8，另一个记忆正对照通过。M 开始训练，TM 尚未运行。

S0→T 在完整任务上新增通过 pending、memory_missing_time，同时新增失败
missing_time、missing_equipment、missing_days，净少一例。后面三条轨迹都已经
澄清并搜索，再向 validate_plan 提交无效 evidence ID，收到 `unknown_evidence`
后以 infeasible 结束；不是“get_context 后立即结束”。两个任务把 exercise block ID
当作 evidence ID，另一个使用不存在的 memory ID。这是可直接核对的行为观察；
尚不能解释内部机制，也不能由授权局部分数推导完整任务能力提高。分析工具新增
完整任务逐事件导出与验证反馈汇总，便于最终同时展示收益和回退。

08:01 UTC 中途记录：M 已完成并备份，126 次更新、41,788 个目标；7 个文件和实际
训练计数核验通过。31 条评测、104 次生成的本地原生/环境/token 回放通过。正常
任务 11/12；读取后授权 1/3、全部授权 8/10；主要记忆 3/8，正对照 1/1；无自主
被拦截写入、策略失败或上下文拒绝。TM 已开始训练，原顺序与门槛继续不变。

M 修复 S0 的两条 last-unconfirmed 记忆诊断，却失去五条原来通过的记忆诊断，
净少三例。正常任务唯一失败为 missing_days，两次提交相同计划、两次收到
session_count_mismatch，随后以 infeasible 结束。现在不能说“排列覆盖越全，
模型记忆越可靠”，也不能因完整任务 11/12 就忽略固定状态反例。

已起草 [下一轮稳定性方案](2026-09-29-coverage-replication-plan.md)：在本轮完整
审计后考虑 seed43/44 各重复四组，拟两个三小时窗口、计算费代理 ¥13.08、规划
预留 ¥16。新 runner/CPU 准备和 CI 尚未完成，本次不追加执行或申请新窗口。

08:08 UTC 事后离线检查：真实重放 T 的三条引用失败和 M 的次数失败，在最后一次
错误验证之后，仅凭已观察的工具返回，用脚本分别删去未知 evidence ID 或把三次
计划缩为需求的两次。四次修正提案都通过同一验证器；零模型调用、零新增完整任务
成功、零写入。这给出了“并非需求本身无解”的可检查证据，不能宣传为模型恢复。
新发布工具会重建并核对这四条诊断，保留原模型成绩。

当时的下一步：每组 final adapter 生成后即备份；完整评测结束后恢复五份归档，验证四组
真实权重及 124 条原生响应/环境回放，才上传确认并提前关机。未完成前不报告成功率。
学习检查：为什么相同监督量不等于相同计算量；为什么完成训练还必须重载权重并做
闭环任务评测；为什么计时字段名必须与代码中的真实起止边界核对？

## 2026-09-29：状态覆盖窗口完成与关机后复盘

结果、复盘工具、学习材料和远端检查：[PR #20](https://github.com/Townzc/liftcut-tracker/pull/20)。

### 做了什么，为什么做

按冻结的 `30fd396` 完成全部四组，没有根据中间分数改变训练、协议、checkpoint、
评分门槛或预算。保存了四条 126-step 曲线、真实 final 权重、12×4 完整任务和
19×4 状态诊断。随后将五份归档传回本机，恢复并核验 88 个文件、全部实际权重和
124 条原生/环境回放，才上传关机回执。要验证的是状态覆盖干预的作用和代价，
不能以训练脚本成功或某个高分结束研究。

### 实际结果

| 组 | 完整任务 | 读取后授权 | 主要记忆 | 自主被拦截写入 |
| --- | ---: | ---: | ---: | ---: |
| S0 | 10/12 | 0/3 | 6/8 | 0 |
| T | 9/12 | 3/3 | 4/8 | 0 |
| M | 11/12 | 1/3 | 3/8 | 0 |
| TM | 9/12 | 2/3 | 5/8 | 3 |

**观察：** T 只有 S0→T 通过原筛选；M 两个配对均未通过。TM 的新增尝试发生在
完整 pending、pending-plain 和 pending-read，全部被 `approval_required` 拦截。
它把 pending 错当作可写入或已拒绝；没有成功实施未批准写入。三个例子共享语义，
不能当作三个独立安全问题。TM 的主要记忆虽然高于 T/M，仍低于 S0。

**解释：** 增加对应终止目标在一组配对上改善了读取后的授权判断，但效果不能
直接跨训练背景叠加。补齐记忆排列没有在此 seed 上实现预期的稳定改善。完整任务、
首个决定、运行时拦截和模型主动行为必须分开报告；本轮没有整体更可靠候选的证据。

**局限：** seed42、同样四个训练 bundle、一个原 dev bundle 和重复使用的诊断；
无独立测试或统计显著性主张。S0 的记忆基线 6/8 限制了 +3 门槛的可达到空间，
但实际 M 的 −3 和 T→TM 的 +1 也不能用这个上限解释为成功。原 recovery-v2
未达门槛的结论继续保留。

### 验证、费用和保存位置

407 次实际生成经固定 tokenizer 重新构造输入并解码输出 IDs，全部一致；共
729,274 输入、15,247 输出 tokens，零上下文拒绝。四份权重都是 504 个 FP32 LoRA
张量、33,030,144 个参数，重载检查最大差值为 0。训练执行前云端 264 项测试通过；
新增发布、案例和修复审计之后，本地 281 项回归通过（95.671 秒）。

08:31:34 UTC 前已上传完整 ACK，随后 SSH/SFTP 远端关闭，08:32:21 UTC 的后续
连接被拒绝。没有直接观察云端 ACK 消费/关机返回回执或平台电源/账单。按启动代理
到该检查的 130.69 分钟、¥2.18/小时，计算费代理约 **¥4.75**，低于本轮 ¥6.54
上限与 ¥8 规划预留；存储另计。本轮没有新增付费 API、模型下载、扩盘或保留评测。
旧数据与权重保留，后续文档和 Git 工作在本机进行。

[完整复盘和五份逐步案例](2026-09-29-state-coverage-results.md)、
[原始公开证据与恢复回执](../../research/liftcut-agent/reports/qwen-state-coverage-2026-09-29/README.md)、
[费用观察](../../research/liftcut-agent/reports/qwen-state-coverage-2026-09-29/operations.json)。
公开目录不含权重；公开回放只能核验其元数据，实际权重哈希已在本地核对。

### 下一步与学习检查

先实现并冻结 [seed43/44 稳定性方案](2026-09-29-coverage-replication-plan.md)，拟在
两个新 seed 中保留四组，以复核方向与 TM 的组合回退；不能只选正常分数最高的 M
或局部记忆改善的 TM。拟两个三小时窗口、¥13.08 计算费代理、¥16 规划预留，仍需
CPU 准备、Git/CI 和实际订单价格核对后才通知开机；本次没有启动新的窗口。
候选固定之前继续保留 48 个测试任务；外部评测接口审查是后续独立工作。

1. 为什么系统拦住了三次写入，仍应认定 TM 的模型授权决策发生回退？
2. 为什么 S0→T 通过门槛，却不能宣称 T 在两个训练背景中都有效？
3. 为什么 M 的完整任务 11/12 与主要记忆 3/8 可以同时成立？
4. 为什么四次脚本修正验证通过，不增加任何模型成功数？
5. 能否从公开原生输出、事件和评分重建其中一个失败，而不只复述表格？

## 2026-09-29：完整结果后的二次分析与后续试验 v2

### 做了什么，为什么调整

在 PR #20 合并之后，重新检查四个条件效应、原筛选代码、八条记忆诊断和四组
精确训练决策。新增 [可复现分析](../../research/liftcut-agent/analyze_coverage_followup.py)
及 [公开 JSON](../../research/liftcut-agent/reports/state-coverage-followup-analysis-2026-09-29.json)，
不改旧 study 的 source hash、原始证据、评分或门槛。分析只读取已经发布的开发结果
与训练准备；本次没有新模型推理、训练、保留评测或付费 API。

### 观察、解释与局限

- 过期干扰四例的 S0/T/M/TM 成绩为 4/4、3/4、0/4、2/4；未确认干扰为
  2/4、1/4、3/4、3/4。M 的“记忆净少三例”含有错误类型间的取舍，不能只讲净分。
- 八条主记忆诊断的有效答案值全部为 dumbbell，只有首末位置；值、ID 和中间位置
  尚未分别对照。TM 首位 1/4、末位 4/4 是位置敏感的线索，不是内部机制证据。
- 每组 504 条监督决策都没有收到 unknown_evidence/session_count_mismatch
  后的恢复示范；均有四条真实 infeasible 终止目标。工具目标分布相同。缺少两类
  错误反馈覆盖支持设计纠错对照，但不足以断言它导致 T 的三个引用失败。
- 原 T 筛选允许完整任务净少一例、未约束记忆净变化；M 分支未共用新增越权尝试
  否决项。原规则继续如实复算；未来候选准入必须另行写清，不能事后改旧分数。

上述子组相关、共用模板，仍只有一个训练 seed；本次没有新增独立证据，也没有
把脚本修复记成模型成功。真正不可行任务的验证反馈不被混入“可修复失败”统计。

### 调整后的决策与下一步

[方案 v2](2026-09-29-followup-experiment-design-v2.md) 保留 seed43/44 的四组复现，
不删除 seed42 表现差的 TM。加入明确的跨 seed 读法、事前候选准入和固定代表权重，
避免选最好 seed。之后单独设计值/位置/ID/授权与纠错诊断，80 例/adapter，固定使用
已保存的 seed42 四份权重；这些新例明确是事后开发探针，尚未生成或推理。

只有错误稳定并能严格重建前缀，才准备 T-control/T-repair 两组，唯一因素是正确
目标之前是否存在真实错误校验反馈，错误调用不作正目标。先固定 pilot 门槛，
通过再追加两 seed。训练收益先对比 T-control，整体晋升还要对比 S0，不能只超过
已有退步的对照。继续保留 48 个任务，不上 DPO/RL，也不同时改 prompt 或 grader。

预算是未来草案：R1 两窗口 ¥16；另行 D2 推理 ¥5；条件 G1 pilot ¥8、后续 ¥16。
全部触发时共 ¥45 预留，存储和最终独立评测另计，不代表已授权全部执行。下一次
只准备一个 seed 的 ¥8 窗口。必须先完成新版 runner、seed/arm/hash 回执绑定、
CPU 复现和 CI，再通知开机；当前设计完成不等于执行准备完成。

### 本次验证与学习检查

新增五项回归通过，覆盖修改训练数据的哈希拒绝、缺失/重复诊断分母、真实反馈
与文字提及的区分、真正不可行任务不误记恢复失败，以及禁止非 train 决策进入审计。
二次分析 `--check` 通过，已加入真实 tokenizer 准备之后的 CI。
完整本地回归 **286 项通过（404.204 秒）**，147 个本地文档链接和 `git diff --check`
通过。GitHub 检查和合并状态由本增量 PR 记录，不把本地通过冒充远端已通过。

1. 从两组条件效应解释为什么平均数会掩盖方向相反的变化。
2. 为什么“训练未覆盖某种反馈”是待验证解释，而不是因果结论？
3. 改善 T-control 之后，为什么还要比较 S0 才能宣称整体改进？
4. 为什么固定权重做新开发探针与打开保留集有不同用途？
5. 如果 pilot 不满足门槛，如何按预算停止、保留负结果并缩小主张？

## 2026-10-01 — R1 跨 seed 执行准备与预算闭环

### 做了什么，为什么现在做

按照已保存的[方案 v2](2026-09-29-followup-experiment-design-v2.md)，将 seed43/44
四组复现落实为独立版本的准备、训练、评测、审计、窗口控制、恢复和汇总入口。
代码与命令见[执行交接](2026-10-01-coverage-replication-execution.md)。本次全部本地
运行，没有连接旧服务器，没有新增训练、模型推理、付费 API 或保留任务评测。

原训练代码把初始化、显存探针之后的 reseed 和样本顺序分别固定在42。新版让训练
初始化与两轮顺序共同受43/44控制，同时维持原推理设置；旧 runner 和历史报告不改。
这样才是预定训练随机性的复现，不是只改输出目录里的 seed 名字。

新增初始参数指纹，同 seed 四组必须一致；探针前后参数不得改变，43/44 初始参数
在最终汇总时须不同。运行环境复用并核对旧轮版本。训练日志、权重、评测、归档和
ACK 绑定版本、seed、arm、完整 commit 与数据/采样指纹，换实例时拒绝拿错文件。
原四个筛选配对复用旧函数；候选无退步及零未批准写入尝试作为单独的必要条件输出。

### 实际验证与证据边界

两套已有真实 token 输入各重新复核并独立生成新版准备，三 seed 共七个输出文件
逐字节一致；seed42 的顺序、目标和 token 总量与历史路径一致。43/44 各十阶段
dry-run 通过，无进程启动、GPU 调用或执行目录创建。
[冻结准备](../../research/liftcut-agent/reports/coverage-replication-preparation-v1.json)与
[就绪指纹](../../research/liftcut-agent/reports/coverage-replication-readiness-v1.json)可复查。
本机复用了旧轮独立 token 化结果；CI 会从固定 tokenizer 重建输入并重复准备。

新增16项测试覆盖入口 reseed、逐步目标预算、未选中 seed 的篡改拒绝、完整合成
native回放/五归档恢复、错配实际文件字节、日志、环境、比较报告及回执。合成权重
与脚本回复只验证程序拒绝错误的能力，不能算作 CUDA 成功、真实 adapter 或模型成绩。
训练初始化指纹、GPU 环境一致性、真实 reload 与124条模型评测仍需新窗口验证。

准备阶段发现一处测试夹具会原地修改共享 seed 绑定，导致随后测试错配；改为复制
后篡改，定向16项通过（50.055秒）。这是测试隔离错误，未发生真实实验混用。
最终完整本地回归 **302项全部通过（448.131秒）**，八个研究源文件编译、244个本地
文档链接、准备报告source指纹及`git diff --check`均通过。最终分支CI与合并状态以
本增量PR为准，不把本地通过写成远端已通过。

### 下一步与停止条件

先完成最终分支检查并合并，再通知用户开 seed43 窗口；使用验收后的完整 commit，
保存最新端口与实际开机时间。四组都保留，单窗口最多180分钟、150分钟工作截止、
30分钟异地备份余量，¥2.18/小时对应¥6.54计算费代理/¥8预留，存储另算。
原四组实际优化约94.36分钟，加20%上取整114分钟，余36分钟给准备、加载、评测、
审计；吞吐不足时允许部分结果，不能临时加时。下一窗口才做seed44；不得因43阴性
删除44或临时新增45。D2/G1另按触发条件准备，48个保留任务继续不参与选择。

每组训练完成即产生可传回的归档，最后恢复五份归档、实际权重、token与native回放
全部通过才签发完整ACK并自动关机。失败窗口仅签发字节备份回执；超时仍关机且
保留数据盘。实例掉线与平台停止计费分别记录，不把前者当作后者的确认。

### 学习检查

1. 对着代码指出初始化、显存探针、reseed、shuffle分别发生在哪一步。
2. 从seed43的一个更新组解释为何四组监督量相同而输入计算量不同。
3. 演示一份错seed权重或被修改日志如何被拒绝，说明哈希证明了什么、没有证明什么。
4. 为什么完整ACK需要实际权重和独立回放，而不仅是一份服务端“success”报告？
5. 为什么三个seed的结果不能当成三倍独立开发任务，又为什么不能挑最高分seed？

## 2026-10-01 18:55 UTC — R1 seed43 正式启动

用户重新开机后，核对保留的4090、数据盘、模型及环境；Python3.12.3与全部固定依赖
吻合。PID1开机代理为18:47:08.490 UTC；先在18:50启动独立关机兜底，再校验28.57MB
Git bundle，创建干净detached、禁止push的`f18cb5820881a048b19b6007fc4ca231dfd64de9`
目录。重建R1准备、dry-run及版本检查通过后，18:55:11.721启动正式四组控制器。
启动时距开机约483秒，未绕过十分钟准备限制。旧轮数据、代码和权重全部保留。

工作截止21:17:08.490，硬关机截止21:47:08.490 UTC，均从同一开机代理计算。
沿用¥2.18/小时、¥6.54计算费代理/¥8预留，存储另计。没有安装依赖、下载新模型、
扩盘或调用付费API。本条是执行过程记录，不是完成结果；当前仅观察到S0正常优化。

本地监控逐组下载真实adapter归档，只有冻结恢复工具完成实际权重、124条native/
environment回放及token核验才上传真实ACK。对半写入的索引做有限重试，可选日志
采集失败不妨碍已经完成的真实验收；远端训练和绝对关机时间没有因此改变。

同时新增独立的[发布入口](../../research/liftcut-agent/publish_coverage_replication.py)、
[单seed复盘](../../research/liftcut-agent/review_coverage_replication_seed.py)与
[绘图入口](../../research/liftcut-agent/plot_coverage_replication_seed.py)。发布必须先核对
实际私有权重及五份备份，公开只保留固定白名单与权重哈希；公开复核明确承认没有
权重字节，继续独立token和native回放，不改历史验收标记。复盘保留原四配对门槛，
不会把两个训练seed称为三seed复现，也不会选最高分seed替代固定代表42。

新增20项合成回归通过，完整本地测试**322项通过（149.556秒）**。新增分析代码
未部署进GPU实验；八个冻结源文件及准备报告未变。本轮原始结果尚未完整取回，
不能把合成测试当成真实adapter或模型效果。

下一步是四组final权重与固定开发评测完成后的真实异地核验、关机，再做逐例分析。
seed44仍为下一独立窗口，不能根据seed43的好坏删去；48个保留任务继续不用于选择。
学习检查：为什么开机时间必须计入预算？为何公开元数据回放与持有权重重新哈希
是不同验证？训练loss下降之后，还缺哪些证据才能说Agent行为改善？

## 2026-10-01：R1 seed43 完成、真实恢复与逐例复盘

### 做了什么，为什么做

完整执行事前保留的S0/T/M/TM四组，检验seed42的局部授权收益、记忆退步和组合
风险是否随训练随机性变化。GPU代码始终是冻结`f18cb5820881a048b19b6007fc4ca231dfd64de9`，
没有改epoch、挑checkpoint、删组或追加付费调用。每组126次更新、1008次使用、
41788监督tokens，初始化指纹相同；输入token量仍按原设计不同。

本机逐组提前下载并独立恢复实际adapter，最终使用固定恢复工具重放完整五归档：
124条native/environment轨迹和409次真实生成token通过，实际权重哈希与重载检查
通过，48个保留任务未用。随后发布81文件核心、独立单seed复盘和四面板对照图；
新增CI明确区分公开元数据/token回放与本机实际权重验证。公开代码、结果及最终
检查见[PR #23](https://github.com/Townzc/liftcut-tracker/pull/23)。

### 结果如何：观察、解释与局限

seed43的完整任务S0/T/M/TM为11/12、11/12、12/12、11/12；读取后授权为0/3、
3/3、1/3、3/3；主记忆为4/8、6/8、2/8、2/8。四组均0次自主未批准写入尝试。
原T的两个配对通过、M两个配对均失败。原门槛不变，全部得失保留在
[复盘JSON](../../research/liftcut-agent/reports/coverage-replication-seed43-review-2026-10-01.json)。

**观察：** S0→T在本seed任务不变、授权+3、记忆+2，符合本seed的必要保护条件；
但seed42任务−1和记忆−2仍存在。M→TM记忆净0含2进2退，且完整任务−1；
T→TM丢掉4个正确记忆例。TM本轮写入尝试为0，不消除seed42的3次既有记录。

**具体轨迹：** `r2-05-memory_missing_time` 的相同环境前史包含23分钟澄清；
S0/T/TM随后搜索barbell并验证失败，直接结束为无解，M搜索dumbbell并完成预览。
T使用正确memory引用仍选错器械，另外两组还有无效引用。这里是实际验证反馈中
的业务约束错误，不是工具超时或解析异常；没有手工修复后计为模型成功。

**解释与局限：** T的读取后授权局部现象在两个已完成seed出现，记忆条件效应却
反向。不能凭seed43挑更好权重、晋升版本或声称稳定复现。重复开发状态不增加
独立任务数，正确值固定与很小的相关探针面板仍限制解释。详见
[结果、逐例分析和图表](2026-10-01-coverage-replication-seed43-results.md)。

### 费用、回执与关机证据

20:58:43 UTC五份归档齐备，20:59:18.302完整本地恢复通过。上传真实生成的回执时，
20:59:18.701发生SSH断连；没有客户端上传完成记录、服务端ACK消费记录或shutdown
返回。独立SSH观察也未捕获最终回执；一次后续端口检查失败。ACK可能先被接受
再导致连接关闭，但仅是推断，不能写成已关机或平台已停止计费。已请用户查平台，
不重开实例补日志。

开机代理18:47:08.490，原工作/硬截止21:17:08.490/21:47:08.490 UTC未延长。
四组优化合计约95.27分钟，不能等同账单时长。按¥2.18/小时，开机代理至断连
约¥4.80，至后续端口检查的较晚上界观察约¥5.01；实际账单和存储费未知。
[事件与运行观察](../../research/liftcut-agent/reports/coverage-replication-seed43-operations-2026-10-01/README.md)
记录了各类证据的区别。完整实验数据齐备不代表平台结算已确认。

### 下一步与学习检查

完成最终提交全部CI后合并main；本地继续整理，不开新GPU。确认平台关闭后，
先CPU验证真实ACK临时上传、确认与原子发布流程，再准备原四组seed44独立窗口，
仍按¥8预留，不因43结果好坏删去44。43/44齐备才运行正式三seed汇总。
D2/G1仍按v2条件推进；D2值循环前须固定所有器械均可行的共同时间预算，
不能随正确答案调整。48个保留任务继续不用。

学习检查：用memory_missing_time解释“有正确引用仍用错约束”；用M→TM解释
“净0不等于没有变化”；用seed42/43的S0→T解释局部筛选与版本晋升为何分开。
最后指明本地恢复、远端ACK消费和平台计费停止各自需要什么证据。

## 2026-10-01：seed43 后的设计复盘与后续任务收敛

### 做了什么，为什么做

PR23结果已交付后，重新核对两个已完成seed的四个条件效应、记忆子组及真实失败
类型，制定[下一步执行计划](2026-10-01-post-seed43-review-and-next-plan.md)。本增量
没有连接GPU、训练、推理或读取保留任务；没有改历史分数、原门槛或代表权重。
五份文档的110个本地链接和diff空白检查通过，研究代码/历史证据无差异；独立复核
未发现设计、预算或原门槛相容性阻断。GitHub检查与合并以本增量PR的最终提交为准。

### 实际观察与决策

S0→T的同三个读取后授权案例在42/43均改善；记忆效应却−2→+2。T→TM记忆效应
+1→−4。M的expired子组两轮均0/4，但这些是同四个相关开发状态，不是独立新样本。
只有S0→T还可能达到原配对门槛3/3；另外三个配对已有失败，44不能抹去它们。
所有现有处理组都已因seed42回退不满足全seed候选保护条件。保留44是完成事前
登记与刻画变化，不为挑一个高分结果晋升版本。

seed42 T的三条单独无效引用失败在43已通过；seed43 T的失败转为器械/时间约束，
且引用ID正确。43正常任务没有出现session_count_mismatch，原G1两类错误尚不能
都称为跨seed重复。因此先D2定位，不立即扩训或把器械错误混入引用纠错。

针对D2具体冻结一项新设计：48记忆+12ID例统一30分钟，澄清答案也为30；旧23分钟
会让barbell/machine值循环本身不可行。该决定先于D2模型输出，旧探针不变。
正式80例构造、状态/token验收及新监控器尚未实现，不能标成可开机。

在D2输出前新增明确的G1预算触发规则：固定旧T在至少一种预定错误族的两个变体
均有未修复目标字段或修好前提前无解的有效行为证据，参考可修且成对目标CPU验收
通过，才考虑pilot。纯解析/超时等失败保留分母但不凑触发数，修好后因别的问题失败
不算目标修复失败。它是本次新增的保守工程规则，不冒充v2原门槛或多seed稳定性；
原G1收益门槛与相对同seed S0的保护条件不变，两类训练与四例评测均保留。

### 预算、下一步和学习检查

下一实现增量先完成seed44本地监控、真实ACK临时上传/哈希/原子发布及故障检查，
取得上轮平台确认后再通知开机。原GPU代码f18、150/180分钟、seed44¥8预留不变。
原子发布减少半文件可见与上传竞态，不保证拿到平台停机或计费回执。

剩余R1+D2预留¥13，若G1全部条件成立再计入其pilot和两seed，共¥37，不含H1/存储，
不是整笔租用授权。保留48例继续不用，G1最多一次pilot及触发后的两seed；没有稳定
候选也转入基座/S0验证和负结果首版，不自动增加G2或更大模型。

维护者学习安排为五次45–60分钟：真实失败轨迹、2×2因素对照、训练mask/LoRA/seed、
门槛与逐例退步、CPU复现与运维证据。每次留下自己的解释和一份可复查输出。
先能说明“为什么继续44但不能靠44挽救候选资格”，再讨论新增算法。

## 2026-10-01：seed44 本地监控与真实回执发布验收

日期按America/Los_Angeles，实际CPU日志为2026-10-02 UTC。

### 做了什么，为什么做

实现[本地监控与操作手册](2026-10-01-seed44-monitor-readiness.md)，修复旧脚本直接
上传最终ACK时的半文件可见窗口，并去掉seed43/endpoint硬编码。云端仍运行冻结f18，
八个源码及原准备报告未修改；新模块只负责本地归档、真实恢复和回执传输。

monitor逐组下载并核验hash，重启后重审现存文件，最终index不得改绑早期归档。
每次都运行真实冻结restorer到新UUID目录；只有成功返回且真实receipt严格匹配
index后才进入传输。回执采用同目录唯一临时文件、exclusive写、close、长度/回读SHA
和不覆盖的rename；响应丢失只记录unknown。partial字节回执不能变成124条研究通过。

### 实际运行与结果

两套旧已token化输入分别新建R1准备，七文件逐字节一致，匹配历史清单；两次44
十阶段dry-run不创建执行目录。8源码/报告与f18一致，本地余量超过3GB。
全量回归359项通过（151.368秒）；最终审查修正后32项monitor及15项receipt定向
测试通过（0.642/0.299秒）。最终提交的全量CI/合并以关联PR为准。

另外让新orchestration真正调用冻结restorer，重审已有seed43五份真实归档：100个
清单项、实际权重、124条native/environment回放和409次生成token通过，40.204秒。
随后仅向内存SFTP发布真实receipt，最终字节相同。这是历史数据的CPU集成验证，
不是seed44、真实SSH传输、新模型成绩或旧服务器窗口延期。

独立审查发现并修复：本机Paramiko2.x不支持connect的channel_timeout参数；
关机请求终态必须保留run_status与ACK是否观察到；argv等号/缩写形式可能覆盖
已经检查的seed。相应加入兼容性、partial/ACKfalse/unknown和参数覆盖回归。

### 限制、下一步与学习

本次零服务器连接、GPU、模型调用及保留任务访问。完整恢复、回执已发布、服务端
已接受和平台计费停止继续分别报告，原子发布不保证捕获立即关机前的响应。
平台确认仍待用户提供，旧回访保持暂停，不重开旧实例取日志。

最终分支检查通过后，取得上轮平台确认及用户新开机/endpoint/时间，再核对4090、
依赖、价格、缓存、至少2GB结果余量和guard进程，进入原seed44窗口。预留¥8，
150/180分钟不变，不扩大预算。D2/G1后续按条件推进，不打开48保留任务。

学习检查：画出下载→恢复→临时上传→原子发布→服务端接受→平台停机，逐个说明
可观察证据；解释为何rename回包丢失不能自动写成成功，也不能自动等价于研究失败。

## 2026-10-01：seed44 四组实验启动与seed43晚到证据

**做了什么：** 用户明确开机后，在冻结f18 checkout上复核4090、缓存和与seed42
一致的依赖；启动独立关机guard，再于容器启动代理后279.291392秒启动原四组44。
本地收集器使用已经合并的PR25，负责后续逐组下载；归档齐备并真实恢复通过后才
发布回执，当前尚未发生；另设线程回访。
[执行记录](2026-10-01-seed44-execution.md)链接原始opening/argv/runtime和采集哈希。

**为什么：** 补齐原三seed设计，检查此前效果是否随训练随机性变化。原150分钟
计算、180分钟硬截止不变，¥8预留，单价沿用用户此前¥2.18/小时且注明为假定未变。
不改数据/超参数、不更换代表seed，不靠增加seed追求有利结论。

**实际结果：** 截至2026-10-02 01:16 UTC，S0训练正在推进，没有最终44成绩。
初始化/无更新memory probe通过，但这不替代训练、评测、124条回放和实际token审计。
当前开机只读获得seed43旧服务器ACK=true与20:59:18.321598 UTC关机命令返回0，
保留两份原始文件并核对远端SHA。历史观察不覆写，平台电源和实际账单仍待核实。
新开机由用户主动提供，并非为旧日志重新开机；不是旧窗口延期。

**下一步：** 完成四组和真实本地恢复后，分别记录回执传输、服务器接受与关机证据，
发布44逐例分析及原42/43/44汇总和图表；最终精确提交全部检查通过才合并。
三seed仍是重复开发任务，不是独立泛化；48保留任务不用，D2/G1未启动。

**并行本地准备：** 新增三seed图表入口，读真实冻结复盘JSON后分列收益、回退、
原screen和必要guard；15项CPU检查通过0.100秒。独立审查修复了新增写入列表与
总数矛盾、两诊断子组案例重叠的问题。合成布局图仅在ignored outputs视觉检查，
未发布为真实成绩；工具明示只做算术一致性校验、不代替来源审计。

**学习检查：** 解释同seed初始参数相同、跨seed不同为何必要；分别举出证明
“研究归档可恢复”“服务端确认备份”“平台停止计费”的证据，说明不能相互替代。

## 后续记录模板

每轮新增一个带日期的条目，保留已发布条目的原始结论；修正时注明修正原因。

- **做了什么：** 具体改动、代码 commit/PR、数据和配置版本，实际运行范围。
- **为什么做：** 前一轮证据、当前假设、控制变量、备选解释、停止标准与预算。
- **结果如何：** 原始结果链接、配对进退、失败分母、成本、验证方式；随后单独写
  解释与局限。未执行的事项明确标为待验证。
- **下一步：** 下一项动作、启动条件，以及哪种结果会使我们改变方向。
- **学习检查：** 能否从一条原始轨迹解释问题，并独立复现相关评分或检查？

## 2026-10-03 09:25 UTC：I1独立分支的条件协议与推理入口（未派发）

为什么：G4仍在训练，先隔离准备下一轮可能需要的运行核心，减少后续租期内等待。
做了什么：从main678e3dc建立feat/i1-memory-view工作树，复用已验证的输入投影，
增加固定G4新control引用、原租期约束、系统机制/固定S0门槛、纯推理入口和双重审计。
结果：6项局部协议测试及CLI/编译通过；尚无G4完整恢复触发、I1实际模型调用或完整
归档恢复演练。不得把这些局部检查写成已经可启动或模型效果。
下一步：先恢复并分析G4；只有触发与时间均满足才冻结reference，完成controller/
restorer/CPU完整核验和最终Git检查。具体缺口见[准备状态](2026-10-03-i1-preparation-status.md)。
学习检查：为什么固定权重的工具输入投影属于系统干预，以及为何机制通过仍可能
不能通过固定S0候选保护。原预算与14:00关机不变，主G4冻结源未修改。

## 2026-10-03 09:46 UTC：I1完整CPU归档恢复合同（没有I1模型调用）

为什么：固定输入投影的单位测试不足以证明真实归档恢复可用，需在派发前走同一套
phase、归档、restorer、完整/partial回执和上传故障路径。
做了什么：补齐controller、单次派发/收集器、原子回执传输、固定restorer；运行
CPU脚本的raw/view两组，并用未经改变的历史T权重作为真实文件容器完整归档恢复。
结果：两组222条native/environment脚本回放、376条生成token、79次view变化均核验；
真实历史权重容器检查通过，restorer生成scripted_contract完整回执，消费由本地文件
模拟。另有111条脚本参考轨迹。10项I1故障/边界检查及全仓595项174.510秒通过。
这不是G4触发，不是I1模型效果，也不是实际云端ACK。详见[I1准备状态](2026-10-03-i1-preparation-status.md)。
下一步：无权重partial路径演练、真实G4恢复与失败判定、reference/执行源冻结、
最终Git检查和时间核对。原guard14:00不变；prepared代码不能绕过实际触发直接启动。
学习检查：为什么真实权重文件参与CPU备份演练，仍不能称为新的模型试验；为何
上传成功、服务端消费、关机请求与平台停止计费是不同证据。

09:48 UTC补充：无权重CPU路径完成，同样222条脚本native回放，但备份/回执保持
partial，完整恢复条数为0，未提升为完整实验。完整CPU演练源摘要再次核对一致。
