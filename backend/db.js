require("dotenv").config();
const { createPostgresDatabase } = require("./database/postgres");
const { createSqliteDatabase } = require("./database/sqlite");
const { initializePostgres } = require("./database/initialize");
const nowIso = () => new Date().toISOString();
function normPhone(value) {
  let phone = String(value || "").replace(/[\s.\-()]/g, "");
  if (phone.startsWith("+84")) phone = "0" + phone.slice(3);
  else if (/^84\d{9,10}$/.test(phone)) phone = "0" + phone.slice(2);
  return phone;
}
const isPhone = (phone) => /^0\d{9,10}$/.test(phone);
const provider = process.env.DB_PROVIDER || (process.env.DATABASE_URL ? "postgres" : "sqlite");
let db, ready, DB_FILE;
if (provider === "postgres") {
  if (!process.env.DATABASE_URL) throw new Error("Cần DATABASE_URL khi DB_PROVIDER=postgres");
  db = createPostgresDatabase(process.env.DATABASE_URL);
  ready = initializePostgres(db);
} else if (provider === "sqlite") {
  const local = require("./db-sqlite");
  DB_FILE = local.DB_FILE;
  db = createSqliteDatabase(local.db);
  ready = Promise.resolve();
} else {
  throw new Error("DB_PROVIDER chỉ nhận sqlite hoặc postgres");
}
db.ready = ready;
ready.catch(() => {});
module.exports = { db, ready, DB_FILE, nowIso, normPhone, isPhone };
