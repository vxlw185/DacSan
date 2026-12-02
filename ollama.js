// Gọi Ollama chạy local (không cần API key). Mặc định: http://localhost:11434
const { getConfig } = require("./config");
const { requestJSON, createAI } = require("./ai");

async function post(path, body) {
  const config = getConfig();
  return requestJSON(config.ollamaHost.replace(/\/$/, "") + path, body, config);
}

// texts: string[] -> number[][]
async function embed(texts) {
  const out = [];
  for (let i = 0; i < texts.length; i += 16) {
    const data = await post("/api/embed", { model: getConfig().embedModel, input: texts.slice(i, i + 16) });
    if (!Array.isArray(data.embeddings) || data.embeddings.length !== texts.slice(i, i + 16).length) {
      throw new Error("Embedding trả về sai số lượng vector");
    }
    out.push(...data.embeddings);
  }
  return out;
}

// messages: [{role:"system"|"user"|"assistant", content}]
async function chat(messages) {
  return (await createAI(getConfig({ provider: "ollama" })).chat(messages)).reply;
}

module.exports = { embed, chat };
