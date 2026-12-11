// Dò lỗi SIA-273: đo đúng số app dùng để quyết "có cử động" ở động tác bàn chân ngồi ghế (vui/2b-he-thong.js, kiểu huongDan + dongNguong):
// véc-tơ mũi chân – cổ chân (điểm 31 − 27, 32 − 28) chia DT.T0, lọc mũ k 3,3 / giây (bài có giữ), biên độ (max − min) trong mỗi nhịp 4,6 giây
// → TRUNG BÌNH hai chân trục dọc + trung bình trục ngang ≥ dongNguong (co vòm 0,05) mới tính; cổ chân so với hông (27 − 23, 28 − 24, trục dọc)
// dịch ≥ dongCoChan (0,15) thì nhịp không tính. Người thật (SIA-177, webcam Long): co vòm đúng 0,06 – 0,11 · ngồi im ≤ 0,04. Bot trước SIA-273: 0,01 – 0,03.
//
//   BOT:   npx tsx cong-cu/soi/co-vom.ts --phuc-vu <siroby-app>/dist/_bot/app [--ghe don|van_phong|ban] [--giay 28] [--hat 7] [--dt coVom] [--bien-do 1] [--json <tệp>]
//          bé trai đứng 4 giây (như cổng vào) → làm động tác trên ghế `giay` giây → ngồi im trên ghế `giay` giây
//   NGƯỜI: npx tsx cong-cu/soi/co-vom.ts --phuc-vu <dist/app> --video <camera.mjpeg> --giay 85 [--doan 39-63] [--json <tệp>]
//          phát video người làm camera giả (như ghi-nguoi.mjs phat của siroby-app), đo cả video; --doan a-b: tóm tắt riêng đoạn đó (giây từ lúc bấm CHƠI NGAY)
// In: cửa sổ 4,6 giây trượt 0,5 giây – tổng (dọc + ngang), từng trục, cổ chân – hông; thấp nhất / giữa / cao nhất; số cửa sổ qua luật của app.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from 'playwright';
import { moPhien } from '../../src/trinh-duyet/mo-chrome.js';
import { damBaoMayChuApp } from '../../src/trinh-duyet/may-chu-app.js';

const arg = (k: string, md?: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : md; };
const URL_APP = arg('url', 'http://localhost:8790/vui/index.html?tro=ht079-ban-chan-kheo&muc=0')!;
const GHE = arg('ghe', 'don')!, GIAY = +arg('giay', '28')!, HAT = +arg('hat', '7')!, DT = arg('dt', 'coVom')!, BIEN = +arg('bien-do', '1')!, VIDEO = arg('video');
const NHIP = 4.6, K_LOC = 3.3, NGUONG = 0.05, CO_CHAN = 0.15;
const DIEM = [11, 12, 23, 24, 27, 28, 29, 30, 31, 32];
type Mau = [number, number[], number, boolean];

/** ghi mọi lần POSE.lm đổi (mỗi kết quả mắt): giờ của trang, điểm, DT.T0 của app */
async function batDauGhi(A: Page){
  await A.waitForFunction(`typeof POSE !== 'undefined' && POSE.lm && POSE.lm.length === 33`, null, { timeout: 90_000 });
  await A.evaluate(`(() => { window.__coVom = []; let cu = '';
    setInterval(() => { const L = POSE.lm; if (!L || L.length !== 33 || !L[31]) return; const k = L[31].x + ',' + L[31].y + ',' + L[27].y; if (k === cu) return; cu = k;
      window.__coVom.push([performance.now() / 1000, ${JSON.stringify(DIEM)}.flatMap(i => [L[i].x, L[i].y, L[i].v ?? 0]), DT.T0, !!POSE.coNguoi]); }, 8); })()`);
}
const gio = (A: Page) => A.evaluate('performance.now() / 1000') as Promise<number>;
const g = (r: number[], i: number) => { const j = DIEM.indexOf(i) * 3; return { x: r[j], y: r[j + 1], v: r[j + 2] }; };

/** cửa sổ 4,6 giây trong [a, b) – như hdCoDong của app */
function phanTich(mau: Mau[], T: number, a: number, b: number){
  const ds = mau.filter(m => m[0] >= a && m[0] < b);
  let s: number[] | null = null, c: number[] | null = null, t0 = 0;
  const loc = ds.map(([t, r]) => {
    const v0 = [[31, 27], [32, 28]].flatMap(([m, n]) => [(g(r, m).y - g(r, n).y) / T, (g(r, m).x - g(r, n).x) / T]);   // dọc T, ngang T, dọc P, ngang P
    const c0 = [(g(r, 27).y - g(r, 23).y) / T, (g(r, 28).y - g(r, 24).y) / T];
    const k = s ? 1 - Math.exp(-K_LOC * (t - t0)) : 1; t0 = t;
    s = s ? s.map((x, i) => x + (v0[i] - x) * k) : v0; c = c ? c.map((x, i) => x + (c0[i] - x) * k) : c0;
    return { t, v: s, c, tin: (g(r, 31).v + g(r, 32).v) / 2 };
  });
  const cua: { t: number; doc: number; ngang: number; tong: number; coChan: number }[] = [];
  for (let u = a; u + NHIP <= b; u += 0.5){
    const w = loc.filter(x => x.t >= u && x.t < u + NHIP); if (w.length < 10) continue;
    const bd = (i: number, ch: 'v' | 'c') => Math.max(...w.map(x => x[ch]![i])) - Math.min(...w.map(x => x[ch]![i]));
    const doc = (bd(0, 'v') + bd(2, 'v')) / 2, ngang = (bd(1, 'v') + bd(3, 'v')) / 2;
    cua.push({ t: u, doc, ngang, tong: doc + ngang, coChan: Math.max(bd(0, 'c'), bd(1, 'c')) });
  }
  const tk = (k: 'doc' | 'ngang' | 'tong' | 'coChan') => { const x = cua.map(c => c[k]).sort((p, q) => p - q); return x.length ? [x[0], x[Math.floor(x.length / 2)], x[x.length - 1]].map(n => +n.toFixed(3)) : []; };
  return { cua, soCua: cua.length, dat: cua.filter(c => c.tong >= NGUONG && c.coChan < CO_CHAN).length, tong: tk('tong'), doc: tk('doc'), ngang: tk('ngang'), coChan: tk('coChan'),
    tinMui: +(loc.reduce((s, x) => s + x.tin, 0) / Math.max(1, loc.length)).toFixed(2) };
}
const inDong = (ten: string, r: ReturnType<typeof phanTich>) => console.log(`${ten.padEnd(14)} cửa 4,6 s qua luật app (tổng ≥ ${NGUONG}, cổ chân < ${CO_CHAN}) ${r.dat}/${r.soCua} · tổng ${r.tong.join(' / ')} · dọc ${r.doc.join(' / ')} · ngang ${r.ngang.join(' / ')} · cổ chân – hông ${r.coChan.join(' / ')} · tin mũi chân ${r.tinMui}`);
const kq: Record<string, unknown> = { url: URL_APP, nguon: VIDEO ? path.resolve(VIDEO) : 'bot', ghe: GHE, hat: HAT, dt: DT, bienDo: BIEN };

