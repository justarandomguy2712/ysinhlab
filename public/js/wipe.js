// Lõi của trò chơi WAITER SIMULATOR: rải vết bẩn dọc đường ziczac và tính phần đã lau.
// Thuần toán học, không vẽ gì nên kiểm thử được bằng Node. Phần hình ảnh nằm ở wipe-game.js.
// Vị trí và bán kính dùng cùng đơn vị với bài tập, tức là cm hoặc count. Diện tích đếm bằng ô của mặt nạ, không phải cm².
import { dist } from './geometry.js';

/** Khăn phải chà lên một ô quãng đường bằng RUB lần bán kính khăn thì ô đó mới sạch hẳn. Chạm nhẹ chỉ làm mờ. */
export const RUB = 2 / 3;
const EPS = 0.04; // phần còn lại dưới mức này thì mắt không còn thấy, tính là đã sạch

// Bộ sinh số có hạt giống: cùng kích thước bài và cùng mức độ thì vết bẩn luôn nằm ở cùng chỗ, để các buổi so sánh được với nhau.
export const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/**
 * Rải bụi và vết bẩn dọc đường ziczac.
 * pts: các điểm của đường; cloth: bán kính khăn; perLeg: số vết bẩn trên mỗi đoạn.
 * Mọi vết nằm gọn trong tầm khăn khi khăn đi dọc đường, nên lau được mà không phải vượt phạm vi đã hiệu chỉnh.
 */
export function layDirt(pts, { cloth, perLeg, seed = 11 }) {
  const rand = rng(seed), dust = [], stains = [];
  const at = (a, b, u, side) => { const L = dist(a, b) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L; return { x: a.x + (b.x - a.x) * u + nx * side, y: a.y + (b.y - a.y) * u + ny * side }; };
  const splat = (c, r, kind) => {
    // Hình loang không đều: vài đốm lớn lệch tâm chồng lên nhau và ít giọt bắn ra ngoài, tất cả nằm trong bán kính r.
    const blobs = [], put = (d, a, q) => blobs.push({ x: c.x + d * r * Math.cos(a), y: c.y + d * r * Math.sin(a), r: q * r }), turn = rand() * 7;
    put(.1 * rand(), turn, .6); for (let i = 0; i < 4; i++) { const q = .34 + rand() * .2; put(Math.min(1 - q, .3 + rand() * .3), turn + i * 1.7 + rand() * 1.2, q); }
    for (let i = 0; i < 5; i++) { const q = .05 + rand() * .07; put(.8 + rand() * (.2 - q), rand() * 7, q); }
    stains.push({ ...c, r, kind, blobs });
  };
  const KIND = ['coffee', 'juice', 'soot'];
  for (let j = 0; j + 1 < pts.length; j++) {
    const a = pts[j], b = pts[j + 1], L = dist(a, b), first = j === 0, last = j + 2 === pts.length;
    // Bụi phủ dọc đường. Chừa một chút ở hai đầu mút vì khăn chỉ lướt qua đó một chiều.
    const from = first ? cloth * .35 : 0, to = L - (last ? cloth * .9 : 0), n = Math.max(1, Math.round((to - from) / (cloth * .42)));
    for (let i = 0; i <= n; i++) dust.push({ ...at(a, b, (from + (to - from) * i / n) / L, (rand() - .5) * .24 * cloth), r: cloth * (.5 + rand() * .2) });
    for (let i = 0; i < perLeg; i++) splat(at(a, b, (i + .5) / perLeg + (rand() - .5) * .12, (rand() - .5) * .24 * cloth), cloth * (.44 + rand() * .12), KIND[(j + i) % 3]);
    if (!last) splat(at(a, b, 1, 0), cloth * (.42 + rand() * .08), KIND[(j + 2) % 3]); // ngay tại điểm đổi hướng
  }
  return { dust, stains };
}

