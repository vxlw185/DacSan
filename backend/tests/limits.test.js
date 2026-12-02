const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createWorkLimiter, BoundedCache } = require("../limits");
const { hashPassword, verifyPassword, hashPasswordAsync, verifyPasswordAsync } = require("../security");

test("Mật khẩu cũ tương thích async, không đổi định dạng hoặc độ mạnh", async () => {
  const old = hashPassword("Existing-password-123");
  assert.equal(await verifyPasswordAsync("Existing-password-123", old), true);
  assert.equal(await verifyPasswordAsync("wrong", old), false);
  const fresh = await hashPasswordAsync("New-password-123");
  assert.equal(verifyPassword("New-password-123", fresh), true);
  assert.equal(await verifyPasswordAsync("x", "scrypt$invalid$invalid"), false);
});

test("Hàng đợi có giới hạn, hủy request giải phóng chỗ, release không bị đếm hai lần", async () => {
  const limiter = createWorkLimiter({ concurrency: 1, maxQueue: 1 });
  const first = await limiter.acquire();
  const abort = new AbortController();
  const pending = limiter.acquire({ signal: abort.signal });
  await assert.rejects(limiter.acquire(), { status: 429 });
  abort.abort();
  await assert.rejects(pending, { name: "AbortError" });
  const queued = limiter.acquire();
  first(); first();
  const second = await queued;
  assert.equal(limiter.stats.active, 1);
  second();
  assert.equal(limiter.stats.active, 0);
});

test("Hạn mức AI dùng cửa sổ trượt và có cooldown khi nhà cung cấp trả 429", async () => {
  let now = 100000;
  const limiter = createWorkLimiter({ concurrency: 2, maxPerMinute: 2, now: () => now });
  (await limiter.acquire())();
  (await limiter.acquire())();
  await assert.rejects(limiter.acquire(), { status: 429, retryAfter: 60 });
  now += 60001;
  (await limiter.acquire())();
  limiter.pause(2000);
  await assert.rejects(limiter.acquire(), { retryAfter: 2 });
});

test("Cache giới hạn số mục, byte, TTL và xóa mục ít dùng nhất", () => {
  let now = 0;
  const cache = new BoundedCache({ maxEntries: 2, maxBytes: 100, ttlMs: 1000, now: () => now });
  cache.set("a", "one"); cache.set("b", "two"); cache.get("a"); cache.set("c", "three");
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), "one");
  cache.set("big", "x".repeat(200));
  assert.ok(cache.bytes <= 100);
  now = 1001;
  assert.equal(cache.get("a"), undefined);
  cache.set("d", "four");
  assert.equal(cache.entries.size, 1);
});

test("Request chờ quá lâu nhận lỗi có Retry-After", async () => {
  const limiter = createWorkLimiter({ concurrency: 1, maxQueue: 1, queueTimeoutMs: 5, status: 503 });
  const release = await limiter.acquire();
  await assert.rejects(limiter.acquire(), { status: 503, retryAfter: 2 });
  release();
});
