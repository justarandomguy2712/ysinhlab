// Xử lý tín hiệu chuyển động. Thuần toán học, không phụ thuộc trình duyệt nên kiểm thử được bằng Node.
export const FS = 60;      // tần số lấy mẫu lại (Hz)
export const FC = 6;       // tần số cắt lọc thông thấp (Hz): chuyển động tay chủ động nằm chủ yếu dưới 6 Hz

export const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
export const sd = (a) => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
// Kiểm tra cả sáu lượt gốc khi dùng lại thước đã lưu hoặc khôi phục từ sao lưu.
export function validRuler(trials, distance, k, cv) {
  if (!Array.isArray(trials) || trials.length !== 6 || !trials.every(x => Number.isFinite(x) && x >= 50)) return false;
  const m = mean(trials);
  return Number.isFinite(distance) && distance >= 5 && distance <= 60 && Number.isFinite(k) && k > 1 && k < 1e5 &&
    Math.abs(m / distance - k) < 1e-6 && Number.isFinite(cv) && cv >= 0 && cv <= 5 && sd(trials) / m * 100 <= 5;
}
export const maxOf = (a) => a.reduce((m, x) => (x > m ? x : m), -Infinity);
export const minOf = (a) => a.reduce((m, x) => (x < m ? x : m), Infinity);

/** Vùng chết kiểu trễ: khi đứng yên, dao động trong ±dz bị bỏ qua; khi đã vượt dz thì
 *  trả lại đúng vị trí thô, nên quãng đường thật không bị hao hụt theo vùng chết. */
export class DeadZone {
  constructor(dz = 2, stillMs = 300) { this.dz = dz; this.stillMs = stillMs; this.reset(0, 0); }
  reset(raw, t) { this.out = this.ref = raw; this.refT = t; this.still = true; }
  update(raw, t) {
    if (this.still) {
      if (Math.abs(raw - this.out) > this.dz) { this.still = false; this.out = this.ref = raw; this.refT = t; }
    } else {
      this.out = raw;
      if (Math.abs(raw - this.ref) > this.dz) { this.ref = raw; this.refT = t; }
      else if (t - this.refT >= this.stillMs) this.still = true;
    }
    return this.out;
  }
}

/** Vùng chết hai chiều: giống DeadZone nhưng xét khoảng cách trên mặt phẳng.
 *  Rung nhỏ quanh chỗ đứng yên bị bỏ qua; khi đã vượt dz thì trả lại đúng vị trí thô,
 *  nên những chuyển động nhỏ có chủ đích vẫn được ghi nhận đầy đủ. */
export class DeadZone2 {
  constructor(dz = 2, stillMs = 300) { this.dz = dz; this.stillMs = stillMs; this.reset(0, 0, 0); }
  reset(x, y, t) { this.x = this.rx = x; this.y = this.ry = y; this.refT = t; this.still = true; }
  update(x, y, t) {
    if (this.still) {
      if (Math.hypot(x - this.x, y - this.y) > this.dz) { this.still = false; this.x = this.rx = x; this.y = this.ry = y; this.refT = t; }
    } else {
      this.x = x; this.y = y;
      if (Math.hypot(x - this.rx, y - this.ry) > this.dz) { this.rx = x; this.ry = y; this.refT = t; }
      else if (t - this.refT >= this.stillMs) this.still = true;
    }
    return { x: this.x, y: this.y };
  }
}

/** Đo quãng đường hai chiều theo từng sự kiện chuột, không phụ thuộc tốc độ vẽ màn hình.
 *  deltaX_cm = dX / Kx, deltaY_cm = dY / Ky, deltaS = √(deltaX_cm² + deltaY_cm²), S = tổng deltaS.
 *  Vị trí đi qua vùng chết trước khi cộng, nên rung tại chỗ không bị tính là quãng đường. */
export class PathMeter {
  constructor() { this.dz = new DeadZone2(); this.k = [1, 1]; this.path = 0; this.zero(0); }
  zero(t) { this.xy = { x: 0, y: 0 }; this.dz.reset(0, 0, t); }
  /** rx, ry: vị trí thô cộng dồn tính bằng count. */
  feed(rx, ry, t) {
    const p = this.xy, o = this.dz.update(rx, ry, t);
    if (o.x !== p.x || o.y !== p.y) { this.path += Math.hypot((o.x - p.x) / this.k[0], (o.y - p.y) / this.k[1]); this.xy = o; }
  }
  vec() { return { x: this.xy.x / this.k[0], y: this.xy.y / this.k[1] }; }
}

