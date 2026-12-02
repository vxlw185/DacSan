const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const Database=require("better-sqlite3");
const {rubric,normalizeLowerIsBetter,summarizeQuality,totalScore,referenceApiCost,loadGate}=require("../evaluation/scoring-v2");
const {buildV2Scorecards}=require("../evaluation/score-v2");
const {createHTTPClient}=require("../evaluation/http-client");

test("v2 uses the requested six weights and never renormalizes missing cost/speed",()=>{
  assert.equal(rubric.criteria.reduce((s,c)=>s+c.weight,0),1);
  assert.equal(totalScore({A:10,B:10,C:10,D:10,E:10,F:10}),10);
  assert.equal(totalScore({A:10,B:10,C:10,D:null,E:10,F:10}),null);
  assert.equal(totalScore({A:10,B:10,C:10,D:10,E:null,F:10}),null);
  assert.equal(totalScore({A:10,B:10,C:10,D:10,E:0,F:10}),9);
});

test("A/B are binary rates while C/F are independent 0–10 judgements",()=>{
  const q=summarizeQuality([
    {A:true,B:true,C:10,F:8,notes:"Đúng"},
    {A:false,B:true,C:8,F:6,notes:"Một điều kiện sai"},
  ],2);
  assert.equal(q.A,5);assert.equal(q.B,10);assert.equal(q.C,9);assert.equal(q.F,7);
  assert.equal(q.quality,(0.35*5+0.25*10+0.15*9+0.05*7)/0.8);
  assert.equal(summarizeQuality([],2).quality,null);
  assert.throws(()=>summarizeQuality([{A:1,B:true,C:10,F:10,notes:"x"}],1),/true\/false/);
  assert.throws(()=>summarizeQuality([{A:true,B:true,C:11,F:10,notes:"x"}],1),/0..10/);
});

test("normalization anchors are fixed, clamped and preserve unmeasured data",()=>{
  const b=rubric.normalization.latency;
  assert.equal(normalizeLowerIsBetter(1000,b),10);
  assert.equal(normalizeLowerIsBetter(6000,b),5);
  assert.equal(normalizeLowerIsBetter(20000,b),0);
  assert.equal(normalizeLowerIsBetter(null,b),null);
  assert.throws(()=>normalizeLowerIsBetter(-1,b),/không hợp lệ/);
});

test("reference API estimates use measured tokens but are not an invoice",()=>{
  const r=referenceApiCost([
    {metrics:{provider:"groq",promptTokens:1000,completionTokens:100}},
    {metrics:{provider:"none",promptTokens:0,completionTokens:0}},
  ],{inputPerMillion:1,outputPerMillion:2,source:"example"});
  assert.ok(Math.abs(r.estimatedUsd-0.0012)<1e-12);
  assert.ok(Math.abs(r.usdPer1000ChatRequests-0.6)<1e-12);
  assert.ok(Math.abs(r.usdPer1000AICalls-1.2)<1e-12);
  assert.equal(r.basis,"reference_uncached_api_only");
  assert.equal(referenceApiCost([{metrics:{provider:"groq"}}],{inputPerMillion:1,outputPerMillion:2}),null);
});

test("load gate never treats a mock or a short/undersized run as production evidence",()=>{
  assert.equal(loadGate(null).status,"unmeasured");
  const m={mode:"live",scope:rubric.loadTarget.scope,activeChatUsers:10,requestsPerUserPerMinute:1,durationMinutes:5,requests:50,observedPeakInFlight:5,successRate:1,p95Ms:2000,sessionMixups:0,criticalErrors:0};
  assert.equal(loadGate({...m,mode:"mock"}).status,"unmeasured");
  assert.equal(loadGate({...m,requests:5}).status,"insufficient");
  assert.equal(loadGate({...m,activeChatUsers:undefined}).status,"insufficient");
  assert.equal(loadGate({...m,observedPeakInFlight:1}).status,"insufficient");
  assert.equal(loadGate({...m,sessionMixups:1}).status,"failed");
  assert.equal(loadGate(m).status,"passed");
});

function fixture(t,http=false){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"dacsan-v2-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify({kind:"end_to_end",split:"dev",datasetSha256:"d",catalogSha256:"c",config:{provider:"mock",temperature:0.3,maxTokens:1024}}));
  const record={caseId:"x",run:1,model:"m",question:"q",reply:"a",rawReply:"a",evaluation:{messages:[]},metrics:{provider:"mock",promptTokens:1000,completionTokens:100},diagnostics:{totalMs:100},...(http?{http:{endToEndMs:120,status:200,scope:"loopback_client_to_full_response",success:true}}:{})};
  fs.writeFileSync(path.join(dir,"records.jsonl"),JSON.stringify(record)+"\n");
  return {dir,pack:{rubricVersion:rubric.version,reviewer:{name:"test",status:"provisional"},markOrder:["A_pass","B_grounded","C_0_10","F_0_10"],variants:[{id:"v",label:"v",runDir:dir,model:"m",target:"raw",cohort:"model_calls",column:"grade"}],ratings:[{split:"dev",caseId:"x",grade:[true,true,10,10],notes:"Đã kiểm tra"}]}};
}

test("old backend timings and reference prices cannot fill official D/E",t=>{
  const {pack}=fixture(t);
  const c=buildV2Scorecards(pack,{referencePricing:{"mock:m":{inputPerMillion:1,outputPerMillion:2}}})[0];
  assert.equal(c.qualityScore,10);
  assert.equal(c.latency.backendProxy.p95Ms,100);
  assert.equal(c.scores.D,null);assert.equal(c.scores.E,null);assert.equal(c.total,null);
  assert.deepEqual(c.missing,["D","E"]);
  assert.ok(c.cost.reference.usdPer1000ChatRequests>0);
  assert.equal(c.gate,"load_unverified");
});

test("official total requires HTTP timing and actual cost of complete scope",t=>{
  const {pack,dir}=fixture(t,true);
  const bad={measurements:{v:{usdPer1000ChatRequests:0,currency:"USD",sourceRun:dir,scope:"api_and_allocated_application_cost",completeScope:false,evidence:"Only free API"}}};
  assert.equal(buildV2Scorecards(pack,bad)[0].total,null);
  bad.measurements.v={...bad.measurements.v,completeScope:true,evidence:"Measured API, allocated hosting and ancillary cost"};
  const c=buildV2Scorecards(pack,bad)[0];
  assert.equal(c.scores.D,10);assert.equal(c.scores.E,10);assert.equal(c.total,10);
  assert.equal(c.gate,"load_unverified");
});

test("HTTP evaluator measures through the real route, reports safe errors and rejects overlapping calls",async t=>{
  const db=new Database(":memory:");
  const chatbot={answer:async body=>{
    if(body.message==="error"){const e=new Error("Invalid input");e.status=400;throw e;}
    await new Promise(resolve=>setTimeout(resolve,30));
    return {reply:"Xin chào",sources:[],rawReply:"Recorded internal reply",metrics:{provider:"mock"}};
  }};
  const client=await createHTTPClient(db,chatbot);
  t.after(async()=>{await client.close();db.close();});
  const first=client.answer({message:"hello"});
  await assert.rejects(client.answer({message:"second"}),/tuần tự/);
  const result=await first;
  assert.equal(result.reply,"Xin chào");
  assert.equal(result.http.status,200);
  assert.ok(result.http.endToEndMs>=25);
  assert.equal(result.http.scope,"loopback_client_to_full_response");
  await assert.rejects(client.answer({message:"error"}),e=>e.http.status===400 && e.http.success===false);
});
