// KIỂU SAI có chủ đích – để thử app có nhắc / không đếm khi bé làm sai. Mỗi kiểu: sua(P) sửa dáng mẫu, hoặc mau = dùng mẫu khác
// (nhip: giây / lần của mẫu khác đó, khi khác nhịp động tác – để so_lan đếm đúng).
// Đối chiếu bộ nhận của siroby-app (vui/2a-dong-tac-5.js, vui/22-tu-the.js).
export const KIEU_SAI = {
  xoayCo: {
    // nghiêng cả vai theo đầu (vai lệch > 9°) → app nên nhắc XC-VAI
    nghieng_ca_vai: { mo: 'nghiêng cả vai theo đầu', sua: P => { P.than.nghieng += (P.dau.nghieng || 0) * 0.6; return P; } },
  },
  xoayLung: {
    // xoay cả hông thay vì chỉ xoay ngực → app nên nhắc XOAY-HONG
    xoay_ca_hong: { mo: 'xoay cả hông', sua: P => { P.hong.xoay += P.than.xoay * 0.8; P.than.xoay *= 0.35; return P; } },
  },
  xoayTay: {
    // vòng tay NHỎ dang ngang (mẫu xoay vai) thay vì vòng tay to → app không nên đếm (kiem-thu/xoay-vong-tay-mau.mjs)
    vong_nho: { mo: 'vòng tay nhỏ dang ngang', mau: 'vongTay' },
  },
  // ĐẬP BÓNG MỘT TAY (SIA-385, động tác bot tự dựng – cong-cu/dung-tu-dung.mjs) – bóng rổ vui/a4-bong-ro.js xlDan / ketDan
  dapBong: {
    // gối thẳng (hông không hạ) → mỗi lần đập thiếu CH.goi → "GỐI HƠI CHÙNG", hết lượt lỗi TRUOT-CAO
    dung_thang: { mo: 'đứng thẳng, gối thẳng', mau: 'dapBongThang' },
    // tay vung lên quá vai giữa hai lần đập → "ĐẬP NGANG HÔNG", lỗi DB-CAO
    dap_cao: { mo: 'vung tay quá vai rồi đập', mau: 'dapBongCao', nhip: 0.62 },
    // SIA-374: ngồi xổm cúi, đập sát cổ chân – tay thấp hơn vạch sân (bản trước cef01d98 vẽ bóng đổ bán kính âm → IndexSizeError)
    cui_sat_chan: { mo: 'ngồi xổm cúi, đập sát cổ chân', mau: 'dapBongXom', nhip: 0.5 },
  },
};

// HIỆU CHỈNH THEO CƠ THỂ BÉ TRAI – mẫu MAU3D dựng cho tỉ lệ robot Siroby / người giả của app; bé trai thật có đầu hẹp hơn so với vai…
// Mỗi mục: lý do + số đo (cong-cu/soi/khop-app.ts). Áp TRƯỚC biên độ / kiểu sai.
export const HIEU_CHINH = {
  // XOAY CỔ (10/12/2026): nghiêng đầu ĐÚNG mẫu Siroby của app (28°, trong tầm người thật – GIOI_HAN_CO ở ap-dang.js) + vai nghiêng theo nhẹ (~4°,
  // dưới ngưỡng lỗi XC-VAI 9°) như người thật. Trước đây phóng đại ×2,2 (~62°, đo trên sân khấu 65° – gần chạm vai, vượt tầm cổ người ~45°) vì app cũ
  // đo "tai lệch ÷ bề ngang vai ≥ 0,15" mà đầu bé trai hẹp so với vai; từ SIA-099 app đo GÓC đường nối hai tai (TTN5.co 12° mọi mức) nên không cần nữa.
  xoayCo: P => { P.than.nghieng += (P.dau.nghieng || 0) * 0.15; return P; },
  // app nhắc "NGHIÊNG THÊM" ở mọi lần với mẫu gốc (lần chạy ht2) → thân nghiêng sâu hơn
  // ×1,3 thì app bắt lỗi NL-XOAY "NGỰC NHÌN THẲNG" từ lần thứ 3 (lần chạy ht3) → ×1,15
  nghiengLuon: P => { P.than.nghieng *= 1.15; return P; },
  // (thử 21/11: chếch tay ra ngoài ở nửa trước để bớt "DUỖI THẲNG TAY" → app mất vòng, 0/3 "NÂNG KHUỶU LÊN" – bỏ; giữ mẫu gốc: được đếm, báo TAY-CO)
};
