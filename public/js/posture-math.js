// Tính chỉ số tư thế đầu và vai từ các điểm MediaPipe Pose. Thuần toán học, kiểm thử được bằng Node.
//   – Tọa độ được lật ngang như gương (người dùng thấy mình như soi gương) và đổi về cùng một thang
//     (đơn vị = chiều cao khung hình), để góc tính ra không bị méo theo tỷ lệ khung.
//   – Mọi khoảng cách chuẩn hóa theo độ rộng hai vai. Đây là tỷ lệ trên ảnh 2D, KHÔNG phải số đo giải phẫu,
//     và không quy đổi ra cm.

import { jointAngle } from './geometry.js';

export const LM = { nose: 0, leftEye: 2, rightEye: 5, leftEar: 7, rightEar: 8, leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14, leftWrist: 15, rightWrist: 16, leftHip: 23, rightHip: 24 };
export const VIS = 0.5;          // độ tin cậy tối thiểu của một điểm
export const MIN_WIDTH = 0.12;   // vai hẹp hơn 12% chiều cao khung: người ở quá xa, số đo không đủ tin cậy
export const DARK = 0.16;        // độ sáng trung bình dưới mức này: ánh sáng chưa đủ

/** Ngưỡng kỹ thuật thử nghiệm, KHÔNG phải tiêu chuẩn lâm sàng. Bác sĩ chỉnh theo từng bệnh nhân. */
export const DEFAULT_POSTURE = { shoulderDeg: 5, headDeg: 5, offset: 10, hold: 3, monitor: 1, warnAfter: 3, pauseAfter: 0 };

