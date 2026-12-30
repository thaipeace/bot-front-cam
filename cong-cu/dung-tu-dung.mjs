// DỰNG ĐỘNG TÁC TỰ DỰNG – động tác app KHÔNG có mẫu 3D (MAU3D) nên cong-cu/lay-mau3d.ts không trích được, phải dựng trong bot theo hình mẫu 2D
// + luật đếm của app. Ghi src/dong-tac/mau/tu-dung.json (cùng định dạng tệp mẫu trích, thêm "tuDung": true – lay-mau3d.ts KHÔNG xoá / ghi đè tệp này).
// Sửa tham số ở đây rồi chạy lại:   node cong-cu/dung-tu-dung.mjs        (in số đo dáng – đo trong app: npx tsx cong-cu/soi/dap-bong.ts)
//
// SIA-385 – ĐẬP BÓNG MỘT TAY (lượt DẪN BÓNG của Ngôi sao bóng rổ, siroby-app vui/a4-bong-ro.js – nguồn đối chiếu: dev 2ae2c322):
//  - Hình mẫu Siro vẽ tay (veMauDan): gối hơi chùng (cả người hạ 0,14 thân, bàn chân giữ chỗ), MỘT tay đập lên xuống quanh ngang hông,
//    2,3 nhịp / giây – tay đi XUỐNG trong 35 % nhịp (0,15 giây), lên trong 65 %; tay kia thả cạnh hông.
//  - Luật đếm (dapDo): một lần đập = cổ tay đi xuống nhanh v > 3 rộng vai / giây (so với vai) lúc tay đã thấp hơn vai rel > 0,4 thân
//    (0 = vai, 1 ≈ hông), cách lần trước ≥ 0,24 giây; tay nào cũng được. Kỹ thuật (xlDan / ketDan): hông hạ qH ≥ CH.goi 0,035 / 0,045 / 0,055 thân
//    (sai → GỐI HƠI CHÙNG, lỗi TRUOT-CAO) · tay không lên quá vai giữa hai lần đập: điểm cao nhất rel > −0,05 (sai → ĐẬP NGANG HÔNG, lỗi DB-CAO).
//  - Mốc hông TT.hy0 / mốc vai DT.baseY tự bám theo khi vai hạ < 0,1 thân (vui/22 + vui/20) → gối chùng quá ít (vai hạ < 0,1) thì mốc trôi theo
//    và qH về 0 sau vài giây. Dáng đúng mẫu giữ vai hạ ≥ 0,13 thân cả ở biên độ 75 % (thân đổ tới 14°).
//  - Tay đập = tay[1] (bên PHẢI màn – như hình mẫu, app soi gương nên là tay phải của bé).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { quay, khop } from '../src/dong-tac/mau.js';

const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RA = path.join(GOC, 'src/dong-tac/mau/tu-dung.json');
const mau0 = JSON.parse(fs.readFileSync(path.join(GOC, 'src/dong-tac/mau/chan.json'), 'utf8'));   // MAU_DUNG / MG / MAU_KT như mọi tệp trích
const { MAU_DUNG, MG, MAU_KT: KT } = mau0;

const sao = o => JSON.parse(JSON.stringify(o));
const tron = (x, n = 4) => Math.round(x * 10 ** n) / 10 ** n;
const tg = M => [0, 1, 2].map(j => [M[j], M[3 + j], M[6 + j]]);   // chuyển vị ma trận 3×3 (hàng) = nghịch đảo của ma trận quay
const apM = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const nhanM = (A, B) => { const R = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return R; };

/** dáng thân: hạ hông (đơn vị mẫu, âm = xuống), lùi hông, đổ hông / thân (độ), cúi đầu (âm = ngẩng), chân dạng + mũi chân xoay ra */
function than({ ha = 0, lui = 0, doHong = 0, doThan = 0, ngang = 0, chan = 0.27, xoayChan = 8 }){
  const P = sao(MAU_DUNG);
  Object.assign(P.hong, { y: ha, z: -lui, gap: doHong });
  Object.assign(P.than, { gap: doThan });
  Object.assign(P.dau, { gat: ngang });
  P.chan = [-1, 1].map(s => ({ x: s * chan, z: 0.04, nhac: 0, xoay: xoayChan, gat: 0 }));
  return P;
}
/** đặt tay i (0 = trái màn, 1 = phải màn) tới điểm `dich` trong KHÔNG GIAN MẪU (x phải màn, y lên – sàn ≈ −0,16, cổ chân 0, hông đứng 2,03, z về phía camera);
 *  `k` = hướng khuỷu (khung thân). Đổi sang toạ độ tay của MAU3D: dich = MT·[s·MG.vaiX + c0 − s·KT.vaiX, c1, c2] + gốc hông (mau.js khop) */
