const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createTestPool } = require("./pglite-pool.cjs");
const { createPostgresDatabase, postgresSql } = require("../database/postgres");
const { initializePostgres } = require("../database/initialize");
const { importSqlite } = require("../migrate-supabase");

test("SQL không đổi dấu ? trong literal, giữ alias và tham số hóa", () => {
  const sql = postgresSql("SELECT '?' AS label, MaMon AS dishId FROM MonAn WHERE TenMon LIKE ? AND MaMon = ?");
  assert.equal(sql, `SELECT '?' AS "label", "MaMon" AS "dishId" FROM "dacsan"."MonAn" WHERE "TenMon" ILIKE $1 AND "MaMon" = $2`);
  assert.match(postgresSql("SELECT HoTen AS NhanVien FROM NhanVien"), /AS "NhanVien" FROM "dacsan"\."NhanVien"/);
  assert.match(postgresSql("SELECT CAST(MaDon AS TEXT) FROM DonHang"), /AS TEXT\)/);
});

test("Nhập snapshot SQLite trọn vẹn, sequence đúng và từ chối ghi đè DB có dữ liệu", { timeout: 60000 }, async () => {
  const db = createPostgresDatabase("test-only", createTestPool());
  try {
    const source = path.join(__dirname, "..", "shop.db");
    const report = await importSqlite(db, source);
    assert.ok(report.MonAn > 0);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM MonAn").get()).n, report.MonAn);
    const last = await db.prepare("SELECT MAX(MaMon) AS n FROM MonAn").get();
    const inserted = await db.prepare("INSERT INTO MonAn (TenMon, Gia) VALUES (?, ?)").run("Món mới sau import", 12345);
    assert.equal(inserted.lastInsertRowid, last.n + 1);
    await assert.rejects(importSqlite(db, source), /đã có dữ liệu/);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM MonAn").get()).n, report.MonAn + 1);
  } finally { await db.close(); }
});

test("Seed sản phẩm chỉ một lần, không nạp lại khi quản lý đã xóa danh mục", { timeout: 60000 }, async () => {
  const db = createPostgresDatabase("test-only", createTestPool());
  try {
    await initializePostgres(db, { seedAdmin: false, seedProducts: true });
    const count = (await db.prepare("SELECT COUNT(*) AS n FROM MonAn").get()).n;
    assert.ok(count > 0);
    await initializePostgres(db, { seedAdmin: false, seedProducts: true });
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM MonAn").get()).n, count);
    await db.prepare("DELETE FROM MonAn").run();
    await initializePostgres(db, { seedAdmin: false, seedProducts: true });
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM MonAn").get()).n, 0);
  } finally { await db.close(); }
});
