const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const { backup, verify, backupStorage, pgEnvironment, exportImages } = require("../supabase-backup");

const env = { DATABASE_URL: "postgresql://postgres.test:private-password@aws-0.test.pooler.supabase.com:5432/postgres?sslmode=require",
  SUPABASE_URL: "https://test.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "private-key" };

async function workspace(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "dacsan-backup-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

test("Backup DB + ảnh nhiều trang/thư mục; verify phát hiện ảnh hỏng và không ghi đè", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  const calls = [];
  const tool = async (command, args, childEnv) => {
    calls.push({ command, args });
    assert.ok(!args.join(" ").includes("private"));
    if (command === "pg_dump") {
      assert.equal(childEnv.PGSSLMODE, "verify-full");
      assert.equal(childEnv.PGPASSWORD, "private-password");
      assert.equal(childEnv.PGHOST, "aws-0.test.pooler.supabase.com");
      assert.ok((await fs.readFile(childEnv.PGSSLROOTCERT, "utf8")).includes("CERTIFICATE"));
      await fs.writeFile(args.find((arg) => arg.startsWith("--file=")).slice(7), "fake-pg-archive");
    }
  };
  const fetchImpl = async (url, options) => {
    assert.equal(options.headers.apikey, "private-key");
    if (url.includes("/object/list/")) {
      const { prefix, offset } = JSON.parse(options.body);
      const entries = prefix === "nested" ? [{ name: "ảnh.png", id: "nested-object" }]
        : offset === 0 ? Array.from({ length: 100 }, (_, i) => ({ name: i + ".png", id: "id-" + i }))
          : [{ name: "nested", id: null, metadata: null }];
      return Response.json(entries);
    }
    return new Response("image-bytes", { headers: { "Content-Type": "image/png" } });
  };
  assert.deepEqual(await backup(directory, { env, tool, fetchImpl }), { objects: 101 });
  const manifest = await verify(directory, { tool, env: {} });
  assert.equal(manifest.objects.length, 101);
  assert.equal(manifest.objects.at(-1).name, "nested/ảnh.png");
  assert.ok(!JSON.stringify(manifest).includes("private"));
  const exported = path.join(path.dirname(directory), "exported");
  assert.equal(await exportImages(directory, exported, { tool }), 101);
  assert.equal(await fs.readFile(path.join(exported, "nested", "ảnh.png"), "utf8"), "image-bytes");
  await assert.rejects(exportImages(directory, exported, { tool }), { code: "EEXIST" });
  await assert.rejects(fs.access(path.join(directory, "connection-ca.pem")));
  await assert.rejects(fs.access(path.join(directory, "INCOMPLETE")));
  await fs.writeFile(path.join(directory, "INCOMPLETE"), "failed");
  await assert.rejects(verify(directory, { tool }), /chưa hoàn tất/);
  await fs.unlink(path.join(directory, "INCOMPLETE"));
  await assert.rejects(backup(directory, { env, tool, fetchImpl }), { code: "EEXIST" });
  await fs.writeFile(path.join(directory, manifest.objects[0].file), "corruption");
  await assert.rejects(verify(directory, { tool }), /Checksum/);
  assert.equal(calls[0].command, "pg_dump");
});

test("Storage lỗi giữ INCOMPLETE; bản thiếu ảnh không được xác nhận", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  const tool = async (command, args) => {
    if (command === "pg_dump") await fs.writeFile(args.find((arg) => arg.startsWith("--file=")).slice(7), "dump");
  };
  await assert.rejects(backup(directory, { env, tool, fetchImpl: async () => new Response("denied", { status: 403 }) }), /403/);
  await fs.access(path.join(directory, "INCOMPLETE"));
  await assert.rejects(fs.access(path.join(directory, "manifest.json")));
});

test("pg_dump lỗi không tiếp tục tải ảnh; CA tạm được dọn", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  await assert.rejects(backup(directory, { env, tool: async () => { throw new Error("dump failed"); },
    fetchImpl: () => { assert.fail("Không được gọi Storage"); } }), /dump failed/);
  await fs.access(path.join(directory, "INCOMPLETE"));
  await assert.rejects(fs.access(path.join(directory, "connection-ca.pem")));
});

test("Không ghi object có tên vượt đường dẫn; manifest giả không được đọc file ngoài backup", async (t) => {
  const directory = await workspace(t);
  await assert.rejects(backupStorage(directory, { origin: "https://test.supabase.co", bucket: "product-images", headers: {} },
    async () => Response.json([{ name: "../secret", id: "bad" }])), /không hợp lệ/);
  await fs.writeFile(path.join(directory, "manifest.json"), JSON.stringify({ format: "dacsan-backup-v1", schema: "dacsan",
    database: { file: "../../secret" }, objects: [] }));
  await assert.rejects(verify(directory), /Manifest/);
});

