const { AsyncLocalStorage } = require("node:async_hooks");
const { Pool, types } = require("pg");
const metadata = require("./metadata.json");
types.setTypeParser(20, Number);
const identifiers = new Set(metadata.identifiers);
const tables = new Set(metadata.tables);

// Đổi placeholder và identifier; không thay đổi literal hay giá trị tham số.
function postgresSql(sql) {
  let index = 0;
  const aliases = new Set([...sql.matchAll(/\bAS\s+([A-Za-z_]\w*)/gi)].map((m) => m[1]));
  return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|\/\*[\s\S]*?\*\/|\b[A-Za-z_]\w*\b|\?/g, (token, offset) => {
    if (token === "?") return "$" + (++index);
    if (["TEXT", "INTEGER", "REAL", "NUMERIC"].includes(token.toUpperCase())) return token;
    if (/\bAS\s*$/i.test(sql.slice(0, offset))) return `"${token}"`;
    if (tables.has(token)) return `"dacsan"."${token}"`;
    if (identifiers.has(token) || aliases.has(token)) return `"${token}"`;
    if (token.toUpperCase() === "LIKE") return "ILIKE";
    return token;
  }).replace(/("(?:TenDangNhap|Email)")\s*=\s*(\$\d+)/g, "LOWER($1) = LOWER($2)");
}

function createPostgresDatabase(connectionString, suppliedPool) {
  const pool = suppliedPool || new Pool({
    connectionString, max: 5, connectionTimeoutMillis: 15000, idleTimeoutMillis: 30000,
    ssl: process.env.PGSSL === "disable" ? false : {
      rejectUnauthorized: true, ...(process.env.PGSSL_CA ? { ca: process.env.PGSSL_CA.replace(/\\n/g, "\n") } : {}),
    },
  });
  pool.on?.("error", (error) => console.error("PostgreSQL pool:", error.code || error.name));
  const context = new AsyncLocalStorage();
  const query = (sql, params = []) => (context.getStore() || pool).query(sql, params);
  const db = {
    provider: "postgres", forUpdate: " FOR UPDATE", query,
    prepare(sql) {
      const converted = postgresSql(sql);
      const table = /^\s*INSERT\s+INTO\s+(\w+)/i.exec(sql)?.[1];
      const key = metadata.primaryKeys[table];
      return {
        all: async (...args) => (await query(converted, args)).rows,
        get: async (...args) => (await query(converted, args)).rows[0],
        run: async (...args) => {
          const statement = key && !/\bRETURNING\b/i.test(converted)
            ? converted.replace(/;\s*$/, "") + ` RETURNING "${key}"` : converted;
          const result = await query(statement, args);
          return { changes: result.rowCount, lastInsertRowid: key ? result.rows[0]?.[key] : undefined };
        },
      };
    },
    transaction(fn) {
      return async (...args) => {
        if (context.getStore()) return fn(...args);
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await context.run(client, () => fn(...args));
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally { client.release(); }
      };
    },
    close: () => pool.end(),
  };
  return db;
}
module.exports = { createPostgresDatabase, postgresSql };
