const fs = require("fs");
const path = require("path");
const { embed } = require("./ollama");
const { getConfig } = require("./config");
const { productText } = require("./products");

function normalize(text) {
  return String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/[^a-z0-9\s.,]/g, " ").replace(/\s+/g, " ").trim();
}

const STOP = new Set("toi minh ban cho xin hoi co khong la va voi cua nay do nao gi bao nhieu gia tien san pham mon an mot nhung cac muon can duoc thi con hang lam qua tang duoi tren tu den toi da it nhat trong khoang nghin ngan trieu k vnd dong hop goi tui chai cai kg g ml loai hay ve thong tin dung ngay sao the nao nhi shop cua hang dang khach chua hien tai nao bn ko ra quan xuat xu thanh phan gay di ung cach hom ma giam chac chan chu ro".split(" "));
function words(text) {
  return [...new Set(normalize(text).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w) && !/^\d+(?:k|tr|g|kg|ml|l|vnd|d)?$/.test(w)))];
}

function parseConstraints(question) {
  const text = normalize(question);
  const money = "([0-9]+(?:[.,][0-9]+)*)\\s*(trieu|nghin|ngan|tr|k|vnd|dong)?";
  const toMoney = (m) => {
    let n = m[1];
    if (/^\d{1,3}([.,]\d{3})+$/.test(n)) n = n.replace(/[.,]/g, "");
    else n = n.replace(",", ".");
    return Number(n) * (/^(trieu|tr)$/.test(m[2]) ? 1e6 : /^(k|nghin|ngan)$/.test(m[2]) ? 1e3 : 1);
  };
  const upper = [...text.matchAll(new RegExp("(?:duoi|khong qua|toi da|den)\\s+" + money, "g"))].at(-1);
  const lower = [...text.matchAll(new RegExp("(?:tren|it nhat|tu)\\s+" + money, "g"))].at(-1);
  // In "từ 50 đến 100 nghìn", the final unit also applies to the lower bound.
  if (lower && !lower[2] && upper?.[2] && /tu\s+[\d.,]+\s+den\s+[\d.,]+\s*(nghin|ngan|trieu|k|tr)/.test(text)) lower[2] = upper[2];
  return {
    maxPrice: upper ? toMoney(upper) : null,
    minPrice: lower ? toMoney(lower) : null,
    strictMax: upper ? upper[0].startsWith("duoi") : false,
    strictMin: lower ? lower[0].startsWith("tren") : false,
    gift: /\b(co hop qua|hop lam qua|dong hop qua)\b/.test(text),
    inStock: /\b(con hang|dang co hang)\b/.test(text),
  };
}

function allowed(r, c, named) {
  return (c.maxPrice === null || (c.strictMax ? r.Gia < c.maxPrice : r.Gia <= c.maxPrice)) &&
    (c.minPrice === null || (c.strictMin ? r.Gia > c.minPrice : r.Gia >= c.minPrice)) &&
    (!c.gift || !!r.HopLamQua) && (!c.inStock || named || r.TonKho > 0);
}