const deg = (r) => r * 180 / Math.PI;
/** Góc nghiêng so với phương ngang, đưa về (−90°, 90°]. Dương: điểm bên phải thấp hơn điểm bên trái (trên màn hình). */
export function tiltOf(a, b) {
  let t = deg(Math.atan2(b.y - a.y, b.x - a.x));
  if (t > 90) t -= 180; if (t <= -90) t += 180;
  return t;
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * lm: 33 điểm chuẩn hóa {x, y, visibility} của MediaPipe; aspect = rộng / cao của khung hình.
 * Trả về các chỉ số, hoặc lý do vì sao chưa đủ dữ liệu. Không bao giờ trả về số khi dữ liệu thiếu.
 */
export function features(lm, aspect = 4 / 3) {
  if (!lm?.length) return { person: false, face: false, shoulders: false, valid: false, reason: 'Không nhận diện được người trong khung hình.' };
  const P = (i) => { const p = lm[i]; if (!p) return null; return { x: (1 - p.x) * aspect, y: p.y, v: p.visibility ?? 0, inside: p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 }; };
  const seen = (p) => !!p && p.v >= VIS && p.inside;
  // Bên trái/phải của người bệnh. Sau khi lật gương, vai trái nằm bên trái màn hình.
  const n = P(LM.nose), le = P(LM.leftEye), re = P(LM.rightEye), lr = P(LM.leftEar), rr = P(LM.rightEar), ls = P(LM.leftShoulder), rs = P(LM.rightShoulder);
  const eyes = seen(le) && seen(re), ears = seen(lr) && seen(rr);
  const face = seen(n) && (eyes || ears), shoulders = seen(ls) && seen(rs);
  const out = { person: true, face, shoulders, valid: false, points: { nose: n, leftEye: le, rightEye: re, leftEar: lr, rightEar: rr, leftShoulder: ls, rightShoulder: rs } };
  if (!face && !shoulders) return { ...out, reason: 'Chưa thấy rõ khuôn mặt và hai vai.' };
  if (!face) return { ...out, reason: 'Không nhận diện được khuôn mặt.' };
  if (!shoulders) return { ...out, reason: 'Chưa thấy rõ hai vai. Hãy chỉnh camera để thấy cả hai vai.' };
  const width = dist(ls, rs);
  if (width < MIN_WIDTH) return { ...out, reason: 'Bạn đang ở quá xa camera. Hãy ngồi gần hơn.' };
  // Mắt ổn định hơn tai (tai hay bị tóc che); chỉ dùng tai khi không thấy hai mắt.
  const [a, b] = eyes ? [le, re] : [lr, rr], head = mid(a, b), sm = mid(ls, rs);
  if (head.y >= sm.y) return { ...out, reason: 'Vị trí đầu và vai không hợp lý. Hãy ngồi thẳng, nhìn vào camera.' };
  return {
    ...out, valid: true, headFrom: eyes ? 'mắt' : 'tai',
    shoulderAngle: tiltOf(ls, rs),            // độ cân bằng vai, độ
    headTilt: tiltOf(a, b),                   // độ nghiêng đầu quan sát trên ảnh 2D, độ
    headOffset: 100 * (head.x - sm.x) / width, // độ lệch ngang của đầu so với trung điểm vai, % độ rộng vai. Dương: lệch sang phải
    headHeight: 100 * (sm.y - head.y) / width, // khoảng cách dọc đầu–vai, % độ rộng vai
    width,                                     // độ rộng vai trên khung hình (theo chiều cao khung)
    center: sm.x / aspect,                     // trung điểm vai theo bề ngang khung, 0–1
  };
}

const KEYS = [['shoulderAngle', 'shoulderDeg'], ['headTilt', 'headDeg'], ['headOffset', 'offset']];
/** Chênh lệch so với tư thế tham chiếu. */
export const deltaOf = (f, ref) => ({ shoulder: f.shoulderAngle - ref.shoulderAngle, tilt: f.headTilt - ref.headTilt, offset: f.headOffset - ref.headOffset });
/** Tư thế có nằm trong ngưỡng không. thr: { shoulderDeg, headDeg, offset }. */
export function within(f, ref, thr) {
  if (!f?.valid || !ref) return null;
  const d = deltaOf(f, ref);
  return { shoulder: Math.abs(d.shoulder) <= thr.shoulderDeg, tilt: Math.abs(d.tilt) <= thr.headDeg, offset: Math.abs(d.offset) <= thr.offset, d };
}

/**
 * Bảng kiểm 7 tiêu chí. Mỗi mục: { key, label, state: 'ok' | 'warn' | 'unknown', value, msg }.
 * cam: { on, live, dark }. ref = null ở pha ghi tư thế tham chiếu: khi đó ba mục so sánh chỉ hiện giá trị.
 * hold: { progress 0–1, need giây }.
 */
export function checklist(f, ref, thr, cam, hold) {
  const n1 = (v) => (Math.round(v * 10) / 10).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−');
  const items = [];
  const add = (key, label, state, value, msg) => items.push({ key, label, state, value: value ?? '', msg: msg ?? '' });
  if (!cam.on) add('camera', 'Camera hoạt động', 'unknown', '', 'Camera chưa bật.');
  else if (!cam.live) add('camera', 'Camera hoạt động', 'warn', '', 'Không nhận được hình ảnh từ camera.');
  else if (cam.dark) add('camera', 'Camera hoạt động', 'warn', '', 'Ánh sáng chưa đủ. Hãy bật thêm đèn hoặc quay mặt về phía nguồn sáng.');
  else add('camera', 'Camera hoạt động', 'ok', 'Đang nhận hình');
  const live = cam.on && cam.live;
  add('face', 'Nhận diện được khuôn mặt', !live ? 'unknown' : f?.face ? 'ok' : 'warn', f?.face ? 'Đã thấy' : '', !live ? 'Chưa có hình ảnh.' : f?.face ? '' : 'Không nhận diện được khuôn mặt. Hãy nhìn vào camera, không che mặt.');
  add('shoulders', 'Nhận diện được hai vai', !live ? 'unknown' : f?.shoulders ? 'ok' : 'warn', f?.shoulders ? 'Đã thấy' : '', !live ? 'Chưa có hình ảnh.' : f?.shoulders ? '' : 'Vui lòng điều chỉnh camera để nhìn rõ hai vai.');
  const ok = f?.valid && live, w = ref && ok ? within(f, ref, thr) : null;
  const why = !live ? 'Chưa có hình ảnh.' : f?.reason || 'Chưa đủ dữ liệu nhận diện.';
  const cmp = (key, label, value, pass, d, limit, unit, fix) => {
    if (!ok) return add(key, label, 'unknown', '', why);
    if (!ref) return add(key, label, 'unknown', `${n1(value)}${unit}`, 'Chưa có tư thế tham chiếu để so sánh.');
    add(key, label, pass ? 'ok' : 'warn', `${n1(value)}${unit} (lệch ${n1(Math.abs(d))}${unit}, cho phép ${n1(limit)}${unit})`, pass ? '' : fix(d));
  };
  cmp('offset', 'Vị trí đầu', f?.headOffset, w?.offset, w?.d.offset, thr.offset, '%', (d) => `Vui lòng đưa đầu nhẹ sang ${d > 0 ? 'trái' : 'phải'}, về phía trung tâm.`);
  cmp('tilt', 'Độ nghiêng đầu', f?.headTilt, w?.tilt, w?.d.tilt, thr.headDeg, '°', (d) => `Đầu đang nghiêng so với tư thế tham chiếu. Hãy giữ đầu thẳng hơn (nghiêng về phía ${d > 0 ? 'vai phải' : 'vai trái'}).`);
  cmp('shoulder', 'Độ cân bằng vai', f?.shoulderAngle, w?.shoulder, w?.d.shoulder, thr.shoulderDeg, '°', (d) => `Vai đang lệch so với tư thế tham chiếu: vai ${d > 0 ? 'phải' : 'trái'} thấp hơn.`);
  const pre = items.every((i) => i.state === 'ok') || (!ref && ok && !cam.dark);
  const left = Math.max(0, Math.ceil(hold.need * (1 - hold.progress)));
  add('steady', 'Tư thế được duy trì ổn định', !pre ? 'unknown' : hold.progress >= 1 ? 'ok' : 'warn', pre ? `${n1(Math.min(1, hold.progress) * hold.need)} / ${n1(hold.need)} giây` : '', !pre ? 'Cần đạt các tiêu chí phía trên trước.' : hold.progress >= 1 ? '' : `Hãy giữ nguyên tư thế trong ${left} giây.`);
  return items;
}

/**
 * Theo dõi một chuỗi liên tục các mẫu "đạt". Mẫu không đạt làm chuỗi bắt đầu lại.
 * Ở pha ghi tham chiếu, "đạt" nghĩa là các chỉ số không dao động quá nửa ngưỡng quanh trung bình của chuỗi.
 */
export class Steady {
  constructor(need) { this.need = need; this.reset(); }
  reset() { this.start = null; this.list = []; }
  /** ok: mẫu đạt (ở pha kiểm tra). Ở pha tham chiếu truyền f và thr để tự xét độ dao động. */
  add(t, ok, f, thr) {
    if (!ok) { this.reset(); return 0; }
    if (f && thr && this.list.length) {
      const m = this.mean();
      // Lệch khỏi chuỗi đang giữ: chuỗi mới bắt đầu từ chính mẫu này.
      if (!KEYS.every(([k, tk]) => Math.abs(f[k] - m[k]) <= thr[tk] / 2)) this.reset();
    }
    if (this.start == null) this.start = t;
    if (f) this.list.push(f);
    return this.progress(t);
  }
  progress(t) { return this.start == null ? 0 : Math.min(1, (t - this.start) / this.need); }
  /** Trung bình các chỉ số trong chuỗi ổn định: dùng làm tư thế tham chiếu. */
  mean() {
    const m = {}; for (const k of ['shoulderAngle', 'headTilt', 'headOffset', 'headHeight', 'width', 'center']) m[k] = this.list.reduce((s, f) => s + f[k], 0) / this.list.length;
    return m;
  }
}

const r1 = (v) => v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10;


/**
 * Nhật ký tư thế trong lúc tập. Chỉ cộng thời gian khi bài tập đang chạy.
 *   – Thời gian mất nhận diện KHÔNG được tính là thời gian tư thế đạt.
 *   – Tỷ lệ đạt = thời gian đạt / thời gian có dữ liệu hợp lệ.
 *   – Một lần "cần điều chỉnh" = tư thế lệch liên tục quá warnAfter giây.
 */
export class PostureLog {
  constructor(ref, thr) { Object.assign(this, { ref, thr, valid: 0, ok: 0, invalid: 0, adjust: 0, bad: 0, last: null, warned: false, n: 0, tilt: 0, shoulder: 0, devTilt: 0, devShoulder: 0, devOffset: 0, series: [], lastSeries: -1, step: .5 }); }
  /** Bắt đầu lại đếm khoảng sau khi tạm dừng, để thời gian nghỉ không bị cộng vào. */
  gap() { this.last = null; this.bad = 0; this.warned = false; }
  /** t: giây của bài tập; f: kết quả features(). Trả về { warn, pause, state }. */
  add(t, f) {
    const dt = this.last == null ? 0 : Math.max(0, Math.min(1, t - this.last)); this.last = t;
    const w = within(f, this.ref, this.thr), state = !w ? 0 : w.shoulder && w.tilt && w.offset ? 1 : 2;
    if (state === 0) { this.invalid += dt; this.bad = 0; this.warned = false; }
    else {
      this.valid += dt;
      if (state === 1) { this.ok += dt; this.bad = 0; this.warned = false; } else this.bad += dt;
      // Cộng dồn để mỗi lần cập nhật bảng tư thế chỉ cần đọc vài số.
      this.n++; this.tilt+=f.headTilt; this.shoulder+=f.shoulderAngle;
      this.devTilt+=Math.abs(w.d.tilt); this.devShoulder+=Math.abs(w.d.shoulder); this.devOffset+=Math.abs(w.d.offset);
    }
    let warn = false;
    if (state === 2 && this.bad >= this.thr.warnAfter && !this.warned) { this.warned = true; this.adjust++; }
    if (this.warned) warn = true;
    const pause = state === 2 && this.thr.pauseAfter > 0 && this.bad >= this.thr.pauseAfter;
    if(this.series.length>=7200){this.series=this.series.filter((_,i)=>i%2===0); this.step*=2;}
    if (t - this.lastSeries >= this.step) { this.lastSeries = t; this.series.push(state ? [r1(t), state, r1(w.d.tilt), r1(w.d.shoulder), r1(w.d.offset)] : [r1(t), 0, null, null, null]); }
    return { warn, pause, state };
  }
  summary() {
    const total = this.valid + this.invalid, average=v=>this.n?r1(v/this.n):null;
    return {
      total: r1(total), validTime: r1(this.valid), okTime: r1(this.ok), invalidTime: r1(this.invalid),
      validRatio: total ? r1(100 * this.valid / total) : null, okRatio: this.valid ? r1(100 * this.ok / this.valid) : null, adjustments: this.adjust,
      meanHeadTilt: average(this.tilt), meanShoulder: average(this.shoulder),
      devTilt: average(this.devTilt), devShoulder: average(this.devShoulder), devOffset: average(this.devOffset),
    };
  }
}

/** Kiểm tra ngưỡng do bác sĩ nhập. */
export function postureOf(b, fail) {
  const num = (v, lo, hi, label) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) fail(`${label} phải từ ${lo} đến ${hi}.`); return n; };
  return {
    shoulderDeg: num(b.shoulderDeg, 1, 20, 'Ngưỡng lệch góc vai'), headDeg: num(b.headDeg, 1, 20, 'Ngưỡng lệch góc đầu'), offset: num(b.offset, 3, 40, 'Ngưỡng lệch ngang đầu'),
    hold: num(b.hold, 1, 10, 'Thời gian giữ ổn định'), monitor: b.monitor ? 1 : 0, warnAfter: num(b.warnAfter, 1, 30, 'Thời gian lệch trước khi nhắc'),
    pauseAfter: num(b.pauseAfter ?? 0, 0, 60, 'Thời gian lệch trước khi tạm dừng'),
  };
}

