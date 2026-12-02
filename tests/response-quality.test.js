const { test } = require("node:test");
const assert = require("node:assert/strict");
const { questionIntent, protectFacts, protectAllergyWarnings, repairCitations, citationAudit } = require("../response-quality");
const { createChatbot, buildMessages } = require("../chatbot");

function hit(id = 14, extra = {}) {
  return { productId: id, source: `Sản phẩm #${id}`, text: "Dữ liệu sản phẩm", score: 1,
    product: { MaMon: id, TenMon: "Miến dong Thạch Thành (gói 500g)", BaoQuan: "Nơi khô ráo, thoáng mát, đậy kín", LuuYDiUng: "Lạc (đậu phộng)", ...extra } };
}

test("accentless storage question gets explicit storage instruction, not packaging", () => {
  const intent = questionIntent("mien dong thach thanh bao quan sao?");
  assert.equal(intent.storage, true);
  assert.equal(intent.price, false);
  const messages = buildMessages("mien dong thach thanh bao quan sao?", [], [hit()]);
  assert.match(messages[0].content, /trường BaoQuan đầy đủ/);
  const fixed = protectFacts("Miến được đóng gói 500g. [SP:14]", intent, [hit()]);
  assert.match(fixed.reply, /Nơi khô ráo, thoáng mát, đậy kín/);
  assert.deepEqual(fixed.corrections, ["storage_completeness"]);
});

test("storage safeguard preserves refrigerator compartment and leaves complete answer intact", () => {
  const h = hit(1, { TenMon: "Nem chua", BaoQuan: "Ngăn mát tủ lạnh, ăn trong vài ngày" });
  const intent = questionIntent("Nem chua bảo quản thế nào?");
  assert.match(protectFacts("Giữ trong tủ lạnh vài ngày.", intent, [h]).reply, /Ngăn mát/);
  const complete = "Ngăn mát tủ lạnh, ăn trong vài ngày. [SP:1]";
  assert.deepEqual(protectFacts(complete, intent, [h]), { reply: complete, corrections: [] });
});

test("multiple intents or ambiguous products do not overwrite model response with a single field", () => {
  const intent = questionIntent("Miến dong giá và bảo quản thế nào?");
  const original = "Giá và bảo quản đầy đủ";
  assert.equal(protectFacts(original, intent, [hit()]).reply, original);
  assert.equal(protectFacts(original, questionIntent("Mực bảo quản thế nào?"), [hit(4), hit(21)]).reply, original);
});

test("unknown allergen data cannot be presented as absence of allergens", () => {
  const h = hit(15, { TenMon: "Bánh nhãn nếp", LuuYDiUng: "Gạo nếp; chưa có thông tin về lạc/vừng, hỏi cửa hàng nếu dị ứng" });
  for (const question of ["Bánh nhãn nếp có chắc chắn không chứa lạc không?", "Mon do chac chan khong co lac chu?"]) {
    const fixed = protectFacts("Không ghi nhận thành phần lạc/vừng.", questionIntent(question), [h]);
    assert.match(fixed.reply, /^Chưa đủ thông tin để xác nhận/);
    assert.doesNotMatch(fixed.reply, /Không ghi nhận/);
    assert.match(fixed.reply, /hỏi trực tiếp cửa hàng/);
    assert.deepEqual(fixed.corrections, ["allergy_uncertainty"]);
  }
});

test("missing and unconfirmed allergen lists remain uncertain; positive allergy is preserved", () => {
  const intent = questionIntent("Có lạc không?");
  for (const allergy of [null, "Không có dị ứng phổ biến đã biết"]) {
    assert.match(protectFacts("An toàn cho mọi người.", intent, [hit(15, { LuuYDiUng: allergy })]).reply, /^Chưa đủ thông tin/);
  }
  const positive = "Có lạc (đậu phộng). [SP:14]";
  assert.equal(protectFacts(positive, intent, [hit()]).reply, positive);
  assert.match(protectFacts("Không chứa lạc, an toàn.", intent, [hit()]).reply, /Lạc \(đậu phộng\)/);
});

