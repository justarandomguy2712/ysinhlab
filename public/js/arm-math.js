import { elbowOf } from './posture-math.js';
import { angleDelta } from './geometry.js';

const angle = (a, b) => (Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * 180) / Math.PI;
const delta = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });
const length = (p) => Math.hypot(p.x, p.y);
const dist = (a, b) => length(delta(a, b));
const round = (v) => (v == null ? null : +v.toFixed(2));

// Cùng hệ ảnh soi gương với elbowOf. Khi thiếu vai đối diện, cần xác nhận
// bắp tay đang hướng về phía trước để dùng trục ban đầu thay cho đường vai.
export function armFrame(lm, side, aspect, fallback = false) {
  const r = elbowOf(lm, side, aspect);
  if (!r.valid) return r;
  if (!Number.isFinite(r.angle)) return { valid: false, reason: 'Chưa xác định được góc khuỷu tay.' };
  const { shoulder: s, elbow: e, wrist: w } = r.pts;
  // Trên ảnh nhìn xuống đã soi gương, cả trục ngang lẫn trục dọc đều
  // ngược với hệ x sang phải, y ra trước. Phép quay 180° bảo toàn dấu góc.
  const other = lm[side === 'L' ? 12 : 11],
    sign = side === 'L' ? 1 : -1;
  if (![s, e, w].every((p) => p.v >= 0.6)) return { ...r, valid: false, reason: 'Tín hiệu tay yếu. Kiểm tra ánh sáng và vật che.' };
  const upper = delta(s, e);
  const pair = other?.visibility >= 0.6 && other.x >= 0 && other.x <= 1 && other.y >= 0 && other.y <= 1;
  const o = pair && { x: (1 - other.x) * aspect, y: other.y };
  const axis = o && (sign > 0 ? delta(s, o) : delta(o, s));
  if (!fallback && (!axis || length(axis) < 0.1))
    return { ...r, valid: false, reason: 'Cần thấy cả hai vai. Căn lại camera hoặc chọn mốc một vai.' };
  const front = fallback ? upper : { x: -axis.y, y: axis.x };
  return { ...r, s, e, w, upper, front, sign, width: fallback ? null : length(axis), reach: dist(s, w) };
}

export class ArmLog {
  constructor() {
    this.valid = 0;
    this.travel = 0;
    this.peak = null;
    this.gap();
  }
  gap() {
    this.live = null;
    this.anchor = null;
    this.last = null;
  }
  add(t, f) {
    const a = this.ref || this.anchor;
    if (!f?.valid) {
      this.gap();
      return f?.reason || 'Mất tín hiệu camera.';
    }
    if (a && (dist(a.s, f.s) > 0.12 || (a.width && (Math.abs(angle(a.front, f.front)) > 15 || Math.abs(f.width / a.width - 1) > 0.2)))) {
      this.gap();
      return 'Camera hoặc vai đã dịch chuyển. Căn lại theo tư thế ban đầu.';
    }
    if (!this.ref) {
      if (
        !a ||
        t - this.last > 0.45 ||
        dist(a.e, f.e) > 0.035 ||
        dist(a.w, f.w) > 0.04 ||
        dist(a.s, f.s) > 0.03 ||
        Math.abs(angle(a.upper, f.upper)) > 5 ||
        Math.abs(a.angle - f.angle) > 6
      ) {
        this.anchor = f;
        this.start = t;
      }
      this.last = t;
      if (t - this.start < 3) return 'Giữ yên tay ' + Math.ceil(3 - t + this.start) + ' giây để đặt mốc 0°.';
      this.ref = this.anchor;
      this.initial = f.sign * angle(this.ref.front, this.ref.upper);
      this.gap();
    }
    // Dùng mốc cố định cả sau tạm dừng. Không nối vận tốc qua khoảng trống.
    const raw = f.sign * angle(this.ref.upper, f.upper);
    const dt = this.last == null ? 0 : t - this.last,
      prev = dt > 0 && dt <= 0.45 ? this.live : null;
    const alpha = prev ? 1 - Math.exp(-dt / 0.09) : 1;
    const base = prev?.upper ?? this.previous ?? 0;
    const upper = base + alpha * angleDelta(base, raw);
    const elbow = prev ? prev.elbow + alpha * (f.angle - prev.elbow) : f.angle;
    const rate = prev ? Math.abs(upper - prev.upper) / dt : null;
    this.live = { upper, elbow, rate, reach: f.reach / length(this.ref.upper) };
    this.last = t;
    return '';
  }
  record(dt) {
    const v = this.live;
    if (!v) return;
    this.previous = v.upper;
    for (const k of ['upper', 'elbow', 'reach']) {
      this[k + 'Min'] = Math.min(this[k + 'Min'] ?? Infinity, v[k]);
      this[k + 'Max'] = Math.max(this[k + 'Max'] ?? -Infinity, v[k]);
    }
    if (v.rate != null && dt > 0 && dt <= 0.45) {
      this.valid += dt;
      this.travel += dt * v.rate;
      this.peak = Math.max(this.peak ?? 0, v.rate);
    }
  }
  summary(t) {
    const m = {
      upperInitial: this.initial,
      armPeak: this.peak,
      armMean: this.valid ? this.travel / this.valid : null,
      armValid: t ? 100 * Math.min(1, this.valid / t) : null,
    };
    for (const k of ['upper', 'elbow', 'reach']) {
      m[k + 'Min'] = this[k + 'Min'];
      m[k + 'Max'] = this[k + 'Max'];
      if (k !== 'reach') m[k + 'Range'] = this[k + 'Max'] == null ? null : this[k + 'Max'] - this[k + 'Min'];
    }
    if (this.upperMax != null) {
      m.upperLeft = Math.max(0, this.ref.sign > 0 ? this.upperMax : -this.upperMin);
      m.upperRight = Math.max(0, this.ref.sign < 0 ? this.upperMax : -this.upperMin);
    }
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, round(v)]));
  }
}
