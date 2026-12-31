// Dò SIA-385: đo đúng số app dùng để đếm một lần ĐẬP BÓNG (bóng rổ, vui/a4-bong-ro.js dapDo / xlDan) trên từng khung mắt, khi bé trai làm `dapBong`.
//   dapDo: một lần đập = tay (DT.tay[b]) đã thấp hơn vai rel = (h.y − DT.cy) / DT.T0 > 0,4 (0 = vai, 1 ≈ hông) VÀ cổ tay đi xuống nhanh so với vai
//          v = (L[15+b].nvy − vai.nvy) / DT.SW0 > 3 (rộng vai / giây), cách lần trước ≥ 0,24 giây; hết "đang xuống" khi v < 0,5 hoặc sau 0,4 giây.
//   xlDan: lần đập có GỐI CHÙNG khi qH (TT._.M.qH – hông hạ so với mốc đứng, theo thân) ≥ CH.goi 0,035 / 0,045 / 0,055; ĐẬP CAO khi điểm cao nhất
//          của tay từ lần trước rel ≤ −0,05 (quá vai). Vạch sân (SIA-374): bản trước cef01d98 lỗi vẽ khi tay cách cổ chân < 0,4 thân (tay thấp hơn sân).
// Cách đo: mở bóng rổ, chờ lượt DẪN BÓNG đầu tiên (phần làm quen, 3 lần), làm động tác tới khi hết lượt (hoặc --giay), ghi mọi khung mắt, tính lại
// dapDo y như app, in từng lần đập + biên an toàn, và kết quả của chính app (sự kiện trò, trạng thái lượt, lỗi trang).
//
//   npx tsx cong-cu/soi/dap-bong.ts --phuc-vu <siroby-app>/dist/_bot/app [--muc 0|1|2] [--hat 7] [--kieu-sai dung_thang|dap_cao|cui_sat_chan]
//                                   [--bien-do 1] [--giay 20] [--viec dan|vong] [--json <tệp>]
//   --viec vong: không dừng ở hết lượt làm quen – làm tiếp tới hết lượt DẪN BÓNG đầu tiên của VÒNG 1 (CH.dap lần: 4 / 5 / 6)
import fs from 'node:fs';
import { type Page } from 'playwright';
import { moPhien } from '../../src/trinh-duyet/mo-chrome.js';

const arg = (k: string, md?: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : md; };
const MUC = +arg('muc', '0')!, HAT = +arg('hat', '7')!, SAI = arg('kieu-sai'), BIEN = +arg('bien-do', '1')!, GIAY = +arg('giay', '40')!, VIEC = arg('viec', 'dan')!;
const URL_APP = arg('url', `http://localhost:8790/vui/index.html?tro=bong-ro&muc=${MUC}`)!;
const GOI = [0.035, 0.045, 0.055][MUC];
// một khung mắt: [giây, cy, T0, SW0, tin, qH, q, vai.nvy, chânY (−1 = không thấy), [hy, coDu, nvy] × 2, nv]
type Khung = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, string];

async function batDauGhi(A: Page){
  await A.waitForFunction(`typeof POSE !== 'undefined' && POSE.lm && POSE.lm.length === 33 && typeof DT !== 'undefined' && DT.tay`, null, { timeout: 90_000 });
  await A.evaluate(`(() => { window.__dapBong = []; let cu = '';
    setInterval(() => { const L = POSE.lm; if (!L || L.length !== 33 || !L[16]) return; const k = L[15].y + ',' + L[16].y + ',' + L[11].y; if (k === cu) return; cu = k;
      const M = TT._ && TT._.M, chan = L[27].v > 0.5 && L[28].v > 0.5 ? (L[27].y + L[28].y) / 2 : -1, r = window.__vui && __vui.trangThai ? __vui.trangThai().rieng : null;
      window.__dapBong.push([performance.now() / 1000, DT.cy, DT.T0, DT.SW0, DT.tin, M ? M.qH : NaN, DT.q, (L[11].nvy + L[12].nvy) / 2, chan,
        ...[0, 1].flatMap(b => { const h = DT.tay[b]; return [h.y, h.coDu ? 1 : 0, L[15 + b].nvy]; }), r ? String(r.nv) : '']); }, 8); })()`);
}

