// PostgreSQL thật biên dịch WASM, chỉ dùng trong kiểm thử, không phải DB production.
const { PGlite } = require("@electric-sql/pglite");

function createTestPool(directory) {
  const engine = new PGlite(directory);
  let queue = Promise.resolve();
  async function acquire() {
    const previous = queue;
    let release;
    queue = new Promise((resolve) => { release = resolve; });
    await previous;
    await engine.waitReady;
    return release;
  }
  async function rawQuery(sql, values = []) {
    if (/CREATE SCHEMA/i.test(sql)) return engine.exec(sql);
    const result = await engine.query(sql, values);
    return { ...result, rowCount: result.affectedRows ?? result.rows.length };
  }
  return {
    async query(sql, values) {
      const release = await acquire();
      try { return await rawQuery(sql, values); }
      finally { release(); }
    },
    async connect() {
      const release = await acquire();
      return { query: rawQuery, release };
    },
    async end() {
      const release = await acquire();
      try { await engine.close(); } finally { release(); }
    },
  };
}
module.exports = { createTestPool };
