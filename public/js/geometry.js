// Hình học và chỉ số cho chuyển động hai chiều, góc quét và góc khuỷu tay.
// Thuần toán học, không phụ thuộc trình duyệt nên kiểm thử được bằng Node.
// Quy ước tọa độ: x dương sang phải, y dương đi lên. Góc tính bằng độ, 0° hướng sang phải,
// tăng theo chiều ngược kim đồng hồ, nằm trong khoảng (−180°, 180°].
import { resample, lowpass, velocity, mean, maxOf, minOf } from './signal.js';

export const deg = (r) => r * 180 / Math.PI;
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const r3 = (v, d = 3) => v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;

/** Theta = atan2(Y − Cy, X − Cx) × 180 / PI */
export const angleOf = (x, y, cx = 0, cy = 0) => deg(Math.atan2(y - cy, x - cx));
/** Đưa một góc về (−180°, 180°]. */
export function wrap(a) { const w = ((a + 180) % 360 + 360) % 360 - 180; return w === -180 ? 180 : w; }
/** Độ thay đổi góc ngắn nhất từ a sang b. Ví dụ 179° sang −179° là +2°, không phải −358°. */
export const angleDelta = (a, b) => wrap(b - a);

/** Theo dõi góc quét liên tục quanh một tâm, cộng dồn qua mốc ±180°.
 *  Điểm quá gần tâm bị bỏ qua và ngắt mạch: đi tắt qua tâm không được tính là quay quanh tâm. */
export class Sweep {
  constructor(cx = 0, cy = 0, minR = 0, start = null) { Object.assign(this, { cx, cy, minR, last: start, total: 0, max: 0, min: 0 }); }
  add(x, y) {
    if (Math.hypot(x - this.cx, y - this.cy) < this.minR) { this.last = null; return this.total; }
    const a = angleOf(x, y, this.cx, this.cy);
    if (this.last != null) { this.total += angleDelta(this.last, a); this.max = Math.max(this.max, this.total); this.min = Math.min(this.min, this.total); }
    this.last = a; return this.total;
  }
  /** Ngắt mạch sau khi tạm dừng: điểm kế tiếp chỉ làm mốc, không cộng góc nhảy cóc. */
  gap() { this.last = null; }
}

/** Góc tại đỉnh b tạo bởi hai vector b→a và b→c, từ 0° đến 180°. */
export function jointAngle(a, b, c) {
  const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y, n = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (!n) return null;
  return deg(Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / n))));
}
/** Góc đổi hướng giữa hai đoạn liên tiếp a→b và b→c: 0° là đi thẳng, 180° là quay ngược lại. */
export const turnAngle = (a, b, c) => { const j = jointAngle(a, b, c); return j == null ? null : 180 - j; };

/** Khoảng cách từ điểm p tới đoạn thẳng ab. */
export function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  const u = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy));
}
/** L = √((X2 − X1)² + (Y2 − Y1)²), cộng cho từng đoạn. */
export const polyLength = (pts) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0);
/** Chu vi C = 2 × PI × R */
export const circumference = (R) => 2 * Math.PI * R;

/** Đường ziczac nằm ngang, đi từ trái sang phải khi dir = 1, từ phải sang trái khi dir = −1.
 *  Điểm đầu và điểm cuối nằm trên trục ngang qua tâm, các đỉnh lần lượt ở trên và dưới. */
export function zigzagPoints({ width, height, peaks, dir = 1 }) {
  const n = Math.max(1, Math.round(peaks)), out = [];
  for (let i = 0; i <= n + 1; i++) out.push({ x: dir * (-width / 2 + i * width / (n + 1)), y: i === 0 || i === n + 1 ? 0 : (i % 2 ? 1 : -1) * height / 2 });
  return out;
}

// ── Khung nhìn: đổi vị trí đo được sang điểm ảnh. Chỉ thay đổi cách vẽ, không đụng tới bán kính, quãng đường hay tốc độ thật.
const frame = (W, H, cx, cy, s) => ({ W, H, cx, cy, s, X: (u) => cx + u * s, Y: (u) => cy - u * s });
export const VIEW_PAD = 14;
/** Khung nhìn đường tròn: tâm ở chính giữa, hai trục cùng tỷ lệ nên không méo thành elip.
 *  Đường kính chiếm từ 80% đến 90% cạnh ngắn của khu vực chơi sau khi trừ đệm, và lớn nhất có thể
 *  mà cả vùng dung sai bên ngoài vòng tròn vẫn nằm trọn trong khung. */
