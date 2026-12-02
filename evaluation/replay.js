// Re-check recorded model output after changing application safeguards; no provider calls.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createChatbot } = require("../chatbot");
const { productText } = require("../products");

async function main() {
  if (!process.argv[2]) throw new Error("Dùng: node evaluation/replay.js evaluation/results/<run-directory>");
  const root = path.join(__dirname, "results");
  const dir = path.resolve(process.argv[2]);
  const relative = path.relative(root, dir);
  if (relative.startsWith("..") || path.isAbsolute(relative) || !relative) throw new Error("Chọn một thư mục lượt chạy trong evaluation/results");
  const rows = JSON.parse(fs.readFileSync(path.join(dir, "catalog.json"), "utf8"));
  const records = fs.readFileSync(path.join(dir, "records.jsonl"), "utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
  const results = [];
  for (const record of records) {
    if (record.error) { results.push({ caseId: record.caseId, skipped: "original_error" }); continue; }
    if (!record.evaluation?.messages) throw new Error("Replay yêu cầu kết quả end-to-end có context đã lưu");
    const hits = record.sources.map(source => {
      const product = rows.find(row => row.MaMon === source.productId);
      if (!product) throw new Error("Replay này chỉ hỗ trợ nguồn sản phẩm trong snapshot");
      return { ...source, product, text: productText(product) };
    });
    const chatbot = createChatbot(null, { config: {},
      retriever: { search: async () => ({ hits, constraints: record.evaluation.constraints, mode: record.diagnostics.mode, latencyMs: 0 }) },
      ai: { chat: async () => ({ reply: record.rawReply ?? record.reply, metrics: { provider: "recorded", model: record.model } }) },
    });
    const result = await chatbot.answer({ message: record.question, history: record.history });
    results.push({ caseId: record.caseId, reply: result.reply, rawReply: result.rawReply,
      changedFromRecordedFinal: result.reply !== record.reply,
      promptUnchanged: JSON.stringify(result.evaluation.messages) === JSON.stringify(record.evaluation.messages),
      diagnostics: result.diagnostics });
  }
  const pipeline = ["chatbot.js", "response-quality.js"].map(name => fs.readFileSync(path.join(__dirname, "..", name), "utf8")).join("\n");
  const report = { kind: "offline_safeguard_replay", providerCalls: 0, sourceRun: path.basename(dir),
    pipelineSha256: crypto.createHash("sha256").update(pipeline).digest("hex"),
    changedReplies: results.filter(r => r.changedFromRecordedFinal).map(r => r.caseId),
    note: "Recorded model replies, not a new model evaluation. No provider latency or accuracy inferred.", results };
  const output = path.join(dir, `replay-${Date.now()}.json`);
  fs.writeFileSync(output, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ output, cases: results.length, providerCalls: 0, changedReplies: report.changedReplies }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