/** tính lại dapDo của app trên các khung đã ghi */
function dapDo(ds: Khung[]){
  const R = [0, 1].map(() => ({ yMin: 9, xuong: false, tDap: -9 })), lan: { t: number; b: number; cao: number; rel: number; v: number; qH: number }[] = [];
  const dinh: number[] = [];   // vận tốc lớn nhất mỗi nhịp xuống (tay nào có lần đập)
  for (const k of ds){
    const [t, cy, T0, SW0, tin, qH, , tvy] = k;
    for (const b of [0, 1]){
      const hy = k[9 + 3 * b], coDu = k[10 + 3 * b], nvy = k[11 + 3 * b], r = R[b];
      if (!coDu || tin < 0.5){ r.yMin = 9; continue; }
      const rel = (hy - cy) / T0, v = (nvy - tvy) / SW0;
      r.yMin = Math.min(r.yMin, rel);
      if (!r.xuong && v > 3 && rel > 0.4 && t - r.tDap > 0.24){ r.xuong = true; r.tDap = t; lan.push({ t, b, cao: r.yMin, rel, v, qH }); dinh.push(v); r.yMin = rel; }
      else if (r.xuong){ dinh[dinh.length - 1] = Math.max(dinh[dinh.length - 1], v); if (v < 0.5 || t - r.tDap > 0.4) r.xuong = false; }
    }
  }
  lan.forEach((l, i) => { l.v = dinh[i]; });
  return lan;
}
const tk = (x: number[]) => { const s = x.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? [s[0], s[Math.floor(s.length / 2)], s[s.length - 1]] : [NaN, NaN, NaN]; };
const f = (x: number, n = 2) => Number.isFinite(x) ? x.toFixed(n) : '–';