export function circleView(W, H, R, tol = 0) {
  const side = Math.min(W, H), room = Math.max(1, side - 2 * VIEW_PAD), fit = (side - 6) / room / (1 + tol / R);
  return frame(W, H, W / 2, H / 2, Math.max(0.8, Math.min(0.9, fit)) * room / (2 * R));
}
/** Khung nhìn cho một hình chữ nhật rộng w, cao h quanh tâm (0, 0), đặt giữa vùng [x0, x1] × [y0, y1] của khung vẽ. */
export function boxView(W, H, w, h, [x0, y0, x1, y1] = [0, 0, W, H]) {
  return frame(W, H, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(1e-6, Math.min((x1 - x0) / w, (y1 - y0) / h)));
}

// Chuỗi mẫu hai chiều: [giây, x, y, đoạn].
const groups = (samples) => { const out = []; let cur = null, id; for (const s of samples) { if (!cur || s[3] !== id) { cur = []; id = s[3]; out.push(cur); } cur.push(s); } return out; };
// Thời điểm của mẫu được làm tròn tới mili giây nên so khoảng với sai số 1 ms, để không rơi mất mẫu ở hai đầu.
export const within = (samples, wins) => samples.filter((s) => wins.some((w) => s[0] >= w.t0 - 1e-3 && s[0] <= w.t1 + 1e-3));
/** Tốc độ tức thời sau khi lọc nhiễu, tính trên từng đoạn ghi liên tục. */
export function speedSeries(samples) {
  const out = [];
  for (const g of groups(samples)) {
    if (g.length < 4) continue;
    const fx = lowpass(resample(g.map((s) => [s[0], s[1]])).x), fy = lowpass(resample(g.map((s) => [s[0], s[2]])).x);
    const vx = velocity(fx), vy = velocity(fy); out.push(vx.map((v, i) => Math.hypot(v, vy[i])));
  }
  return out;
}
export const peakSpeed = (samples) => { const a = speedSeries(samples).flat(); return a.length ? maxOf(a) : null; };

/** Các chỉ số chung của một bài hai chiều. wins: các khoảng đang đo [{t0, t1, p0, p1}], p là quãng đường cộng dồn theo sự kiện. */
function base(samples, wins) {
  const time = wins.reduce((s, w) => s + (w.t1 - w.t0), 0), path = wins.reduce((s, w) => s + (w.p1 - w.p0), 0);
  // Tốc độ trung bình V = S / t
  return { time, path, avgSpeed: time > 0 ? path / time : null, peakSpeed: peakSpeed(within(samples, wins)) };
}

/** Bài đường tròn. cfg: { R, dir: 1 ngược kim đồng hồ | −1 cùng chiều kim đồng hồ, laps, tol, cx, cy }. */
export function circleMetrics(samples, events, cfg, measuredSweep) {
  const wins = events.filter((e) => e.kind === 'track' && e.t1 > e.t0), b = base(samples, wins), { R, dir, tol, cx = 0, cy = 0 } = cfg;
  // Chuỗi tọa độ có thể thiếu khung cuối do giới hạn tần số lấy mẫu.
  // Chỉ dựng lại góc từ tọa độ nếu không có góc tích lũy lúc đo.
  const replay = !Number.isFinite(measuredSweep);
  let sweep = replay ? 0 : measuredSweep * dir, n = 0, inside = 0, rs = [], err = [];
  for (const w of wins) {
    const sw = replay ? new Sweep(cx, cy, 0.5 * R) : null;
    for (const s of within(samples, [w])) {
      sw?.add(s[1], s[2]);
      const r = Math.hypot(s[1] - cx, s[2] - cy); rs.push(r); err.push(Math.abs(r - R)); n++; if (Math.abs(r - R) <= tol) inside++;
    }
    if (sw) sweep += sw.total * dir;
  }
  return {
    targetRadius: r3(R), meanRadius: r3(mean(rs)), circumference: r3(circumference(R)), path: r3(b.path), avgSpeed: r3(b.avgSpeed), peakSpeed: r3(b.peakSpeed),
    sweep: r3(sweep, 1), angularSpeed: b.time > 0 ? r3(sweep / b.time, 1) : null, radialError: r3(mean(err)), maxRadialError: err.length ? r3(maxOf(err)) : null,
    laps: Math.max(0, Math.floor(sweep / 360 + (replay ? 1e-9 : 0))), lapsTarget: cfg.laps, time: r3(b.time, 2), adherence: n ? r3(100 * inside / n, 1) : null,
  };
}

