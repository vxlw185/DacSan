const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createMediaStore } = require("../media");

test("Ảnh đi thẳng tới Supabase và URL trả về không chứa secret", async () => {
  let request;
  const media = createMediaStore({
    url: "https://example.supabase.co", key: "test-server-key", bucket: "product-images",
    fetchImpl: async (url, options) => { request = { url, options }; return new Response("{}", { status: 200 }); },
  });
  const data = Buffer.from("image-data");
  const url = await media.upload(data, "abc.png", "image/png");
  assert.equal(request.url, "https://example.supabase.co/storage/v1/object/product-images/abc.png");
  assert.equal(request.options.headers.Authorization, "Bearer test-server-key");
  assert.equal(request.options.headers["Content-Type"], "image/png");
  assert.equal(request.options.body, data);
  assert.equal(url, "https://example.supabase.co/storage/v1/object/public/product-images/abc.png");
  assert.ok(!url.includes("test-server-key"));
});

test("Storage lỗi không tự chuyển sang lưu ảnh tạm trên Render", async () => {
  const media = createMediaStore({ url: "https://example.supabase.co", key: "test-server-key", fetchImpl: async () => new Response("{}", { status: 403 }) });
  await assert.rejects(media.upload(Buffer.from("x"), "abc.png", "image/png"), { code: "STORAGE_UPLOAD_FAILED" });
  assert.throws(() => createMediaStore({ url: "https://example.supabase.co", key: "" }), /Cần cả/);
});
