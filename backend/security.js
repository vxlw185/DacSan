// Mật khẩu và token đăng nhập: chỉ dùng module crypto có sẵn của Node, không cần cài thêm gói nào.
const crypto = require("crypto");
const { promisify } = require("node:util");
const { createWorkLimiter, envInt } = require("./limits");
const scrypt = promisify(crypto.scrypt);
const passwordWork = createWorkLimiter({
  concurrency: envInt("AUTH_CONCURRENCY", 2, 1, 4),
  maxQueue: envInt("AUTH_MAX_QUEUE", 64, 0, 256),
  queueTimeoutMs: 10000, status: 503,
});

// Mật khẩu: scrypt + muối ngẫu nhiên -> "scrypt$<muối>$<băm>"
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(password), salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

function verifyPassword(password, stored) {
  const [alg, saltHex, keyHex] = String(stored || "").split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, "hex"), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

// Băm giả để thời gian phản hồi giống nhau dù tài khoản có tồn tại hay không
const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString("hex"));
const burnTime = (password) => verifyPassword(password, DUMMY_HASH);

async function hashPasswordAsync(password) {
  const release = await passwordWork.acquire();
  try {
    const salt = crypto.randomBytes(16);
    const key = await scrypt(String(password), salt, 64);
    return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
  } finally { release(); }
}

async function verifyPasswordAsync(password, stored) {
  if (!/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/i.test(String(stored || ""))) return false;
  const [, saltHex, keyHex] = stored.split("$");
  const release = await passwordWork.acquire();
  try {
    const actual = await scrypt(String(password), Buffer.from(saltHex, "hex"), 64);
    return crypto.timingSafeEqual(Buffer.from(keyHex, "hex"), actual);
  } finally { release(); }
}
const burnTimeAsync = (password) => verifyPasswordAsync(password, DUMMY_HASH);

// Token đăng nhập: gửi cho trình duyệt dạng gốc, trong database chỉ lưu bản băm SHA-256
const newToken = () => crypto.randomBytes(32).toString("hex");
const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

// Mật khẩu ngẫu nhiên dễ đọc (bỏ các ký tự dễ nhầm: 0 O 1 l I)
function randomPassword(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < length; i++) out += chars[crypto.randomInt(chars.length)];
  return out;
}

module.exports = { hashPassword, verifyPassword, burnTime, hashPasswordAsync, verifyPasswordAsync, burnTimeAsync, newToken, hashToken, randomPassword };
