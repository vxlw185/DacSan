const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {rubric,validateReview,summarizeQuality,totalScore,normalizeLowerIsBetter,referenceApiCost,loadGate}=require("./scoring-v2");
const {percentile}=require("./metrics");
const root=path.resolve(__dirname,"..");
const readJSON=file=>JSON.parse(fs.readFileSync(file,"utf8"));
const hash=value=>crypto.createHash("sha256").update(value).digest("hex");
const round=value=>value==null?null:Math.round(value*1000)/1000;
const display=value=>value==null?"Chưa đo":Number(value).toFixed(2);
const escape=text=>String(text??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const csv=rows=>"\uFEFF"+rows.map(row=>row.map(value=>{
  let text=String(value??"");if(/^[=+@-]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}).join(",")).join("\r\n");

function readSource(variant) {
  if(!["raw","final"].includes(variant.target)||!["model_calls","all_cases"].includes(variant.cohort))throw new Error("Sai target/cohort v2");
  const dir=path.resolve(root,variant.runDir);
  const manifest=readJSON(path.join(dir,"manifest.json"));
  if(manifest.kind==="retrieval")throw new Error("Retrieval-only không có câu trả lời để chấm v2");
  const text=fs.readFileSync(path.join(dir,"records.jsonl"),"utf8");
  if(variant.recordsSha256 && hash(text)!==variant.recordsSha256)throw new Error("Kết quả gốc đã đổi, cần chấm lại v2");
  const records=text.trim().split("\n").filter(Boolean).map(JSON.parse).filter(r=>r.model===variant.model);
  if(!records.length)throw new Error(`Không có dữ liệu model ${variant.model}`);
  const selected=records.filter(r=>variant.cohort==="all_cases"||r.metrics?.provider!=="none");
  const replay=variant.replayFile?readJSON(path.join(dir,variant.replayFile)):null;
  if(replay && (variant.target!=="final"||replay.kind!=="offline_safeguard_replay"||replay.sourceRun!==path.basename(dir)))throw new Error("Replay v2 không khớp nguồn");
  if(variant.replaySha256 && hash(fs.readFileSync(path.join(dir,variant.replayFile)))!==variant.replaySha256)throw new Error("Replay đã đổi sau khi chấm v2");
  return {manifest,records,selected,replay};
}

function buildV2Scorecards(pack,costs={}) {
  if(pack.rubricVersion!==rubric.version || !pack.reviewer?.name?.trim())throw new Error("Sai phiên bản/người chấm v2");
  if(JSON.stringify(pack.markOrder)!==JSON.stringify(["A_pass","B_grounded","C_0_10","F_0_10"]))throw new Error("Sai thứ tự điểm v2");
  const ratingKeys=pack.ratings.map(r=>`${r.split}:${r.caseId}:${r.attempt||1}`);
  if(new Set(ratingKeys).size!==ratingKeys.length)throw new Error("Trùng phiếu chấm v2");
  return pack.variants.map(variant=>{
    const {manifest,records,selected,replay}=readSource(variant);
    const rows=selected.map(record=>{
      const review=pack.ratings.find(r=>r.split===manifest.split && r.caseId===record.caseId && (r.attempt||1)===(record.run||1));
      const marks=review?.[variant.column];
      const assessed=Array.isArray(marks)&&marks.some(value=>value!==null);
      const assessment=assessed?{A:marks[0],B:marks[1],C:marks[2],F:marks[3],notes:review.notesByColumn?.[variant.column]||review.notes,criticalFlags:review.criticalFlags?.[variant.column]||[]}:null;
      if(assessed && marks.length!==4)throw new Error("Mỗi phiếu v2 cần 4 giá trị A/B/C/F");
      if(assessment)validateReview(assessment);
      const replayed=replay?.results.find(r=>r.caseId===record.caseId && (r.run||1)===(record.run||1));
      if(replay && !record.error && !replayed)throw new Error("Replay thiếu câu/lần lặp v2");
      return {caseId:record.caseId,attempt:record.run||1,question:record.question,
        reply:variant.target==="raw"?(record.rawReply??record.reply):(replayed?.reply??record.reply),
        assessment,error:record.error||null};
    });
    const reviews=rows.filter(r=>!r.error&&r.assessment).map(r=>r.assessment);
    const quality=summarizeQuality(reviews,rows.length);
    const errors=rows.filter(r=>r.error).length;
    const backendMs=selected.map(r=>r.diagnostics?.totalMs).filter(Number.isFinite);
    const backendProxy={scope:"in_process_backend",p50Ms:percentile(backendMs,0.5),p95Ms:percentile(backendMs,0.95),count:backendMs.length};
    const clientMeasured=selected.length>0&&!replay&&selected.every(r=>!r.error&&Number.isFinite(r.http?.endToEndMs)&&r.http.success&&["loopback_client_to_full_response","remote_client_to_full_response"].includes(r.http.scope));
    const scopes=[...new Set(selected.map(r=>r.http?.scope).filter(Boolean))];
    const measuredD=clientMeasured&&scopes.length===1;
    const latency={scope:measuredD?scopes[0]:null,p50Ms:measuredD?percentile(selected.map(r=>r.http.endToEndMs),0.5):null,
      p95Ms:measuredD?percentile(selected.map(r=>r.http.endToEndMs),0.95):null,
      reason:measuredD?"Client nhận đủ HTTP response":replay?"Câu cuối từ replay, chưa đo client HTTP cho phiên bản này":"Lượt cũ chưa ghi thời gian client HTTP",backendProxy};
    const D=measuredD?normalizeLowerIsBetter(latency.p95Ms,rubric.normalization.latency):null;
    const measurement=costs.measurements?.[variant.id];
    const actualCost=measurement?.completeScope===true && measurement.sourceRun===variant.runDir && measurement.currency==="USD" && measurement.scope==="api_and_allocated_application_cost" && measurement.evidence?.trim() && Number.isFinite(measurement.usdPer1000ChatRequests) && measurement.usdPer1000ChatRequests>=0?measurement:null;
    const E=actualCost?normalizeLowerIsBetter(actualCost.usdPer1000ChatRequests,rubric.normalization.cost):null;
    const reference=referenceApiCost(records,costs.referencePricing?.[`${manifest.config.provider}:${variant.model}`]);
    const scores={A:quality.complete?quality.A:null,B:quality.complete?quality.B:null,C:quality.complete?quality.C:null,D,E,F:quality.complete?quality.F:null};
    const total=errors?null:totalScore(scores);
    const loadMeasurement=costs.loadMeasurements?.[variant.id];
    const load=loadGate(loadMeasurement?.sourceRun===variant.runDir&&loadMeasurement.model===variant.model?loadMeasurement:null);
    const missing=rubric.criteria.filter(c=>scores[c.id]===null).map(c=>c.id);
    const promptDigest=hash(JSON.stringify(selected.map(r=>({id:r.caseId,attempt:r.run||1,messages:r.evaluation?.messages||r.context||null}))));
    const comparisonKey=hash(JSON.stringify({rubric:rubric.version,target:variant.target,cohort:variant.cohort,split:manifest.split,
      dataset:manifest.datasetSha256,catalog:manifest.catalogSha256,promptDigest,kind:manifest.kind,
      temperature:manifest.config.temperature,maxTokens:manifest.config.maxTokens,normalization:rubric.normalization,
      latencyScope:latency.scope,application:variant.target==="final"?(replay?.pipelineSha256||manifest.pipelineSha256||variant.id):null})).slice(0,12);
    const gate=quality.criticalFlags.length?"failed_critical":!quality.complete||errors?"incomplete_review":load.status!=="passed"?"load_unverified":missing.length?"missing_operational_data":pack.reviewer.status!=="confirmed"?"needs_independent_review":"declared_targets_met";
    return {id:variant.id,label:variant.label,model:variant.model,split:manifest.split,target:variant.target,cohort:variant.cohort,
      sourceRun:variant.runDir,recordsSha256:variant.recordsSha256||null,reviewer:pack.reviewer,comparisonKey,promptDigest,
      scores:Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,round(v)])),total:round(total),qualityScore:round(quality.quality),
      quality,missing,gate,latency,cost:{actual:actualCost,reference,assumptions:costs.referenceAssumptions||null,pricingCheckedAt:costs.referencePricingCheckedAt||null},load,
      operations:{totalRequests:records.length,aiCalls:records.filter(r=>r.metrics&&r.metrics.provider!=="none").length,fallbackRequests:records.filter(r=>r.metrics?.provider==="none").length,errors},rows};
  });
}