function datTay(P, i, dich, k){
  const s = i ? 1 : -1, MT = nhanM(quay(P.hong.gap, P.hong.xoay, P.hong.nghieng), quay(P.than.gap, P.than.xoay, P.than.nghieng));
  const goc = [P.hong.x * MG.sx, MG.dung + P.hong.y * MG.sl, P.hong.z * MG.sl];
  const MTt = tg(MT).flat(), v = apM(MTt, [dich[0] - goc[0], dich[1] - goc[1], dich[2] - goc[2]]);
  P.tay[i] = { c: [tron(v[0] - s * MG.vaiX + s * KT.vaiX), tron(v[1]), tron(v[2])], k };
  return P;
}
/** dáng đập bóng: thân + tay đập ở độ cao y (không gian mẫu) + tay kia thả cạnh hông */
function dang(T, tay, tayKia){ const P = than(T); datTay(P, 1, tay, [0.8, -0.2, -1]); datTay(P, 0, tayKia, [-0.6, 0, -1]); return P; }
const hongY = T => MG.dung + (T.ha || 0) * MG.sl;

// ---------- tham số ----------
const NHIP = 1 / 2.3, XUONG = 0.35;   // 2,3 nhịp / giây · phần nhịp tay đi xuống (hình mẫu veMauDan)
// gối hơi chùng (hình mẫu hạ 0,14 thân): hông hạ 0,16 đơn vị (≈ 0,15 – 0,16 thân bé trai), lùi nhẹ, thân đổ tới 14° như người dẫn bóng
const CHUNG = { ha: -0.16, lui: 0.05, doHong: 8, doThan: 6, ngang: -6, chan: 0.34, xoayChan: 12 };
const THANG = { ha: 0, lui: 0, doHong: 0, doThan: 0, ngang: 0, chan: 0.27, xoayChan: 8 };          // kiểu sai: đứng thẳng, gối thẳng – chân như dáng đứng nghỉ (chân rộng hơn làm hông hạ ~0,03 thân, sát ngưỡng gối Dễ 0,035)
// ngồi xổm cúi đập sát cổ chân (SIA-374 lần ghi 2 của người): như GIỮ NGỒI XỔM SÂU của app (hông −1,18, thân đổ 40°), đổ thêm để tay tới cổ chân
const XOM = { ha: -1.05, lui: 0.26, doHong: 24, doThan: 24, ngang: -30, chan: 0.4, xoayChan: 24 };
// tay đập (không gian mẫu): đỉnh ≈ 0,72 trên hông (rel ≈ 0,25 – ngang ngực dưới, dưới vai rõ), đáy ≈ 0,2 dưới hông (rel ≈ 1,2) – cả tay đẩy bóng.
// Biên độ lớn hơn hình mẫu vì hai lẽ (đo 30/12, cong-cu/soi/dap-bong.ts): (1) tay bé trai ngắn hơn tỉ lệ người giả của app (bot đặt theo HƯỚNG đoạn tay)
// nên cổ tay trên ảnh chỉ đi ~0,75 biên độ mẫu; (2) v của app là đạo hàm qua bộ lọc One Euro dCut 1,2 Hz (vui/00 OneEuro, vui/10 POSE.locN) – nhịp
// 2,3 lần / giây bị nén: biên độ mẫu 0,56 → v đỉnh đo được 3,1 – 3,4, sát ngưỡng 3 (75 % sẽ hụt). Biên độ 0,92 → cổ tay đi ~0,65 thân (~26 cm ở bé 1,4 m).
const tayDung = T => ({ dinh: [0.74, hongY(T) + 0.72, 0.42], day: [0.82, hongY(T) - 0.2, 0.52], kia: [-0.72, hongY(T) + 0.12, 0.26] });
// kiểu sai đập cao: tay vung lên quá vai (0,3 thân trên vai) rồi đập xuống tới ngang hông – nhịp chậm hơn (vung to)
const NHIP_CAO = 0.62;
// cúi sát cổ chân: tay đập trước – ngoài bàn chân phải, đáy ngang cổ chân (y ≈ 0,3 – app: tay thấp hơn vạch sân khi cách cổ chân < 0,4 thân), đỉnh ngang gối
const tayXom = T => ({ dinh: [0.82, 1.0, 0.76], day: [0.86, 0.28, 0.82], kia: [-0.62, hongY(T) + 0.35, 0.55] });

function vongDap(T, tay, nhip = NHIP, xuong = XUONG){
  const dinh = dang(T, tay.dinh, tay.kia), day = dang(T, tay.day, tay.kia);
  return [[0, dinh], [tron(nhip * xuong, 3), day], [tron(nhip, 3), sao(dinh)]];
}
function vongCao(T){
  const t = tayDung(T), vai = hongY(T) + Math.cos((T.doHong + T.doThan) * Math.PI / 180);
  const cao = dang(T, [0.62, vai + 0.3, 0.36], t.kia), day = dang(T, t.day, t.kia);
  return [[0, cao], [tron(NHIP_CAO * 0.32, 3), day], [NHIP_CAO, sao(cao)]];
}

