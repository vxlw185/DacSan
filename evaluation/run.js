const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const Database = require("better-sqlite3");
const { getConfig } = require("../config");
const { createAI } = require("../ai");
const { createChatbot, buildMessages } = require("../chatbot");
const { createRetriever } = require("../rag");
const { productText } = require("../products");
const { retrievalMetrics, mean, percentile } = require("./metrics");
const { createHTTPClient } = require("./http-client");

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  if (i === -1) return fallback;
  if (!args[i + 1] || args[i + 1].startsWith("--")) throw new Error(`Thiếu giá trị ${name}`);
  return args[i + 1];
}
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
function publicConfig(config) {
  const { apiKey, ...safe } = config;
  return safe;
}

async function main() {
  if (args.includes("--help")) {
    console.log("node evaluation/run.js [--retrieval-only | --oracle | --http] [--provider groq|ollama] [--models model1,model2] [--mode lexical|vector|hybrid] [--split dev|validation|test|all] [--limit N] [--repeat N] [--delay-ms N]");
    return;
  }
  const retrievalOnly = args.includes("--retrieval-only");
  const oracle = args.includes("--oracle");
  const httpMode=args.includes("--http");
  if(httpMode && (retrievalOnly || oracle)) throw new Error("--http chỉ dùng cho đánh giá end-to-end");
  if (retrievalOnly && oracle) throw new Error("Chọn --retrieval-only hoặc --oracle, không dùng đồng thời.");
  const config = getConfig({ ...(arg("--provider", null) ? { provider: arg("--provider") } : {}),
    ...(arg("--mode", null) ? { retrievalMode: arg("--mode") } : {}) });
  const split = arg("--split", "dev");
  if (!["dev", "validation", "test", "all"].includes(split)) throw new Error("Split không hợp lệ");
  const limit = Number(arg("--limit", "1000"));
  const repeat = Number(arg("--repeat", "1"));
  const delayMs = Number(arg("--delay-ms", "10000"));
  if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(repeat) || repeat < 1 || repeat > 10 || !Number.isFinite(delayMs) || delayMs < 0) throw new Error("Limit/repeat/delay không hợp lệ");
  const datasetText = fs.readFileSync(path.join(__dirname, "cases.json"), "utf8");
  const cases = JSON.parse(datasetText).filter(c => split === "all" || c.split === split).slice(0, limit);
  const models = retrievalOnly ? [config.model] : arg("--models", config.model).split(",").map(s => s.trim()).filter(Boolean);
  if (!models.length) throw new Error("Chưa chọn mô hình");
  if (!retrievalOnly && config.provider === "groq" && !config.apiKey) throw new Error("Chưa có GROQ_API_KEY trong .env. Có thể chạy npm run eval:retrieval không cần API key.");
  const db = new Database(path.join(__dirname, "..", "shop.db"), { readonly: true });
  try {
    // A fixed DB snapshot for all models in this invocation, even if the shop changes later.
    const rows = db.prepare("SELECT * FROM MonAn ORDER BY MaMon").all();
    const snapshot = new Database(":memory:");
    const schema = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'MonAn'").get().sql;
    snapshot.exec(schema);
    const columns = Object.keys(rows[0] || {});
    if (!columns.length) throw new Error("Danh mục sản phẩm trống");
    const insert = snapshot.prepare(`INSERT INTO MonAn (${columns.map(c => `"${c}"`).join(",")}) VALUES (${columns.map(() => "?").join(",")})`);
    snapshot.transaction(() => rows.forEach(r => insert.run(...columns.map(c => r[c]))))();
    try {
      const dir = path.join(__dirname, "results", `${new Date().toISOString().replace(/[:.]/g, "-")}-${crypto.randomBytes(3).toString("hex")}`);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({
        createdAt: new Date().toISOString(), kind: retrievalOnly ? "retrieval" : oracle ? "oracle_generation" : "end_to_end",
        datasetSha256: hash(datasetText), catalogSha256: hash(JSON.stringify(rows)), split, limit, repeat,
        models, config: publicConfig(config), node: process.version,
        latencyScope:httpMode?"loopback_client_to_full_response":"in_process_backend",
        evaluationHarnessSha256:hash(["evaluation/run.js","evaluation/http-client.js","server.js"].map(name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8")).join("\n")),
        pipelineSha256: hash(["config.js", "ai.js", "rag.js", "chatbot.js", "products.js", "response-quality.js"].map(name => fs.readFileSync(path.join(__dirname, "..", name), "utf8")).join("\n")),
        indexSha256: config.retrievalMode === "lexical" || oracle ? null : hash(fs.readFileSync(path.join(__dirname, "..", "index.json"))),
      }, null, 2));
      fs.writeFileSync(path.join(dir, "catalog.json"), JSON.stringify(rows, null, 2));
      const records = [];
      let calls = 0;
      for (const model of models) {
        const selectedConfig = { ...config, model };
        const retriever = createRetriever(snapshot, { config: selectedConfig });
        const ai = createAI(selectedConfig);
        const chatbot = createChatbot(snapshot, { config: selectedConfig, retriever, ai });
        const httpClient=httpMode?await createHTTPClient(snapshot,chatbot):null;
        try {
        for (let run = 1; run <= repeat; run++) for (const c of cases) {
          if (!retrievalOnly && calls++ > 0) await delay(delayMs);
          const started = performance.now();
          const record = { caseId: c.id, category: c.category, split: c.split, model, run, question: c.question,
            history: c.history || [], rubric: c.rubric, humanReview: { correctness: null, completeness: null, unsupportedClaim: null, appropriateAbstention: null, notes: "" } };
          try {
            if (retrievalOnly) {
              const result = await retriever.search(require("../chatbot").retrievalQuery(c.question, c.history || []));
              Object.assign(record, { sources: result.hits.map(h => ({ productId: h.productId, score: h.score, source: h.source })), retrieval: retrievalMetrics(c, result.hits), retrievalMs: result.latencyMs });
            } else if (oracle) {
              const hits = c.relevantIds.map(id => rows.find(r => r.MaMon === id)).filter(Boolean)
                .map(r => ({ productId: r.MaMon, text: productText(r), source: `Sản phẩm #${r.MaMon}` }));
              const messages = buildMessages(c.question, c.history || [], hits);
              Object.assign(record, await ai.chat(messages), { context: messages, sources: hits.map(h => h.productId) });
            } else {
              const result = await (httpClient||chatbot).answer({ message: c.question, history: c.history || [] });
              Object.assign(record, result, { retrieval: retrievalMetrics(c, result.sources) });
            }
          } catch (error) {
            record.error = { code: error.code || "EVALUATION_ERROR", message: error.message };
            if(error.http) record.http=error.http;
          }
          record.elapsedMs = Math.round(performance.now() - started);
          records.push(record);
          fs.appendFileSync(path.join(dir, "records.jsonl"), JSON.stringify(record) + "\n");
          console.log(`${model} ${run}/${repeat} ${c.id}: ${record.error ? record.error.code : "ok"}`);
        }
        } finally { if(httpClient) await httpClient.close(); }
      }
      const summaries = models.map(model => {
        const group = records.filter(r => r.model === model);
        const latency = group.map(r => r.metrics?.latencyMs ?? r.retrievalMs).filter(Number.isFinite);
        return { model, cases: group.length, errors: group.filter(r => r.error).length,
          retrievalHit: mean(group.map(r => r.retrieval?.hit)), precisionAtK: mean(group.map(r => r.retrieval?.precision)),
          requiredRecall: mean(group.map(r => r.retrieval?.requiredRecall)), noContextAccuracy: mean(group.map(r => r.retrieval?.noContextCorrect)),
          p50Ms: percentile(latency, 0.5), p95Ms: percentile(latency, 0.95),
          promptTokens: group.reduce((sum, r) => sum + (r.metrics?.promptTokens || 0), 0),
          completionTokens: group.reduce((sum, r) => sum + (r.metrics?.completionTokens || 0), 0),
          modelCalls: group.filter(r => r.metrics && r.metrics.provider !== "none").length,
          rawMissingCitations: group.filter(r => r.diagnostics?.rawMissingCitation).length,
          rawInvalidCitations: group.filter(r => r.diagnostics?.rawInvalidReferences?.length).length,
          finalInvalidCitations: group.filter(r => r.diagnostics?.invalidReferences?.length).length,
          factCorrectedResponses: group.filter(r => r.diagnostics?.factCorrections?.length).length,
          citationRepairedResponses: group.filter(r => r.diagnostics?.citationRepaired).length,
          note: "Retrieval metrics are not answer quality. Human review required; errors excluded from metric denominators and reported separately." };
      });
      fs.writeFileSync(path.join(dir, "summary.json"), JSON.stringify(summaries, null, 2));
      console.log(JSON.stringify(summaries, null, 2));
      console.log(`Kết quả: ${dir}`);
      if (records.some(r => r.error)) process.exitCode = 1;
    } finally { snapshot.close(); }
  } finally { db.close(); }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