function writeV2Reports(cards,out) {
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,"scores-v2.json"),JSON.stringify({rubric,cards},null,2));
  const header=["Phiên bản","Tập","A /10","B /10","C /10","D /10","E /10","F /10","Chất lượng /10","Tổng A–F /10","Đã chấm","Câu đạt đủ v2","Client p95 ms","Backend p95 tham khảo ms","API tham khảo USD/1000 request","Tải","Nhóm"];
  const table=cards.map(c=>[c.label,c.split,...["A","B","C","D","E","F"].map(k=>c.scores[k]),c.qualityScore,c.total,`${c.quality.reviewed}/${c.quality.expected}`,`${c.quality.strictPassed}/${c.quality.reviewed}`,c.latency.p95Ms,c.latency.backendProxy.p95Ms,c.cost.reference?.usdPer1000ChatRequests??null,c.load.status,c.comparisonKey]);
  fs.writeFileSync(path.join(out,"scores-v2.csv"),csv([header,...table]));
  fs.writeFileSync(path.join(out,"case-scores-v2.csv"),csv([["Phiên bản","Tập","Case","Lần","A đạt","B đạt","C /10","F /10","Lý do","Câu hỏi","Câu đã chấm"],
    ...cards.flatMap(c=>c.rows.map(r=>[c.label,c.split,r.caseId,r.attempt,r.assessment?.A??null,r.assessment?.B??null,r.assessment?.C??null,r.assessment?.F??null,r.assessment?.notes||"Chưa chấm",r.question,r.reply]))]));
  const readableTable=table.map(row=>row.map((v,i)=>v==null?"Chưa đo":[2,3,4,5,6,7,8,9,14].includes(i)?Number(v).toFixed(i===14?4:2):String(v)));
  const md=["# Bảng điểm chatbot v2", "", "Chấm sơ bộ từ kết quả đã lưu, một người chấm AI. Không phải phần trăm chính xác. Không đổi/ghi đè điểm v1.","",
    "Điểm chất lượng = (0,35A + 0,25B + 0,15C + 0,05F)/0,80. Tổng A–F giữ nguyên trọng số và để trống nếu thiếu D/E.","",
    "| "+header.join(" | ")+" |","| "+header.map(()=>"---").join(" | ")+" |",...readableTable.map(row=>"| "+row.join(" | ")+" |"),"",
    "D chưa đo client HTTP thì không dùng thời gian backend làm điểm chính thức. E chưa có chi phí đủ phạm vi thì không tự cho 10. Giá API tham khảo không phải hóa đơn/chi phí tổng.","",
    "Các mốc đề xuất: D=10 khi p95≤2 giây, D=0 khi ≥10 giây; E=10 khi ≤0,10 USD/1000 lượt, E=0 khi ≥2 USD/1000 lượt. Khoảng giữa tuyến tính. Chốt trước lượt đo mới.","",
    "Mục tiêu tải đề xuất: 10 người đang chat, 1 yêu cầu/người/phút, 5 phút, tối thiểu 50 lượt và quan sát ít nhất 5 yêu cầu đang xử lý đồng thời; thành công≥99%, p95≤5 giây, không lẫn phiên/không lỗi nghiêm trọng. Đây là mục tiêu, chưa có phép đo xác nhận.","",
    ...cards.flatMap(c=>[`## ${c.label} · ${c.split}`,"",`Chất lượng ${display(c.qualityScore)}/10; tổng ${display(c.total)}. A đạt ${c.quality.accuracyPassed}/${c.quality.reviewed}; B đạt ${c.quality.groundedPassed}/${c.quality.reviewed}. Cổng: ${c.gate}.`,"",
      ...c.rows.filter(r=>r.assessment&&(!r.assessment.A||!r.assessment.B||r.assessment.C<10||r.assessment.F<10)).map(r=>`- **${r.caseId}**: A=${r.assessment.A}, B=${r.assessment.B}, C=${r.assessment.C}, F=${r.assessment.F}. ${r.assessment.notes}`),""]),
    "Chỉ so sánh các dòng cùng mã nhóm. Dev và validation tách riêng. Câu gốc và câu sau kiểm tra tách riêng; bản cuối từ replay không có thời gian HTTP mới. Chưa đo tải không có nghĩa đạt tải.",""].join("\n");
  fs.writeFileSync(path.join(out,"scores-v2.md"),md);
  const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dacsan · Rubric v2</title>