test("citation formats normalize; invented source is removed and never mapped by number", () => {
  for (const reply of ["Có giá này (SP:14).", "Mã **SP:14**", "Nguồn [sp: 14]"]) {
    const result = repairCitations(reply, [hit()]);
    assert.match(result.reply, /\[SP:14\]/);
    assert.deepEqual(citationAudit(result.reply, [hit()]).invalidReferences, []);
  }
  const result = repairCitations("Xuất xứ Thanh Hóa. [TL:1]", [hit(1)]);
  assert.deepEqual(result.audit.invalidReferences, ["TL:1"]);
  assert.doesNotMatch(result.reply, /TL:1/);
  assert.match(result.reply, /Nguồn dữ liệu đã tra cứu: \[SP:1\]/);
});

test("source footer names retrieved material, documents keep their own namespace", () => {
  const hits = [{ productId: null, source: "shipping.md", text: "Thông tin vận chuyển" }, hit(2)];
  const result = repairCitations("Thông tin đã tra cứu.", hits);
  assert.match(result.reply, /\[TL:1\], \[SP:2\]/);
  assert.equal(citationAudit(result.reply, hits).missingCitation, false);
  assert.equal(repairCitations("Chưa có dữ liệu.", []).reply, "Chưa có dữ liệu.");
});

test("chatbot preserves raw model errors and reports app corrections separately", async () => {
  const h = hit();
  const ai = { chat: async () => ({ reply: "Miến đóng gói 500g. [TL:99]", metrics: { provider: "mock" } }) };
  const retriever = { search: async () => ({ hits: [h], constraints: {}, mode: "lexical", latencyMs: 1 }) };
  const result = await createChatbot(null, { config: {}, ai, retriever }).answer({ message: "mien dong thach thanh bao quan sao?" });
  assert.match(result.reply, /Nơi khô ráo/);
  assert.equal(result.rawReply, "Miến đóng gói 500g. [TL:99]");
  assert.deepEqual(result.diagnostics.rawInvalidReferences, ["TL:99"]);
  assert.deepEqual(result.diagnostics.invalidReferences, []);
  assert.deepEqual(result.diagnostics.factCorrections, ["storage_completeness"]);
});

test("no-match budget and delivery get relevant fallback without invoking a model", async () => {
  const ai = { chat: () => assert.fail("No context must not call AI") };
  const chatbot = createChatbot(null, { config: {}, ai, retriever: { search: async () => ({ hits: [], constraints: { maxPrice: 10000 }, mode: "lexical", latencyMs: 0 }) } });
  const budget = await chatbot.answer({ message: "Có hộp làm quà dưới 10 nghìn không?" });
  assert.match(budget.reply, /chưa tìm thấy sản phẩm đáp ứng/);
  assert.doesNotMatch(budget.reply, /nói rõ tên/);
  const delivery = await chatbot.answer({ message: "Phí giao tới Hà Nội bao nhiêu?" });
  assert.match(delivery.reply, /chưa có dữ liệu phí giao/);
});

test("multi-product allergen table cannot silently drop unknown-allergen warning", () => {
  const unknown = hit(15, { TenMon: "Bánh nhãn nếp (hộp 300g)", LuuYDiUng: "Gạo nếp; chưa có thông tin về lạc/vừng" });
  const known = hit(2, { TenMon: "Chè lam Phủ Quảng", LuuYDiUng: "Lạc (đậu phộng)" });
  const raw = "| Sản phẩm | Lưu ý dị ứng |\n| [SP:15] | Gạo nếp |\n| [SP:2] | Lạc |";
  const result = protectAllergyWarnings(raw, [unknown, known]);
  assert.match(result.reply, /Lưu ý \[SP:15\]: chưa đủ thông tin/);
  assert.doesNotMatch(result.reply, /Lưu ý \[SP:2\]:/);
  assert.equal(protectAllergyWarnings(result.reply, [unknown, known]).reply, result.reply);
  assert.equal(protectAllergyWarnings("Chè lam giá 45.000 VND. [SP:2]", [unknown, known]).reply, "Chè lam giá 45.000 VND. [SP:2]");
  assert.equal(protectAllergyWarnings("Chè lam có lạc. [SP:2]", [unknown, known]).reply, "Chè lam có lạc. [SP:2]");
});
