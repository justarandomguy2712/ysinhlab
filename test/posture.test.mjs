import test from 'node:test';
import assert from 'node:assert/strict';
import { features, tiltOf, within, checklist, Steady, PostureLog, DEFAULT_POSTURE, LM } from '../public/js/posture-math.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);
const ASPECT = 4 / 3;
// Dựng 33 điểm MediaPipe từ tọa độ "như trong gương" (u: 0 trái → 1 phải màn hình, v: 0 trên → 1 dưới).
// MediaPipe trả ảnh chưa lật, nên x = 1 − u.
function pose({ headU = 0.5, headV = 0.3, eyeTiltDeg = 0, shoulderTiltDeg = 0, shoulderU = 0.5, shoulderV = 0.62, width = 0.5, vis = 0.95, eyeVis = vis, shoulderVis = vis } = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
  const put = (i, u, v, s = vis) => { lm[i] = { x: 1 - u, y: v, visibility: s }; };
  const pair = (iL, iR, cu, cv, half, deg, s) => { const a = deg * Math.PI / 180, dx = half * Math.cos(a) / ASPECT, dy = half * Math.sin(a); put(iL, cu - dx, cv - dy, s); put(iR, cu + dx, cv + dy, s); };
  put(LM.nose, headU, headV + 0.04);
  pair(LM.leftEye, LM.rightEye, headU, headV, 0.05, eyeTiltDeg, eyeVis);
  pair(LM.leftEar, LM.rightEar, headU, headV + 0.01, 0.09, eyeTiltDeg, 0.3);
  pair(LM.leftShoulder, LM.rightShoulder, shoulderU, shoulderV, width / 2, shoulderTiltDeg, shoulderVis);
  return lm;
}

test('góc nghiêng chuẩn hóa về (−90°, 90°]', () => {
  near(tiltOf({ x: 0, y: 0 }, { x: 1, y: 0 }), 0);
  near(tiltOf({ x: 1, y: 0 }, { x: 0, y: 0 }), 0);          // cùng một đường, đi ngược chiều
  near(tiltOf({ x: 0, y: 0 }, { x: 1, y: 1 }), 45);
  near(tiltOf({ x: 1, y: 1 }, { x: 0, y: 0 }), 45);
  near(tiltOf({ x: 0, y: 0 }, { x: 1, y: -Math.tan(Math.PI / 18) }), -10);
});

test('tính đúng góc vai, góc đầu và độ lệch đầu theo độ rộng vai', () => {
  const f = features(pose({ shoulderTiltDeg: 4, eyeTiltDeg: -7, headU: 0.5 + 0.1 * 0.5 / ASPECT }), ASPECT);
  assert.equal(f.valid, true); assert.equal(f.headFrom, 'mắt');
  near(f.shoulderAngle, 4, 1e-9); near(f.headTilt, -7, 1e-9);
  near(f.width, 0.5, 1e-9);
  near(f.headOffset, 10, 1e-9);                             // lệch 10% độ rộng vai, sang phải
  assert.ok(f.headHeight > 0);
});

test('thang đo không phụ thuộc khoảng cách đến camera', () => {
  const near1 = features(pose({ width: 0.6, headU: 0.5 + 0.06 * 0.6 / ASPECT }), ASPECT);
  const far = features(pose({ width: 0.3, headU: 0.5 + 0.06 * 0.3 / ASPECT, headV: 0.45, shoulderV: 0.62 }), ASPECT);
  near(near1.headOffset, far.headOffset, 1e-9);
});

test('thiếu dữ liệu thì không trả về số đo', () => {
  assert.equal(features(null).valid, false);
  const noFace = features(pose({ eyeVis: 0.1, vis: 0.95 }).map((p, i) => i === LM.nose ? { ...p, visibility: 0.2 } : p), ASPECT);
  assert.equal(noFace.face, false); assert.equal(noFace.valid, false); assert.equal(noFace.shoulderAngle, undefined);
  const noShoulder = features(pose({ shoulderVis: 0.2 }), ASPECT);
  assert.equal(noShoulder.shoulders, false); assert.match(noShoulder.reason, /hai vai/);
  const far = features(pose({ width: 0.08 }), ASPECT);
  assert.equal(far.valid, false); assert.match(far.reason, /xa camera/);
  // Điểm nằm ngoài khung hình không được tính là thấy rõ
  const out = pose(); out[LM.rightShoulder] = { ...out[LM.rightShoulder], x: -0.05 };
  assert.equal(features(out, ASPECT).shoulders, false);
});

