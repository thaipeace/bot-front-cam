// MẮT (phía Node) – đọc chữ đang thấy trên tab app 10 lần / giây (src/mat/mat.init.js), lọc nhiễu, chờ chữ.
//  - bỏ chữ không phải hướng dẫn: số góc khớp app vẽ lên khung xương ("165°"), số điểm / đếm ngược thuần số ("1.240", "3")
//  - so khớp: chứa chuỗi, không phân biệt hoa thường, gộp khoảng trắng; tuỳ chọn bỏ dấu tiếng Việt (khong_dau)
//  - SỰ KIỆN TRÒ (khu vui chơi, bản dựng không máy chủ): mỗi sự kiện app ghi (__vui.suKien, bỏ số giây đầu) và mỗi mã lỗi kỹ thuật app vừa tính
//    (TT.demLoi tăng) vào lịch sử thành chữ bắt đầu bằng "§ " – vd. "§ lan dan 1" (lượt dẫn bóng được tính, kỹ thuật chuẩn), "§ lan dan 0",
//    "§ giup dan", "§ loi TRUOT-CAO" – để ghi_nhan / cho_chu bắt được kết quả từng lượt; chữ "§ …" coi là đang thấy trong 1,5 giây
import type { Page } from 'playwright';
import type { ChoChu } from './schema.js';

const NHIEU = /^[+\-]?\d[\d.,]*°?$/;
export const chuanHoa = (s: string, khongDau = false) => {
  let r = s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  if (khongDau) r = r.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  return r;
};

export class HetGio extends Error {}

export class Mat {
  hien: string[] = [];                         // chữ đang thấy (đã lọc), DOM + canvas
  lichSu: { t: number; s: string }[] = [];     // mỗi lần một chữ MỚI xuất hiện (giây theo đồng hồ máy)
  private dung = false;
  private nghe = new Set<() => void>();
  constructor(private app: Page, private moi?: (chu: string[]) => void, private troMoi?: (loai: 'SỰ KIỆN' | 'TRÒ', s: string) => void){}

  batDau(){
    (async () => {
      let truoc = new Set<string>();
      while (!this.dung){
        try {
          const c = await this.app.evaluate(() => (window as any).__botMat?.thay() ?? { canvas: [], dom: [] }) as { canvas: string[]; dom: string[]; su?: string[]; tro?: string | null };
          if (this.troMoi){ for (const s of c.su ?? []) this.troMoi('SỰ KIỆN', s); if (c.tro) this.troMoi('TRÒ', c.tro); }
          this.ghiSuKien(c.su ?? [], c.tro ?? null);
          this.hien = [...new Set([...c.canvas, ...c.dom])].filter(s => !NHIEU.test(s));
          const moi = this.hien.filter(s => !truoc.has(s));
          if (moi.length){ const t = Date.now() / 1000; for (const s of moi) this.lichSu.push({ t, s }); if (this.moi) this.moi(moi); }
          truoc = new Set(this.hien);
          for (const f of this.nghe) f();
        } catch { /* trang đang chuyển – đọc lại vòng sau */ }
        await new Promise(r => setTimeout(r, 100));
      }
    })();
    return this;
  }
  tat(){ this.dung = true; }

  /** lượt trò đang chạy (__vui.trangThai().rieng.nv, vd. bóng rổ "dan:cho 2/3") – null: trang không có trạng thái trò (bản có máy chủ, bài HT…) */
  troNv: string | null = null;
  private demLoi: Record<string, number> = {};
  private ghiSuKien(su: string[], tro: string | null){
    const t = Date.now() / 1000, them = su.map(s => '§ ' + s.replace(/^-?[\d.]+\s+/, ''));
    if (tro){
      try {
        const r = JSON.parse(tro), d = (r.demLoi ?? {}) as Record<string, number>;
        this.troNv = r.nv == null ? null : String(r.nv);
        for (const [m, n] of Object.entries(d)) for (let i = this.demLoi[m] ?? 0; i < n; i++) them.push('§ loi ' + m);
        this.demLoi = { ...d };
      } catch { /* không phải JSON */ }
    }
    for (const s of them) this.lichSu.push({ t, s });
  }

  /** chữ (đã lọc) đang thấy khớp `chu` – trả về chuỗi gốc khớp, hoặc null. Chữ "§ …" (sự kiện trò): khớp sự kiện trong 1,5 giây vừa qua */
  thay(c: ChoChu): string | null {
    const can = chuanHoa(c.chu, c.khong_dau);
    if (can.startsWith('§')){ const tu = Date.now() / 1000 - 1.5; return this.lichSu.find(x => x.t >= tu && x.s.startsWith('§') && chuanHoa(x.s, c.khong_dau).includes(can))?.s ?? null; }
    return this.hien.find(s => chuanHoa(s, c.khong_dau).includes(can)) ?? null;
  }

  /** chữ khớp đã xuất hiện trong `giay` giây vừa qua (kể cả đang hiện) */
  daThay(c: ChoChu, giay: number): { s: string; t: number } | null {
    const can = chuanHoa(c.chu, c.khong_dau), tu = Date.now() / 1000 - giay;
    return this.lichSu.find(x => x.t >= tu && chuanHoa(x.s, c.khong_dau).includes(can)) ?? null;   // lần XUẤT HIỆN đầu tiên trong khoảng
  }

  /** chờ tới khi thấy chữ (tối đa c.toi_da giây) */
  cho(c: ChoChu, toiDa = c.toi_da): Promise<string> {
    const co = this.thay(c); if (co) return Promise.resolve(co);
    return new Promise((ok, loi) => {
      const xong = () => { const s = this.thay(c); if (s){ clearTimeout(h); this.nghe.delete(xong); ok(s); } };
      const h = setTimeout(() => { this.nghe.delete(xong); loi(new HetGio(`không thấy "${c.chu}" sau ${toiDa} giây`)); }, toiDa * 1000);
      this.nghe.add(xong);
    });
  }
}
