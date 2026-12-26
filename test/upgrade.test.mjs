import { totals } from '../public/js/rounds.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armFrame, ArmLog } from '../public/js/arm-math.js';
import { PathMeter } from '../public/js/signal.js';
import { tablePoints, tables, circlePlan } from '../public/js/routes.js';
const near = (x, y) => assert.ok(Math.abs(x - y) < 0.001, x + ' ≠ ' + y);
const frame = (side, a = 0, b = 90) => {
  const lm = [],
    point = (x, y) => ({ x: x / 2, y, visibility: 0.96 });
  lm[11] = point(0.7, 0.6);
  lm[12] = point(1.3, 0.6);
  const i = side === 'L' ? 11 : 12;
  const step = (p, v) => point(2 * p.x + 0.16 * Math.sin((v * Math.PI) / 180) * (i === 11 ? -1 : 1), p.y - 0.16 * Math.cos((v * Math.PI) / 180));
  lm[i + 2] = step(lm[i], a);
  lm[i + 4] = step(lm[i + 2], a + 180 - b);
  return armFrame(lm, side, 2);
};
for (const side of ['L', 'R'])
  test('Góc 2D, chiều mở và mất tín hiệu ' + side, () => {
    near(frame(side).angle, 90);
    near(frame(side, 30, 180).angle, 180);
    const log = new ArmLog();
    for (let i = 0; i <= 30; i++) log.add(i / 10, frame(side));
    near(log.initial, 0);
    log.add(3.1, frame(side, 45));
    log.record(0.1);
    assert.ok(log.live.upper > 0 && log.live.rate > 0);
    const m = log.summary(1);
    assert.ok(side === 'L' ? m.upperLeft > 0 && !m.upperRight : m.upperRight > 0 && !m.upperLeft);
    log.add(3.2, null);
    assert.equal(log.live, null);
    log.add(3.3, frame(side, 40));
    assert.equal(log.live.rate, null);
    assert.ok(log.add(3.4, { ...frame(side), s: { x: 0, y: 0 } }).includes('dịch chuyển'));
    assert.equal(log.live, null);
  });
test('Đặt mốc một vai phải được xác nhận, không tính khi bị che', () => {
  const lm = [];
  const point = (x, y) => ({ x, y, visibility: 0.96 });
  lm[11] = point(0.5, 0.7);
  lm[13] = point(0.5, 0.5);
  lm[15] = point(0.7, 0.5);
  assert.equal(armFrame(lm, 'L', 1).valid, false);
  const r = armFrame(lm, 'L', 1, true);
  near(r.angle, 90);
  const log = new ArmLog();
  for (let i = 0; i < 21; i++) log.add(i / 10, r);
  log.add(2.1, null);
  for (let i = 22; i < 50; i++) log.add(i / 10, r);
  assert.equal(log.live, null);
  lm[15].visibility = 0.42;
  assert.equal(armFrame(lm, 'L', 1, true).valid, false);
  lm[15] = lm[13];
  assert.equal(armFrame(lm, 'L', 1, true).valid, false);
});
test('Tổng hợp theo số mục tiêu và số ô, không lấy trung bình các tỷ lệ', () => {
  const c = totals(
    [
      { done: true, goal: 360, targets: 6, goodHits: 4, hit: 6, sweep: 360, trackTime: 20 },
      { done: false, goal: 360, targets: 6, goodHits: 2, hit: 2, sweep: 120, trackTime: 4 },
    ],
    true,
  );
  near(c.accuracy, 50);
  near(c.laps, 1);
  near(c.hit, 8);
  near(c.angularSpeed, 20);
  const w = totals(
    [
      { dirtyArea: 200, cleanedArea: 160, trackTime: 3, adherence: 40 },
      { dirtyArea: 100, cleanedArea: 50, trackTime: 1, adherence: 80 },
    ],
    false,
  );
  near(w.clean, 70);
  near(w.adherence, 50);
});

test('Qua ±180° không nhảy 358°', () => {
  const log = new ArmLog();
  for (let i = 0; i <= 30; i++) log.add(i / 10, frame('L'));
  for (let i = 1; i <= 181; i++) {
    log.add(3 + i / 10, frame('L', i));
    log.record(0.1);
  }
  assert.ok(log.live.upper > 180 && log.peak < 11);
});
test('Từng trục và đường chéo dùng hệ số riêng', () => {
  for (const cm of [5, 10, 20]) {
    const p = new PathMeter();
    p.k = [40, 60];
    p.zero(0);
    p.feed(40 * cm, 0, 1);
    near(p.path, cm);
    p.feed(40 * cm, 60 * cm, 2);
    near(p.path, 2 * cm);
    p.feed(40 * (cm - 3), 60 * (cm - 4), 3);
    near(p.path, 2 * cm + 5);
  }
});
test('Đường dẫn nằm trong vùng xác nhận ở cả ba mức', () => {
  for (const variant in tables)
    for (const peaks of [3, 5, 7])
      for (const round of [0, 1]) {
        const pts = tablePoints({ width: 12, height: 8, variant, peaks, round });
        assert.ok(pts.length > 1 && pts.every((p) => Math.abs(p.x) <= 6 && Math.abs(p.y) <= 4));
      }
  assert.deepEqual(
    [0, 1, 2].map((i) => circlePlan({ R: 4, variant: 'radius' }, i).R),
    [4, 3, 2],
  );
});
