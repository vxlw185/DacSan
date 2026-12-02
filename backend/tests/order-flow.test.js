const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const Database = require("better-sqlite3");
const { backupDatabase } = require("../backup-db");

for (const provider of ["sqlite", "postgres"]) {
test(`Đặt hàng, phân quyền, tồn kho và dữ liệu sau restart (${provider})`, { timeout: 60000 }, async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dacsan-order-test-"));
  const dbFile = path.join(temp, "data", "shop.db");
  const imagesDir = path.join(temp, "uploads");
  const listener = net.createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  let child;
  let logs;
  async function start() {
    logs = "";
    const args = provider === "postgres" ? ["--require", path.join(__dirname, "pglite-preload.cjs"), "server.js"] : ["server.js"];
    child = spawn(process.execPath, args, {
      cwd: path.join(__dirname, ".."),
      env: {
        ...process.env, PORT: String(port), DB_FILE: dbFile, IMAGES_DIR: imagesDir,
        DB_PROVIDER: "sqlite", DATABASE_URL: "", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "",
        TEST_PG_DIRECTORY: path.join(temp, "postgres"),
        ADMIN_USER: "integration-admin", ADMIN_PASSWORD: "Integration-only-123",
        LLM_PROVIDER: "ollama", OLLAMA_HOST: "http://127.0.0.1:1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (data) => { logs += data; });
    child.stderr.on("data", (data) => { logs += data; });
    for (let i = 0; i < 300; i++) {
      if (child.exitCode !== null) throw new Error(`Server không khởi động: ${logs}`);
      try {
        if ((await fetch(origin + "/api/products")).ok) return;
      } catch { /* chờ server mở cổng */ }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("Server khởi động quá lâu: " + logs);
  }
  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const ended = once(child, "exit");
      child.kill();
      await ended;
    }
  }
  t.after(async () => {
    await stop();
    fs.rmSync(temp, { recursive: true, force: true });
  });
  async function api(route, { method = "GET", data, token, status = 200 } = {}) {
    const response = await fetch(origin + route, {
      method,
      headers: {
        ...(data === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const result = await response.json();
    assert.equal(response.status, status, `${method} ${route}: ${JSON.stringify(result)}`);
    return result;
  }
  const customer = { name: "Khách kiểm thử", phone: "0901234567", address: "Địa chỉ kiểm thử riêng" };
  let staff, account, dish, cancelled, completed, imageUrl;
  const stock = async (id) => (await api("/api/products")).find((p) => p.id === id).stock;
  const order = (items, token = account.token) => api("/api/orders", {
    method: "POST", token, data: { customer, items },
  });
  await start();

  await t.test("Đăng ký, đăng nhập và phân quyền quản trị", async () => {
    staff = await api("/api/auth/login", { method: "POST", data: {
      role: "nhanvien", username: "integration-admin", password: "Integration-only-123",
    } });
    account = await api("/api/auth/register", { method: "POST", data: { ...customer, password: "Customer-only-123" } });
    const loggedIn = await api("/api/auth/login", { method: "POST", data: {
      username: customer.phone, password: "Customer-only-123",
    } });
    assert.equal(loggedIn.user.id, account.user.id);
    await api("/api/admin/orders", { status: 401 });
    await api("/api/admin/orders", { token: account.token, status: 403 });
    const created = await api("/api/admin/dishes", { method: "POST", token: staff.token, data: {
      name: "Món kiểm thử riêng", group: "Kiểm thử", price: 25000, stock: 3, unit: "hộp",
    } });
    dish = created.id;
    assert.ok(dish);
  });

  await t.test("Giá lấy từ DB, trừ kho và hiện đơn ở khách lẫn quản trị", async () => {
    cancelled = await order([{ id: dish, qty: 2, price: 1 }]);
    assert.equal(cancelled.total, 50000);
    assert.equal(await stock(dish), 1);
    const mine = await api("/api/me/orders", { token: account.token });
    assert.ok(mine.some((o) => o.id === cancelled.orderId && o.total === 50000));
    const admin = await api(`/api/admin/orders/${cancelled.orderId}`, { token: staff.token });
    assert.equal(admin.status, "moi");
    assert.equal(admin.items[0].qty, 2);
    assert.equal(admin.items[0].price, 25000);
  });

  await t.test("Chặn vượt tồn, số lượng âm và hoàn tác toàn bộ đơn lỗi", async () => {
    const before = (await api("/api/admin/orders", { token: staff.token })).counts.all;
    await api("/api/orders", { method: "POST", token: account.token, status: 409, data: {
      customer, items: [{ id: dish, qty: 2 }],
    } });
    await api("/api/orders", { method: "POST", token: account.token, status: 400, data: {
      customer, items: [{ id: dish, qty: -1 }],
    } });
    await api("/api/orders", { method: "POST", token: account.token, status: 400, data: {
      customer, items: [{ id: dish, qty: 1 }, { id: 999999, qty: 1 }],
    } });
    assert.equal(await stock(dish), 1);
    assert.equal((await api("/api/admin/orders", { token: staff.token })).counts.all, before);
  });

  await t.test("Hủy đơn hoàn kho đúng một lần", async () => {
    const route = `/api/admin/orders/${cancelled.orderId}/status`;
    const data = { status: "da_huy", note: "Đơn kiểm thử" };
    await api(route, { method: "PATCH", token: staff.token, data });
    assert.equal(await stock(dish), 3);
    await api(route, { method: "PATCH", token: staff.token, data, status: 409 });
    assert.equal(await stock(dish), 3);
  });

  await t.test("Xử lý đơn theo đúng thứ tự và lưu lịch sử", async () => {
    completed = await order([{ id: dish, qty: 1 }]);
    const route = `/api/admin/orders/${completed.orderId}/status`;
    await api(route, { method: "PATCH", token: staff.token, data: { status: "hoan_tat" }, status: 409 });
    for (const status of ["dang_chuan_bi", "dang_giao", "hoan_tat"]) {
      await api(route, { method: "PATCH", token: staff.token, data: { status } });
    }
    const result = await api(`/api/admin/orders/${completed.orderId}`, { token: staff.token });
    assert.deepEqual(result.history.map((h) => h.to), ["moi", "dang_chuan_bi", "dang_giao", "hoan_tat"]);
    assert.equal(await stock(dish), 2);
  });

  await t.test("Hai yêu cầu mua cùng lúc không làm tồn kho âm", async () => {
    const results = await Promise.all([1, 2].map(() => fetch(origin + "/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${account.token}` },
      body: JSON.stringify({ customer, items: [{ id: dish, qty: 2 }] }),
    })));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    await Promise.all(results.map((r) => r.json()));
    assert.equal(await stock(dish), 0);
  });

  await t.test("Tổng quan, tìm khách, nhân viên, nhập kho và kiểm kê", async () => {
    const summary = await api("/api/admin/summary", { token: staff.token });
    assert.ok(Number.isFinite(summary.soMon));
    await api("/api/admin/orders?q=" + completed.orderId, { token: staff.token });
    await api("/api/admin/customers?q=" + customer.phone, { token: staff.token });
    await api("/api/admin/customers/" + account.user.id, { token: staff.token });
    await api("/api/admin/staff", { token: staff.token });
    await api("/api/admin/staff", { method: "POST", token: staff.token, data: {
      username: "TestStaff", name: "Nhân viên kiểm thử", role: "nhanvien", password: "Test-only-123",
    } });
    const employee = await api("/api/auth/login", { method: "POST", data: {
      role: "nhanvien", username: "teststaff", password: "Test-only-123",
    } });
    await api("/api/admin/staff", { token: employee.token, status: 403 });
    const another = await api("/api/admin/dishes", { method: "POST", token: staff.token, data: {
      name: "Món kiểm kê", group: "Kiểm thử", price: 10000, stock: 4,
    } });
    assert.equal((await api("/api/admin/inventory/receive", { method: "POST", token: employee.token, data: {
      id: another.id, qty: 2,
    } })).stock, 6);
    const audit = await api("/api/admin/inventory/audit", { method: "POST", token: staff.token, data: {
      items: [{ id: another.id, actual: 5 }],
    } });
    assert.equal(await stock(another.id), 5);
    await api("/api/admin/inventory", { token: staff.token });
    await api("/api/admin/inventory/log", { token: staff.token });
    await api("/api/admin/inventory/audits", { token: staff.token });
    await api("/api/admin/inventory/audits/" + audit.id, { token: staff.token });
    await api("/api/admin/dishes/" + another.id, { method: "PUT", token: staff.token, data: {
      name: "Món kiểm kê đã sửa", group: "Kiểm thử", price: 11000, stock: 5,
    } });
  });

  await t.test("Lịch sử chat lưu vào DB và khách khác không đọc được", async () => {
    const created = await api("/api/chat/conversations", { method: "POST", token: account.token, data: { title: "Chat kiểm thử" } });
    const id = created.conversation.id;
    const answer = await api("/api/chat", { method: "POST", token: account.token, data: {
      message: "Món kiểm thử riêng giá bao nhiêu?", conversationId: id,
    } });
    assert.ok(answer.reply);
    const state = await api("/api/chat/state?conversationId=" + id, { token: account.token });
    assert.equal(state.activeConversation.messages.length, 2);
    await api("/api/chat/conversations", { token: account.token });
    const other = await api("/api/auth/register", { method: "POST", data: {
      name: "Khách thứ hai", phone: "0907654321", password: "Customer-only-456",
    } });
    await api("/api/chat/conversations/" + id, { token: other.token, status: 404 });
    const metrics = await api("/api/admin/chatbot/metrics", { token: staff.token });
    assert.ok(metrics.sampleSize >= 1);
  });

  await t.test("Ảnh được ghi đúng thư mục cấu hình và truy cập qua /images", async () => {
    const data = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
    const uploaded = await api("/api/admin/upload-image", { method: "POST", token: staff.token, data: {
      dataUrl: "data:image/png;base64," + data.toString("base64"),
    } });
    imageUrl = uploaded.url;
    assert.deepEqual(fs.readFileSync(path.join(imagesDir, path.basename(imageUrl))), data);
    const served = await fetch(origin + imageUrl);
    assert.equal(served.status, 200);
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), data);
    const bundled = await fetch(origin + "/images/2acc79621d2c7dda.jpg");
    assert.equal(bundled.status, 200);
  });

  await t.test("Sao lưu SQLite khi server đang chạy", { skip: provider !== "sqlite" }, async () => {
    const backup = path.join(temp, "backups", "shop.db");
    await backupDatabase(dbFile, backup);
    const db = new Database(backup, { readonly: true, fileMustExist: true });
    try {
      assert.equal(db.pragma("integrity_check", { simple: true }), "ok");
      assert.equal(db.prepare("SELECT TonKho FROM MonAn WHERE MaMon = ?").get(dish).TonKho, 0);
      assert.equal(db.prepare("SELECT TrangThai FROM DonHang WHERE MaDon = ?").get(completed.orderId).TrangThai, "hoan_tat");
    } finally { db.close(); }
    await assert.rejects(backupDatabase(dbFile, backup), /đã tồn tại/);
    await assert.rejects(backupDatabase(dbFile, dbFile), /phải khác/);
  });

  await t.test("Restart giữ đơn, tồn kho, phiên đăng nhập và ảnh trên cùng thư mục dữ liệu", async () => {
    await stop();
    if (provider === "sqlite") {
      const db = new Database(dbFile, { readonly: true, fileMustExist: true });
      try { assert.equal(db.pragma("integrity_check", { simple: true }), "ok"); }
      finally { db.close(); }
    }
    await start();
    assert.equal(await stock(dish), 0);
    const mine = await api("/api/me/orders", { token: account.token });
    assert.ok(mine.some((o) => o.id === completed.orderId && o.status === "hoan_tat"));
    assert.ok(mine.some((o) => o.id === cancelled.orderId && o.status === "da_huy"));
    assert.equal((await fetch(origin + imageUrl)).status, 200);
  });
});
}
