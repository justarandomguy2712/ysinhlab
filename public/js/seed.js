// Dữ liệu trình diễn. Mọi buổi tập ở đây đều mang nhãn 'simulated' và được tạo bằng mô hình
// chuyển động giật tối thiểu (minimum-jerk) rồi tính bằng đúng bộ chỉ số của website.
import { romMetrics, speedMetrics, controlMetrics, gameMetrics } from './metrics.js';
import { PostureLog, DEFAULT_POSTURE } from './posture-math.js';

// Mật khẩu chung của các tài khoản trình diễn. Dữ liệu chỉ nằm trên máy của từng người dùng.
export const DEMO_PASSWORD = 'armotion-demo';

const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const mj = (u) => u <= 0 ? 0 : u >= 1 ? 1 : 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;

class Trace {
  constructor(rand) { this.t = 0; this.x = 0; this.s = []; this.rand = rand; }
  push(x) { this.s.push([Math.round(this.t * 1000) / 1000, Math.round((x + (this.rand() - 0.5) * 0.03) * 1000) / 1000, 0]); this.t += 1 / 60; }
  wait(sec) { for (let i = 0; i < sec * 60; i++) this.push(this.x); return this; }
  go(x, speed) {
    const a = this.x, n = Math.round(Math.max(0.35, Math.abs(x - a) / speed) * 60);
    for (let i = 1; i <= n; i++) this.push(a + (x - a) * mj(i / n));
    this.x = x; return this;
  }
}

export function simulateActivities({ left, right, speed, skill, seed }) {
  const rand = rng(seed), out = [], delay = () => 0.32 + (1 - skill) * 0.4 + rand() * 0.15;
  const pack = (type, t, metrics, extra) => out.push({ type, duration: Math.round(t.t * 10) / 10, complete: true, unit: 'cm', metrics, samples: t.s, ...extra });

  let t = new Trace(rand), ev = [];
  for (let i = 0; i < 3; i++) for (const side of ['L', 'R']) {
    const t0 = t.t, f = 0.92 + rand() * 0.08;
    t.wait(0.3).go(side === 'L' ? -left * f : right * f, speed).wait(0.3).go(0, speed);
    ev.push({ side, t0, t1: t.t });
  }
  pack('rom', t, romMetrics(t.s, ev));

  t = new Trace(rand); ev = []; t.go(-left * 0.6, speed).wait(0.6);
  for (let i = 0; i < 6; i++) {
    const from = t.x, to = i % 2 ? -left * 0.6 : right * 0.6, t0 = t.t;
    t.wait(delay()).go(to, speed * 1.2); ev.push({ from, to, t0, t1: t.t, ok: true }); t.wait(0.7);
  }
  pack('speed', t, speedMetrics(t.s, ev));

  t = new Trace(rand); ev = [];
  for (let i = 0; i < 10; i++) {
    const from = t.x, x = (i % 2 ? -left : right) * (0.35 + rand() * 0.45), t0 = t.t, hit = rand() < skill;
    t.wait(delay()).go(hit ? x : x * 0.6, speed); const tEnter = hit ? t.t : null;
    t.wait(hit ? 0.6 : 1.5); ev.push({ from, x, t0, tEnter, t1: t.t, hit }); t.wait(0.4);
  }
  pack('control', t, controlMetrics(t.s, ev));

  t = new Trace(rand); ev = [];
  for (let i = 0; i < 14; i++) {
    const from = t.x, x = (i % 2 ? -left : right) * (0.2 + rand() * 0.25), t0 = t.t, hit = rand() < skill;
    t.wait(delay()).go(hit ? x : x * 0.5, speed).wait(1.4); ev.push({ from, x, t0, t1: t.t, hit });
  }
  pack('game', t, gameMetrics(t.s, ev), { level: 1, score: ev.filter((i) => i.hit).length * 10 });
  return out;
}

