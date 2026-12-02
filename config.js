require("dotenv").config({ quiet: true });

function number(name, fallback, min, max) {
  const value = process.env[name] === undefined ? fallback : Number(process.env[name]);
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${name} phải nằm trong khoảng ${min}..${max}`);
  return value;
}

function getConfig(overrides = {}) {
  const provider = overrides.provider || process.env.AI_PROVIDER || "ollama";
  const mode = overrides.retrievalMode || process.env.RETRIEVAL_MODE || "lexical";
  if (!["groq", "ollama"].includes(provider)) throw new Error("AI_PROVIDER phải là groq hoặc ollama");
  if (!["lexical", "vector", "hybrid"].includes(mode)) throw new Error("RETRIEVAL_MODE không hợp lệ");
  return {
    provider,
    model: overrides.model || process.env.CHAT_MODEL || (provider === "groq"
      ? "openai/gpt-oss-20b" : process.env.OLLAMA_MODEL || "qwen2.5:7b"),
    apiKey: process.env.GROQ_API_KEY || "",
    ollamaHost: process.env.OLLAMA_HOST || "http://localhost:11434",
    embedModel: process.env.OLLAMA_EMBED_MODEL || "bge-m3",
    retrievalMode: mode,
    topK: Math.floor(number("RAG_TOP_K", 5, 1, 20)),
    minSimilarity: number("RAG_MIN_SIMILARITY", 0, -1, 1),
    minLexicalCoverage: number("RAG_MIN_LEXICAL_COVERAGE", 0.6, 0, 1),
    timeoutMs: number("AI_TIMEOUT_MS", 45000, 1, 180000),
    maxRetries: Math.floor(number("AI_MAX_RETRIES", 1, 0, 2)),
    temperature: number("AI_TEMPERATURE", 0.3, 0, 2),
    maxTokens: Math.floor(number("AI_MAX_TOKENS", 1024, 64, 4096)),
    contextSize: Math.floor(number("OLLAMA_NUM_CTX", 4096, 1024, 32768)),
    think: process.env.OLLAMA_THINK === undefined ? undefined : process.env.OLLAMA_THINK === "true",
    ...overrides,
  };
}

module.exports = { getConfig };