if (VIDEO){
  // NGƯỜI: video làm camera giả, đo cả buổi
  const tat = await damBaoMayChuApp(URL_APP, arg('phuc-vu'));
  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + path.resolve(VIDEO),
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1408, height: 770 }, permissions: ['camera'], serviceWorkers: 'block' });
    const A = await ctx.newPage(); await A.goto(URL_APP, { timeout: 90_000 });
    await A.getByText('Tôi là bố/mẹ').click({ timeout: 60_000 }).catch(() => {});
    await A.locator('#nutChoi').click({ timeout: 60_000 });
    const t0 = await gio(A); await batDauGhi(A); await A.waitForTimeout(GIAY * 1000);
    const mau = (await A.evaluate('window.__coVom') as Mau[]).map(([t, ...r]) => [t - t0, ...r] as Mau);
    const T = mau[mau.length - 1][2]; kq.T = T;
    console.log(`video ${VIDEO} · DT.T0 của app ${T.toFixed(4)} · ${mau.length} khung mắt`);
    const ca = phanTich(mau, T, 0, GIAY);
    for (const c of ca.cua.filter((_, i) => i % 5 === 0)) console.log(`  ${c.t.toFixed(1).padStart(5)}s  tổng ${c.tong.toFixed(3)} (dọc ${c.doc.toFixed(3)} ngang ${c.ngang.toFixed(3)}) cổ chân ${c.coChan.toFixed(3)}`);
    inDong('CẢ VIDEO', ca); kq.ca = { ...ca, cua: undefined };
    const d = arg('doan'); if (d){ const [a, b] = d.split('-').map(Number); const r = phanTich(mau, T, a, b); inDong(`ĐOẠN ${a}–${b}s`, r); kq.doan = { a, b, ...r, cua: undefined }; }
  } finally { await browser.close(); tat?.(); }
} else {
  // BOT: đứng (cổng vào) → làm động tác trên ghế → ngồi im trên ghế
  const p = await moPhien({ url: URL_APP, nen: 'phong', hat: HAT, phucVu: arg('phuc-vu'), boiCanh: { ghe: GHE, ngoiCho: true } });
  const S = p.sanKhau, A = p.app, ngu = (s: number) => A.waitForTimeout(s * 1000);
  try {
    await A.getByText('Tôi là bố/mẹ').click({ timeout: 60_000 }).catch(() => {});
    await A.locator('#nutChoi').click({ timeout: 60_000 });
    await A.bringToFront(); await batDauGhi(A);
    if (arg('hc')) await S.evaluate(h => { (globalThis as any).__CO_VOM = JSON.parse(h); }, arg('hc')!);   // dò tham số hiệu chỉnh co vòm, vd. --hc '{"xoayBan":-12}' (kieu-sai.js CO_VOM)
    await ngu(4);
    const tLam = await gio(A); await S.evaluate(o => (window as any).__botSanKhau.lamDongTac(o), { dongTac: DT, bienDo: BIEN }); await ngu(GIAY);
    const tIm = await gio(A); await S.evaluate(() => (window as any).__botSanKhau.dungDongTac()); await ngu(GIAY);
    const tHet = await gio(A);
    const mau = await A.evaluate('window.__coVom') as Mau[];
    const T = mau[mau.length - 1][2]; kq.T = T;
    console.log(`bot · DT.T0 của app ${T.toFixed(4)} · ${mau.length} khung mắt · ghế ${GHE} · hạt ${HAT} · ${DT} biên độ ${BIEN}`);
    const lam = phanTich(mau, T, tLam + 2, tIm), im = phanTich(mau, T, tIm + 1.5, tHet);   // bỏ ~2 giây hoà / ngồi xuống đầu mỗi pha
    inDong('LÀM', lam); inDong('NGỒI IM', im);
    kq.lam = { ...lam, cua: undefined }; kq.im = { ...im, cua: undefined };
  } finally { await p.dong(); }
}
if (arg('json')) fs.writeFileSync(arg('json')!, JSON.stringify(kq, null, 1));
