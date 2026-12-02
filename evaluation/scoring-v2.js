const rubric = require("./rubric-v2.json");

function normalizeLowerIsBetter(value, bounds) {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < 0 || !(bounds.bad > bounds.good)) throw new Error("Giá trị/mốc quy đổi không hợp lệ");
  return 10 * Math.min(1, Math.max(0, (bounds.bad - value) / (bounds.bad - bounds.good)));
}

function validateReview(review) {
  if (!review || ![true,false].includes(review.A) || ![true,false].includes(review.B)) throw new Error("A/B phải được chấm true/false, không tự suy từ điểm v1");
  for (const key of ["C", "F"]) if (!Number.isInteger(review[key]) || review[key] < 0 || review[key] > 10) throw new Error(`${key} phải là số nguyên 0..10`);
  if (!review.notes?.trim()) throw new Error("Cần lý do chấm v2");
  if ((review.criticalFlags || []).some(flag => !rubric.criticalFlags.includes(flag))) throw new Error("Critical flag v2 không hợp lệ");
}

function summarizeQuality(reviews, expectedCount) {
  reviews.forEach(validateReview);
  const n = reviews.length;
  const mean = key => n ? reviews.reduce((sum, r) => sum + r[key], 0) / n : null;
  const complete = n === expectedCount && n > 0;
  const A = n ? 10 * reviews.filter(r => r.A).length / n : null;
  const B = n ? 10 * reviews.filter(r => r.B).length / n : null;
  const C = mean("C"), F = mean("F");
  const quality = complete ? (0.35*A + 0.25*B + 0.15*C + 0.05*F)/0.8 : null;
  return { A, B, C, F, quality, complete, reviewed:n, expected:expectedCount,
    accuracyPassed:reviews.filter(r=>r.A).length, groundedPassed:reviews.filter(r=>r.B).length,
    strictPassed:reviews.filter(r=>r.A && r.B && r.C>=8 && r.F>=8 && !(r.criticalFlags||[]).length).length,
    criticalFlags:[...new Set(reviews.flatMap(r=>r.criticalFlags||[]))] };
}

function totalScore(scores) {
  return rubric.criteria.every(c => typeof scores[c.id] === "number" && Number.isFinite(scores[c.id]) && scores[c.id]>=0 && scores[c.id]<=10)
    ? rubric.criteria.reduce((sum,c)=>sum+c.weight*scores[c.id],0) : null;
}

function referenceApiCost(records, rate) {
  if (!rate || !records.length) return null;
  if(!Number.isFinite(rate.inputPerMillion)||rate.inputPerMillion<0||!Number.isFinite(rate.outputPerMillion)||rate.outputPerMillion<0) throw new Error("Giá tham khảo không hợp lệ");
  const calls = records.filter(r=>r.metrics && !["none","recorded"].includes(r.metrics.provider));
  if (!calls.length || calls.some(r=>!Number.isFinite(r.metrics.promptTokens)||!Number.isFinite(r.metrics.completionTokens))) return null;
  const inputTokens=calls.reduce((sum,r)=>sum+r.metrics.promptTokens,0);
  const outputTokens=calls.reduce((sum,r)=>sum+r.metrics.completionTokens,0);
  const estimatedUsd=(inputTokens*rate.inputPerMillion+outputTokens*rate.outputPerMillion)/1e6;
  return {inputTokens,outputTokens,estimatedUsd,usdPer1000ChatRequests:estimatedUsd*1000/records.length,
    usdPer1000AICalls:estimatedUsd*1000/calls.length,chatRequests:records.length,aiCalls:calls.length,
    basis:"reference_uncached_api_only",source:rate.source};
}

function loadGate(measurement, target=rubric.loadTarget) {
  if (!measurement || measurement.mode!=="live" || measurement.scope!==target.scope) return {status:"unmeasured",reason:"Chưa có phép đo tải AI thật đúng phạm vi"};
  const required=["activeChatUsers","requestsPerUserPerMinute","durationMinutes","requests","observedPeakInFlight","successRate","p95Ms","sessionMixups","criticalErrors"];
  if(required.some(key=>!Number.isFinite(measurement[key])||measurement[key]<0)||measurement.successRate>1) return {status:"insufficient",reason:"Thiếu hoặc sai chỉ số tải bắt buộc"};
  if (measurement.activeChatUsers<target.activeChatUsers || measurement.requestsPerUserPerMinute<target.requestsPerUserPerMinute || measurement.durationMinutes<target.durationMinutes || measurement.requests<target.minimumRequests || measurement.observedPeakInFlight<target.minimumObservedInFlight) return {status:"insufficient",reason:"Tải/thời gian/cỡ mẫu/độ đồng thời chưa đạt mục tiêu"};
  const fields=["successRate","p95Ms","sessionMixups","criticalErrors"];
  if (fields.some(key=>!Number.isFinite(measurement[key]))) return {status:"insufficient",reason:"Thiếu chỉ số tải bắt buộc"};
  const passed=measurement.successRate>=target.successRateMin && measurement.p95Ms<=target.p95MsMax && measurement.sessionMixups<=target.sessionMixupsMax && measurement.criticalErrors<=target.criticalErrorsMax;
  return {status:passed?"passed":"failed",reason:passed?"Đạt mục tiêu tải đã khai báo":"Không đạt một hoặc nhiều mục tiêu tải"};
}

module.exports={rubric,normalizeLowerIsBetter,validateReview,summarizeQuality,totalScore,referenceApiCost,loadGate};