function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length ||
    [...a, ...b].some(n => !Number.isFinite(n))) throw new Error("Vector embedding không hợp lệ hoặc khác số chiều; cần tạo lại index.");
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function createRetriever(db, options = {}) {
  const config = options.config || getConfig();
  const embedFn = options.embed || embed;
  const indexPath = options.indexPath || path.join(__dirname, "index.json");
  // Re-read the small index for experiments; never retain stale product facts in memory.
  function loadIndex(rows) {
    const data = JSON.parse(fs.readFileSync(indexPath, "utf8"));
    const legacy = Array.isArray(data);
    const model = legacy ? "bge-m3" : data.embeddingModel;
    if (model !== config.embedModel) throw new Error(`Index dùng ${model}; cấu hình dùng ${config.embedModel}. Hãy chạy lại ingest.`);
    return (legacy ? data : data.items).map(item => {
      if (item.productId != null || item.source !== "Sản phẩm") return item;
      const row = rows.find(r => item.text.startsWith(r.TenMon + " (nhóm:"));
      if (!row) throw new Error("Không ánh xạ được sản phẩm trong index cũ; hãy chạy lại ingest.");
      return { ...item, productId: row.MaMon };
    });
  }
  return {
    async search(question, k = config.topK) {
      const started = performance.now();
      const rows = db.prepare("SELECT * FROM MonAn").all();
      const queryWords = words(question);
      const querySet = new Set(queryWords);
      const q = normalize(question);
      const constraints = parseConstraints(question);
      const categories = [...new Set(rows.map(r => r.NhomMon).filter(Boolean))]
        .filter(category => (` ${q} `).includes(` ${normalize(category)} `));
      const namedRows = rows.filter(r => {
        const name = words(r.TenMon.split("(")[0]);
        return name.length && name.every(w => querySet.has(w));
      });
      const namedIds = new Set(namedRows.map(r => r.MaMon));
      const named = namedRows.length > 0;
      const categoryAllowed = r => !categories.length || categories.includes(r.NhomMon);
      const allNameWords = rows.map(r => new Set(words(r.TenMon)));
      const idfs = new Map(queryWords.map(w => [w, Math.log(1 + rows.length / (1 + allNameWords.filter(set => set.has(w)).length))]));
      const scored = rows.filter(r => allowed(r, constraints, named) && categoryAllowed(r) && (!named || namedIds.has(r.MaMon))).map(r => {
        const nameWords = new Set(words(r.TenMon));
        const categoryWords = new Set(words(r.NhomMon || ""));
        const detailWords = new Set(words(`${r.MoTa || ""} ${r.BaoQuan || ""} ${r.XuatXu || ""} ${r.LuuYDiUng || ""}`));
        let score = 0;
        let matched = 0;
        for (const w of queryWords) {
          const idf = idfs.get(w);
          score += idf * (nameWords.has(w) ? 4 : categoryWords.has(w) ? 2 : detailWords.has(w) ? 0.35 : 0);
          if (nameWords.has(w) || categoryWords.has(w) || detailWords.has(w)) matched++;
        }
        const baseName = normalize(r.TenMon.split("(")[0]);
        if (q.includes(baseName)) score += 15;
        // Generic recommendations with explicit conditions can legitimately match many products.
        if (!queryWords.length && (constraints.maxPrice !== null || constraints.minPrice !== null || constraints.gift || constraints.inStock)) score += 1;
        if (!named && queryWords.length && matched / queryWords.length < config.minLexicalCoverage) score = 0;
        return { productId: r.MaMon, source: `Sản phẩm #${r.MaMon}`, text: productText(r), score, product: r };
      });
      let hits;
      if (config.retrievalMode === "lexical") {
        hits = scored.filter(h => h.score > 0).sort((a, b) => b.score - a.score || a.productId - b.productId).slice(0, k);
      } else {
        const items = loadIndex(rows);
        const query = config.embedModel.startsWith("qwen3-embedding")
          ? `Instruct: Retrieve Vietnamese specialty product information relevant to the customer's question.\nQuery: ${question}` : question;
        const [qv] = await embedFn([query]);
        const vectorHits = items.map(item => {
          const row = item.productId == null ? null : rows.find(r => r.MaMon === item.productId);
          if (item.productId != null && (!row || !allowed(row, constraints, named) || !categoryAllowed(row))) return null;
          const score = cosine(qv, item.vec);
          return { productId: row?.MaMon ?? null, source: row ? `Sản phẩm #${row.MaMon}` : item.source,
            text: row ? productText(row) : item.text, score, product: row };
        }).filter(h => h && h.score >= config.minSimilarity).sort((a, b) => b.score - a.score);
        if (config.retrievalMode === "vector") hits = vectorHits.slice(0, k);
        else {
          const merged = new Map();
          for (const list of [scored.filter(h => h.score > 0).sort((a, b) => b.score - a.score), vectorHits]) {
            list.forEach((hit, rank) => {
              const key = hit.productId == null ? `${hit.source}:${hit.text}` : hit.productId;
              const previous = merged.get(key);
              merged.set(key, { ...hit, score: (previous?.score || 0) + 1 / (60 + rank + 1) });
            });
          }
          hits = [...merged.values()].sort((a, b) => b.score - a.score).slice(0, k);
        }
      }
      return { hits, constraints, mode: config.retrievalMode, latencyMs: Math.round(performance.now() - started) };
    },
  };
}

module.exports = { createRetriever, normalize, parseConstraints, cosine };
