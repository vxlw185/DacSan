class BusyError extends Error {
  constructor(status = 429, retryAfter = 2) {
    super("Hệ thống đang bận. Bạn vui lòng chờ một chút rồi thử lại.");
    this.code = "SERVER_BUSY";
    this.status = status;
    this.retryAfter = Math.max(1, Math.ceil(retryAfter));
  }
}

function envInt(name, fallback, min, max) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

// Giới hạn công việc đang chạy và cả hàng đợi. Không giữ request vô hạn.
function createWorkLimiter({ concurrency, maxQueue = 0, queueTimeoutMs = 10000, maxPerMinute = Infinity, status = 429, now = Date.now }) {
  let active = 0, pausedUntil = 0;
  const queue = [], starts = [];
  function retryAfter() {
    const current = now();
    while (starts.length && starts[0] <= current - 60000) starts.shift();
    if (pausedUntil > current) return (pausedUntil - current) / 1000;
    if (starts.length >= maxPerMinute) return (starts[0] + 60000 - current) / 1000;
    return 0;
  }
  function start() {
    active++;
    if (Number.isFinite(maxPerMinute)) starts.push(now());
    let released = false;
    return () => {
      if (released) return;
      released = true;
      active--;
      drain();
    };
  }
  function drain() {
    while (active < concurrency && queue.length) {
      const entry = queue.shift();
      entry.cleanup();
      const wait = retryAfter();
      if (wait) entry.reject(new BusyError(status, wait));
      else entry.resolve(start());
    }
  }
  return {
    acquire({ signal } = {}) {
      if (signal?.aborted) return Promise.reject(signal.reason || new DOMException("Aborted", "AbortError"));
      const wait = retryAfter();
      if (wait) return Promise.reject(new BusyError(status, wait));
      if (active < concurrency) return Promise.resolve(start());
      if (queue.length >= maxQueue) return Promise.reject(new BusyError(status));
      return new Promise((resolve, reject) => {
        const entry = { resolve, reject };
        const cancel = (error) => {
          const index = queue.indexOf(entry);
          if (index < 0) return;
          queue.splice(index, 1);
          entry.cleanup();
          reject(error);
        };
        const aborted = () => cancel(signal.reason || new DOMException("Aborted", "AbortError"));
        const timer = setTimeout(() => cancel(new BusyError(status)), queueTimeoutMs);
        entry.cleanup = () => { clearTimeout(timer); signal?.removeEventListener("abort", aborted); };
        signal?.addEventListener("abort", aborted, { once: true });
        queue.push(entry);
      });
    },
    pause(milliseconds) { pausedUntil = Math.max(pausedUntil, now() + milliseconds); drain(); },
    get stats() { return { active, queued: queue.length, concurrency, maxQueue, maxPerMinute: Number.isFinite(maxPerMinute) ? maxPerMinute : null }; },
  };
}

class BoundedCache {
  constructor({ maxEntries = 200, maxBytes = 2 * 1024 * 1024, ttlMs = 600000, now = Date.now } = {}) {
    this.entries = new Map();
    this.bytes = 0;
    Object.assign(this, { maxEntries, maxBytes, ttlMs, now });
  }
  delete(key) {
    const entry = this.entries.get(key);
    if (entry) { this.bytes -= entry.bytes; this.entries.delete(key); }
  }
  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) { this.delete(key); return undefined; }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }
  set(key, value) {
    this.delete(key);
    const bytes = Buffer.byteLength(key) + Buffer.byteLength(JSON.stringify(value));
    if (bytes > this.maxBytes) return;
    for (const [name, entry] of this.entries) if (entry.expiresAt <= this.now()) this.delete(name);
    this.entries.set(key, { value, bytes, expiresAt: this.now() + this.ttlMs });
    this.bytes += bytes;
    while (this.entries.size > this.maxEntries || this.bytes > this.maxBytes) this.delete(this.entries.keys().next().value);
  }
}
module.exports = { BusyError, envInt, createWorkLimiter, BoundedCache };