/** Bài ziczac. cfg: { pts, tol, height }. events: khoảng đo kind 'track' và mốc chạm điểm kind 'reach' { i, t, x, y }. */
export function zigzagMetrics(samples, events, cfg) {
  const wins = events.filter((e) => e.kind === 'track' && e.t1 > e.t0), b = base(samples, wins), pts = cfg.pts;
  const reach = events.filter((e) => e.kind === 'reach').sort((a, c) => a.t - c.t);
  let n = 0, inside = 0; const dev = [];
  for (const s of within(samples, wins)) {
    const j = reach.filter((e) => e.t <= s[0]).length - 1; if (j < 0 || j >= pts.length - 1) continue;
    const d = segDist({ x: s[1], y: s[2] }, pts[j], pts[j + 1]); dev.push(d); n++; if (d <= cfg.tol) inside++;
  }
  // Góc đổi hướng tại từng đỉnh đã đi qua, so với góc của đường mẫu.
  const at = reach.map((e) => ({ x: e.x, y: e.y })), turns = [], tmpl = [];
  for (let i = 1; i + 1 < at.length; i++) { const a = turnAngle(at[i - 1], at[i], at[i + 1]); if (a != null) { turns.push(a); tmpl.push(turnAngle(pts[i - 1], pts[i], pts[i + 1])); } }
  return {
    templateLength: r3(polyLength(pts)), path: r3(b.path), avgSpeed: r3(b.avgSpeed), peakSpeed: r3(b.peakSpeed),
    turns: directionChanges(within(samples, wins), cfg.height), turnAngle: r3(mean(turns), 1), templateTurn: r3(mean(tmpl), 1),
    deviation: r3(mean(dev)), maxDeviation: dev.length ? r3(maxOf(dev)) : null, time: r3(b.time, 2),
    points: reach.length, pointsTotal: pts.length, adherence: n ? r3(100 * inside / n, 1) : null,
  };
}

/** Số lần đổi hướng lên – xuống thật sự trên quỹ đạo: mỗi lần đảo chiều phải đi được ít nhất một phần tư chiều cao mẫu. */
export function directionChanges(samples, height) {
  let n = 0;
  for (const g of groups(samples)) {
    if (g.length < 4) continue;
    const y = lowpass(resample(g.map((s) => [s[0], s[2]])).x), thr = Math.max(1e-9, height / 4);
    let ext = y[0], up = null;
    for (const v of y) {
      if (up === null) { if (Math.abs(v - ext) > thr) { up = v > ext; ext = v; } continue; }
      if (up ? v > ext : v < ext) ext = v;
      else if (Math.abs(v - ext) > thr) { n++; up = !up; ext = v; }
    }
  }
  return n;
}

/** Đo góc quét bằng chuột. ev: { kind: 'sweep', t0, t1, C, S }, C là tâm quay đã đặt, S là vị trí bắt đầu.
 *  Hướng tham chiếu 0° là hướng từ tâm tới vị trí bắt đầu. cfg: { target, dir }. */
export function sweepMetrics(samples, events, cfg) {
  const wins = events.filter((e) => e.kind === 'sweep' && e.t1 > e.t0); if (!wins.length) return {};
  const w = wins.at(-1), b = base(samples, wins), radius = dist(w.C, w.S), start = angleOf(w.S.x, w.S.y, w.C.x, w.C.y);
  const sw = new Sweep(w.C.x, w.C.y, 0.3 * radius, start), th = [];
  for (const s of within(samples, wins)) th.push([s[0], sw.add(s[1], s[2]), s[3]]);
  // Tốc độ góc: đạo hàm của góc đã lọc nhiễu theo thời gian.
  let peak = null, moved = 0;
  for (const g of groups(th.map((x) => [x[0], x[1], 0, x[2]]))) {
    if (g.length < 4) continue;
    const f = lowpass(resample(g.map((s) => [s[0], s[1]])).x), v = velocity(f).map(Math.abs);
    peak = Math.max(peak ?? 0, maxOf(v)); for (let i = 1; i < f.length; i++) moved += Math.abs(f[i] - f[i - 1]);
  }
  const reached = cfg.dir < 0 ? -sw.min : sw.max;
  return {
    radius: r3(radius), startAngle: r3(start, 1), endAngle: r3(th.length ? th.at(-1)[1] : 0, 1), maxAngle: r3(sw.max, 1), minAngle: r3(sw.min, 1), totalSweep: r3(sw.max - sw.min, 1),
    angularSpeed: b.time > 0 ? r3(moved / b.time, 1) : null, peakAngular: r3(peak, 1), targetAngle: cfg.target, targetError: cfg.target ? r3(reached - cfg.target, 1) : null,
    time: r3(b.time, 2), path: r3(b.path),
  };
}

/** Góc khuỷu tay từ webcam. series: [[giây, góc hoặc null]]. Không có dữ liệu thì không trả về số. */
export function elbowMetrics(series) {
  const v = series.map((s) => s[1]).filter((a) => a != null);
  const T = series.length > 1 ? series.at(-1)[0] - series[0][0] : 0;
  return {
    elbowMax: v.length ? r3(maxOf(v), 1) : null, elbowMin: v.length ? r3(minOf(v), 1) : null, elbowRange: v.length ? r3(maxOf(v) - minOf(v), 1) : null,
    elbowMean: r3(mean(v), 1), validRatio: series.length ? r3(100 * v.length / series.length, 1) : null, time: r3(T, 1),
  };
}

