import test from 'node:test';
import assert from 'node:assert/strict';
import { PathMeter, DeadZone2, stability2 } from '../public/js/signal.js';
import { wrap, angleDelta, angleOf, Sweep, jointAngle, turnAngle, segDist, polyLength, circumference, zigzagPoints, circleMetrics, zigzagMetrics, sweepMetrics, elbowMetrics, directionChanges } from '../public/js/geometry.js';
import { elbowOf } from '../public/js/posture-math.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);

test('đi chéo 3 cm ngang và 4 cm dọc cho quãng đường 5 cm, mỗi trục có hệ số riêng', () => {
  const m = new PathMeter(); m.k = [100, 80]; // Kx = 100 count/cm, Ky = 80 count/cm
  for (let i = 1; i <= 100; i++) m.feed(3 * i, 3.2 * i, i * 10); // 300 count ngang = 3 cm, 320 count dọc = 4 cm
  near(m.path, 5, 1e-9); near(m.vec().x, 3, 1e-9); near(m.vec().y, 4, 1e-9);
});
test('trục X và trục Y hoạt động độc lập', () => {
  const m = new PathMeter(); m.k = [50, 50];
  for (let i = 1; i <= 100; i++) m.feed(5 * i, 0, i * 10);
  near(m.vec().x, 10, 1e-9); assert.equal(m.vec().y, 0);
  for (let i = 1; i <= 100; i++) m.feed(500, -4 * i, 2000 + i * 10);
  near(m.vec().x, 10, 1e-9); near(m.vec().y, -8, 1e-9); near(m.path, 18, 1e-9);
});
test('chuột đứng yên rung nhẹ không làm vị trí trôi và không cộng quãng đường', () => {
  const m = new PathMeter(); m.dz.dz = 4; m.k = [40, 40];
  for (let i = 0; i < 500; i++) m.feed(i % 2 ? 2 : -2, i % 3 - 1, i * 8);
  assert.equal(m.path, 0); assert.deepEqual(m.vec(), { x: 0, y: 0 });
});
test('vùng chết hai chiều không làm mất chuyển động nhỏ có chủ đích', () => {
  const d = new DeadZone2(3);
  for (let i = 0; i <= 20; i++) d.update(i, 0, i * 5);
  assert.equal(d.x, 20); // đi 20 count thì ghi đủ 20, không bị trừ đi vùng chết
});
test('ổn định hai trục: một trục trôi thì không đạt', () => {
  const mk = (fx, fy) => Array.from({ length: 180 }, (_, i) => [i / 60, fx(i), fy(i)]);
  assert.equal(stability2(mk(() => 0, () => 0), 100).ok, true);
  assert.equal(stability2(mk(() => 0, (i) => i), 100).ok, false);
});
test('đường tròn bán kính 5 cm có chu vi xấp xỉ 31,416 cm', () => near(circumference(5), 31.416, 5e-4));
test('di chuyển 20 cm trong 4 giây cho tốc độ trung bình 5 cm/s', () => {
  const s = Array.from({ length: 241 }, (_, i) => [i / 60, 5 * Math.cos(Math.PI / 2 + i / 240 * 0.8), 5 * Math.sin(Math.PI / 2 + i / 240 * 0.8), 0]);
  const m = circleMetrics(s, [{ kind: 'track', t0: 0, t1: 4, p0: 0, p1: 20 }], { R: 5, dir: 1, laps: 1, tol: 1 });
  near(m.avgSpeed, 5, 1e-9);
});
test('góc vuông được tính đúng 90°', () => {
  near(jointAngle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }), 90, 1e-9);
  near(jointAngle({ x: 2, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 0 }), 90, 1e-9);
  near(turnAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }), 0, 1e-9);
  near(angleOf(0, 1), 90, 1e-9);
});
test('góc chuyển từ 179° sang −179° được tính là +2°, không phải −358°', () => {
  near(angleDelta(179, -179), 2, 1e-9); near(angleDelta(-179, 179), -2, 1e-9); assert.equal(wrap(540), 180); assert.equal(wrap(-180), 180);
  const sw = new Sweep();
  for (const a of [170, 175, 179, 181, 185, 190]) sw.add(Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180));
  near(sw.total, 20, 1e-9);
});
test('đi qua lại trên một cung nhỏ không được tính là một vòng tròn', () => {
  const s = []; let t = 0;
  for (let k = 0; k < 20; k++) for (let i = 0; i <= 30; i++) { const a = (90 + (k % 2 ? 30 - i : i)) * Math.PI / 180; s.push([t, 5 * Math.cos(a), 5 * Math.sin(a), 0]); t += 1 / 60; }
  const m = circleMetrics(s, [{ kind: 'track', t0: 0, t1: t, p0: 0, p1: 50 }], { R: 5, dir: 1, laps: 1, tol: 1 });
  assert.equal(m.laps, 0); assert.ok(m.sweep <= 30.5, String(m.sweep));
});
test('một vòng tròn đầy đủ theo chiều kim đồng hồ', () => {
  const s = Array.from({ length: 361 }, (_, i) => { const a = (90 - i * 1.02) * Math.PI / 180; return [i / 60, 6 * Math.cos(a), 6 * Math.sin(a), 0]; });
  const cw = circleMetrics(s, [{ kind: 'track', t0: 0, t1: 6, p0: 0, p1: 38.4 }], { R: 6, dir: -1, laps: 1, tol: 0.5 });
  assert.equal(cw.laps, 1); near(cw.meanRadius, 6, 1e-6); near(cw.radialError, 0, 1e-6); assert.equal(cw.adherence, 100);
  near(cw.angularSpeed, cw.sweep / 6, 0.2);
  const ccw = circleMetrics(s, [{ kind: 'track', t0: 0, t1: 6, p0: 0, p1: 38.4 }], { R: 6, dir: 1, laps: 1, tol: 0.5 });
  assert.equal(ccw.laps, 0); assert.ok(ccw.sweep < 0); // đi ngược chiều yêu cầu thì góc quét âm
});
test('góc trực tiếp ưu tiên hơn chuỗi tọa độ, kể cả khi bằng 0 hoặc ngược chiều', () => {
  const cfg = { R: 4, dir: -1, laps: 1, tol: .5 };
  const wins = [{kind:'track',t0:0,t1:2,p0:0,p1:25}];
  const samples = [[0,0,4,0],[.5,4,0,0],[1,0,-4,0],[1.5,-4,0,0],[2,0,4,0]];
  for (const angle of [0, 360, -359.99999999]) {
    assert.equal(circleMetrics(samples,wins,cfg,angle).laps,0);
  }
  const m = circleMetrics(samples.slice(0,-1),wins,cfg,-360);
  assert.equal(m.laps,1);
  assert.equal(m.sweep,360);
  assert.equal(m.angularSpeed,180);
});

