import {test} from "node:test";
import assert from "node:assert/strict";
import {workoutEvidenceReply,workoutReplyPolicy,workoutPendingReport} from "../src/lib/workout-evidence-reply";
import type {Session} from "@liftcut/core/today";

test("completion claims in the question cannot become confirmed records in a progress answer",()=>{
  const session={prescription:{exercises:[{id:"a",name:"划船",sets:3},{id:"b",name:"俯卧撑",sets:2}]},
    sets:[{planExerciseId:"b",status:"done"},{planExerciseId:"a",status:"voided"}]} as Session;
  const answer=workoutEvidenceReply(session,"我的训练是不是还差一个动作？划船做完了",false)!;
  assert.match(answer,/已确认完成的记录：俯卧撑 1组/);
  assert.match(answer,/划船 0\/3/);assert.match(answer,/作废记录不计入/);
  assert.doesNotMatch(answer,/已确认完成的记录：划船/);
});

test("approximate effort remains uncertain in prose; normal reports and plan requests keep the model route",()=>{
  const session={prescription:{exercises:[]},sets:[]} as unknown as Session;
  assert.match(workoutEvidenceReply(session,"划船这组RPE大概8，做了9次",false)!,/RPE还有不确定/);
  assert.equal(workoutReplyPolicy("肩推左右各17公斤，11次"),null);
  assert.equal(workoutReplyPolicy("帮我安排下周的训练计划"),null);
  assert.equal(workoutReplyPolicy("今天体重好像变了"),null);
  assert.equal(workoutPendingReport("谢谢，知道了"),false);
  assert.equal(workoutPendingReport("帮我查询已保存的组数"),false);
  assert.equal(workoutPendingReport("刚做完一组，还没看次数"),true);
});

test("future reporting intentions do not replace the confirmed focus with pending text",()=>{
  for(const text of ["我稍后再报告下一组。请只回答收到。", "等会告诉你次数", "准备重做一组", "I will report my next set later."])
    assert.equal(workoutPendingReport(text),false,text);
  for(const text of ["刚做完一组，稍后补充次数", "稍后再练，刚才做完的次数还没确定", "这组做了几次记不清", "RPE还没确定"])
    assert.equal(workoutPendingReport(text),true,text);
});

test("active exercise questions count confirmed sets only and an explicitly absent load allows a draft",()=>{
  const session={prescription:{exercises:[{id:"a",name:"深蹲",sets:2},{id:"b",name:"腿举",sets:2}]},
    sets:[{planExerciseId:"a",status:"done"},{planExerciseId:"a",status:"done"},{planExerciseId:"a",status:"done"},{planExerciseId:"a",status:"voided"}]} as Session;
  const answer=workoutEvidenceReply(session,"今天深蹲做完几组了，腿举练了吗？",false)!;
  assert.match(answer,/深蹲 3组/);assert.match(answer,/腿举 0\/2/);assert.match(answer,/1 组作废/);
  assert.equal(workoutEvidenceReply(session,"腿举练了吗？",false),answer);
  assert.equal(workoutEvidenceReply(session,"深蹲做几组合适？",false),null);
  assert.equal(workoutEvidenceReply(session,"昨天腿举练了吗？",false),null);
  assert.equal(workoutEvidenceReply(session,"刚才深蹲做了11次，重量忘了，别替我猜。",false),null);
  assert.equal(workoutPendingReport("刚才腿举做了11次，重量忘了"),true);
});