test("Kết nối pg_dump bỏ sslmode URI và luôn xác thực TLS/hostname", async (t) => {
  const directory = await workspace(t);
  const result = await pgEnvironment({ ...env, PGSSLMODE: "disable", PGSSL_CA: "custom\\ncertificate",
    PGSERVICE: "other", PGSERVICEFILE: "", PGOPTIONS: "other", PGHOSTADDR: "127.0.0.1" }, directory);
  assert.equal(result.PGSSLMODE, "verify-full");
  for (const key of ["PGSERVICE", "PGSERVICEFILE", "PGOPTIONS", "PGHOSTADDR"]) assert.equal(Object.hasOwn(result, key), false);
  assert.equal(await fs.readFile(result.PGSSLROOTCERT, "utf8"), "custom\ncertificate");
});

test("Từ chối cấu hình khác project trước khi tạo backup hoặc gọi mạng", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  await assert.rejects(backup(directory, { env: { ...env, SUPABASE_URL: "https://different.supabase.co" },
    tool: () => assert.fail("Không được gọi tool"), fetchImpl: () => assert.fail("Không được gọi mạng") }), /không cùng project/);
  await assert.rejects(fs.access(directory), { code: "ENOENT" });
});

test("Verify phát hiện dump bị cắt, ảnh thiếu và object trùng trong manifest", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  const tool = async (command, args) => {
    if (command === "pg_dump") await fs.writeFile(args.find((arg) => arg.startsWith("--file=")).slice(7), "archive");
  };
  await backup(directory, { env, tool, fetchImpl: async (url) => url.includes("/object/list/")
    ? Response.json([{ name: "test.jpg", id: "one" }]) : new Response("image") });
  const file = path.join(directory, "manifest.json");
  const manifest = JSON.parse(await fs.readFile(file, "utf8"));
  await fs.writeFile(path.join(directory, "database.dump"), "a");
  await assert.rejects(verify(directory, { tool }), /Checksum/);
  await fs.writeFile(path.join(directory, "database.dump"), "archive");
  await fs.unlink(path.join(directory, manifest.objects[0].file));
  await assert.rejects(verify(directory, { tool }), { code: "ENOENT" });
  await fs.writeFile(path.join(directory, manifest.objects[0].file), "image");
  manifest.objects.push(manifest.objects[0]);
  await fs.writeFile(file, JSON.stringify(manifest));
  await assert.rejects(verify(directory, { tool }), /Object manifest/);
});

test("Xuất ảnh lỗi không tạo bộ ảnh được coi là hoàn tất", async (t) => {
  const folder = await workspace(t);
  const directory = path.join(folder, "snapshot");
  const tool = async (command, args) => {
    if (command === "pg_dump") await fs.writeFile(args.find((arg) => arg.startsWith("--file=")).slice(7), "archive");
  };
  await backup(directory, { env, tool, fetchImpl: async (url, options) => {
    if (url.includes("/object/list/")) {
      const { prefix } = JSON.parse(options.body);
      return Response.json(prefix === "a" ? [{ name: "b.jpg", id: "nested" }]
        : [{ name: "a", id: "file" }, { name: "a", id: null, metadata: null }]);
    }
    return new Response("image");
  } });
  const target = path.join(folder, "images");
  await assert.rejects(exportImages(directory, target, { tool }));
  await fs.access(path.join(target, "INCOMPLETE"));
});

test("CLI báo lỗi hữu ích và không lộ URI/mật khẩu/key khi thiếu công cụ", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  const cliEnv = { ...process.env, ...env, PG_DUMP_BIN: path.join(directory, "missing-pg-dump.exe"), PG_RESTORE_BIN: "missing-restore" };
  const result = spawnSync(process.execPath, [path.join(__dirname, "../supabase-backup.js"), "backup", directory], { env: cliEnv, encoding: "utf8", timeout: 15000 });
  assert.equal(result.status, 1);
  const output = result.stdout + result.stderr;
  assert.match(output, /PG_DUMP_BIN\/PG_RESTORE_BIN/);
  for (const secret of [env.DATABASE_URL, "private-password", env.SUPABASE_SERVICE_ROLE_KEY]) assert.ok(!output.includes(secret));
  await fs.access(path.join(directory, "INCOMPLETE"));
  await assert.rejects(fs.access(path.join(directory, "connection-ca.pem")));
});

test("CLI từ chối URI lỗi mà không in giá trị đầu vào", async (t) => {
  const directory = path.join(await workspace(t), "snapshot");
  const result = spawnSync(process.execPath, [path.join(__dirname, "../supabase-backup.js"), "backup", directory], {
    env: { ...process.env, ...env, DATABASE_URL: "invalid-private-uri-value" }, encoding: "utf8", timeout: 15000,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /DATABASE_URL không hợp lệ/);
  assert.ok(!(result.stdout + result.stderr).includes("invalid-private-uri-value"));
  await assert.rejects(fs.access(directory), { code: "ENOENT" });
});
