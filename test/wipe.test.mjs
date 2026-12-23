import test from 'node:test';
import assert from 'node:assert/strict';
import { WipeMask, layDirt, RUB } from '../public/js/wipe.js';
import { zigzagPoints, circleView, boxView, VIEW_PAD, dist } from '../public/js/geometry.js';
import { Life, Scope, ST, NEXT } from '../public/js/lifecycle.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);
const LV = [[3, .26, 1], [5, .2, 2], [7, .145, 2]]; // số đỉnh, bán kính khăn, số vết mỗi đoạn: đúng như ba mức của trò chơi
const setup = ([peaks, c, perLeg], width = 12, height = 8) => { const pts = zigzagPoints({ width, height, peaks, dir: 1 }), cloth = c * Math.min(width, height), dirt = layDirt(pts, { cloth, perLeg }); return { pts, cloth, dirt, mask: new WipeMask(dirt, cloth) }; };
const walk = (m, pts, n = 60) => { for (let j = 0; j + 1 < pts.length; j++) for (let i = 0; i < n; i++) { const f = (u) => ({ x: pts[j].x + (pts[j + 1].x - pts[j].x) * u, y: pts[j].y + (pts[j + 1].y - pts[j].y) * u }); m.wipe(f(i / n), f((i + 1) / n)); } };

