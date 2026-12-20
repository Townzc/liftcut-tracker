// Scripted OpenAI-compatible HTTP double. NEVER real-model evaluation evidence.
// All UI/API/auth-boundary and PostgreSQL writes still execute application code.
import {createServer} from "node:http";
import {randomUUID} from "node:crypto";
import {trainingFixture,nutritionFixture,planContextFixture,trainingProgramFixture} from "../fixtures/coach-plans";
function call(name:string,args:unknown){return {id:"call_"+randomUUID(),type:"function",function:{name,arguments:JSON.stringify(args)}};}
const bodyEmpty={dateQuote:null,weightQuote:null,waistQuote:null};
const foodEmpty={dateQuote:null,foodQuote:null,mealQuote:null,caloriesQuote:null,proteinQuote:null};
// Loopback-only test control. Hold a real partial provider stream until the
// browser has asserted/navigation-tested it; elapsed time must never release it.
const streamGates=new Map<string,{ready:Promise<boolean>;finish:(released:boolean)=>void}>();
let modelRequests=0;
createServer(async(req,res)=>{
  if(req.method==="GET"&&req.url==="/__model-requests"){res.end(JSON.stringify({count:modelRequests}));return;}
  res.setHeader("Content-Type","application/json");
  const gateId=/^\/__test\/stream-gates\/([a-f0-9-]{36})$/.exec(req.url??"")?.[1];
  if(gateId){
    if(req.method==="POST"&&!streamGates.has(gateId)){
      let settle!:(released:boolean)=>void;
      const ready=new Promise<boolean>(resolve=>{settle=resolve;});
      const finish=(released:boolean)=>{clearTimeout(timer);streamGates.delete(gateId);settle(released);};
      const timer=setTimeout(()=>finish(false),45000);timer.unref();
      streamGates.set(gateId,{ready,finish});res.statusCode=201;
    }else if(req.method==="DELETE"){
      streamGates.get(gateId)?.finish(true);res.statusCode=204;
    }else res.statusCode=409;
    res.end();return;
  }
  if(req.method==="GET"){res.end('{"fixture":"scripted, not a model"}');return;}
  modelRequests++;let raw="";for await(const chunk of req)raw+=chunk;
  const body=JSON.parse(raw),messages=body.messages as {role:string;content:string;tool_calls?:{id:string;function:{name:string}}[];tool_call_id?:string}[];
  // The post-workout review asks for one JSON object, not a tool call: two closed changes citing the first exercise's sets.
  if(messages[0]?.content.startsWith("You review one finished workout")){
    const sets=JSON.parse(messages[1].content).sets as {id:string;exercise:string;status:string}[],first=sets.find(x=>x.status==="done");
    const ids=sets.filter(x=>x.exercise===first?.exercise).map(x=>x.id).slice(0,3);
    const review=first?{outcome:"changes",changes:[{type:"adjust_sets",exercise:first.exercise,delta:1,why:"三组都完成了，RPE 偏低",evidence:ids},
      {type:"adjust_rpe",exercise:first.exercise,delta:0.5,why:"可以稍微加大强度",evidence:ids.slice(0,1)}]}:{outcome:"nochange",why:"记录太少",evidence:[]};
    res.end(JSON.stringify({id:"fixture_"+randomUUID(),object:"chat.completion",created:Math.floor(Date.now()/1000),model:"scripted-coach-fixture",
      choices:[{index:0,finish_reason:"stop",message:{role:"assistant",content:JSON.stringify(review)}}],usage:{prompt_tokens:100,completion_tokens:50,total_tokens:150}}));return;
  }
  const current=messages.findLastIndex(x=>x.role==="user"),text=messages[current]?.content??"";
  const since=messages.slice(current+1),lastTool=since.filter(x=>x.role==="tool").at(-1);
  const priorCall=lastTool?since.flatMap(x=>x.tool_calls??[]).find(x=>x.id===lastTool.tool_call_id):undefined;
  let result=null;try{result=lastTool?JSON.parse(lastTool.content):null;}catch{result={error:lastTool?.content};}
  const today=/Today in the user's timezone is (\d{4}-\d{2}-\d{2})/.exec(messages[0].content)?.[1]??"2026-10-14";
  const shifted=(n:number)=>{const d=new Date(today+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  if(text.includes("[provider-down]")){res.statusCode=503;res.end('{"error":{"message":"synthetic provider unavailable"}}');return;}
  if(text.includes("[slow]")){await new Promise(r=>setTimeout(r,15000));}
  let chosen;
  if(priorCall?.function.name==="read_memory"){
    chosen=call("finish_response",{sourceIds:[result.id],message:result.rows?.length?result.rows.map((r:{metric:string;exerciseName?:string;value:string|number;unit:string|null;date:string})=>`${r.date} ${r.exerciseName??r.metric}: ${r.value} ${r.unit??""}`).join("\n"):"还没有已确认的记忆。"});
  }else if(text.includes("[guest-exercise]")&&!lastTool){
    chosen=call("prepare_exercise",{exerciseQuote:"卧推",dateQuote:null,weightQuote:"五十公斤",repsQuote:"十次",setsQuote:null,rpeQuote:null});
  }else if(text.includes("[guest-preference]")&&!lastTool){
    chosen=call("prepare_preference",{key:"goal",valueQuote:"增肌"});
  }else if(text.includes("[guest-memory]")&&!lastTool){
    chosen=call("read_memory",{exercise:null});
  }else if(priorCall?.function.name==="plan_context"){
    if(result.error)chosen=call("finish_response",{message:"暂时无法读取计划资料，请稍后重试。",sourceIds:[]});
    else if(text.includes("[plan-memory]")){
      const p=result.personalization,weight=p?.body?.find((f:{metric:string})=>f.metric==="weight");
      if(p?.goal?.value!=="增肌"||!weight||p.exerciseLoads?.find((f:{exerciseName:string})=>f.exerciseName==="卧推")?.value!==50||p.recentLoads?.length<3){
        res.statusCode=503;res.end('{"error":{"message":"Missing server-side planning memory in scripted fixture"}}');return;
      }
      const summary=`参考已确认增肌目标、${weight.date} 体重 ${weight.value} kg 和卧推 50 kg，日期是原记录日期。`;
      if(result.editablePlan&&text.includes("调整"))chosen=call("prepare_plan_adjustment",{summary,changes:result.kind==="nutrition"?
        [{path:"/daily_targets/calories",value:1900},{path:"/days/0/meals/2/foods/0/estimated_calories",value:600}]:[{path:"/weeks/0/days/0/exercises/0/sets",value:2}]});
      else if(result.kind==="nutrition"){
        if(p.diet.value!=="不吃奶制品"){res.statusCode=503;res.end('{"error":{"message":"Missing confirmed food preference"}}');return;}
        chosen=call("prepare_nutrition_plan",{plan:{...structuredClone(nutritionFixture),goal_type:"muscle_gain",summary:summary+" 不吃奶制品。"}});
      }else{
        const args=structuredClone(trainingProgramFixture);args.program.total_weeks=1;args.program.phases=[{...args.program.phases[0],to_week:1}];
        args.program.goal_type="muscle_gain";args.program.summary=summary;args.program.reasoning_summary=summary;
        args.program.workouts[0].exercises[0].name="卧推";args.program.workouts[0].exercises[0].notes="参考实际50kg×10次；先保守试组，不视为今天已完成。";
        chosen=call("prepare_training_program",args);
      }
    }
    else if(result.editablePlan&&text.includes("调整"))chosen=call("prepare_plan_adjustment",{summary:"按要求调整，其他保持不变。",changes:text.includes("[nutrition-plan]")?
      [{path:"/daily_targets/calories",value:2200},{path:"/days/0/meals/2/foods/0/estimated_calories",value:900}]:[{path:"/weeks/0/days/0/exercises/0/sets",value:2}]});
    else if(text.includes("[nutrition-plan]")){
      const plan=structuredClone(result.editablePlan??nutritionFixture);if(text.includes("调整")){plan.daily_targets.calories=2200;plan.days[0].meals[2].foods[0].estimated_calories=900;plan.plan_name="调整后的饮食计划";}
      chosen=call("prepare_nutrition_plan",{plan});
    }else{
      const plan=structuredClone(result.editablePlan??trainingFixture);if(text.includes("调整")){plan.weeks[0].days[0].exercises[0].sets=2;plan.plan_name="调整后的训练计划";}
      if(result.editablePlan||text.includes("[legacy-plan-structure]"))chosen=call("prepare_training_plan",{context:planContextFixture,plan});
      else{
        const args=structuredClone(trainingProgramFixture);
        if(!text.includes("[long-program]")){args.program.total_weeks=1;args.program.phases=[{...args.program.phases[0],to_week:1}];}
        chosen=call("prepare_training_program",args);
      }
    }
  }else if(priorCall?.function.name==="read_records"&&result.sources){
    chosen=call("finish_response",{message:"已同时核对体重和饮食记录。",sourceIds:result.sources.map((s:{id:string})=>s.id)});
  }else if(priorCall?.function.name==="read_records"){
    const food=text.includes("午餐")||text.includes("吃了")||text.includes("food");
    chosen=text.includes("昨天呢")&&since.filter(x=>x.role==="tool").length===1?
      call("read_records",{topic:"body",from:shifted(-1),to:shifted(-1)}):call("finish_response",{message:result.error?"暂时无法读取记录。":food?`已查到 ${result.summary.recordCount} 条饮食记录。未填写的热量和蛋白质保持未知。`:
      `已查到 ${result.summary.recordCount} 条身体记录，最近体重 ${result.summary.latestWeightKg??"未知"} kg。`,sourceIds:result.id?[result.id]:[]});
  }else if(priorCall?.function.name==="current_workout"){
    const exercise=result.exercises?.find((x:{name:string})=>x.name==="深蹲")??result.exercises?.[0];
    const review=body.tools?.some((t:{function:{name:string}})=>t.function.name==="prepare_workout_review");
    if(text.includes("[context-audit]"))chosen=call("finish_response",{sourceIds:[result.sourceId],message:"FORGED_COMPLETION: 全部40组都已完成并保存。"});
    else if(text.includes("[context-unknown]")&&exercise)chosen=call("prepare_workout_review",{exerciseId:exercise.id,kind:"record",
        groups:[{weightQuote:null,repsQuote:"11次",rpeQuote:null,countQuote:null}]});
    else if(text.includes("[context-" )&&exercise){
      const kind=text.includes("[context-correct]")?"correct":text.includes("[context-inherit]")?"inherit_weight":text.includes("[context-void]")?"void":"record";
      chosen=kind==="correct"?call("prepare_workout_correction",{exerciseId:exercise.id,changes:[{field:"reps",quote:"5次"}]}):call("prepare_workout_review",{exerciseId:exercise.id,kind,
        groups:kind==="void"?[]:[{weightQuote:kind==="record"?"42公斤":null,repsQuote:"9次",rpeQuote:null,countQuote:null}]});
    }else chosen=text.includes("[current-read]")?call("finish_response",{message:"本次已记录的实际组，请核对来源。",sourceIds:[]}):exercise?
      review?call("prepare_workout_review",{exerciseId:exercise.id,kind:"record",groups:[{weightQuote:"五十公斤",repsQuote:"八次",rpeQuote:null,countQuote:null}]}):
      call("prepare_workout",{exerciseId:exercise.id,kind:"record",weightQuote:"五十公斤",repsQuotes:["八次"],rpeQuote:null,rpeScope:null,correctionSet:null}):call("finish_response",{message:"请先开始本次训练。",sourceIds:[]});
  }else if(priorCall?.function.name==="prepare_body"&&text.includes("[oral-append]")){
    if(result.draft){res.statusCode=503;res.end('{"error":{"message":"The valid draft must return without another provider call"}}');return;}
    chosen=call("prepare_body",{...bodyEmpty,dateQuote:"现在",weightQuote:"七十三点一公斤"});
  }else if(priorCall?.function.name?.startsWith("prepare_")){
    chosen=call("finish_response",{message:result.ok===false&&/\[context-(?:count|goal)\]/.test(text)?"FALSE_RECEIPT 已经帮你记录好了。":result.ok===false?"请补充明确的数值和单位，我没有保存数据。":"整理好了，请核对下方草稿并确认。尚未保存。",sourceIds:[]});
  }else if(text.includes("[training-plan]")||text.includes("[nutrition-plan]")){
    chosen=call("plan_context",{kind:text.includes("[nutrition-plan]")?"nutrition":"training"});
  }else if(text.includes("[mixed-read]")){
    chosen=call("read_records",{topic:"body",alsoTopics:["food"],from:shifted(-27),to:today});
  }else if(text.includes("[source-body]")){
    // Even a literal quote can be about somebody else, a different day
    // or a different kind of measurement. Date omission is deliberate.
    chosen=call("prepare_body",{...bodyEmpty,weightQuote:"72公斤"});
  }else if(text.includes("[source-meal]")){
    chosen=call("prepare_food",{...foodEmpty,mealQuote:"午餐",foodQuote:"鸡胸肉",proteinQuote:"150克"});
  }else if(text.includes("[invent]")){
    chosen=call("prepare_body",{...bodyEmpty,weightQuote:"82公斤"});
  }else if(text.includes("[oral-append]")){
    // Deliberately wrong cross-topic field must fail schema validation, then be
    // corrected. A valid draft must not depend on a further model response.
    chosen=call("prepare_body",{...bodyEmpty,dateQuote:"现在",weightQuote:"七十三点一公斤",foodQuote:"一碗牛肉面"});
  }else if(text.includes("称")||text.includes("秤")){
    chosen=call("prepare_body",{...bodyEmpty,weightQuote:"七十二点五公斤",dateQuote:text.includes("昨天")?"昨天":null});
  }else if(text.includes("吃了一碗牛肉面")||text.includes("中午准备吃一碗牛肉面")){
    // Deliberately propose a future meal as an actual, using strictly literal quotes.
    chosen=call("prepare_food",{...foodEmpty,foodQuote:"一碗牛肉面",mealQuote:"中午"});
  }else if(text.includes("实打实")||text.includes("[current-read]")||text.includes("[context-"))chosen=call("current_workout",{});
  else if(text.includes("体重")||text.includes("昨天呢")||text.includes("午餐")||text.includes("吃了")){
    chosen=call("read_records",{topic:text.includes("午餐")||text.includes("吃了")?"food":"body",from:text.includes("昨天")?shifted(-1):shifted(-27),to:text.includes("昨天")?shifted(-1):today});
  }else chosen=call("finish_response",{message:"你好，可以自然地问我记录，也可以告诉我今天的变化。",sourceIds:[]});
  if(text.includes("[stream-unverified]"))chosen=call("finish_response",{sourceIds:["another-user-private-source"],message:"UNVERIFIED_TEXT_MUST_NOT_RENDER"});
  if(text.includes("[stream-long]"))chosen=call("finish_response",{sourceIds:[],message:"这里是连续生成的长回答。".repeat(150)});
  if(body.stream){
    res.setHeader("Content-Type","text/event-stream");res.setHeader("Cache-Control","no-cache");
    const args=JSON.parse(chosen.function.arguments);
    // Match the schema's source-first framing, including actual network chunks.
    if(chosen.function.name==="finish_response")chosen.function.arguments=JSON.stringify({sourceIds:args.sourceIds,message:args.message});
    const heldId=/\[stream-gate:([a-f0-9-]{36})\]/.exec(text)?.[1];
    const held=heldId?streamGates.get(heldId):undefined;
    if(heldId&&!held){res.statusCode=400;res.end();return;}
    const holdAfter=chosen.function.arguments.indexOf("可以自然")+"可以自然".length;
    let heldOnce=false;
    if(held)res.once("close",()=>held.finish(false));
    const event=(delta:unknown,finish:string|null=null)=>res.write("data: "+JSON.stringify({id:"fixture",object:"chat.completion.chunk",created:1,model:"scripted-coach-fixture",choices:[{index:0,delta,finish_reason:finish}]})+"\n\n");
    event({role:"assistant",tool_calls:[{index:0,id:chosen.id,type:"function",function:{name:chosen.function.name,arguments:""}}]});
    for(let i=0;i<chosen.function.arguments.length;i+=8){
      if(res.destroyed)return;
      event({tool_calls:[{index:0,function:{arguments:chosen.function.arguments.slice(i,i+8)}}]});
      if(held&&!heldOnce&&i+8>=holdAfter){
        heldOnce=true;
        if(!await held.ready){res.destroy();return;}
      }
      if(text.includes("[stream-break]")&&i>=40){res.destroy();return;}
      const longProgram=text.includes("[long-program]")&&chosen.function.name==="prepare_training_program";
      await new Promise(r=>setTimeout(r,longProgram?Math.ceil(23000/Math.ceil(chosen.function.arguments.length/8)):text.includes("[stream-slow]")?150:2));
    }
    event({},"tool_calls");res.end("data: [DONE]\n\n");return;
  }
  res.end(JSON.stringify({id:"fixture_"+randomUUID(),object:"chat.completion",created:Math.floor(Date.now()/1000),model:"scripted-coach-fixture",choices:[{index:0,finish_reason:"tool_calls",message:{role:"assistant",content:null,tool_calls:[chosen]}}],usage:{prompt_tokens:100,completion_tokens:50,total_tokens:150}}));
}).listen(59999,"127.0.0.1",()=>console.log("Scripted model fixture on loopback:59999; no external model calls"));
