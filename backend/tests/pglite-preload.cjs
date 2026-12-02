const { createTestPool } = require("./pglite-pool.cjs");
const { createPostgresDatabase } = require("../database/postgres");
const { initializePostgres } = require("../database/initialize");
const db = createPostgresDatabase("test-only", createTestPool(process.env.TEST_PG_DIRECTORY));
const ready = initializePostgres(db, { seedProducts: false });
ready.catch(() => {});
// Luồng nghiệp vụ dùng kho ảnh local riêng; giao tiếp Storage được test riêng bằng HTTP giả lập.
const mediaModule = require("../media");
require.cache[require.resolve("../media")].exports = {
  createMediaStore: (options) => mediaModule.createMediaStore({ ...options, url: "", key: "" }),
};
process.env.SUPABASE_URL = "https://storage-test.invalid";
require.cache[require.resolve("../db")] = {
  exports: {
    db, ready, nowIso: () => new Date().toISOString(),
    normPhone: (value) => String(value || "").replace(/[\s.\-()]/g, "").replace(/^(?:\+84|84)(?=\d{9,10}$)/, "0"),
    isPhone: (phone) => /^0\d{9,10}$/.test(phone),
  },
};