/** Đánh giá tín hiệu khi tay cầm đứng yên. samples: [[giây, count]]. limit: dao động đỉnh–đỉnh tối đa (count). */
export function stability(samples, limit) {
  const x = samples.map((s) => s[1]);
  if (!x.length) return { ok: false, p2p: 0, drift: 0, continuous: false, deadZone: 2, grade: 'fail' };
  const p2p = maxOf(x) - minOf(x);
  const n = Math.max(1, Math.floor(x.length / 5));
  const drift = mean(x.slice(-n)) - mean(x.slice(0, n));
  // Chuyển động liên tục: phần lớn các khoảng 0,2 s đều có tín hiệu.
  const t0 = samples[0][0], active = new Set(), bins = new Set();
  samples.forEach((s, i) => { const b = Math.floor((s[0] - t0) / 0.2); bins.add(b); if (i && s[1] !== samples[i - 1][1]) active.add(b); });
  const activity = active.size / bins.size;
  const continuous = activity > 0.6 && p2p > limit / 3;
  const ok = p2p <= limit && Math.abs(drift) <= limit / 2 && !continuous;
  return { ok, p2p, drift, activity, continuous, deadZone: Math.max(2, Math.ceil(p2p * 1.25)), grade: !ok ? 'fail' : p2p <= limit / 3 ? 'good' : 'fair' };
}

/** Độ ổn định trên cả hai trục. samples: [[giây, x, y]]. Đạt khi cả hai trục cùng đạt. */
export function stability2(samples, limit) {
  const a = stability(samples.map((s) => [s[0], s[1]]), limit), b = stability(samples.map((s) => [s[0], s[2]]), limit);
  const rank = { good: 0, fair: 1, fail: 2 }, grade = rank[a.grade] >= rank[b.grade] ? a.grade : b.grade;
  return { ok: a.ok && b.ok, p2p: Math.max(a.p2p, b.p2p), drift: Math.hypot(a.drift, b.drift), continuous: a.continuous || b.continuous, deadZone: Math.max(a.deadZone, b.deadZone), grade, x: a, y: b };
}

/** Nội suy tuyến tính về lưới thời gian đều. */
export function resample(samples, fs = FS) {
  if (samples.length < 2) return { t0: samples[0]?.[0] ?? 0, x: samples.map((s) => s[1]) };
  const t0 = samples[0][0], T = samples.at(-1)[0] - t0, x = []; let j = 0;
  for (let i = 0; i <= Math.floor(T * fs + 1e-6); i++) {
    const t = t0 + i / fs;
    while (j < samples.length - 2 && samples[j + 1][0] < t) j++;
    const [a, xa] = samples[j], [b, xb] = samples[j + 1];
    x.push(b > a ? xa + (xb - xa) * Math.min(1, Math.max(0, (t - a) / (b - a))) : xb);
  }
  return { t0, x };
}

/** Butterworth bậc 2 chạy xuôi rồi ngược (không lệch pha). */
export function lowpass(x, fc = FC, fs = FS) {
  if (x.length < 4) return x.slice();
  const k = Math.tan(Math.PI * fc / fs), q = Math.SQRT2, n = 1 / (1 + q * k + k * k);
  const b0 = k * k * n, b1 = 2 * b0, a1 = 2 * (k * k - 1) * n, a2 = (1 - q * k + k * k) * n;
  const pad = Math.min(x.length - 1, 30), L = x.length;
  const e = [];
  for (let i = pad; i > 0; i--) e.push(2 * x[0] - x[i]);
  for (const v of x) e.push(v);
  for (let i = 1; i <= pad; i++) e.push(2 * x[L - 1] - x[L - 1 - i]);
  const pass = (s) => {
    let x1 = s[0], x2 = s[0], y1 = s[0], y2 = s[0];
    return s.map((v) => { const y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; });
  };
  return pass(pass(e).reverse()).reverse().slice(pad, pad + L);
}

export function velocity(x, fs = FS) {
  const n = x.length;
  return x.map((_, i) => n < 2 ? 0 : i === 0 ? (x[1] - x[0]) * fs : i === n - 1 ? (x[i] - x[i - 1]) * fs : (x[i + 1] - x[i - 1]) * fs / 2);
}

