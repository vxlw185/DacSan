const fs = require("node:fs");
const path = require("node:path");
const { hashPassword, randomPassword } = require("../security");

async function resetSequence(db, table, key) {
  await db.query(`SELECT setval(pg_get_serial_sequence('dacsan."${table}"', '${key}'), GREATEST(COALESCE(MAX("${key}"), 0), ${table === "DonHang" ? 1000 : 1}), MAX("${key}") IS NOT NULL OR ${table === "DonHang" ? "true" : "false"}) FROM "dacsan"."${table}"`);
}

async function initializePostgres(db, { seedAdmin = true, seedProducts = process.env.DB_SEED_PRODUCTS !== "false" } = {}) {
  await db.transaction(async () => {
    await db.query("SELECT pg_advisory_xact_lock(184001)");
    await db.query(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
    // Chỉ nâng sequence cho DB chưa có đơn, không giảm sequence đã dùng.
    if (!(await db.prepare("SELECT 1 FROM DonHang LIMIT 1").get())) {
      await db.query(`SELECT setval(pg_get_serial_sequence('dacsan."DonHang"', 'MaDon'), GREATEST(1000, (SELECT last_value FROM dacsan."DonHang_MaDon_seq")), true)`);
    }
    // Chỉ seed danh mục sản phẩm một lần. Không nhập tài khoản/đơn trong repo lên cloud.
    if (seedProducts && !(await db.prepare("SELECT 1 FROM CauHinh WHERE Khoa = 'seed_products_v1'").get())) {
      if (!(await db.prepare("SELECT 1 FROM MonAn LIMIT 1").get())) {
        const Database = require("better-sqlite3");
        const source = new Database(path.join(__dirname, "..", "shop.db"), { readonly: true, fileMustExist: true });
        try {
          const rows = source.prepare("SELECT * FROM MonAn").all();
          const columns = source.prepare("PRAGMA table_info(MonAn)").all().map((c) => c.name);
          const insert = db.prepare(`INSERT INTO MonAn (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`);
          for (const row of rows) await insert.run(...columns.map((c) => row[c]));
          await resetSequence(db, "MonAn", "MaMon");
        } finally { source.close(); }
      }
      await db.prepare("INSERT INTO CauHinh (Khoa, GiaTri) VALUES ('seed_products_v1', ?)").run(new Date().toISOString());
    }
    if (seedAdmin && !(await db.prepare("SELECT 1 FROM NhanVien LIMIT 1").get())) {
      const password = process.env.ADMIN_PASSWORD || randomPassword(16);
      await db.prepare("INSERT INTO NhanVien (TenDangNhap, MatKhauHash, HoTen, VaiTro) VALUES (?, ?, ?, 'quanly')")
        .run(process.env.ADMIN_USER || "quanly", hashPassword(password), "Quản lý cửa hàng");
      if (!process.env.ADMIN_PASSWORD) console.log("Đã tạo quản lý đầu tiên. Mật khẩu tạm (đổi sau khi đăng nhập):", password);
    }
  })();
}
module.exports = { initializePostgres, resetSequence };
