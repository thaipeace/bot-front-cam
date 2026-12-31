// MẮT – init script trong tab app: ghi lại chữ đang hiện trên màn hình.
//  - chữ vẽ lên canvas (fillText / strokeText) – coi là "đang thấy" nếu được vẽ trong 300 ms gần nhất
//  - chữ trong DOM đang hiển thị (đọc innerText của body – trình duyệt tự bỏ phần ẩn)
// Node đọc qua window.__botMat.thay().
(() => {
  if (location.pathname.startsWith('/__bot/')) return;
  const CON_THAY_MS = 300;
  const canvasChu = new Map();   // chữ → lần vẽ cuối (performance.now)
  const ghi = t => { if (typeof t === 'string'){ const s = t.trim(); if (s) canvasChu.set(s, performance.now()); } };
  for (const P of [window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype]){
    if (!P) continue;
    for (const ten of ['fillText', 'strokeText']){
      const goc = P[ten];
      P[ten] = function (text, ...r){ ghi(text); return goc.call(this, text, ...r); };
    }
  }
  // SỰ KIỆN TRÒ (khu vui chơi): window.__vui.suKien – app ghi [giây, loại, …] mỗi việc / lần được tính / lỡ (vui/45-khung-tro.js nhatKy; vd. bóng rổ
  // 'nv dan 5' = lượt dẫn bóng cần 5 lần đập · 'lan dan 1' = lượt tính, kỹ thuật chuẩn · 'hut' = lỡ cửa · 'giup' = Robo giúp) + trạng thái riêng của
  // trò (__vui.trangThai().rieng – vd. bóng rổ nv: 'dan:cho 3/5', kt: chuẩn / tổng) – chỉ đọc, chỉ có ở bản dựng không máy chủ (dist/app).
  // Kèm demLoi: số lượt bị tính từng mã lỗi kỹ thuật (TT.demLoi của khu vui chơi, vd. {"TRUOT-CAO":1}) – chỉ mã có trong bảng LOI_TT của app.
  let suDa = 0, troCu = '';
  const suKien = () => {
    const V = window.__vui, ra = { su: [], tro: null };
    try {
      if (V && Array.isArray(V.suKien)){ if (V.suKien.length < suDa) suDa = 0; ra.su = V.suKien.slice(suDa).map(x => x.join(' ')); suDa = V.suKien.length; }
      const r = V && typeof V.trangThai === 'function' ? V.trangThai().rieng : null;
      // eslint-disable-next-line no-undef
      const loi = typeof TT !== 'undefined' && TT && TT.demLoi && Object.keys(TT.demLoi).length ? TT.demLoi : null;
      const j = r ? JSON.stringify(loi ? { ...r, demLoi: loi } : r) : '';
      if (j !== troCu){ troCu = j; ra.tro = j || null; }
    } catch (e) { /* trò chưa nạp */ }
    return ra;
  };
  window.__botMat = {
    thay(){
      const bay = performance.now();
      const canvas = [];
      for (const [s, t] of canvasChu){ if (bay - t <= CON_THAY_MS) canvas.push(s); else if (bay - t > 10000) canvasChu.delete(s); }
      const dom = document.body ? document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean) : [];
      return { canvas, dom, ...suKien() };
    },
  };
})();
