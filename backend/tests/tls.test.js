const { test } = require("node:test");
const assert = require("node:assert/strict");
const { X509Certificate } = require("node:crypto");
const { Client } = require("pg");
const { postgresConnectionOptions } = require("../database/tls");

test("Pooler Supabase giữ CA và xác thực TLS khi URI có sslmode", () => {
  const options = postgresConnectionOptions("postgresql://postgres.demo:example@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require&application_name=dacsan", {});
  const parsed = new URL(options.connectionString);
  assert.equal(parsed.searchParams.has("sslmode"), false);
  assert.equal(parsed.searchParams.get("application_name"), "dacsan");
  const client = new Client(options);
  assert.equal(client.ssl.rejectUnauthorized, true);
  const cert = new X509Certificate(client.ssl.ca.at(-1));
  assert.equal(cert.ca, true);
  assert.match(cert.subject, /Supabase Root 2021 CA/);
  assert.ok(cert.verify(cert.publicKey));
  assert.ok(Date.parse(cert.validTo) > Date.now());
});

test("Chỉ tự thêm Supabase CA cho hostname thuộc Supabase", () => {
  const direct = postgresConnectionOptions("postgresql://user:example@db.example.supabase.co/postgres", {});
  assert.ok(direct.ssl.ca.length > 0);
  const other = postgresConnectionOptions("postgresql://user:example@pooler.supabase.com.attacker.test/postgres", {});
  assert.equal(other.ssl.ca, undefined);
  assert.equal(other.ssl.rejectUnauthorized, true);
  assert.throws(() => postgresConnectionOptions("postgresql://user:example@db.example.supabase.co/postgres", { PGSSL: "disable" }), /Không tắt/);
});

test("CA tùy chọn hỗ trợ newline và không bị tham số URI ghi đè", () => {
  const options = postgresConnectionOptions("postgresql://user:example@localhost/postgres?sslrootcert=ignored&sslmode=no-verify", { PGSSL_CA: "line1\\nline2" });
  assert.equal(options.ssl.ca.at(-1), "line1\nline2");
  assert.equal(new Client(options).ssl.rejectUnauthorized, true);
  assert.equal(new URL(options.connectionString).search, "");
});