/** Tách theo đoạn ghi: khi tạm dừng, vị trí được lấy mốc lại nên không được nối hai đoạn. */
export function segments(samples) {
  const out = []; let cur = null, id;
  for (const s of samples) { if (!cur || s[2] !== id) { cur = []; id = s[2]; out.push(cur); } cur.push(s); }
  return out;
}
export const windowOf = (samples, t0, t1) => samples.filter((s) => s[0] >= t0 - 1e-6 && s[0] <= t1 + 1e-6);

/** Quãng đường và tốc độ của toàn bộ bản ghi. */
export function kinematics(samples) {
  let path = 0, peak = 0, moving = 0, dist = 0; const all = [];
  for (const seg of segments(samples)) {
    if (seg.length < 4) continue;
    const x = lowpass(resample(seg).x), v = velocity(x).map(Math.abs);
    for (let i = 1; i < x.length; i++) path += Math.abs(x[i] - x[i - 1]);
    peak = Math.max(peak, maxOf(v)); all.push(v);
  }
  const thr = peak * 0.05;
  for (const v of all) for (const s of v) if (s > thr) { moving += 1 / FS; dist += s / FS; }
  return { path, peak, moving, avg: moving > 0.1 ? dist / moving : null };
}

/** SPARC – độ dài cung phổ của đường tốc độ (Balasubramanian và cs., 2012). Luôn âm; càng gần 0 càng mượt. */
export function sparc(speed, fs = FS, fcMax = 10, ampTh = 0.05) {
  const N = speed.length; if (N < 8 || maxOf(speed) <= 0) return null;
  const nfft = 2 ** (Math.ceil(Math.log2(N)) + 4), df = fs / nfft, K = Math.floor(fcMax / df), M = [];
  for (let k = 0; k <= K; k++) {
    let re = 0, im = 0; const w = -2 * Math.PI * k / nfft;
    for (let n = 0; n < N; n++) { re += speed[n] * Math.cos(w * n); im += speed[n] * Math.sin(w * n); }
    M.push(Math.hypot(re, im));
  }
  const m0 = M[0]; let last = 0;
  M.forEach((m, k) => { if (m / m0 >= ampTh) last = k; });
  if (last < 2) return null;
  let s = 0;
  for (let k = 1; k <= last; k++) s -= Math.hypot(1 / last, (M[k] - M[k - 1]) / m0);
  return s;
}

/** Số đỉnh tốc độ có độ nhô > rel × đỉnh lớn nhất. Một lượt với mượt lý tưởng có 1 đỉnh. */
export function countPeaks(v, rel = 0.1) {
  const thr = maxOf(v) * rel; let n = 0, valley = v[0] ?? 0, peak = valley, up = true;
  for (const s of v) {
    if (up) { if (s > peak) peak = s; else if (peak - s > thr) { if (peak > thr) n++; up = false; valley = s; } }
    else if (s < valley) valley = s;
    else if (s - valley > thr) { up = true; peak = s; }
  }
  return n + (up && peak - valley > thr ? 1 : 0);
}

/** Phân tích một lượt với tới đích trong [t0, t1]. dir = +1 phải, −1 trái. */
export function analyzeReach(samples, t0, t1, dir) {
  const w = windowOf(samples, t0, t1); if (w.length < 6 || !dir) return null;
  const { x } = resample(w), f = lowpass(x), v = velocity(f).map((s) => s * dir), peak = maxOf(v);
  if (!(peak > 0)) return null;
  // Bắt đầu chuyển động: tốc độ hướng về đích vượt 10% đỉnh, duy trì 50 ms.
  let on = -1;
  for (let i = 0; i + 3 < v.length && on < 0; i++) if (v[i] > peak * 0.1 && v[i + 1] > peak * 0.1 && v[i + 2] > peak * 0.1) on = i;
  if (on < 0) return null;
  let path = 0; for (let i = on + 1; i < f.length; i++) path += Math.abs(f[i] - f[i - 1]);
  const time = (f.length - 1 - on) / FS, sp = v.slice(on).map(Math.abs);
  return { reaction: on / FS, time, path, avg: time > 0 ? path / time : null, peak: maxOf(sp), sparc: sparc(sp), peaks: countPeaks(sp) };
}