test('đường ziczac: chiều dài từng đoạn và độ lệch quỹ đạo', () => {
  const pts = zigzagPoints({ width: 12, height: 6, peaks: 3, dir: 1 });
  assert.equal(pts.length, 5); assert.deepEqual(pts[0], { x: -6, y: 0 }); assert.deepEqual(pts[1], { x: -3, y: 3 });
  near(polyLength(pts), 2 * Math.hypot(3, 3) + 2 * Math.hypot(3, 6), 1e-9);
  near(segDist({ x: 0, y: 5 }, { x: -1, y: 0 }, { x: 1, y: 0 }), 5, 1e-9);
  const s = [], ev = []; let t = 0;
  for (let j = 0; j + 1 < pts.length; j++) for (let i = 0; i < 60; i++) { const u = i / 60, a = pts[j], b = pts[j + 1]; s.push([t, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 0]); t += 1 / 60; }
  s.push([t, pts.at(-1).x, pts.at(-1).y, 0]);
  pts.forEach((p, i) => ev.push({ kind: 'reach', i, t: i, x: p.x, y: p.y }));
  ev.push({ kind: 'track', t0: 0, t1: t, p0: 0, p1: polyLength(pts) });
  const m = zigzagMetrics(s, ev, { pts, tol: 0.5, height: 6 });
  near(m.deviation, 0, 1e-9); assert.equal(m.adherence, 100); assert.equal(m.points, 5); assert.equal(m.turns, 3);
  near(m.turnAngle, m.templateTurn, 1e-9);
});
test('đổi hướng lên – xuống chỉ tính khi đi đủ xa', () => {
  const s = Array.from({ length: 600 }, (_, i) => [i / 60, i / 60, 3 * Math.sin(i / 60 * Math.PI), 0]);
  assert.equal(directionChanges(s, 6), 10);
  assert.equal(directionChanges(s.map(([t, x, y, g]) => [t, x, y * 0.1, g]), 6), 0);
});
test('đo góc quét: tâm quay không phải vị trí ban đầu, hướng 0° là hướng tới vị trí bắt đầu', () => {
  const C = { x: -10, y: 0 }, S = { x: 0, y: 0 }, s = [];
  for (let i = 0; i <= 120; i++) { const a = (i <= 60 ? i : 120 - i) * Math.PI / 180; s.push([i / 30, C.x + 10 * Math.cos(a), 10 * Math.sin(a), 0]); }
  const m = sweepMetrics(s, [{ kind: 'sweep', t0: 0, t1: 4, C, S }], { target: 45, dir: 1 });
  near(m.radius, 10, 1e-9); near(m.maxAngle, 60, 1e-6); near(m.minAngle, 0, 1e-6); near(m.totalSweep, 60, 1e-6); near(m.targetError, 15, 1e-6); near(m.startAngle, 0, 1e-9);
});
test('góc khuỷu tay: thiếu điểm thì không có số đo', () => {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  lm[11] = { x: 0.6, y: 0.3, visibility: 0.9 }; lm[13] = { x: 0.6, y: 0.6, visibility: 0.9 }; lm[15] = { x: 0.6 - 0.3 * 3 / 4, y: 0.6, visibility: 0.9 };
  near(elbowOf(lm, 'L').angle, 90, 1e-6);
  lm[15] = { ...lm[15], visibility: 0.1 };
  const r = elbowOf(lm, 'L'); assert.equal(r.valid, false); assert.equal(r.angle, undefined); assert.match(r.reason, /cổ tay/);
  assert.deepEqual(elbowMetrics([[0, null], [1, null]]).elbowMax, null);
  const e = elbowMetrics([[0, 100], [0.5, null], [1, 140]]); assert.equal(e.elbowRange, 40); near(e.validRatio, 66.7, 0.05);
});
test('đi tắt qua tâm không được cộng thành nửa vòng', () => {
  const sw = new Sweep(0, 0, 2);
  sw.add(0, -5); sw.add(0, -1); sw.add(0, 1); sw.add(0, 5);
  assert.equal(sw.total, 0);
});
test('mẫu cuối được làm tròn thời gian vẫn nằm trong khoảng đo', () => {
  const s = Array.from({ length: 73 }, (_, i) => { const a = (90 - i * 5) * Math.PI / 180; return [Math.round((i * 0.0166667 + 0.0004) * 1e3) / 1e3, 3 * Math.cos(a), 3 * Math.sin(a), 0]; });
  const m = circleMetrics(s, [{ kind: 'track', t0: 0.0004, t1: 72 * 0.0166667 + 0.0004, p0: 0, p1: 1 }], { R: 3, dir: -1, laps: 1, tol: 0.5 });
  assert.equal(m.laps, 1); near(m.sweep, 360, 1e-6);
});
