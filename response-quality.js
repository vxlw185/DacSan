const { normalize } = require("./rag");

function questionIntent(message) {
  const text = normalize(message);
  return {
    storage: /\b(bao quan|cat giu|giu duoc bao lau)\b/.test(text),
    allergy: /\b(di ung|thanh phan|co lac|chua lac|co vung|chua vung|khong.*lac|khong.*vung|lac.*(?:khong|ko)|vung.*(?:khong|ko))\b/.test(text),
    delivery: /\b(phi giao|phi ship|phi van chuyen|tien ship|ship bao nhieu)\b/.test(text),
    discount: /\b(ma giam gia|khuyen mai|ma uu dai|voucher)\b/.test(text),
    price: /\b(gia|bn tien|bao nhieu tien)\b/.test(text) && !/\b(ma giam gia|giam gia)\b/.test(text),
    usage: /\b(cach dung|dung the nao|che bien)\b/.test(text),
    origin: /\b(xuat xu|nguon goc)\b/.test(text),
    stock: /\b(con hang|het hang|ton kho)\b/.test(text),
  };
}

function referenceFor(hit, index) {
  return hit.productId == null ? `TL:${index + 1}` : `SP:${hit.productId}`;
}

function intentInstruction(intent) {
  const instructions = [];
  if (intent.storage) instructions.push("Khách hỏi BẢO QUẢN, kể cả 'bao quan sao' không dấu. Trả lời trường BaoQuan đầy đủ, giữ ngăn mát/ngăn đông/đậy kín/sau mở. Quy cách đóng gói không thay thế câu trả lời bảo quản.");
  if (intent.allergy) instructions.push("Khách hỏi THÀNH PHẦN/DỊ ỨNG. 'Chưa có thông tin' khác với 'không chứa'. Khi thiếu xác nhận, mở đầu 'Chưa đủ thông tin để xác nhận sản phẩm không chứa chất gây dị ứng', không nói 'không ghi nhận thành phần'.");
  if (intent.delivery) instructions.push("Phí giao là câu hỏi thuộc phạm vi cửa hàng. Nếu nguồn chưa có phí, nói 'Cửa hàng chưa có dữ liệu phí giao cho địa chỉ này; cần liên hệ để xác nhận'. Không coi câu hỏi này là ngoài phạm vi.");
  if (intent.discount) instructions.push("Thiếu dữ liệu khuyến mãi thì nói chưa có thông tin xác nhận, không suy ra chắc chắn không có chương trình.");
  return instructions.join("\n");
}

// Narrow, auditable safeguards. Keep the raw model output for independent evaluation.
function protectFacts(reply, intent, hits) {
  if (hits.length !== 1 || !hits[0].product) return { reply, corrections: [] };
  const product = hits[0].product;
  const ref = `[${referenceFor(hits[0], 0)}]`;
  const only = name => intent[name] && Object.entries(intent).every(([key, value]) => key === name || !value);
  if (only("storage")) {
    const storage = product.BaoQuan?.trim();
    if (!storage) return { reply: `Cửa hàng chưa có thông tin bảo quản của ${product.TenMon}. Vui lòng liên hệ cửa hàng để xác nhận. ${ref}`, corrections: ["storage_missing"] };
    // Exact-field preservation prevents dropping qualifiers such as "ngăn mát".
    if (!normalize(reply).includes(normalize(storage))) {
      return { reply: `${product.TenMon} — bảo quản: ${storage}. ${ref}`, corrections: ["storage_completeness"] };
    }
  }
  if (only("allergy")) {
    const allergy = product.LuuYDiUng?.trim();
    const uncertain = !allergy || /\b(chua co|chua ro|chua du|khong co thong tin|khong co di ung pho bien da biet)\b/.test(normalize(allergy));
    if (uncertain) {
      const corrected = `Chưa đủ thông tin để xác nhận ${product.TenMon} không chứa chất gây dị ứng mà bạn đang hỏi. ` +
        `${allergy ? `Lưu ý hiện có: ${allergy}. ` : ""}Hãy hỏi trực tiếp cửa hàng để xác nhận trước khi lựa chọn. ${ref}`;
      return { reply: corrected, corrections: corrected === reply ? [] : ["allergy_uncertainty"] };
    }
    if (/\b(an toan|khong chua|khong co lac|khong co vung|khong gay di ung)\b/.test(normalize(reply))) {
      return { reply: `Lưu ý dị ứng của ${product.TenMon}: ${allergy}. Thông tin này chưa đủ để bảo đảm không có các chất gây dị ứng khác; hãy hỏi cửa hàng để xác nhận. ${ref}`, corrections: ["allergy_unsupported_assurance"] };
    }
  }
  return { reply, corrections: [] };
}

