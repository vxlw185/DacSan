// Chạy: node server.js  (cùng thư mục với shop.db, ollama.js, rag.js)
require("dotenv").config({ quiet: true });
const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const { createChatbot } = require("./chatbot");
const { AIError } = require("./ai");

function createApp(options = {}) {
const db = options.db || new Database(path.join(__dirname, "shop.db"), { readonly: true });
const chatbot = options.chatbot || createChatbot(db);
const app = express();
app.locals.db = db;
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/products", (req, res) => {
  const rows = db.prepare("SELECT * FROM MonAn").all();
  res.json(rows.map((r) => ({
    id: r.MaMon, name: r.TenMon, category: r.NhomMon,
    price: r.Gia, unit: r.DonVi, image: r.HinhAnh,
    // các trường dùng cho trang chi tiết, nhãn "Quà biếu" và "Hết hàng"
    stock: r.TonKho, gift: !!r.HopLamQua, desc: r.MoTa, flavor: r.HuongVi,
    origin: r.XuatXu, usage: r.CachDung, storage: r.BaoQuan,
    shelfLife: r.HanDung, allergy: r.LuuYDiUng,
  })));
});

// Nhận đơn hàng: tính lại tiền theo giá trong shop.db (không tin giá từ trình duyệt), ghi vào orders.json
const ORDERS_FILE = path.join(__dirname, "orders.json");
app.post("/api/orders", (req, res) => {
  try {
    const c = req.body.customer || {};
    const name = String(c.name || "").trim().slice(0, 100);
    const phone = String(c.phone || "").trim().slice(0, 20);
    const address = String(c.address || "").trim().slice(0, 300);
    const note = String(c.note || "").trim().slice(0, 300);
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!name || !phone || !address) return res.status(400).json({ error: "Thiếu thông tin người nhận" });
    if (!items.length) return res.status(400).json({ error: "Giỏ hàng trống" });

    const get = db.prepare("SELECT MaMon, TenMon, Gia, DonVi, TonKho FROM MonAn WHERE MaMon = ?");
    const lines = [];
    let total = 0;
    for (const it of items) {
      const qty = Math.floor(Number(it.qty));
      const p = get.get(Number(it.id));
      if (!p || !(qty > 0)) return res.status(400).json({ error: "Món trong giỏ không hợp lệ" });
      if (qty > p.TonKho) return res.status(400).json({ error: `${p.TenMon} chỉ còn ${p.TonKho} sản phẩm` });
      lines.push({ id: p.MaMon, name: p.TenMon, unit: p.DonVi, price: p.Gia, qty });
      total += p.Gia * qty;
    }

    const orders = fs.existsSync(ORDERS_FILE) ? JSON.parse(fs.readFileSync(ORDERS_FILE, "utf8")) : [];
    const orderId = (orders.length ? Math.max(...orders.map((o) => o.orderId)) : 1000) + 1;
    orders.push({ orderId, createdAt: new Date().toISOString(), status: "moi", customer: { name, phone, address, note }, items: lines, total });
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
    res.json({ orderId, total });
  } catch (e) {
    console.error(e.message);
    res.status(500).json({ error: "Lỗi máy chủ, hãy thử lại" });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const result = await chatbot.answer(req.body);
    res.json({ reply: result.reply, sources: result.sources });
  } catch (e) {
    const known = e instanceof AIError || e.status === 400;
    if (!known) console.error("Chat error:", e.code || e.name);
    if (e.retryAfter != null) res.set("Retry-After", String(e.retryAfter));
    res.status(known ? e.status : 503).json({ reply: null,
      error: known ? e.message : "Trợ lý chưa thể trả lời lúc này. Vui lòng thử lại sau.",
      code: known ? e.code || "INVALID_INPUT" : "CHAT_UNAVAILABLE" });
  }
});

return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createApp().listen(port, () => console.log(`Server chạy tại http://localhost:${port}`));
}
module.exports = { createApp };
