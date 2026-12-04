// Backup CLI only reads remote data. Restore is deliberately a separate runbook.
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { createReadStream } = require("node:fs");

class BackupError extends Error {}

async function fileDigest(file) {
  const hash = crypto.createHash("sha256");
  let bytes = 0;
  for await (const chunk of createReadStream(file)) { bytes += chunk.length; hash.update(chunk); }
  return { bytes, sha256: hash.digest("hex") };
}

function databaseUrl(value) {
  if (!value) throw new BackupError("Thiếu DATABASE_URL trong backend/.env hoặc môi trường tiến trình");
  let url;
  try { url = new URL(value); } catch { throw new BackupError("DATABASE_URL không hợp lệ; lấy URI Session pooler từ Supabase Connect"); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.username || !url.password || url.pathname.length < 2) {
    throw new BackupError("DATABASE_URL cần có host, tên DB, username và mật khẩu");
  }
  return url;
}

const sha256 = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
const encodePath = (value) => value.split("/").map(encodeURIComponent).join("/");

function storageConfig(env) {
  let url;
  try { url = new URL(env.SUPABASE_URL); } catch { throw new BackupError("Thiếu SUPABASE_URL hợp lệ trong backend/.env hoặc môi trường tiến trình"); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new BackupError("SUPABASE_URL phải là origin HTTPS");
  }
  if (!env.SUPABASE_SERVICE_ROLE_KEY) throw new BackupError("Thiếu SUPABASE_SERVICE_ROLE_KEY");
  const bucket = env.SUPABASE_STORAGE_BUCKET || "product-images";
  if (!/^[a-zA-Z0-9_.-]+$/.test(bucket)) throw new BackupError("Tên bucket không hợp lệ");
  return { origin: url.origin, bucket, headers: {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
  } };
}

// Supply secrets through the child environment, never process arguments or logs.
// Use libpq's own TLS validation, matching the application's Supabase CA choice.
async function pgEnvironment(env, directory) {
  const url = databaseUrl(env.DATABASE_URL);
  const caPath = path.join(directory, "connection-ca.pem");
  const ca = env.PGSSL_CA
    ? env.PGSSL_CA.replace(/\\n/g, "\n")
    : await fs.readFile(path.join(__dirname, "database/certs/supabase-root-2021.crt"), "utf8");
  await fs.writeFile(caPath, ca, { flag: "wx", mode: 0o600 });
  const childEnv = { ...env, PGHOST: url.hostname, PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)), PGSSLMODE: "verify-full", PGSSLROOTCERT: caPath,
    PGCONNECT_TIMEOUT: "20" };
  // libpq treats an empty PGSERVICEFILE as a real filename, not an unset value.
  for (const key of ["PGSERVICE", "PGSERVICEFILE", "PGOPTIONS", "PGHOSTADDR"]) delete childEnv[key];
  return childEnv;
}

