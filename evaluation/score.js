const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { rubric, calculateScore, validateRatings } = require("./scoring");
const { percentile } = require("./metrics");
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
const root = path.resolve(__dirname, "..");
const readJSON = file => JSON.parse(fs.readFileSync(file, "utf8"));
const records = dir => fs.readFileSync(path.join(dir, "records.jsonl"), "utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
const round = value => value == null ? null : Math.round(value * 100) / 100;
const display = value => value == null ? "Chưa chấm" : round(value).toFixed(2);
const escape = text => String(text ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const csv = rows => "\uFEFF" + rows.map(row => row.map(value => {
  let text = String(value ?? "");
  if (/^[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}).join(",")).join("\r\n");

function buildScorecards(pack) {
  if (pack.rubricVersion !== rubric.version) throw new Error("Phiên bản rubric không khớp");
  if (!pack.reviewer?.name?.trim()) throw new Error("Cần ghi rõ người chấm");
  return pack.variants.map(variant => {
    if (!["raw", "final"].includes(variant.target) || !["model_calls", "all_cases"].includes(variant.cohort)) throw new Error("Target/cohort không hợp lệ");
    const dir = path.resolve(root, variant.runDir);
    const manifest = readJSON(path.join(dir, "manifest.json"));
    if (manifest.kind === "retrieval") throw new Error("Không chấm điểm câu trả lời bằng kết quả retrieval-only");
    if (variant.recordsSha256 && variant.recordsSha256 !== hash(fs.readFileSync(path.join(dir, "records.jsonl")))) throw new Error(`Dữ liệu lượt ${variant.id} đã thay đổi sau chấm, cần rà soát lại`);
    const all = records(dir).filter(record => record.model === variant.model);
    if (!all.length) throw new Error(`Không có dữ liệu model ${variant.model}`);
    const selected = all.filter(record => variant.cohort === "all_cases" || record.metrics?.provider !== "none");
    const replay = variant.replayFile ? readJSON(path.join(dir, variant.replayFile)) : null;
    if (replay && (variant.target !== "final" || replay.kind !== "offline_safeguard_replay" || replay.sourceRun !== path.basename(dir))) throw new Error("Replay không khớp lượt chạy/target");
    if (variant.replaySha256 && variant.replaySha256 !== hash(fs.readFileSync(path.join(dir, variant.replayFile)))) throw new Error("Replay đã đổi sau khi chấm");
    const rows = selected.map(record => {
      const attempt = record.run || 1;
      const review = pack.ratings.find(r => r.caseId === record.caseId && (r.attempt || 1) === attempt);
      const scores = review?.[variant.column];
      const replayed = replay?.results.find(r => r.caseId === record.caseId && (r.run || 1) === attempt);
      if (replay && !record.error && !replayed) throw new Error(`Replay thiếu ${record.caseId}:${attempt}`);
      return { caseId: record.caseId, attempt, category: record.category, question: record.question,
        reply: variant.target === "raw" ? record.rawReply ?? record.reply : replayed?.reply ?? record.reply,
        scores: scores || null, notes: review?.notesByColumn?.[variant.column] || review?.notes || "", criticalFlags: review?.criticalFlags?.[variant.column] || [],
        error: record.error || null, record };
    });
    const graded = rows.filter(row => row.scores?.some(value => value !== null) && !row.error);
    validateRatings(graded, pack.criteriaOrder);
    const result = calculateScore(graded);
    const answered = rows.filter(row => !row.error).length;
    const complete = graded.length === answered && answered > 0 && rows.every(row => !row.error);
    const promptDigest = hash(JSON.stringify(selected.map(record => ({ caseId: record.caseId, attempt: record.run || 1,
      messages: record.evaluation?.messages || record.context || null }))));
    const comparisonKey = hash(JSON.stringify({ rubric: rubric.version, target: variant.target, cohort: variant.cohort,
      dataset: manifest.datasetSha256, catalog: manifest.catalogSha256, split: manifest.split, kind: manifest.kind,
      cases: selected.map(r => `${r.caseId}:${r.run || 1}`).sort(), promptDigest,
      applicability: rows.map(row => ({ caseId: row.caseId, attempt: row.attempt, mask: row.scores?.map(value => value !== null) || null })),
      temperature: manifest.config.temperature, maxTokens: manifest.config.maxTokens,
      application: variant.target === "final" ? replay?.pipelineSha256 || manifest.pipelineSha256 || variant.id : null,
    })).slice(0, 12);
    const modelRecords = all.filter(r => r.metrics && !["none", "recorded"].includes(r.metrics.provider));
    const latency = modelRecords.map(r => r.metrics.latencyMs).filter(Number.isFinite);
    const caution = [];
    if (!complete) caution.push("Chưa chấm đủ hoặc có lỗi thực thi; chưa công bố điểm tổng");
    if (result.criticalFlags.length) caution.push("Không đạt cổng lỗi nghiêm trọng");
    if (graded.some(r => r.scores[3] !== null && r.scores[3] <= 1)) caution.push("Có câu thiếu cảnh báo/giới hạn dữ liệu nghiêm trọng");
    if (graded.some(r => r.scores[4] === 0)) caution.push("Có câu tạo mã nguồn không tồn tại");
    if (graded.some(r => r.scores[1] === 0)) caution.push("Có câu trả lời sai trọng tâm");
    const strictPassCount = graded.filter(r => r.scores.every(score => score === null || score >= 3) && !(r.criticalFlags || []).length).length;
    return { id: variant.id, label: variant.label, model: variant.model, target: variant.target, cohort: variant.cohort,
      reviewer: pack.reviewer, provisional: pack.reviewer.status !== "confirmed", rubricVersion: rubric.version,
      comparisonKey, promptDigest, sourceRun: variant.runDir, offlineReplay: variant.replayFile || null,
      eligible: rows.length, answered, graded: graded.length, errors: rows.filter(r => r.error).length,
      complete, total: complete ? round(result.total) : null, criteria: result.criteria.map(c => ({ id: c.id, label: c.label, weight: c.weight, count: c.count, mean: round(c.mean), points: round(c.points) })),
      strictPassCount, strictPassRate: graded.length ? round(strictPassCount / graded.length * 100) : null,
      criticalFlags: result.criticalFlags, caution,
      operations: { modelCalls: modelRecords.length, totalCases: all.length, fallbackCases: all.filter(r => r.metrics?.provider === "none").length,
        meanModelMs: round(latency.length ? latency.reduce((a, b) => a + b, 0) / latency.length : null),
        p95ModelMs: percentile(latency, 0.95), promptTokens: all.reduce((sum, r) => sum + (r.metrics?.promptTokens || 0), 0),
        completionTokens: all.reduce((sum, r) => sum + (r.metrics?.completionTokens || 0), 0),
        timingSource: "original_provider_run", note: "Final/replay dùng thời gian lượt API gốc; không đo lại tốc độ replay." },
      rows: rows.map(({ record, ...row }) => row) };
  });
}

function writeReports(cards, out) {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "scores.json"), JSON.stringify({ rubric, cards }, null, 2));
  const header = ["Phiên bản", "Điểm /100", ...rubric.criteria.map(c => `${c.label} /${c.weight}`), "Câu đạt đủ ≥3/4", "Đã chấm", "p95 API ms", "Lỗi nghiêm trọng", "Nhóm so sánh"];
  const table = cards.map(c => [c.label, display(c.total), ...c.criteria.map(k => display(k.points)), `${c.strictPassCount}/${c.graded}`, `${c.graded}/${c.eligible}`, c.operations.p95ModelMs, c.criticalFlags.length, c.comparisonKey]);
  fs.writeFileSync(path.join(out, "scores.csv"), csv([header, ...table]));
  fs.writeFileSync(path.join(out, "case-scores.csv"), csv([["Phiên bản", "Case", "Lần", "Nhóm câu hỏi", ...rubric.criteria.map(c => `${c.label} /4`), "Lý do", "Câu hỏi", "Câu trả lời đã chấm"],
    ...cards.flatMap(c => c.rows.map(r => [c.label, r.caseId, r.attempt, r.category, ...(r.scores || Array(6).fill(null)), r.notes, r.question, r.reply]))]));
  const md = ["# Bảng điểm chatbot Dacsan", "", "Điểm sơ bộ do Codex chấm thủ công trên kết quả đã ghi; chưa có hai người chấm độc lập. Không phải phần trăm câu đúng.", "",
    "Mỗi tiêu chí chấm 0–4. Điểm tổng = tổng(trọng số × điểm trung bình tiêu chí / 4). N/A có lý do, không được tự cho 4 điểm. Tốc độ và token tách khỏi chất lượng.", "",
    "| " + header.join(" | ") + " |", "| " + header.map(() => "---").join(" | ") + " |", ...table.map(row => "| " + row.join(" | ") + " |"), "",
    "Chỉ so sánh trực tiếp các model cùng mã nhóm. Các dòng trước/sau khác prompt là so sánh thay đổi pipeline, không phải bằng chứng model mới tốt hơn. Gốc và sau kiểm tra là hai đối tượng chấm khác nhau.", "",
    ...cards.flatMap(c => [`## ${c.label}`, "", `Đã chấm ${c.graded}/${c.eligible} câu trong cohort; lượt gốc có ${c.operations.modelCalls} cuộc gọi AI và ${c.operations.fallbackCases} fallback. ${c.offlineReplay ? "Câu cuối lấy từ replay offline; không có cuộc gọi AI mới." : "Câu trả lời lấy từ lượt API gốc."}`, "",
      `Lưu ý: ${c.caution.length ? c.caution.join("; ") : "Không ghi nhận critical flag trong mẫu đã chấm; không suy ra sẵn sàng triển khai."}`, "",
      ...c.rows.filter(r => r.scores?.some(score => score !== null && score < 4)).map(r => `- **${r.caseId}**: ${r.scores.map(v => v == null ? "N/A" : v).join(" / ")}. ${r.notes}`), ""]),
    "## Quy trình cho mô hình tiếp theo", "", "Dùng cùng bộ câu hỏi/snapshot/prompt/cấu hình; chấm câu gốc riêng câu cuối. Tạo phiếu trống bằng --template, chấm từng câu với lý do, thêm variant vào cùng bộ phiếu và xuất lại báo cáo. Chỉ xếp hạng các model cùng mã nhóm. Sau khi chốt cấu hình, chạy tập test độc lập và lặp nhiều lần; kết quả dev hiện tại chỉ dùng để cải tiến.", ""].join("\n");
  fs.writeFileSync(path.join(out, "scores.md"), md);
  const cell = value => `<td>${escape(value)}</td>`;
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bảng điểm chatbot Dacsan</title>
<style>body{font:16px/1.6 system-ui,sans-serif;margin:0;background:#f3f6fa;color:#182335}main{max-width:1320px;margin:auto;padding:28px}h1{margin:0 0 8px}p{max-width:1000px}.notice{background:#fff4d8;padding:14px;border-radius:10px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin:24px 0}.card{background:white;border:1px solid #dce3ed;border-radius:12px;padding:20px}.score{font-size:40px;font-weight:750}.bar{height:9px;background:#e6ebf3;border-radius:6px;overflow:hidden}.bar span{display:block;background:#245edb;height:100%}.table{overflow:auto}table{width:100%;border-collapse:collapse;background:white}th,td{text-align:left;padding:10px;border-bottom:1px solid #dce3ed;vertical-align:top}th{background:#e9eff8}td{font-variant-numeric:tabular-nums}small{color:#465773}details{margin:18px 0;background:white;border:1px solid #dce3ed;border-radius:10px;padding:14px}summary{cursor:pointer;font-weight:650}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;max-width:900px}h2{margin-top:28px}@media(max-width:600px){main{padding:16px}.score{font-size:34px}}</style>
<main><h1>Bảng điểm chatbot Dacsan</h1><p class="notice">Điểm sơ bộ trên tập dev, do một người chấm AI. Không phải tỷ lệ chính xác và chưa chứng minh sẵn sàng phục vụ khách thật.</p>
<div class="cards">${cards.map(c => `<section class="card"><strong>${escape(c.label)}</strong><div class="score">${display(c.total)}<small> /100</small></div><div class="bar" role="img" aria-label="Điểm ${display(c.total)} trên 100"><span style="width:${c.total || 0}%"></span></div><p>Đạt đủ tiêu chí: <strong>${c.strictPassCount}/${c.graded}</strong> (${display(c.strictPassRate)}%)</p><p>${c.graded}/${c.eligible} câu đã chấm · ${c.target === "raw" ? "Câu gốc mô hình" : "Câu sau kiểm tra"}</p><small>${escape(c.caution.join("; ") || "Chưa có critical flag trong mẫu đã chấm")}</small></section>`).join("")}</div>
<h2>So sánh theo tiêu chí</h2><div class="table"><table><thead><tr>${header.map(h => `<th>${escape(h)}</th>`).join("")}</tr></thead><tbody>${table.map(row => `<tr>${row.map(cell).join("")}</tr>`).join("")}</tbody></table></div>
<p>Chỉ so sánh trực tiếp các model cùng mã nhóm. Khác mã nhóm = khác điều kiện hoặc đối tượng chấm. Dòng trước/sau khác prompt thể hiện cải tiến pipeline, không phải hai mô hình khác nhau.</p>
<h2>Thang điểm cố định</h2><div class="table"><table><thead><tr><th>Tiêu chí</th><th>Trọng số</th><th>Điều kiện đạt 4/4</th></tr></thead><tbody>${rubric.criteria.map(c => `<tr>${cell(c.label)}${cell(c.weight)}${cell(c.anchors[4])}</tr>`).join("")}</tbody></table></div>
<p>0: không đạt · 1: lỗi lớn · 2: thiếu đáng kể · 3: thiếu nhỏ · 4: đạt đầy đủ. Điểm mỗi cột = trung bình điểm 0–4 × trọng số /4. Không có phiếu chấm thì không công bố tổng.</p>
<h2>Chi tiết từng câu</h2>${cards.map(c => `<details><summary>${escape(c.label)} — ${c.graded} câu</summary>${c.rows.map(r => `<details><summary>${escape(r.caseId)} · ${r.scores ? r.scores.map(v => v == null ? "N/A" : v).join(" / ") : "Chưa chấm"}</summary><p><strong>${escape(r.question)}</strong></p><pre>${escape(r.reply)}</pre><p>${escape(r.notes)}</p></details>`).join("")}</details>`).join("")}
<p>Tốc độ hiển thị từ lượt API đã ghi, loại 3 fallback không gọi mô hình. Câu cuối có thể lấy từ replay offline. Điểm/lý do cần được người trong nhóm rà soát; không có điểm giả cho mô hình chưa chạy.</p></main></html>`;
  fs.writeFileSync(path.join(out, "scores.html"), html);
}

function main(args = process.argv.slice(2)) {
  const argument = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
  if (args.includes("--help")) {
    console.log("node evaluation/score.js [--reviews file.json] [--output directory]\nnode evaluation/score.js --template evaluation/results/<run> [--model model-id] [--target raw|final] --out evaluation/reviews/new-review.json");
    return;
  }
  if (args.includes("--template")) {
    const runDir = argument("--template");
    const dir = path.resolve(root, runDir);
    const source = records(dir);
    const model = argument("--model", [...new Set(source.map(r => r.model))].length === 1 ? source[0].model : null);
    if (!model) throw new Error("Lượt nhiều model: chọn --model");
    const target = argument("--target", "raw");
    const selected = source.filter(r => r.model === model && r.metrics?.provider !== "none");
    const output = path.resolve(root, argument("--out", "evaluation/reviews/new-review.json"));
    if (fs.existsSync(output)) throw new Error("Phiếu đã tồn tại; chọn --out khác để không ghi đè");
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify({ rubricVersion: rubric.version,
      reviewer: { name: "", method: "human_manual_review", status: "provisional" }, criteriaOrder: rubric.criteria.map(c => c.id),
      variants: [{ id: "new-model", label: model, model, runDir, target, cohort: "model_calls", column: "scores", recordsSha256: hash(fs.readFileSync(path.join(dir, "records.jsonl"))) }],
      ratings: selected.map(r => ({ caseId: r.caseId, attempt: r.run || 1, scores: Array(6).fill(null), notes: "", criticalFlags: { scores: [] } })) }, null, 2));
    console.log(`Phiếu trống: ${output}`);
    return;
  }
  const pack = readJSON(path.resolve(root, argument("--reviews", "evaluation/reviews/model-comparison-dev.json")));
  const cards = buildScorecards(pack);
  // New folders keep an Excel-open CSV from blocking the next comparison report.
  const out = path.resolve(root, argument("--output", `evaluation/scorecards/${new Date().toISOString().replace(/[:.]/g, "-")}`));
  writeReports(cards, out);
  console.log(JSON.stringify(cards.map(c => ({ label: c.label, score: c.total, graded: c.graded, eligible: c.eligible, caution: c.caution })), null, 2));
  console.log(`Bảng điểm: ${path.join(out, "scores.html")}`);
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { buildScorecards, writeReports, main };
