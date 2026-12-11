// KIỂU SAI có chủ đích – để thử app có nhắc / không đếm khi bé làm sai. Mỗi kiểu: sua(P) sửa dáng mẫu, hoặc mau = dùng mẫu khác.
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
  // CO VÒM BÀN CHÂN (SIA-273, 11/12/2026). Mẫu app (vui/2f-dong-tac-9.js, đặt phẳng: gat 0, z 0.25, xoay 8 → giữ: gat 24, z 0.18) trên bé trai thành
  // KIỄNG GÓT khi ngồi: bàn chân cứng gập 24° quanh cổ chân, ngón giữ trên sàn → cổ chân lên 3,6 cm, cả người nhấc khỏi ghế; mắt app gần như không thấy:
  // mũi – cổ chân chỉ 0,019 – 0,032 thân (ngồi im 0,010 – 0,016) < dongNguong 0,05 → làm đúng mẫu 0 mọi lượt (SIA-177).
  // Người thật co vòm: gót + ngón trên sàn, vòm nâng, bàn chân ngắn lại – camera thấy mũi chân lệch so với cổ chân. Đo cùng cách app (cong-cu/soi/co-vom.ts,
  // dev c62ede39): người SIA-110 b8 (đúng, máy thấp) tổng dọc + ngang 0,058 / 0,087 / 0,127 (thấp / giữa / cao) · b9 ngồi im phần lớn ≤ 0,046.
  // Bàn chân bé trai là một khối cứng (không cong vòm được) → bot làm co vòm bằng cái camera thấy: gót và ngón đặt phẳng (gat 0, không kiễng, không nhấc
  // người), cổ chân + gối đứng yên (z, xoay giữ như dáng đặt phẳng), chỉ MŨI CHÂN lệch vào trong 12° quanh cổ chân (xoayBan) theo đúng nhịp mẫu
  // (kéo vào – giữ ba giây – thả). Đo: tổng 0,085 / 0,092 / 0,095 · cổ chân – hông 0,03 · ngồi im 0,010 – 0,015.
  // Đã thử: xoay cả chân (xoay −12°, gối xoay theo) tổng 0,086 nhưng cổ chân – hông 0,11 (gần ngưỡng chặn dongCoChan 0,15), −20° thì 0,23 → app chặn
  // · xoayBan −18° tổng 0,126 (to hơn người). App đổi mẫu co vòm (trích lại) → đo lại bằng cong-cu/soi/co-vom.ts.
  coVom: P => coVom(P, globalThis.__CO_VOM || CO_VOM),
};

// tham số co vòm (globalThis.__CO_VOM: chỉ cong-cu/soi/co-vom.ts --hc đặt, để dò lại khi app đổi mẫu)
const CO_VOM = { xoayBan: -12 };
const MAU_CO_VOM = { gat: 24, z0: 0.25, xoay: 8 };   // mẫu app: gat lúc giữ · z và xoay lúc đặt phẳng
function coVom(P, k){
  for (const c of P.chan){
    const u = Math.max(0, Math.min(1, (c.gat || 0) / MAU_CO_VOM.gat));   // tiến độ theo mẫu: 0 = đặt phẳng, 1 = đang giữ (đúng nhịp kéo – giữ – thả)
    c.gat = 0; c.z = MAU_CO_VOM.z0; c.xoay = MAU_CO_VOM.xoay;
    c.xoayBan = MAU_CO_VOM.xoay + k.xoayBan * u;
  }
  return P;
}
