const fs = require("node:fs/promises");
const path = require("node:path");

function createMediaStore({ imagesDir, url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, bucket = process.env.SUPABASE_STORAGE_BUCKET || "product-images", fetchImpl = fetch } = {}) {
  if (!!url !== !!key) throw new Error("Cần cả SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY cho kho ảnh");
  if (url && new URL(url).protocol !== "https:") throw new Error("SUPABASE_URL phải dùng HTTPS");
  const base = url?.replace(/\/+$/, "");
  return {
    provider: base ? "supabase" : "local",
    async upload(buffer, filename, contentType, { allowExisting = false } = {}) {
      if (!/^[a-zA-Z0-9_.-]+$/.test(filename)) throw new Error("Tên ảnh không hợp lệ");
      if (!base) {
        if (!imagesDir) throw new Error("Chưa cấu hình thư mục ảnh");
        await fs.mkdir(imagesDir, { recursive: true });
        await fs.writeFile(path.join(imagesDir, filename), buffer);
        return "/images/" + filename;
      }
      const objectPath = encodeURIComponent(bucket) + "/" + encodeURIComponent(filename);
      const response = await fetchImpl(base + "/storage/v1/object/" + objectPath, {
        method: "POST",
        headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": contentType, "x-upsert": "false" },
        body: buffer, signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        // Chỉ dùng cho tên import dựa trên hash nội dung, để retry không đổi ảnh.
        if (!(allowExisting && (response.status === 409 || Number(result.statusCode) === 409))) {
          const error = new Error("Không tải ảnh được lên Supabase Storage (" + response.status + ")");
          error.code = "STORAGE_UPLOAD_FAILED";
          throw error;
        }
      }
      return base + "/storage/v1/object/public/" + objectPath;
    },
  };
}
module.exports = { createMediaStore };