const p = await moPhien({ url: URL_APP, nen: 'phong', hat: HAT, phucVu: arg('phuc-vu'), boiCanh: {} });
const S = p.sanKhau, A = p.app, ngu = (s: number) => A.waitForTimeout(s * 1000);
const loiTrang: string[] = []; A.on('pageerror', e => loiTrang.push(e.message.split('\n')[0]));
const kq: Record<string, unknown> = { url: URL_APP, hat: HAT, muc: MUC, kieuSai: SAI ?? null, bienDo: BIEN };
try {
  await A.getByText('Tôi là bố/mẹ').click({ timeout: 60_000 }).catch(() => {});
  await A.locator('#nutChoi').click({ timeout: 60_000 });
  await A.bringToFront(); await batDauGhi(A);
  const nv = () => A.evaluate(`(() => { const r = window.__vui && __vui.trangThai ? __vui.trangThai().rieng : null; return r ? String(r.nv) : ''; })()`) as Promise<string>;
  const su0 = await A.evaluate('window.__vui ? __vui.suKien.length : 0') as number;
  // chờ lượt DẪN BÓNG (cổng vào ~30 giây rồi phần làm quen mở bằng dẫn bóng)
  const het = Date.now() + 120_000; while (!(await nv()).startsWith('dan:') && Date.now() < het) await ngu(0.2);
  if (!(await nv()).startsWith('dan:')) throw new Error('không thấy lượt DẪN BÓNG sau 120 giây');
  const tLam = await A.evaluate('performance.now() / 1000') as number;
  console.log(`lượt ${await nv()} – bắt đầu ${SAI ? 'kiểu ' + SAI : 'đúng mẫu'} · biên độ ${BIEN}`);
  await S.evaluate(o => (window as any).__botSanKhau.lamDongTac(o), { dongTac: 'dapBong', kieuSai: SAI, bienDo: BIEN });
  // hết lượt làm quen; --viec vong: làm tiếp tới hết lượt dẫn bóng đầu của vòng 1
  let soLuot = 0, truoc = 'dan:', tHet = Date.now() + GIAY * 1000;
  const NHAC = ['GỐI HƠI CHÙNG', 'ĐẬP NGANG HÔNG'], nhacThay = new Set<string>();   // chữ nhắc lỗi dẫn bóng app vẽ lên màn (LOI_DAN)
  for (;;){
    const n = await nv();
    for (const c of await A.evaluate('window.__botMat ? __botMat.thay().canvas : []') as string[]) for (const m of NHAC) if (c.includes(m)) nhacThay.add(m);
    if (truoc.startsWith('dan:') && !n.startsWith('dan:')){ soLuot++; if (VIEC !== 'vong' || soLuot >= 2) break; await S.evaluate(() => (window as any).__botSanKhau.dungDongTac()); }
    if (!truoc.startsWith('dan:') && n.startsWith('dan:')){ console.log(`lượt ${n} – làm tiếp`); await S.evaluate(o => (window as any).__botSanKhau.lamDongTac(o), { dongTac: 'dapBong', kieuSai: SAI, bienDo: BIEN }); tHet = Date.now() + GIAY * 1000; }
    if (Date.now() > tHet && n.startsWith('dan:')){ console.log(`hết ${GIAY} giây mà lượt chưa xong (${n})`); break; }
    if (Date.now() > tHet + 120_000) break;
    truoc = n; await ngu(0.1);
  }
  const tXong = await A.evaluate('performance.now() / 1000') as number;
  await S.evaluate(() => (window as any).__botSanKhau.dungDongTac()); await ngu(1.5);
  const ds = (await A.evaluate('window.__dapBong') as Khung[]).filter(k => k[0] >= tLam && k[0] <= tXong);
  const su = (await A.evaluate(`window.__vui ? __vui.suKien.slice(${su0}) : []`) as unknown[][]).map(x => x.join(' '));
  const rieng = await A.evaluate('window.__vui && __vui.trangThai ? __vui.trangThai().rieng : null');
  const demLoi = await A.evaluate('typeof TT !== "undefined" && TT && TT.demLoi ? TT.demLoi : null');   // mã lỗi kỹ thuật app đã tính (chỉ mã có trong LOI_TT – DB-CAO không có)
  const lan = dapDo(ds.filter(k => k[15].startsWith('dan:')));
  const T0 = ds.length ? ds[ds.length - 1][2] : NaN;
  console.log(`\n${ds.length} khung mắt trong ${(tXong - tLam).toFixed(1)} giây · DT.T0 ${f(T0, 4)} · rộng vai DT.SW0 ${f(ds.at(-1)?.[3] ?? NaN, 4)}`);
  console.log(`LẦN ĐẬP (tính lại dapDo – lúc chỉ trong lượt dẫn bóng): ${lan.length}`);
  for (const l of lan) console.log(`  ${(l.t - tLam).toFixed(2).padStart(6)}s  tay ${l.b ? 'phải màn' : 'trái màn'} · v đỉnh ${f(l.v, 1)} (cần > 3) · rel lúc đập ${f(l.rel)} (> 0,4) · cao nhất ${f(l.cao)} (${l.cao > -0.05 ? 'ngang hông' : 'QUÁ VAI'}) · qH ${f(l.qH, 3)} (${l.qH >= GOI ? 'gối chùng' : 'GỐI THẲNG'} – cần ≥ ${GOI})`);
  const dan = ds.filter(k => k[15].startsWith('dan:'));
  const rel1 = dan.map(k => (k[12] - k[1]) / k[2]), qH = dan.map(k => k[5]), q = dan.map(k => k[6]), chan = dan.filter(k => k[8] >= 0).map(k => (k[8] - Math.max(k[9], k[12])) / k[2]);
  const T = { relTayPhai: tk(rel1), qH: tk(qH), vaiHa: tk(q), tayChan: tk(chan) };
  console.log(`tay phải màn rel ${T.relTayPhai.map(x => f(x)).join(' / ')} · hông hạ qH ${T.qH.map(x => f(x, 3)).join(' / ')} · vai hạ DT.q ${T.vaiHa.map(x => f(x, 3)).join(' / ')} (mốc tự bám khi < 0,1)`);
  console.log(`tay thấp nhất – cổ chân (thân): ${T.tayChan.map(x => f(x)).join(' / ')} – vạch sân của bản trước SIA-374: < 0,4 là tay thấp hơn sân`);
  console.log(`\nAPP: sự kiện ${su.join(' · ') || '–'}\n     trạng thái ${JSON.stringify(rieng)}\n     mã lỗi app (TT.demLoi) ${JSON.stringify(demLoi)} · chữ nhắc trên màn ${[...nhacThay].join(', ') || '–'}\n     lỗi trang ${loiTrang.length}${loiTrang.length ? ' – ' + [...new Set(loiTrang)].slice(0, 2).join(' | ') : ''}`);
  Object.assign(kq, { khung: ds.length, lan, ...T, suKien: su, trangThai: rieng, demLoi, nhac: [...nhacThay], loiTrang: loiTrang.length, loiTrangMau: [...new Set(loiTrang)].slice(0, 3) });
} finally { await p.dong(); }
if (arg('json')) fs.writeFileSync(arg('json')!, JSON.stringify(kq, null, 1));
