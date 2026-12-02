// Sao lưu SQLite qua backup API để bao gồm cả dữ liệu đang nằm trong WAL.
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

async function backupDatabase(source, destination) {
  const from = path.resolve(source);
  const to = path.resolve(destination);
  if (from === to) throw new Error("File sao lưu phải khác file DB đang sử dụng");
  if (fs.existsSync(to)) throw new Error("File đích đã tồn tại; chọn tên mới để giữ bản sao lưu cũ");
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const db = new Database(from, { readonly: true, fileMustExist: true });
  try {
    await db.backup(to);
  } finally {
    db.close();
  }
  return to;
}

module.exports = { backupDatabase };

if (require.main === module) {
  require("dotenv").config();
  const destination = process.argv[2];
  if (process.env.DB_PROVIDER === "postgres" || (process.env.DATABASE_URL && process.env.DB_PROVIDER !== "sqlite")) {
    console.error("DB đang dùng PostgreSQL: sao lưu bằng pg_dump hoặc Supabase, không dùng bản SQLite local.");
    process.exitCode = 1;
  } else if (!destination) {
    console.error("Cách dùng: npm run backup -- <đường dẫn file sao lưu mới>");
    process.exitCode = 1;
  } else {
    backupDatabase(process.env.DB_FILE || path.join(__dirname, "shop.db"), destination)
      .then((file) => console.log("Đã sao lưu SQLite:", file))
      .catch((error) => { console.error(error.message); process.exitCode = 1; });
  }
}
