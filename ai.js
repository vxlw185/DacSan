const { performance } = require("node:perf_hooks");
const { setTimeout: delay } = require("node:timers/promises");
const { getConfig } = require("./config");

class AIError extends Error {
  constructor(code, message, status = 503, retryAfter = null) {
    super(message);
    Object.assign(this, { name: "AIError", code, status, retryAfter });
  }
}

// Provider error bodies can contain request data; do not expose them in errors/logs.
async function requestJSON(url, body, config, { fetchImpl = fetch, sleep = delay, headers = {} } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetchImpl(url, {
        method: "POST", headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body), signal: AbortSignal.timeout(config.timeoutMs),
      });
      if (!response.ok) {
        const retryHeader = response.headers.get("retry-after");
        const seconds = retryHeader === null ? 1 : /^\d+(\.\d+)?$/.test(retryHeader)
          ? Number(retryHeader) : Math.max(0, (Date.parse(retryHeader) - Date.now()) / 1000);
        const waitSeconds = Number.isFinite(seconds) ? seconds : 1;
        await response.body?.cancel();
        if ([429, 502, 503, 504].includes(response.status) && attempt < config.maxRetries && waitSeconds <= 5) {
          await sleep(Math.max(100, waitSeconds * 1000));
          continue;
        }
        throw new AIError(response.status === 429 ? "RATE_LIMIT" : "PROVIDER_ERROR",
          response.status === 429 ? "Dịch vụ AI đang đạt hạn mức, vui lòng thử lại sau." : "Dịch vụ AI tạm thời không khả dụng.",
          response.status === 429 ? 429 : 503, response.status === 429 ? Math.ceil(waitSeconds) : null);
      }
      return await response.json();
    } catch (error) {
      if (error instanceof AIError) throw error;
      throw new AIError(["TimeoutError", "AbortError"].includes(error.name) ? "TIMEOUT" : "CONNECTION_ERROR",
        "Chưa kết nối được dịch vụ AI hoặc phản hồi quá lâu. Vui lòng thử lại sau.");
    }
  }
}

function createAI(config = getConfig(), transport = {}) {
  return {
    async chat(messages) {
      const started = performance.now();
      const isGroq = config.provider === "groq";
      if (isGroq && !config.apiKey) throw new AIError("MISSING_API_KEY", "Chưa cấu hình GROQ_API_KEY trên máy chủ.");
      const body = isGroq ? {
        model: config.model, messages, stream: false,
        temperature: config.temperature, max_completion_tokens: config.maxTokens,
        ...(config.model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
      } : {
        model: config.model, messages, stream: false,
        ...(config.think === undefined ? {} : { think: config.think }),
        options: { num_ctx: config.contextSize, temperature: config.temperature, num_predict: config.maxTokens },
      };
      const data = await requestJSON(isGroq ? "https://api.groq.com/openai/v1/chat/completions"
        : `${config.ollamaHost.replace(/\/$/, "")}/api/chat`, body, config, {
        ...transport, headers: isGroq ? { Authorization: `Bearer ${config.apiKey}` } : {},
      });
      const content = isGroq ? data.choices?.[0]?.message?.content : data.message?.content;
      if (typeof content !== "string" || !content.trim()) throw new AIError("EMPTY_RESPONSE", "AI chưa trả lời được; hãy thử lại hoặc tăng giới hạn đầu ra.");
      return {
        reply: content.trim(),
        metrics: {
          provider: config.provider, requestedModel: config.model, model: data.model || config.model,
          latencyMs: Math.round(performance.now() - started),
          promptTokens: isGroq ? data.usage?.prompt_tokens ?? null : data.prompt_eval_count ?? null,
          completionTokens: isGroq ? data.usage?.completion_tokens ?? null : data.eval_count ?? null,
          finishReason: isGroq ? data.choices?.[0]?.finish_reason : data.done_reason,
          loadMs: isGroq ? null : (data.load_duration ?? 0) / 1e6,
          promptEvalMs: isGroq ? null : (data.prompt_eval_duration ?? 0) / 1e6,
          generationMs: isGroq ? null : (data.eval_duration ?? 0) / 1e6,
        },
      };
    },
  };
}

module.exports = { createAI, requestJSON, AIError };
