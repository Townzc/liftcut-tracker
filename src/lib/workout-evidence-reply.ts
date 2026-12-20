import type {Session} from "@liftcut/core/today";

// Missing load is compatible with known reps. Remove only an explicit
// omission clause before checking whether a different number is uncertain.
export function workoutQuantityText(text:string):string {
  return text.replace(/(?:重量|负重)(?:我)?(?:忘记了?|忘了|记不清了?|没记住|没记|不知道)|(?:忘了|忘记了?|没记住|没记|记不清)(?:这组的?)?(?:重量|负重)|(?:forgot|don't remember) (?:the |my )?(?:weight|load)/gi,"");
}

export function workoutPendingReport(text:string):boolean {
  if(/[?？]|是不是|有没有|查询|明天|计划|安排|\b(?:plan|tomorrow|query)\b/i.test(text))return false;
  // A future intention is not an unconfirmed actual. Check clauses separately:
  // "I'll report later; I just finished a set" still contains a pending report.
  return text.split(/[，,。.!！;；\n]/).some(clause=>
    !/稍后|待会|等会|等下|晚点|接下来|准备|打算|将会|\b(?:later|will|going to)\b/i.test(clause)
    && /组|次数|[0-9零一二两三四五六七八九十]\s*次|RPE|做完|练完|重做|跳过|sets?|reps?|redo/i.test(clause));
}

/** These replies assert database state or uncertainty, not model inference. */
export function workoutReplyPolicy(text:string,session?:Session|null):"progress"|"uncertain"|null {
  const workout=session?.prescription.exercises.some(e=>text.toLowerCase().includes(e.name.toLowerCase()))||/训练|动作|(?:第|做了|练了).{0,4}组|卧推|深蹲|硬拉|划船|弯举|肩推|侧平举|下压|workout|sets?|RPE/i.test(text);
  if(/昨天|前天|上周|去年|上次训练|明天|下次|每周|最近|过去|\d{4}-\d{2}-\d{2}|\b(?:yesterday|last week|tomorrow|last workout)\b/i.test(text))return null;
  if(workout&&/是不是.*还差|有没有漏记|训练.*完成情况|还(?:差|剩).*动作|workout.*(?:missing|progress)|missing.*sets|(?:做|练|完成|记)(?:完|过)?了?(?:几|多少)组(?:了|啦|[?？,，。]|$)|(?:练|做|完成)(?:过|完)?了?吗|how many sets (?:have i|did i)/i.test(text))return "progress";
  if(workout&&!/[?？]|是不是|有没有/.test(text)&&/不确定|记不清|忘记|忘了|好像|大概|差不多|可能|也许|应该|左右(?!各)|十几个|maybe|unsure|about|around/i.test(workoutQuantityText(text)))return "uncertain";
  return null;
}

export function workoutEvidenceReply(session:Session,text:string,en:boolean):string|null {
  const policy=workoutReplyPolicy(text,session);
  if(policy==="uncertain"){
    const rpe=/RPE/i.test(text);
    return en?`The ${rpe?"RPE":"set count or repetitions"} is still uncertain. This report has not been saved as workout data. Please clarify the uncertain quantities, or explicitly keep them unknown; a set needs a reported repetition count before its confirmation card can be prepared.`
      :`${rpe?"RPE":"组数或次数"}还有不确定之处，还没有保存。请补充实际次数，重量不知道可以留空。`;
  }
  if(policy!=="progress")return null;
  const completed:string[]=[],skipped:string[]=[],unrecorded:string[]=[];
  for(const e of session.prescription.exercises){
    const sets=session.sets.filter(s=>s.planExerciseId===e.id),done=sets.filter(s=>s.status==="done").length;
    const skip=sets.filter(s=>s.status==="skipped").length;
    if(done)completed.push(`${e.name} ${done}${en?" sets":"组"}`);
    if(skip)skipped.push(`${e.name} ${skip}${en?" sets":"组"}`);
    if(done+skip<e.sets)unrecorded.push(`${e.name} ${done+skip}/${e.sets}`);
  }
  const voided=session.sets.filter(s=>s.status==="voided").length;
  return en?`Confirmed completed records: ${completed.join(", ")||"none"}. Confirmed skips: ${skipped.join(", ")||"none"}.${voided?` ${voided} voided sets are excluded.`:""}\nIncomplete recording (done + skipped / planned): ${unrecorded.join(", ")||"none"}. Missing records do not mean you did not perform the exercise. Report the actual quantities you want to add, then confirm the preview.`
    :`已确认完成的记录：${completed.join("、")||"暂无"}。已确认跳过：${skipped.join("、")||"暂无"}。${voided?` ${voided} 组作废记录不计入完成数。`:""}\n尚未记全（已完成 + 已跳过 / 计划组数）：${unrecorded.join("、")||"暂无"}。需要补记时，请告诉我动作和实际次数。`;
}