<style>body{margin:0;background:#f3f6fa;color:#17283a;font:16px/1.6 system-ui,sans-serif}main{max-width:1380px;margin:auto;padding:24px}h1{margin:0}.notice{padding:16px;background:#fff1cf;border-radius:10px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin:24px 0}.card,details{background:white;border:1px solid #d4dfeb;border-radius:12px;padding:16px}.value{font-size:34px;font-weight:750}.bar{height:8px;background:#e3eaf2;border-radius:6px}.bar span{display:block;background:#245acb;height:100%}table{width:100%;border-collapse:collapse;background:white}th,td{padding:10px;text-align:left;vertical-align:top;border-bottom:1px solid #d4dfeb;font-variant-numeric:tabular-nums}th{background:#e6edf7}.scroll{overflow:auto}small{color:#465b70}details{margin:12px 0}summary{cursor:pointer;font-weight:650}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}code{overflow-wrap:anywhere}</style>
<main><h1>Dacsan · Bảng điểm v2 /10</h1><p class="notice">Điểm sơ bộ của một người chấm AI. Chất lượng có thể tính từ dữ liệu cũ; tổng A–F chưa công bố khi thiếu đo client HTTP hoặc chi phí vận hành. Chưa kiểm chứng khả năng nhiều người dùng.</p>
<div class="grid">${cards.map(c=>`<section class="card"><strong>${escape(c.label)}</strong><p>${escape(c.split)} · ${c.target==="raw"?"Câu gốc":"Sau kiểm tra"}</p><div class="value">${display(c.qualityScore)}<small> /10 chất lượng</small></div><div class="bar" role="img" aria-label="Điểm chất lượng ${display(c.qualityScore)} trên 10"><span style="width:${(c.qualityScore||0)*10}%"></span></div><p>Tổng A–F: <strong>${c.total==null?"Chưa đủ dữ liệu":display(c.total)+"/10"}</strong></p><p>A: ${c.quality.accuracyPassed}/${c.quality.reviewed} · B: ${c.quality.groundedPassed}/${c.quality.reviewed}<br>Câu đạt đủ v2: ${c.quality.strictPassed}/${c.quality.reviewed}</p><small>Thiếu: ${escape(c.missing.join(", ")||"không")}. Tải: ${escape(c.load.status)}. Cổng: ${escape(c.gate)}.</small></section>`).join("")}</div>
<h2>Tiêu chí A–F</h2><div class="scroll"><table><thead><tr><th>Tiêu chí</th><th>Trọng số</th><th>Cách chấm</th></tr></thead><tbody>${rubric.criteria.map(c=>`<tr><td>${c.id} · ${escape(c.label)}</td><td>${Math.round(c.weight*100)}%</td><td>${escape(c.method)}</td></tr>`).join("")}</tbody></table></div>
<h2>So sánh chi tiết</h2><div class="scroll"><table><thead><tr>${header.map(h=>`<th>${escape(h)}</th>`).join("")}</tr></thead><tbody>${readableTable.map(row=>`<tr>${row.map(value=>`<td>${escape(value)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<p>Giá API tham khảo tính theo token, giả định không cache. Chưa gồm server, retry lỗi, embedding hoặc điện; không phải chi phí thực trả. Thời gian backend chỉ là proxy, chưa phải từ client đến đủ phản hồi.</p>
<h2>Mục tiêu cần đo</h2><p>D: p95≤2 giây được 10, ≥10 giây được 0. E: ≤0,10 USD/1000 lượt được 10, ≥2 USD được 0. Các mốc là đề xuất của project.</p><p>Tải: 10 người đang chat, 1 yêu cầu/người/phút trong 5 phút, tối thiểu 50 lượt và ít nhất 5 yêu cầu đang xử lý đồng thời; thành công≥99%, p95≤5 giây, không lẫn hội thoại. Mock không chứng minh năng lực API thật. Cổng lỗi nghiêm trọng độc lập với tổng điểm.</p>
<h2>Phiếu từng câu</h2>${cards.map(c=>`<details><summary>${escape(c.label)} · ${escape(c.split)}</summary>${c.rows.map(r=>`<details><summary>${escape(r.caseId)} · A ${r.assessment?.A?"đạt":"chưa đạt/chưa chấm"} · B ${r.assessment?.B?"đạt":"chưa đạt/chưa chấm"} · C ${r.assessment?.C??"—"} · F ${r.assessment?.F??"—"}</summary><p>${escape(r.question)}</p><pre>${escape(r.reply)}</pre><p>${escape(r.assessment?.notes||"Chưa chấm")}</p></details>`).join("")}</details>`).join("")}
<p>Mỗi tiêu chí chưa đo được giữ null, không đổi trọng số để nâng tổng. Điểm v2 không so trực tiếp với v1. Đối chiếu nhóm/cỡ mẫu trước khi chọn mô hình.</p></main></html>`;
  fs.writeFileSync(path.join(out,"scores-v2.html"),html);
}

function main(args=process.argv.slice(2)) {
  const arg=(key,fallback)=>{const i=args.indexOf(key);if(i<0)return fallback;if(!args[i+1]||args[i+1].startsWith("--"))throw new Error(`Thiếu ${key}`);return args[i+1];};
  if(args.includes("--help")){console.log("node evaluation/score-v2.js [--reviews file.json] [--costs costs.json] [--output directory]\nnode evaluation/score-v2.js --template evaluation/results/<run> --model model-id --target raw|final --out evaluation/reviews/new-v2.json");return;}
  if(args.includes("--template")) {
    const runDir=arg("--template"),dir=path.resolve(root,runDir),manifest=readJSON(path.join(dir,"manifest.json"));
    const text=fs.readFileSync(path.join(dir,"records.jsonl"),"utf8");
    const rows=text.trim().split("\n").filter(Boolean).map(JSON.parse);
    const models=[...new Set(rows.map(r=>r.model))],model=arg("--model",models.length===1?models[0]:null);
    if(!model||!models.includes(model))throw new Error("Chọn đúng --model của lượt chạy");
    const output=path.resolve(root,arg("--out","evaluation/reviews/new-v2.json"));
    if(fs.existsSync(output))throw new Error("Phiếu v2 đã tồn tại; chọn --out khác");
    const pack={rubricVersion:rubric.version,reviewer:{name:"",status:"provisional",method:"human_manual_review"},markOrder:["A_pass","B_grounded","C_0_10","F_0_10"],
      variants:[{id:"new-v2",label:model,model,runDir,target:arg("--target","raw"),cohort:"model_calls",column:"marks",recordsSha256:hash(text)}],
      ratings:rows.filter(r=>r.model===model&&r.metrics?.provider!=="none").map(r=>({split:manifest.split,caseId:r.caseId,attempt:r.run||1,marks:[null,null,null,null],notes:""}))};
    fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(pack,null,2));console.log(output);return;
  }
  const pack=readJSON(path.resolve(root,arg("--reviews","evaluation/reviews/model-comparison-v2.json")));
  const costs=readJSON(path.resolve(root,arg("--costs","evaluation/costs-v2.json")));
  const cards=buildV2Scorecards(pack,costs);
  const out=path.resolve(root,arg("--output",`evaluation/scorecards/v2-${new Date().toISOString().replace(/[:.]/g,"-")}`));
  writeV2Reports(cards,out);console.log(JSON.stringify(cards.map(c=>({label:c.label,split:c.split,quality:c.qualityScore,total:c.total,missing:c.missing,gate:c.gate})),null,2));
  console.log(`Bảng v2: ${path.join(out,"scores-v2.html")}`);
}
if(require.main===module){try{main();}catch(error){console.error(error.message);process.exitCode=1;}}
module.exports={buildV2Scorecards,writeV2Reports,main};
