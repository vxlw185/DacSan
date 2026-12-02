require("dotenv").config();
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const { createPostgresDatabase } = require("./database/postgres");
const { initializePostgres, resetSequence } = require("./database/initialize");
const metadata = require("./database/metadata.json");
const { createMediaStore } = require("./media");

// Bản snapshot phải do người vận hành chọn; không ghi đè DB Supabase đã có dữ liệu.
async function importSqlite(db, sourceFile, { media, imagesDir = path.join(__dirname, "images") } = {}) {
  const source = new Database(path.resolve(sourceFile), { readonly: true, fileMustExist: true });
  const tables = metadata.tables.filter((name) => !name.startsWith("V_"));
  try {
    if (source.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("Snapshot SQLite không toàn vẹn");
    await initializePostgres(db, { seedAdmin: false, seedProducts: false });
    return await db.transaction(async () => {
      await db.query("SELECT pg_advisory_xact_lock(184001)");
      // Không có app ghi đồng thời vào target trong lúc import.
      await db.query("LOCK TABLE " + tables.map((table) => `"dacsan"."${table}"`).join(", ") + " IN ACCESS EXCLUSIVE MODE");
      for (const table of tables) {
        if (await db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get()) {
          throw new Error(`Bảng ${table} đã có dữ liệu. Chỉ nhập vào DB trống, không tự xóa dữ liệu hiện có.`);
        }
      }
      const report = {};
      source.exec("BEGIN");
      for (const table of tables) {
        const columns = source.prepare(`PRAGMA table_info("${table}")`).all().map((c) => c.name);
        if (!columns.length) continue;
        const rows = source.prepare(`SELECT * FROM "${table}"`).all();
        const insert = db.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`);
        for (const row of rows) {
          if (table === "MonAn" && row.HinhAnh && /^(?:\/)?images\//.test(row.HinhAnh) && media) {
            const filename = row.HinhAnh.replace(/^(?:\/)?images\//, "");
            if (path.basename(filename) !== filename) throw new Error("Đường dẫn ảnh không hợp lệ trong snapshot");
            const buffer = fs.readFileSync(path.join(imagesDir, filename));
            const extension = path.extname(filename).toLowerCase();
            const contentType = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[extension];
            if (!contentType) throw new Error("Ảnh không được hỗ trợ: " + extension);
            const name = "import-" + crypto.createHash("sha256").update(buffer).digest("hex") + extension;
            row.HinhAnh = await media.upload(buffer, name, contentType, { allowExisting: true });
          }
          await insert.run(...columns.map((column) => row[column]));
        }
        if (metadata.primaryKeys[table]) await resetSequence(db, table, metadata.primaryKeys[table]);
        report[table] = rows.length;
      }
      if (!(await db.prepare("SELECT 1 FROM CauHinh WHERE Khoa = 'seed_products_v1'").get())) {
        await db.prepare("INSERT INTO CauHinh (Khoa, GiaTri) VALUES ('seed_products_v1', ?)").run(new Date().toISOString());
      }
      return report;
    })();
  } finally { source.close(); }
}
module.exports = { importSqlite };

if (require.main === module) {
  const source = process.argv[2];
  if (!process.env.DATABASE_URL || !source) {
    console.error("Cần DATABASE_URL và lệnh: npm run migrate:supabase -- <snapshot.db> [thư-mục-ảnh]");
    process.exitCode = 1;
  } else {
    const db = createPostgresDatabase(process.env.DATABASE_URL);
    const media = createMediaStore();
    if (media.provider !== "supabase") {
      console.error("Cần cấu hình Supabase Storage để chuyển cả ảnh");
      db.close();
      process.exitCode = 1;
    } else {
      importSqlite(db, source, { media, imagesDir: process.argv[3] })
        .then((report) => console.log("Đã nhập snapshot:", report))
        .catch((error) => { console.error(error.code || error.message); process.exitCode = 1; })
        .finally(() => db.close());
    }
  }
}