const MAU = {
  dapBong: { ten: 'ĐẬP BÓNG MỘT TAY (gối hơi chùng, ngang hông)', k: vongDap(CHUNG, tayDung(CHUNG)) },
  // tay kia buông thõng (như dáng đứng nghỉ): đặt trước hông thì mắt app đọc hông thấp ~0,03 thân dù hông không hạ – sát ngưỡng gối Dễ
  dapBongThang: { ten: 'ĐẬP BÓNG – đứng thẳng, gối thẳng (kiểu sai)', k: vongDap(THANG, { ...tayDung(THANG), kia: [-0.74, hongY(THANG) - 0.28, 0.08] }) },
  dapBongCao: { ten: 'ĐẬP BÓNG – vung tay quá vai rồi đập (kiểu sai)', k: vongCao(CHUNG) },
  dapBongXom: { ten: 'ĐẬP BÓNG – ngồi xổm cúi, đập sát cổ chân (SIA-374)', k: vongDap(XOM, tayXom(XOM), 0.5, 0.4) },
};
const mau = Object.fromEntries(Object.entries(MAU).map(([id, m]) => [id, { ten: m.ten, ma: 'TU-DUNG', lap: 1, k: m.k, nhac: [], doDai: m.k[m.k.length - 1][0] }]));

const ra = {
  _doc: 'SINH bởi cong-cu/dung-tu-dung.mjs – ĐỪNG SỬA TAY. Động tác app không có mẫu 3D (chỉ hình 2D + luật đếm riêng của trò): bot tự dựng. '
    + 'tuDung: true → lay-mau3d.ts giữ nguyên tệp này. Khoá riêng của bot: tenKhac (tên khác app hiện cho cùng lượt – tu_dong nhận cả hai), '
    + 'luot (mã lượt của trò – __vui.trangThai().rieng.nv bắt đầu bằng "<luot>:" khi lượt đang chạy: tu_dong làm đúng lúc app ở lượt đó, hết lượt thì đứng chờ – tên lượt chỉ hiện ~1 giây đầu lượt, trò xen kẽ việc bot chưa làm như ném rổ), tro (trò dùng động tác).',
  tuDung: true, nguon: 'siroby-app vui/a4-bong-ro.js (dev 2ae2c322) – veMauDan + dapDo / xlDan', trich: new Date().toISOString().slice(0, 10),
  dongTac: {
    dapBong: { ten: 'DẪN BÓNG', tenKhac: ['ĐẬP BÓNG ĐỀU TAY'], mau: 'dapBong', kieu: 'lay', nhip: tron(NHIP, 3), moiLan: 1, bp: 'tay', san: false,
      tro: ['bong-ro'], luot: 'dan', nguonApp: 'vui/a4-bong-ro.js VIEC.dan (lượt DẪN BÓNG) – SIA-385' },
  },
  mau,
};
fs.writeFileSync(RA, JSON.stringify(ra, null, 1) + '\n');

// ---------- số đo trong không gian mẫu (thân = 1 đơn vị) – kiểm nhanh trước khi đo trong app ----------
const vaiY = J => (J.tay[0].vai[1] + J.tay[1].vai[1]) / 2;
console.log(`→ ${path.relative(process.cwd(), RA)}\n`);
console.log('mẫu            khung   hông hạ (thân)  vai hạ (thân)  tay đập rel (0 vai · 1 hông)  tay – cổ chân (thân)  cổ tay tới đích');
const vaiDung = vaiY(khop(MAU_DUNG, MG, KT));
for (const [id, m] of Object.entries(MAU)) for (const [t, P] of m.k.slice(0, 2)){
  const J = khop(P, MG, KT), co = J.tay[1].co, hy = J.hong[1];
  const dich = apM(nhanM(quay(P.hong.gap, P.hong.xoay, P.hong.nghieng), quay(P.than.gap, P.than.xoay, P.than.nghieng)), [MG.vaiX + P.tay[1].c[0] - KT.vaiX, P.tay[1].c[1], P.tay[1].c[2]]);
  const lech = Math.hypot(dich[0] + J.hong[0] - co[0], dich[1] + hy - co[1], dich[2] + J.hong[2] - co[2]);
  console.log(`${id.padEnd(14)} ${String(t).padStart(5)}s  ${(MG.dung - hy).toFixed(3).padStart(8)}        ${(vaiDung - vaiY(J)).toFixed(3).padStart(7)}        ${((vaiY(J) - co[1])).toFixed(2).padStart(6)}`
    + `                        ${(co[1] - Math.min(J.chan[0].co[1], J.chan[1].co[1])).toFixed(2).padStart(6)}                ${lech < 0.01 ? 'tới' : 'thiếu ' + lech.toFixed(2)}`);
}