/** Gộp tóm tắt tư thế của nhiều bài trong một buổi: cộng thời gian, trung bình có trọng số theo thời gian hợp lệ. */
export function combine(list) {
  const a = list.filter((s) => s && s.total > 0); if (!a.length) return null;
  const sum = (k) => a.reduce((n, s) => n + (s[k] || 0), 0), valid = sum('validTime'), total = sum('total');
  const w = (k) => { const b = a.filter((s) => s[k] != null && s.validTime > 0), v = b.reduce((n, s) => n + s.validTime, 0); return v ? r1(b.reduce((n, s) => n + s[k] * s.validTime, 0) / v) : null; };
  return {
    total: r1(total), validTime: r1(valid), okTime: r1(sum('okTime')), invalidTime: r1(sum('invalidTime')), adjustments: sum('adjustments'),
    validRatio: total ? r1(100 * valid / total) : null, okRatio: valid ? r1(100 * sum('okTime') / valid) : null,
    meanHeadTilt: w('meanHeadTilt'), meanShoulder: w('meanShoulder'), devTilt: w('devTilt'), devShoulder: w('devShoulder'), devOffset: w('devOffset'),
  };
}

/**
 * Ước lượng góc khuỷu tay trên ảnh 2D từ ba điểm vai, khuỷu tay, cổ tay của một bên tay.
 * side: 'L' tay trái, 'R' tay phải của người bệnh. 180° là tay duỗi thẳng.
 * Thiếu bất kỳ điểm nào thì không trả về số đo. Đây là góc nhìn thấy trên ảnh, không phải góc khớp 3D
 * và không đo được động tác xoay sấp – ngửa cẳng tay.
 */
