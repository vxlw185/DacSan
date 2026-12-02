const { AsyncLocalStorage } = require("node:async_hooks");

// Một connection SQLite: giữ mutex qua cả các await trong transaction.
function createSqliteDatabase(raw) {
  const context = new AsyncLocalStorage();
  let queue = Promise.resolve();
  function exclusive(fn) {
    const result = queue.then(fn);
    queue = result.catch(() => {});
    return result;
  }
  const execute = (fn) => context.getStore() ? Promise.resolve().then(fn) : exclusive(fn);
  return {
    provider: "sqlite", forUpdate: "",
    prepare(sql) {
      const statement = raw.prepare(sql);
      return Object.fromEntries(["get", "all", "run"].map((method) => [method, (...args) => execute(() => statement[method](...args))]));
    },
    transaction(fn) {
      return async (...args) => {
        if (context.getStore()) return fn(...args);
        return exclusive(() => context.run(true, async () => {
          raw.exec("BEGIN IMMEDIATE");
          try {
            const result = await fn(...args);
            raw.exec("COMMIT");
            return result;
          } catch (error) {
            raw.exec("ROLLBACK");
            throw error;
          }
        }));
      };
    },
    close: () => execute(() => raw.close()),
  };
}
module.exports = { createSqliteDatabase };
