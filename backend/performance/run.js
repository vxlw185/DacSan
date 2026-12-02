// Không nhận URL web thật. Chỉ chạy backend loopback với PostgreSQL và LLM giả lập riêng.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { performance } = require("node:perf_hooks");
const currentRoot = path.resolve(__dirname, "../..");
const baselineRoot = process.argv[2] ? path.resolve(process.argv[2]) : null;
const output = path.join(currentRoot, "backend/performance/results.json");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const round = (n) => +n.toFixed(1);
function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return round(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p / 100) - 1)]);
}
async function freePort() {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  return port;
}
async function benchmark(label, root) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dacsan-load-"));
  let mock = { requests: 0, rejected: 0, active: 0, peak: 0 };
  const fakeAI = http.createServer(async (req, res) => {
    if (req.url !== "/v1/chat/completions") { res.writeHead(404).end(); return; }
    const parts = [];
    for await (const part of req) parts.push(part);
    const body = JSON.parse(Buffer.concat(parts).toString());
    mock.requests++;
    if (mock.active >= 3) {
      mock.rejected++;
      res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "2" }).end('{"error":"mock capacity"}');
      return;
    }
    mock.active++; mock.peak = Math.max(mock.peak, mock.active);
    await sleep(150);
    const reply = "MOCK: thông tin tư vấn thử nghiệm.";
    if (body.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end("data: " + JSON.stringify({ choices: [{ delta: { content: reply } }] }) + "\n\ndata: [DONE]\n\n");
    } else {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: reply } }], usage: { completion_tokens: 12, prompt_tokens: 100 } }));
    }
    mock.active--;
  });
  fakeAI.listen(0, "127.0.0.1");
  await once(fakeAI, "listening");
  const port = await freePort();
  const origin = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["--require", path.join(__dirname, "preload.cjs"), path.join(root, "backend/server.js")], {
    cwd: path.join(root, "backend"),
    env: {
      ...process.env, PERF_APP_ROOT: root, PORT: String(port), DB_PROVIDER: "sqlite", DATABASE_URL: "",
      TEST_PG_DIRECTORY: path.join(temp, "postgres"), IMAGES_DIR: path.join(temp, "images"),
      SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", OLLAMA_HOST: "http://127.0.0.1:1",
      LLM_PROVIDER: "openai_compatible", LLM_MODEL: "mock-model", LLM_API_KEY: "", OLLAMA_MODEL: "",
      LLM_BASE_URL: `http://127.0.0.1:${fakeAI.address().port}/v1`,
      AI_CONCURRENCY: "3", AI_MAX_QUEUE: "12", AI_REQUESTS_PER_MINUTE: "20", AUTH_CONCURRENCY: "2", AUTH_MAX_QUEUE: "64",
    }, stdio: ["ignore", "pipe", "pipe", "ipc"],
  });
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk; });
  child.stderr.on("data", (chunk) => { logs += chunk; });
  async function request(route, data, token) {
    const start = performance.now();
    const response = await fetch(origin + route, {
      method: data === undefined ? "GET" : "POST",
      headers: { ...(data ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(20000),
    });
    const text = await response.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    return { status: response.status, ms: performance.now() - start, body };
  }
  function processStats() {
    return new Promise((resolve) => { child.once("message", resolve); child.send({ kind: "stats" }); });
  }
  async function measure(name, users, fn) {
    await processStats();
    let stop = false;
    const health = [];
    const monitor = (async () => {
      while (!stop) {
        health.push((await request("/api/health")).ms);
        await sleep(20);
      }
    })();
    const start = performance.now();
    const results = (await Promise.all(Array.from({ length: users }, (_, i) => fn(i)))).flat();
    const elapsed = performance.now() - start;
    stop = true;
    await monitor;
    const statuses = {};
    for (const result of results) statuses[result.status] = (statuses[result.status] || 0) + 1;
    const summary = {
      name, users, requests: results.length, elapsedMs: round(elapsed), requestsPerSecond: round(results.length * 1000 / elapsed),
      p50Ms: percentile(results.map((r) => r.ms), 50), p95Ms: percentile(results.map((r) => r.ms), 95),
      healthP95Ms: percentile(health, 95), statuses, ...(await processStats()),
    };
    delete summary.kind;
    console.log(label + " " + name + " " + users + ": " + JSON.stringify(summary));
    return { summary, results };
  }
  try {
    let ready = false;
    for (let i = 0; i < 400; i++) {
      if (child.exitCode !== null) throw new Error("Backend exited: " + logs);
      try { if ((await request("/api/health")).status === 200) { ready = true; break; } } catch {}
      await sleep(100);
    }
    if (!ready) throw new Error("Backend timeout: " + logs);
    const tokens = [];
    const report = [];
    for (const users of [10, 30, 50]) {
      const auth = await measure("login-burst", users, async (i) => {
        const result = await request("/api/auth/login", { username: "090" + String(i).padStart(7, "0"), password: "Performance-test-123" });
        if (result.status === 200) tokens[i] = result.body.token;
        return result;
      });
      report.push(auth.summary);
      if (auth.results.some((r) => r.status !== 200)) throw new Error("Login failed under load");
      const workload = await measure("browse-chat-checkout", users, async (i) => {
        const results = [];
        for (let j = 0; j < 3; j++) {
          results.push(await request("/api/products"));
          results.push(await request("/api/chat", { message: "Xin chào", sessionId: `perf-${users}-${i}-${j}` }));
          results.push(await request("/api/orders", {
            customer: { name: "Khách thử", phone: "090" + String(i).padStart(7, "0"), address: "Địa chỉ kiểm thử riêng" },
            items: [{ id: 1, qty: 1 }],
          }, tokens[i]));
        }
        return results;
      });
      report.push(workload.summary);
      if (workload.results.some((r) => r.status !== 200)) throw new Error("Checkout workload failed");
    }
    mock = { requests: 0, rejected: 0, active: 0, peak: 0 };
    const ai = await measure("ai-burst-json-and-stream", 50, (i) => request(i % 2 ? "/api/chat-stream" : "/api/chat", {
      message: "[load-ai] yêu cầu duy nhất " + i,
    }));
    ai.summary.upstream = { ...mock };
    ai.summary.aiReplies = ai.results.filter((r) => String(r.body?.reply || r.body).startsWith("MOCK:")).length;
    ai.summary.busy = ai.results.filter((r) => r.status === 429).length;
    ai.summary.fallbackReplies = ai.results.filter((r) => r.status === 200 && !String(r.body?.reply || r.body).startsWith("MOCK:")).length;
    report.push(ai.summary);
    console.log(label + " AI outcome: " + JSON.stringify(ai.summary));
    if (label === "optimized" && (mock.peak > 3 || mock.rejected || ai.summary.fallbackReplies || mock.requests > 20)) {
      throw new Error("AI concurrency/rate limiter invariant failed");
    }
    if (ai.results.some((r) => ![200, 429].includes(r.status))) throw new Error("Unexpected AI HTTP failure");

    const beforePersonal = mock.requests;
    for (let i = 0; i < 2; i++) {
      const result = await request("/api/chat", { message: "[load-ai] câu hỏi chung cho tài khoản" }, tokens[i]);
      if (result.status !== 200) throw new Error("Personal cache test failed");
    }
    const personalCalls = mock.requests - beforePersonal;
    const beforeGuest = mock.requests;
    const guestQuestion = { message: "[load-ai] câu hỏi chung cho khách vãng lai" };
    for (let i = 0; i < 2; i++) {
      if ((await request("/api/chat", guestQuestion)).status !== 200) throw new Error("Guest cache test failed");
    }
    const guestCallsBeforeChange = mock.requests - beforeGuest;
    await request("/api/orders", {
      customer: { name: "Khách thử", phone: "0900000000", address: "Địa chỉ kiểm thử riêng" }, items: [{ id: 1, qty: 1 }],
    }, tokens[0]);
    if ((await request("/api/chat", guestQuestion)).status !== 200) throw new Error("Stock cache invalidation failed");
    const guestCallsAfterChange = mock.requests - beforeGuest;
    const cache = { name: "cache-isolation-and-stock-change", personalCalls, guestCallsBeforeChange, guestCallsAfterChange };
    if (label === "optimized" && (personalCalls !== 2 || guestCallsBeforeChange !== 1 || guestCallsAfterChange !== 2)) throw new Error("Cache privacy/invalidation invariant failed");
    report.push(cache);
    console.log(label + " cache: " + JSON.stringify(cache));
    return { label, report };
  } finally {
    if (child.exitCode === null && child.signalCode === null) { const exited = once(child, "exit"); child.kill(); await exited; }
    await new Promise((resolve) => fakeAI.close(resolve));
    // Chỉ xóa thư mục tạm vừa tạo, không đụng DB hoặc thư mục nguồn.
    const resolved = path.resolve(temp);
    if (path.dirname(resolved) === path.resolve(os.tmpdir()) && path.basename(resolved).startsWith("dacsan-load-")) fs.rmSync(resolved, { recursive: true, force: true });
  }
}
(async () => {
  const results = [];
  if (baselineRoot) results.push(await benchmark("baseline", baselineRoot));
  results.push(await benchmark("optimized", currentRoot));
  const report = {
    generatedAt: new Date().toISOString(), node: process.version,
    environment: "Local loopback HTTP, PostgreSQL WASM/PGlite with serialized test pool; fake AI 150ms, capacity 3. Not a Render/Supabase/Groq capacity claim.",
    results,
  };
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log("Results: " + output);
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