export function elbowOf(lm, side, aspect = 4 / 3) {
  if (!lm?.length) return { valid: false, reason: 'Không nhận diện được người trong khung hình.' };
  const ids = side === 'L' ? [LM.leftShoulder, LM.leftElbow, LM.leftWrist] : [LM.rightShoulder, LM.rightElbow, LM.rightWrist];
  const P = (i) => { const p = lm[i]; return p ? { x: (1 - p.x) * aspect, y: p.y, v: p.visibility ?? 0, inside: p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 } : null; };
  const [s, e, w] = ids.map(P), seen = (p) => !!p && p.v >= VIS && p.inside, pts = { shoulder: s, elbow: e, wrist: w };
  const miss = [[s, 'vai'], [e, 'khuỷu tay'], [w, 'cổ tay']].filter(([p]) => !seen(p)).map(([, n]) => n);
  if (miss.length) return { valid: false, pts, reason: `Chưa thấy rõ ${miss.join(', ')} bên ${side === 'L' ? 'trái' : 'phải'}. Hãy chỉnh camera để thấy trọn cánh tay từ vai đến cổ tay.` };
  if (Math.hypot(s.x - e.x, s.y - e.y) < 0.03 || Math.hypot(w.x - e.x, w.y - e.y) < 0.03) return { valid: false, pts, reason: 'Cánh tay quá nhỏ trong khung hình. Hãy ngồi gần camera hơn.' };
  return { valid: true, pts, angle: jointAngle(s, e, w) };
}