/** Mặt nạ vết bẩn: lưới ô vuông, mỗi ô giữ phần bẩn còn lại từ 0 đến 1. */
export class WipeMask {
  constructor({ dust, stains }, cloth, cells = 320) {
    const all = [...dust, ...stains.flatMap((s) => s.blobs)], lo = (k) => all.reduce((m, c) => Math.min(m, c[k] - c.r), Infinity), hi = (k) => all.reduce((m, c) => Math.max(m, c[k] + c.r), -Infinity);
    const x0 = lo('x'), y0 = lo('y'), w = hi('x') - x0, h = hi('y') - y0, cell = Math.max(w, h) / cells;
    Object.assign(this, { x0: x0 - cell, y0: y0 - cell, cell, r: cloth, nx: Math.ceil(w / cell) + 2, ny: Math.ceil(h / cell) + 2 });
    this.left = new Float32Array(this.nx * this.ny); this.owner = new Int16Array(this.nx * this.ny); // owner: 0 là bụi, i là vết bẩn thứ i
    dust.forEach((c) => this.fill(c, 0)); stains.forEach((s, i) => s.blobs.forEach((c) => this.fill(c, i + 1)));
    this.stains = stains.map(() => ({ total: 0, clean: 0, done: false })); this.total = this.clean = 0;
    this.left.forEach((v, i) => { if (!v) return; this.total++; const k = this.owner[i]; if (k) this.stains[k - 1].total++; });
  }
  /** Đánh dấu bẩn các ô nằm trong hình tròn c, nới thêm chưa tới một ô để phủ kín nét vẽ. */
  fill(c, owner) {
    const { x0, y0, cell, nx, ny } = this, R = c.r + .7 * cell;
    for (let j = Math.max(0, Math.floor((c.y - R - y0) / cell)); j <= Math.min(ny - 1, Math.ceil((c.y + R - y0) / cell)); j++)
      for (let i = Math.max(0, Math.floor((c.x - R - x0) / cell)); i <= Math.min(nx - 1, Math.ceil((c.x + R - x0) / cell)); i++)
        if (Math.hypot(x0 + (i + .5) * cell - c.x, y0 + (j + .5) * cell - c.y) <= R) { this.left[j * nx + i] = 1; if (owner) this.owner[j * nx + i] = owner; }
  }
  /**
   * Khăn đi thẳng từ a tới b. Mỗi ô bớt bẩn theo đúng độ dài đoạn đường mà khăn phủ lên ô đó, tính bằng hình học
   * chứ không lấy mẫu, nên chuột đi nhanh vệt lau vẫn liền. Khăn đứng yên thì không có gì sạch thêm.
   * Trả về vùng ô đã thay đổi để vẽ lại và những vết bẩn vừa sạch xong, hoặc null nếu không có gì đổi.
   */
  wipe(a, b) {
    const L = dist(a, b); if (!(L > 0)) return null;
    const { x0, y0, cell, nx, ny, r, left, owner } = this, dx = (b.x - a.x) / L, dy = (b.y - a.y) / L, k = 1 / (RUB * r);
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((Math.max(a.x, b.x) + r - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r - y0) / cell)), j1 = Math.min(ny - 1, Math.floor((Math.max(a.y, b.y) + r - y0) / cell));
    let hit = false; const done = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = j * nx + i; if (!left[q]) continue; // ô sạch rồi thì lau nữa cũng không tính thêm
      const wx = x0 + (i + .5) * cell - a.x, wy = y0 + (j + .5) * cell - a.y, s = wx * dx + wy * dy, h2 = r * r - (wx * wx + wy * wy - s * s); if (h2 <= 0) continue;
      const half = Math.sqrt(h2), len = Math.min(L, s + half) - Math.max(0, s - half); if (len <= 0) continue;
      left[q] -= len * k; hit = true;
      if (left[q] <= EPS) { left[q] = 0; this.clean++; const o = owner[q]; if (o) { const z = this.stains[o - 1]; z.clean++; if (!z.done && z.clean >= .9 * z.total) { z.done = true; done.push(o - 1); } } }
    }
    return hit ? { i0, i1, j0, j1, done } : null;
  }
  /** Mức độ sạch = diện tích vết bẩn đã sạch / diện tích vết bẩn ban đầu × 100. Luôn từ 0 đến 100. */
  get percent() { return this.total ? 100 * this.clean / this.total : 0; }
  get stainsDone() { return this.stains.filter((s) => s.done).length; }
}
