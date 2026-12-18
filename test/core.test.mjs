import test from 'node:test';
import assert from 'node:assert/strict';
import { DeadZone, stability, lowpass, sparc, analyzeReach, kinematics } from '../public/js/signal.js';
import { romMetrics, speedMetrics, controlMetrics } from '../public/js/metrics.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);
const mj = (u) => u <= 0 ? 0 : u >= 1 ? 1 : 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
const reach = (D, T, rt, hz = 60) => Array.from({ length: Math.round((rt + T) * hz) + 1 }, (_, i) => [i / hz, D * mj((i / hz - rt) / T), 0]);

test('vùng chết bỏ rung nhưng không làm hao quãng đường', () => {
  const d = new DeadZone(5);
  for (let i = 0; i < 100; i++) assert.equal(d.update(i % 2 ? 4 : -4, i * 16), 0);
  for (let i = 0; i <= 400; i++) d.update(i, 2000 + i * 5);
  assert.equal(d.out, 400);
  for (let i = 0; i <= 400; i++) d.update(400 - i, 8000 + i * 5);
  assert.equal(d.out, 0);
});
test('kiểm tra ổn định phân biệt đứng yên, rung nhỏ và trôi', () => {
  const mk = (f) => Array.from({ length: 180 }, (_, i) => [i / 60, f(i)]);
  assert.equal(stability(mk(() => 0), 100).grade, 'good');
  assert.equal(stability(mk((i) => i % 2 * 3), 100).ok, true);
  assert.equal(stability(mk((i) => i), 100).ok, false);
  assert.equal(stability(mk((i) => i * 0.4), 100).ok, false);
});
test('chỉ số với tới khớp nghiệm giải tích của chuyển động giật tối thiểu', () => {
  for (const hz of [60, 144]) {
    const a = analyzeReach(reach(12, 1.5, 0.4, hz), 0, 1.9, 1);
    near(a.peak, 1.875 * 12 / 1.5, 0.4); // đỉnh tốc độ lý thuyết = 1,875·D/T
    near(a.path, 12, 0.2); assert.equal(a.peaks, 1);
    near(a.reaction, 0.4 + 0.09, 0.06); // ngưỡng 10% đỉnh đạt sau ~0,09 s
    near(a.avg, a.path / a.time, 1e-9); // V = S / t
  }
});
test('SPARC: chuyển động gián đoạn kém mượt hơn', () => {
  const bell = (n) => Array.from({ length: n }, (_, i) => Math.sin(Math.PI * i / (n - 1)) ** 2);
  const a = sparc(bell(60)), b = sparc([...bell(20), ...bell(20), ...bell(20)]);
  assert.ok(a < 0 && b < a, `${a} ${b}`);
});
test('ROM = trái + phải; chênh lệch; độ chính xác', () => {
  const s = []; let t = 0;
  const go = (a, b) => { for (let i = 0; i <= 60; i++) { s.push([t, a + (b - a) * mj(i / 60), 0]); t += 1 / 60; } };
  go(0, -7); go(-7, 0); const m = t - 1 / 60; go(0, 9); go(9, 0);
  const r = romMetrics(s, [{ side: 'L', t0: 0, t1: m }, { side: 'R', t0: m, t1: t }]);
  near(r.left, 7, 0.01); near(r.right, 9, 0.01); near(r.rom, 16, 0.01); near(r.diff, 2, 0.01);
  assert.equal(controlMetrics(s, [{ hit: false }, { hit: false }]).accuracy, 0);
  assert.equal(speedMetrics(s, []).avgSpeed, null);
});
test('không nối hai đoạn ghi qua lúc tạm dừng', () => {
  const s = [...Array(30)].map((_, i) => [i / 60, 0, 0]).concat([...Array(30)].map((_, i) => [(30 + i) / 60, 10, 1]));
  near(kinematics(s).path, 0, 1e-6);
});
test('bộ lọc không làm méo đường thẳng', () => { const y = lowpass([...Array(50)].map((_, i) => 3 + i)); near(y[0], 3, 0.2); near(y[25], 28, 0.01); });