function citationAudit(reply, hits) {
  const valid = new Set(hits.map(referenceFor));
  const found = [...reply.matchAll(/\b(SP|TL)\s*:\s*(\d+)\b/gi)].map(m => `${m[1].toUpperCase()}:${m[2]}`);
  const invalidReferences = [...new Set(found.filter(ref => !valid.has(ref)))];
  const wellFormed = [...reply.matchAll(/\[(SP:\d+|TL:\d+)\]/g)].map(m => m[1]);
  return { invalidReferences, missingCitation: hits.length > 0 && !wellFormed.some(ref => valid.has(ref)) };
}

function protectAllergyWarnings(reply, hits) {
  if (!/\b(di ung|thanh phan)\b/.test(normalize(reply))) return { reply, corrections: [] };
  const warnings = [];
  const text = normalize(reply);
  for (const hit of hits) {
    const product = hit.product;
    if (!product) continue;
    const allergy = product.LuuYDiUng?.trim();
    const uncertain = !allergy || /\b(chua co|chua ro|chua du|khong co thong tin|khong co di ung pho bien da biet)\b/.test(normalize(allergy));
    const ref = `SP:${product.MaMon}`;
    const name = normalize(product.TenMon.split("(")[0]);
    const mentioned = new RegExp(`\\bSP\\s*:\\s*${product.MaMon}\\b`, "i").test(reply) || text.includes(name);
    if (uncertain && mentioned) {
      const warning = `Lưu ý [${ref}]: chưa đủ thông tin để xác nhận ${product.TenMon} không chứa chất gây dị ứng; hãy hỏi cửa hàng trước khi lựa chọn.`;
      if (!reply.includes(warning)) warnings.push(warning);
    }
  }
  return warnings.length ? { reply: `${reply.trim()}\n\n${warnings.join("\n")}`, corrections: ["allergy_context_warning"] } : { reply, corrections: [] };
}

function repairCitations(reply, hits) {
  const audit = citationAudit(reply, hits);
  const valid = new Set(hits.map(referenceFor));
  // Normalize [SP:1], (SP:1), **SP:1**, and bare SP:1; never map TL to SP by matching numbers.
  let repaired = reply.replace(/\[\s*((?:SP|TL)\s*:\s*\d+)\s*\]|\(\s*((?:SP|TL)\s*:\s*\d+)\s*\)|\b((?:SP|TL)\s*:\s*\d+)\b/gi,
    (_, bracket, parenthesis, bare) => {
      const ref = (bracket || parenthesis || bare).replace(/\s/g, "").toUpperCase();
      return valid.has(ref) ? `[${ref}]` : "";
    });
  const current = citationAudit(repaired, hits);
  if (current.missingCitation) {
    // A footer identifies retrieved material; it is not a claim-level factual verification.
    repaired = `${repaired.trim()}\n\nNguồn dữ liệu đã tra cứu: ${[...valid].map(ref => `[${ref}]`).join(", ")}.`;
  }
  return { reply: repaired.trim(), audit, changed: repaired.trim() !== reply.trim() };
}

function noContextReply(intent, constraints) {
  if (intent.delivery) return "Cửa hàng chưa có dữ liệu phí giao cho địa chỉ này. Bạn vui lòng liên hệ cửa hàng để xác nhận phí trước khi đặt hàng.";
  if (intent.discount) return "Mình chưa có thông tin xác nhận về chương trình hoặc mã giảm giá. Bạn vui lòng hỏi cửa hàng để kiểm tra.";
  if (constraints?.maxPrice != null || constraints?.minPrice != null || constraints?.gift) {
    return "Mình chưa tìm thấy sản phẩm đáp ứng các điều kiện bạn vừa nêu trong danh mục hiện tại. Bạn có thể điều chỉnh ngân sách hoặc yêu cầu về sản phẩm để mình tìm tiếp.";
  }
  return "Mình chưa tìm thấy thông tin phù hợp trong dữ liệu cửa hàng. Bạn có thể nói rõ tên đặc sản hoặc yêu cầu chọn quà để mình hỗ trợ không?";
}

module.exports = { questionIntent, intentInstruction, protectFacts, protectAllergyWarnings, citationAudit, repairCitations, noContextReply };
