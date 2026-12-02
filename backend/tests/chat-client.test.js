const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("Giao diện giữ thông báo quá tải, không yêu cầu fallback lần hai", async () => {
  const source = fs.readFileSync(path.join(__dirname, "../../frontend/main.js"), "utf8");
  const code = source.slice(source.indexOf("async function askStream("), source.indexOf("async function sendChat("));
  const context = {
    API: "https://example.test", authHeaders: () => ({}), chatState: {},
    fetch: async () => new Response(JSON.stringify({ reply: "Đang bận" }), { status: 429 }),
  };
  vm.createContext(context);
  vm.runInContext(code, context);
  await assert.rejects(context.askStream("question", {}, []), { noFallback: true, userMessage: "Đang bận" });
  assert.match(source, /if \(e\.noFallback\) throw e/);
});