test('lau bàn: đi đúng đường ziczac thì sạch gần hết, ở cả ba mức và nhiều kích thước bài', () => {
  for (const lv of LV) for (const [w, h] of [[12, 8], [6, 9], [16, 4]]) { const { mask, pts } = setup(lv, w, h); assert.ok(mask.total > 1000); walk(mask, pts); assert.ok(mask.percent > 93, `mức ${lv[0]} đỉnh, ${w}×${h}: ${mask.percent}`); assert.ok(mask.percent <= 100); }
});
test('lau bàn: khăn không phải đi quá đường ziczac, vết bẩn nào cũng nằm trong tầm khăn', () => {
  for (const lv of LV) { const { pts, cloth, dirt } = setup(lv); const d = (c) => Math.min(...pts.slice(1).map((b, j) => { const a = pts[j], L2 = dist(a, b) ** 2, u = Math.max(0, Math.min(1, ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / L2)); return Math.hypot(c.x - a.x - u * (b.x - a.x), c.y - a.y - u * (b.y - a.y)); }));
    for (const c of [...dirt.dust, ...dirt.stains]) assert.ok(d(c) + c.r <= .95 * cloth, `${d(c) + c.r} > ${cloth}`); }
});
test('lau bàn: chỉ vùng khăn đi qua mới sạch, chạm nhẹ một điểm không làm sạch cả vết', () => {
  const { mask } = setup(LV[0]), before = mask.left.slice(), a = { x: -3, y: 4 }, b = { x: -2.9, y: 4 }; mask.wipe(a, b);
  assert.equal(mask.clean, 0); let changed = 0;
  mask.left.forEach((v, q) => { if (v === before[q]) return; changed++; const x = mask.x0 + (q % mask.nx + .5) * mask.cell, y = mask.y0 + (Math.floor(q / mask.nx) + .5) * mask.cell; assert.ok(Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y)) <= mask.r + 1e-9); });
  assert.ok(changed > 0);
});
test('lau bàn: đứng yên không sạch thêm, lau lại chỗ đã sạch không tăng phần trăm, không vượt 100%', () => {
  const { mask, pts } = setup(LV[1]); for (let i = 0; i < 500; i++) mask.wipe(pts[1], pts[1]); assert.equal(mask.percent, 0);
  const dirty = mask.left.reduce((n, v) => n + (v > 0), 0), same = () => assert.equal(mask.clean, dirty - mask.left.reduce((n, v) => n + (v > 0), 0)); // mỗi ô chỉ được đếm một lần
  walk(mask, pts.slice(0, 2)); same(); assert.ok(mask.percent > 0 && mask.percent < 60);
  for (let i = 0; i < 4; i++) walk(mask, pts.slice(0, 2)); same(); const q = mask.percent; for (let i = 0; i < 8; i++) walk(mask, pts.slice(0, 2)); same(); near(mask.percent, q, .05); // đã sạch thì lau mãi cũng không tăng
  for (let i = 0; i < 6; i++) walk(mask, pts); same(); assert.ok(mask.percent <= 100 && mask.clean <= mask.total);
});
test('lau bàn: chuột đi nhanh vẫn liền vệt, kết quả không phụ thuộc số mẫu', () => {
  const a = setup(LV[2]), b = setup(LV[2]); walk(a.mask, a.pts, 1); walk(b.mask, b.pts, 200); near(a.mask.percent, b.mask.percent, .2); // một mẫu mỗi đoạn so với 200 mẫu
});
test('lau bàn: vết bẩn cố định theo cấu hình, chơi lại thì phủ bẩn đầy đủ như cũ', () => {
  const a = setup(LV[1]), b = setup(LV[1]); assert.deepEqual(a.dirt, b.dirt); walk(a.mask, a.pts); const c = new WipeMask(a.dirt, a.cloth); assert.equal(c.percent, 0); assert.equal(c.total, b.mask.total); assert.equal(c.stainsDone, 0);
  assert.equal(a.mask.stains.length, 6 * 2 + 5); assert.ok(RUB > .3);
});
test('đường tròn: đường kính chiếm 80–90% cạnh ngắn, vùng dung sai không bị cắt, bán kính thật không đổi', () => {
  for (const [W, H] of [[1000, 712], [1086, 760], [1256, 856], [1640, 1072], [520, 600], [700, 420]]) for (const R of [1.5, 4, 9, 320]) for (const k of [.12, .15, .18, .25]) {
    const v = circleView(W, H, R, k * R), D = 2 * R * v.s, side = Math.min(W, H); const q = D / (side - 2 * VIEW_PAD); assert.ok(q >= .8 - 1e-9 && q <= .9 + 1e-9, String(q));
    assert.ok(D * (1 + k) <= side, `tràn khung ${W}×${H}, dung sai ${k}`); near(v.X(0), W / 2, 1e-9); near(v.Y(0), H / 2, 1e-9); near(v.X(R) - v.X(0), v.Y(0) - v.Y(R), 1e-9); // không méo
    near((v.X(R) - v.X(0)) / v.s, R, 1e-9);
  }
  const v = boxView(1000, 700, 12, 8, [10, 50, 990, 690]); near(v.X(0), 500, 1e-9); near(v.Y(0), 370, 1e-9); assert.ok(12 * v.s <= 980 + 1e-6 && 8 * v.s <= 640 + 1e-6);
});
test('trạng thái: từ đâu cũng thoát được, bước sai bị bỏ qua', () => {
  for (const s of Object.values(ST)) if (s !== ST.IDLE) assert.ok(NEXT[s].includes(ST.IDLE), s);
  const w = console.warn; console.warn = () => {}; const l = new Life(); assert.equal(l.to(ST.RUNNING), false); assert.equal(l.state, ST.IDLE); console.warn = w;
  l.to(ST.READY); assert.equal(l.busy, false); l.to(ST.CALIBRATING); l.to(ST.RUNNING); assert.equal(l.busy, true); l.to(ST.PAUSED); assert.equal(l.busy, true); l.to(ST.COMPLETED); assert.equal(l.busy, false);
});
test('dọn dẹp: gỡ sự kiện, vòng vẽ, bộ hẹn giờ; gọi nhiều lần vẫn an toàn; việc đến muộn chạy ngay', async () => {
  const q = new Map(); let id = 0; globalThis.requestAnimationFrame = (f) => { q.set(++id, f); return id; }; globalThis.cancelAnimationFrame = (i) => q.delete(i);
  const s = new Scope(), t = new EventTarget(); let ev = 0, fr = 0, tm = 0, job = 0; s.on(t, 'x', () => ev++); s.loop(() => fr++); s.after(5, () => tm++); s.add(() => job++);
  t.dispatchEvent(new Event('x')); const [[k, f]] = q; q.delete(k); f(0); assert.deepEqual([ev, fr, q.size], [1, 1, 1]);
  s.end(); s.end(); t.dispatchEvent(new Event('x')); await new Promise((r) => setTimeout(r, 20)); assert.deepEqual([ev, fr, tm, job, q.size], [1, 1, 0, 1, 0]);
  s.add(() => job++); assert.equal(job, 2); s.loop(() => fr++); assert.equal(q.size, 0);
});