test('bảng kiểm: không bao giờ báo đạt khi mất nhận diện', () => {
  const thr = DEFAULT_POSTURE, ref = features(pose(), ASPECT), cam = { on: true, live: true, dark: false };
  const lost = checklist(features(null), ref, thr, cam, { progress: 1, need: 3 });
  assert.ok(lost.every((i) => i.key === 'camera' ? i.state === 'ok' : i.state !== 'ok'), JSON.stringify(lost));
  const dark = checklist(ref, ref, thr, { ...cam, dark: true }, { progress: 1, need: 3 });
  assert.equal(dark.find((i) => i.key === 'camera').state, 'warn'); assert.notEqual(dark.at(-1).state, 'ok');
  const all = checklist(ref, ref, thr, cam, { progress: 1, need: 3 });
  assert.equal(all.length, 7); assert.ok(all.every((i) => i.state === 'ok'));
  const tilted = checklist(features(pose({ eyeTiltDeg: 9 }), ASPECT), ref, thr, cam, { progress: 1, need: 3 });
  assert.equal(tilted.find((i) => i.key === 'tilt').state, 'warn'); assert.notEqual(tilted.at(-1).state, 'ok');
  assert.match(tilted.find((i) => i.key === 'tilt').msg, /nghiêng/);
});

test('so với tham chiếu cá nhân, không so với phương ngang', () => {
  const ref = features(pose({ shoulderTiltDeg: 8 }), ASPECT);   // người bệnh vốn ngồi lệch vai 8°
  assert.equal(within(features(pose({ shoulderTiltDeg: 10 }), ASPECT), ref, DEFAULT_POSTURE).shoulder, true);
  assert.equal(within(features(pose({ shoulderTiltDeg: 0 }), ASPECT), ref, DEFAULT_POSTURE).shoulder, false);
});

test('giữ ổn định: chuỗi bị ngắt thì đếm lại, tham chiếu là trung bình của chuỗi', () => {
  const s = new Steady(3), thr = DEFAULT_POSTURE;
  for (let t = 0; t <= 2; t += 0.1) s.add(t, true, features(pose({ shoulderTiltDeg: 2 }), ASPECT), thr);
  near(s.progress(2), 2 / 3, 0.01);
  s.add(2.1, true, features(pose({ shoulderTiltDeg: 12 }), ASPECT), thr);        // xê dịch mạnh: bắt đầu chuỗi mới
  near(s.progress(2.1), 0, 1e-9);
  for (let t = 2.2; t <= 5.2; t += 0.1) s.add(t, true, features(pose({ shoulderTiltDeg: 12 }), ASPECT), thr);
  assert.equal(s.progress(5.2), 1); near(s.mean().shoulderAngle, 12, 1e-6);
  s.add(5.3, false); assert.equal(s.progress(5.3), 0);
});

test('nhật ký tư thế: không tính thời gian mất nhận diện là đạt, đếm số lần cần điều chỉnh', () => {
  const thr = { ...DEFAULT_POSTURE, warnAfter: 2, pauseAfter: 4 }, ref = features(pose(), ASPECT), log = new PostureLog(ref, thr);
  const good = features(pose(), ASPECT), bad = features(pose({ eyeTiltDeg: 12 }), ASPECT), none = features(null);
  let t = 0; const run = (f, sec) => { let r; for (const end = t + sec; t < end - 1e-9; t = Math.round((t + 0.1) * 10) / 10) r = log.add(t, f); return r; };
  run(good, 10);                 // 10 s đạt
  run(none, 5);                  // 5 s mất nhận diện
  assert.equal(run(bad, 1.5).warn, false);
  const r = run(bad, 3);         // lệch liên tục 4,5 s: nhắc 1 lần, đến 4 s thì đề nghị tạm dừng
  assert.equal(r.warn, true); assert.equal(r.pause, true);
  run(good, 2); run(bad, 2.5);   // lần lệch thứ hai
  log.gap(); run(good, 1);       // nghỉ giữa chừng không bị cộng vào
  const s = log.summary();
  // Mỗi mẫu được cộng khoảng thời gian kể từ mẫu trước; mẫu đầu tiên và mẫu ngay sau lúc nghỉ không có khoảng trước.
  near(s.invalidTime, 5, 0.05); near(s.validTime, 9.9 + 1.5 + 3 + 2 + 2.5 + 0.9, 0.05); near(s.okTime, 9.9 + 2 + 0.9, 0.05);
  near(s.okRatio, 100 * 12.8 / 19.8, 0.1); near(s.validRatio, 100 * 19.8 / 24.8, 0.1);
  assert.equal(s.adjustments, 2);
  assert.ok(s.devTilt > 0 && s.devTilt < 12);
  assert.ok(log.series.some((x) => x[1] === 0) && log.series.some((x) => x[1] === 2));
});

test('gộp tư thế cả buổi: tỷ lệ tính lại từ thời gian, không lấy trung bình của tỷ lệ', async () => {
  const { combine } = await import('../public/js/posture-math.js');
  const c = combine([{ total: 10, validTime: 10, okTime: 10, invalidTime: 0, adjustments: 0, devTilt: 1 }, { total: 30, validTime: 20, okTime: 5, invalidTime: 10, adjustments: 2, devTilt: 4 }, null]);
  assert.equal(c.okRatio, 50); near(c.validRatio, 75, 1e-9); assert.equal(c.adjustments, 2); assert.equal(c.devTilt, 3);
  assert.equal(combine([null, { total: 0 }]), null);
});