/** Tư thế mô phỏng trong một bài: dao động nhỏ quanh tham chiếu, thỉnh thoảng lệch vài giây hoặc mất nhận diện. */
const REF = { shoulderAngle: 1.8, headTilt: -1.2, headOffset: 2.5, headHeight: 58, width: 0.42, center: 0.5 };
function simulatePosture(duration, steady, rand) {
  const log = new PostureLog(REF, DEFAULT_POSTURE); let lean = 0, leanLeft = 0, lost = 0;
  for (let t = 0; t <= duration + 1e-9; t = Math.round((t + 0.1) * 10) / 10) {
    if (leanLeft <= 0 && rand() < (1 - steady) * 0.025) { lean = (rand() < 0.5 ? -1 : 1) * (6 + rand() * 4); leanLeft = 2 + rand() * 4; }
    if (lost <= 0 && rand() < 0.006) lost = 0.5 + rand() * 1.5;
    const k = leanLeft > 0 ? 1 : 0, n = () => (rand() - 0.5) * 2;
    const f = lost > 0 ? null : { valid: true, shoulderAngle: REF.shoulderAngle + n() * 1.5 + k * lean * 0.6, headTilt: REF.headTilt + n() * 1.8 + k * lean, headOffset: REF.headOffset + n() * 3 + k * lean * 0.8 };
    log.add(t, f); leanLeft -= 0.1; lost -= 0.1;
  }
  return { summary: log.summary(), series: log.series };
}

/** d: CSDL trống; store: các hàm chèn của store.js. */
export async function seed(d, { insertUser, insertSession, insertActivity }) {
  const doc = await insertUser(d, { role: 'doctor', username: 'bacsi', name: 'Bác sĩ Demo', demo: true }, DEMO_PASSWORD);
  const a = await insertUser(d, { role: 'patient', doctor_id: doc.id, username: 'benhnhan', name: 'Bệnh nhân Demo A', demo: true, birth_year: 1962, sex: 'Nam', arm: 'L', condition: 'Hồ sơ hư cấu dùng để trình diễn. Tập vận động tay trái.', consent_at: new Date().toISOString(), plan: { level: 1, maxLevel: 2 } }, DEMO_PASSWORD);
  await insertUser(d, { role: 'patient', doctor_id: doc.id, username: 'benhnhan2', name: 'Bệnh nhân Demo B', demo: true, birth_year: 1970, sex: 'Nữ', arm: 'R', condition: 'Hồ sơ hư cấu, chưa có buổi tập.' }, DEMO_PASSWORD);
  const plan = [[26, 'L', 0], [22, 'L', 1], [19, 'R', 0], [15, 'L', 2], [12, 'L', 2.4], [8, 'R', 1], [5, 'L', 3.6], [2, 'L', 4.2]]; // [số ngày trước, tay, mức tiến triển]
  for (const [ago, arm, p] of plan) {
    const at = new Date(Date.now() - ago * 864e5); at.setHours(9, 15, 0, 0); const iso = at.toISOString();
    const g = arm === 'L' ? { left: 5.4 + p * 0.55, right: 6.1 + p * 0.5, speed: 5.2 + p * 0.9, skill: 0.66 + p * 0.06 } : { left: 10.4 + p * 0.2, right: 10.9 + p * 0.1, speed: 12 + p * 0.5, skill: 0.96 };
    const s = insertSession(d, { patient_id: a.id, arm, source: 'simulated', started: iso, ended: new Date(+at + 18 * 6e4).toISOString(), note: 'Dữ liệu mô phỏng để trình diễn.', device: { name: 'Mô hình mô phỏng', rawInput: true, countsPerCm: 40 } });
    s.calibrations.push({ id: ++d.seq, at: iso, data: { left: g.left, right: g.right, range: g.left + g.right, unit: 'cm', deadZone: 0.05, p2p: 0.03, drift: 0, grade: 'good', closingError: 0.08 } });
    s.postures = [{ method: 'camera', at: iso, passed: true, saved: true, ref: REF, thr: DEFAULT_POSTURE }];
    const pr = rng(ago * 104729);
    for (const x of simulateActivities({ ...g, seed: ago * 7919 })) insertActivity(d, s, { ...x, posture: simulatePosture(x.duration, 0.55 + p * 0.09, pr) }, iso);
  }
}
