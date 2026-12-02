const fs = require("node:fs");
const path = require("node:path");
const { rootCertificates } = require("node:tls");

function postgresConnectionOptions(connectionString, env = process.env) {
  const url = new URL(connectionString);
  const isSupabase = /(?:^|\.)pooler\.supabase\.com$/i.test(url.hostname)
    || /^db\.[a-z0-9]+\.supabase\.co$/i.test(url.hostname);
  if (isSupabase && env.PGSSL === "disable") throw new Error("Không tắt TLS cho Supabase");
  // pg-connection-string ghi đè ssl object khi URI chứa các khóa này.
  // App quản lý TLS tại đây để CA và xác thực hostname luôn được giữ lại.
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert", "ssl"]) url.searchParams.delete(key);
  const ca = env.PGSSL_CA
    ? env.PGSSL_CA.replace(/\\n/g, "\n")
    : isSupabase ? fs.readFileSync(path.join(__dirname, "certs", "supabase-root-2021.crt"), "utf8") : null;
  return {
    connectionString: url.toString(),
    ssl: env.PGSSL === "disable" ? false : {
      rejectUnauthorized: true,
      ...(ca ? { ca: [...rootCertificates, ca] } : {}),
    },
  };
}
module.exports = { postgresConnectionOptions };