function runTool(command, args, env) {
  return new Promise((resolve, reject) => {
    let diagnostic = "";
    const child = spawn(command, args, { env, shell: false, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    // Classify stderr in memory; never print raw diagnostics, URIs or credentials.
    child.stderr.on("data", (chunk) => { if (diagnostic.length < 32768) diagnostic += chunk.toString(); });
    child.once("error", () => reject(new BackupError("Không chạy được công cụ PostgreSQL; kiểm tra PATH hoặc PG_DUMP_BIN/PG_RESTORE_BIN")));
    child.once("close", (code) => {
      if (code === 0) return resolve();
      const hint = /server version mismatch|aborting because of server version/i.test(diagnostic) ? "Phiên bản pg_dump cũ hơn server; cài client mới hơn"
        : /certificate|SSL error|TLS/i.test(diagnostic) ? "Kết nối TLS thất bại; kiểm tra CA hoặc PGSSL_CA, không tắt xác minh TLS"
          : /password authentication failed|no password supplied/i.test(diagnostic) ? "Xác thực DB thất bại; kiểm tra mật khẩu trong URI riêng"
            : /could not translate host|could not connect|connection.*(?:refused|timed out)|timeout expired/i.test(diagnostic) ? "Không kết nối được DB; kiểm tra host Session pooler và kết nối mạng"
              : "Công cụ PostgreSQL thất bại; kiểm tra kết nối, quyền, phiên bản và archive";
      reject(new BackupError(hint));
    });
  });
}

async function storageRequest(config, suffix, options, fetchImpl) {
  const response = await fetchImpl(config.origin + "/storage/v1/" + suffix, {
    ...options, headers: { ...config.headers, ...options.headers }, signal: AbortSignal.timeout(60000),
    redirect: "error",
  });
  if (!response.ok) throw new BackupError("Storage trả HTTP " + response.status + "; kiểm tra quyền key, tên bucket và hạn mức");
  return response;
}

async function backupStorage(directory, config, fetchImpl) {
  const objects = [];
  const visited = new Set();
  await fs.mkdir(path.join(directory, "objects"));
  async function list(prefix = "") {
    if (visited.has(prefix)) throw new BackupError("Storage trả thư mục lặp");
    visited.add(prefix);
    for (let offset = 0; ; offset += 100) {
      const response = await storageRequest(config, "object/list/" + encodeURIComponent(config.bucket), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
      }, fetchImpl);
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new BackupError("Danh sách Storage không hợp lệ");
      for (const entry of entries) {
        if (typeof entry.name !== "string" || !entry.name || entry.name.includes("/") || entry.name === "." || entry.name === "..") {
          throw new BackupError("Tên object Storage không hợp lệ");
        }
        const name = prefix ? prefix + "/" + entry.name : entry.name;
        if (entry.id == null && entry.metadata == null) { await list(name); continue; }
        const result = await storageRequest(config, "object/authenticated/" + encodeURIComponent(config.bucket) + "/" + encodePath(name), {}, fetchImpl);
        const buffer = Buffer.from(await result.arrayBuffer());
        const file = "objects/" + sha256(Buffer.from(name));
        await fs.writeFile(path.join(directory, file), buffer, { flag: "wx", mode: 0o600 });
        objects.push({ name, file, bytes: buffer.length, sha256: sha256(buffer),
          contentType: result.headers.get("content-type") || "application/octet-stream" });
      }
      if (entries.length < 100) break;
    }
  }
  await list();
  return objects;
}

async function backup(destination, { env = process.env, fetchImpl = fetch, tool = runTool } = {}) {
  const config = storageConfig(env);
  const url = databaseUrl(env.DATABASE_URL);
  const project = /^([a-z0-9]+)\.supabase\.co$/i.exec(new URL(config.origin).hostname)?.[1];
  if (project && url.hostname !== `db.${project}.supabase.co` && !decodeURIComponent(url.username).endsWith("." + project)) {
    throw new BackupError("DATABASE_URL và SUPABASE_URL không cùng project; đối chiếu cấu hình trước khi sao lưu");
  }
  const startedAt = new Date().toISOString();
  const directory = path.resolve(destination);
  await fs.mkdir(path.dirname(directory), { recursive: true });
  // Atomic mkdir refuses existing destinations, including incomplete backups.
  await fs.mkdir(directory, { mode: 0o700 });
  await fs.writeFile(path.join(directory, "INCOMPLETE"), "Backup chưa hoàn tất\n", { flag: "wx" });
  const childEnv = await pgEnvironment(env, directory);
  const dump = path.join(directory, "database.dump");
  try {
    await tool(env.PG_DUMP_BIN || "pg_dump", ["--no-password", "--format=custom", "--schema=dacsan", "--no-owner", "--no-privileges", "--file=" + dump], childEnv);
    await tool(env.PG_RESTORE_BIN || "pg_restore", ["--list", dump], childEnv);
  } finally {
    await fs.unlink(path.join(directory, "connection-ca.pem"));
  }
  const objects = await backupStorage(directory, config, fetchImpl);
  const digest = await fileDigest(dump);
  if (!digest.bytes) throw new BackupError("Bản dump rỗng");
  const manifest = { format: "dacsan-backup-v1", startedAt, createdAt: new Date().toISOString(),
    consistency: "DB snapshot; Storage copied separately, coordinate source writes for consistency",
    schema: "dacsan", sourceOrigin: config.origin, bucket: config.bucket,
    database: { file: "database.dump", ...digest }, objects };
  await fs.writeFile(path.join(directory, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  await verify(directory, { tool, env, allowIncomplete: true });
  await fs.unlink(path.join(directory, "INCOMPLETE"));
  return { objects: objects.length };
}

async function verify(directory, { tool = runTool, env = process.env, allowIncomplete = false } = {}) {
  if ((await fs.lstat(path.join(directory, "manifest.json"))).isSymbolicLink()) throw new BackupError("Không chấp nhận symlink trong backup");
  let manifest;
  try { manifest = JSON.parse(await fs.readFile(path.join(directory, "manifest.json"), "utf8")); }
  catch (error) { if (error instanceof SyntaxError) throw new BackupError("Manifest JSON không hợp lệ"); throw error; }
  if (!allowIncomplete) {
    if (await fs.stat(path.join(directory, "INCOMPLETE")).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    })) throw new BackupError("Backup chưa hoàn tất");
  }
  if (!manifest || manifest.format !== "dacsan-backup-v1" || manifest.schema !== "dacsan" || manifest.database?.file !== "database.dump" || !Array.isArray(manifest.objects)) {
    throw new BackupError("Manifest không hợp lệ");
  }
  if ((await fs.lstat(path.join(directory, "objects"))).isSymbolicLink()) throw new BackupError("Không chấp nhận symlink trong backup");
  const names = new Set();
  for (const entry of [manifest.database, ...manifest.objects]) {
    if (entry !== manifest.database) {
      if (!entry || typeof entry.name !== "string" || names.has(entry.name) || entry.file !== "objects/" + sha256(Buffer.from(entry.name))) throw new BackupError("Object manifest không hợp lệ");
      names.add(entry.name);
    }
    const file = path.join(directory, entry.file);
    if (!(await fs.lstat(file)).isFile()) throw new BackupError("Backup chứa file không hợp lệ hoặc symlink");
    const digest = await fileDigest(file);
    if (digest.bytes !== entry.bytes || digest.sha256 !== entry.sha256) throw new BackupError("Checksum backup không khớp");
  }
  await tool(env.PG_RESTORE_BIN || "pg_restore", ["--list", path.resolve(directory, "database.dump")], env);
  return manifest;
}

async function exportImages(source, destination, options) {
  const manifest = await verify(source, options);
  // Validate every path before creating output. Reject Windows special paths too.
  for (const entry of manifest.objects) {
    if (entry.name === "INCOMPLETE" || entry.name.split("/").some((part) => !part || part === "." || part === ".."
      || /[\\:<>"|?*\x00-\x1f]/.test(part) || /[. ]$/.test(part)
      || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) {
      throw new BackupError("Tên object không thể xuất an toàn trên Windows");
    }
  }
  const target = path.resolve(destination);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.mkdir(target, { mode: 0o700 });
  await fs.writeFile(path.join(target, "INCOMPLETE"), "Xuất ảnh chưa hoàn tất\n", { flag: "wx" });
  for (const entry of manifest.objects) {
    const output = path.join(target, ...entry.name.split("/"));
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.copyFile(path.join(source, entry.file), output, require("node:fs").constants.COPYFILE_EXCL);
  }
  await fs.unlink(path.join(target, "INCOMPLETE"));
  return manifest.objects.length;
}

module.exports = { backup, verify, pgEnvironment, backupStorage, exportImages };

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
  const [command, destination, imageDestination] = process.argv.slice(2);
  if (!["backup", "verify", "export-images"].includes(command) || !destination
    || process.argv.length !== (command === "export-images" ? 5 : 4)) {
    console.error("Cách dùng: node supabase-backup.js <backup|verify> <thư-mục-backup> hoặc export-images <thư-mục-backup> <thư-mục-ảnh-mới>");
    process.exitCode = 1;
  } else {
    const task = command === "backup" ? backup(destination) : command === "export-images"
      ? exportImages(destination, imageDestination) : verify(destination);
    task.then(() => console.log("Đã " + (command === "backup" ? "sao lưu DB và ảnh" : command === "export-images"
      ? "xuất ảnh đúng tên gốc để khôi phục" : "kiểm tra checksum và danh mục archive") + ". Chưa xác nhận khôi phục thực tế."))
      .catch((error) => {
        const hint = error instanceof BackupError ? error.message : {
          EEXIST: "Đích đã tồn tại; chọn tên thư mục mới để giữ nguyên bản cũ",
          ENOENT: "Thiếu file/thư mục backup hoặc công cụ PostgreSQL; kiểm tra đường dẫn và PATH",
          EACCES: "Không đủ quyền đọc/ghi hoặc kết nối; kiểm tra quyền và môi trường chạy",
          ENOSPC: "Ổ đĩa không đủ chỗ trống", ENOTFOUND: "Không phân giải được hostname; kiểm tra kết nối mạng",
        }[error.code] || "Kiểm tra cấu hình riêng, kết nối, công cụ PostgreSQL và tính toàn vẹn backup (chi tiết lỗi đã ẩn)";
        console.error("Thất bại: " + hint + ". Không dùng thư mục có INCOMPLETE để khôi phục.");
        process.exitCode = 1;
      });
  }
}
