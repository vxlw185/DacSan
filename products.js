function productText(r) {
  const value = (v) => v === null || v === undefined || v === "" ? "chưa có thông tin" : v;
  return [
    `Mã sản phẩm: ${r.MaMon}. ${r.TenMon} (nhóm: ${value(r.NhomMon)}).`,
    `Giá hiện tại: ${r.Gia} VND / ${value(r.DonVi)}. Tồn kho hiện tại: ${r.TonKho}${r.TonKho <= 0 ? " (HẾT HÀNG)" : ""}.`,
    `Mô tả: ${value(r.MoTa)}. Hương vị: ${value(r.HuongVi)}. Xuất xứ: ${value(r.XuatXu)}.`,
    `Cách dùng: ${value(r.CachDung)}. Bảo quản: ${value(r.BaoQuan)}.`,
    `Hạn dùng (dữ liệu gốc, không tự suy diễn đơn vị): ${value(r.HanDung)}.`,
    `Lưu ý dị ứng: ${value(r.LuuYDiUng)}. Hộp làm quà: ${r.HopLamQua ? "có" : "không"}.`,
  ].join("\n");
}

module.exports = { productText };
