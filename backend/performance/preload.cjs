// Chỉ được nạp bởi performance/run.js trong process thử nghiệm.
const path = require("node:path");
const { monitorEventLoopDelay } = require("node:perf_hooks");
const root = process.env.PERF_APP_ROOT;
const { createTestPool } = require(path.join(root, "backend/tests/pglite-pool.cjs"));
const { createPostgresDatabase } = require(path.join(root, "backend/database/postgres"));
const { initializePostgres } = require(path.join(root, "backend/database/initialize"));
const { hashPassword } = require(path.join(root, "backend/security"));
const db = createPostgresDatabase("test-only", createTestPool(process.env.TEST_PG_DIRECTORY));
const ready = (async () => {
  await initializePostgres(db, { seedAdmin: false, seedProducts: false });
  const hash = hashPassword("Performance-test-123");
  await db.transaction(async () => {
    await db.prepare("INSERT INTO MonAn (TenMon, NhomMon, Gia, TonKho, HienThi) VALUES (?, ?, ?, ?, ?)")
      .run("Nem chua kiểm thử", "Nem chua", 25000, 10000, 1);
    for (let i = 0; i < 50; i++) {
      await db.prepare("INSERT INTO KhachHang (HoTen, SoDienThoai, MatKhauHash) VALUES (?, ?, ?)")
        .run("Khách thử " + i, "090" + String(i).padStart(7, "0"), hash);
    }
  })();
})();
ready.catch(() => {});
require.cache[require.resolve(path.join(root, "backend/db"))] = { exports: {
  db, ready, nowIso: () => new Date().toISOString(),
  normPhone: (value) => String(value || "").replace(/[\s.\-()]/g, "").replace(/^\+84/, "0"),
  isPhone: (value) => /^0\d{9,10}$/.test(value),
} };
const media = require(path.join(root, "backend/media"));
require.cache[require.resolve(path.join(root, "backend/media"))].exports = {
  createMediaStore: (options) => media.createMediaStore({ ...options, url: "", key: "" }),
};
process.env.SUPABASE_URL = "https://performance-test.invalid";
const fast = require(path.join(root, "backend/fast"));
require.cache[require.resolve(path.join(root, "backend/fast"))].exports = {
  ...fast, fastAnswer: (message, ...args) => message.startsWith("[load-ai]") ? null : fast.fastAnswer(message, ...args),
};
require.cache[require.resolve(path.join(root, "backend/rag"))] = { exports: {
  hasExternalDocs: () => false, reload: () => {},
  search: async () => [{ text: "Thông tin cửa hàng dùng riêng cho kiểm thử tải.", source: "fixture", stage: "mock", score: 1 }],
} };
const lag = monitorEventLoopDelay({ resolution: 10 });
lag.enable();
process.on("message", (message) => {
  if (message?.kind !== "stats") return;
  process.send({ kind: "stats", rssMB: +(process.memoryUsage().rss / 1048576).toFixed(1), eventLoopP95Ms: +(lag.percentile(95) / 1e6).toFixed(1) });
  lag.reset();
});
