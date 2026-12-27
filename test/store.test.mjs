import test from 'node:test';
import assert from 'node:assert/strict';

// Giả lập bộ nhớ trình duyệt, có giới hạn dung lượng như thật.
class FakeStorage {
  constructor(limit) { Object.defineProperties(this, { limit: { value: limit, writable: true } }); }
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }
  setItem(k, v) { v = String(v); const n = Object.keys(this).reduce((a, x) => a + (x === k ? 0 : x.length + this[x].length), k.length + v.length); if (n > this.limit) throw new Error('QuotaExceededError'); this[k] = v; }
  removeItem(k) { delete this[k]; }
  clear() { for (const k of Object.keys(this)) delete this[k]; }
}
Object.defineProperty(globalThis, 'localStorage', { value: new FakeStorage(5 * 1024 * 1024), configurable: true });
Object.defineProperty(globalThis, 'sessionStorage', { value: new FakeStorage(1e6), configurable: true });
const { db, thin } = await import('../public/js/store.js');
const { DEMO_PASSWORD: password } = await import('../public/js/seed.js');
const as = (username) => db.login({ username, password });
const game = { type: 'game', level: 2, score: 30, duration: 60, complete: true, unit: 'cm', metrics: { accuracy: 50 }, samples: [[0, 1, 0], [0.1, 2, 0]] };
const ruler = axis => db.saveDevice({axis,name:'Thử',distance:10,countsPerCm:40,cv:0,raw:true,dpr:1,trials:Array(6).fill(400)});
const start = { arm: 'L', source: 'device', device: {rawInput:true,dpr:1,countsPerCm:40, ky:40, dims:2}, calibration: { unit:'cm', k:40, left: 5, right: 5 } };

test('mẫu lưu trữ thưa về 20 Hz và giữ đầu mỗi đoạn ghi', () => {
  const s = Array.from({ length: 800 }, (_, i) => [i / 80, i, i < 405 ? 0 : 1]), o = thin(s);
  assert.ok(Math.abs(o.length - 201) <= 2, String(o.length)); assert.equal(o.find((x) => x[2] === 1)[1], 405);
});

test('toàn bộ luồng: tài khoản, phân quyền, buổi tập, CSV, sao lưu', async () => {
  await db.init(); console.log('dung lượng ban đầu (KB):', Math.round(db.usage().used / 1024));
  assert.deepEqual(await db.me(), { user: null, patient: null });
  await assert.rejects(db.login({ username: 'bacsi', password: 'sai' })); await assert.rejects(db.overview());
  assert.ok(!JSON.stringify(localStorage).includes(password), 'không lưu mật khẩu dạng chữ');

  const a = await as('BenhNhan'), idA = a.user.id; assert.equal(a.patient.hash, undefined);
  const hist = await db.patient(idA); assert.equal(hist.sessions.length, 8); assert.ok(hist.sessions.every((s) => s.source === 'simulated'));
  await assert.rejects(db.overview()); await assert.rejects(db.updatePlan(idA, {}));
  await assert.rejects(db.startSession(start), /thước đo/);
  await ruler('x');
  await assert.rejects(db.startSession(start), /thước đo/);
  await ruler('y');
  const s = await db.startSession(start);
  await assert.rejects(db.addActivity(s.id, { ...game, level: 3 }), /Dễ và Trung bình/);
  await assert.rejects(db.addActivity(s.id, {...game,unit:'count'}), /hiệu chuẩn/);
  await db.addActivity(s.id, game);
  const play = (type,complete=true) => db.addActivity(s.id,{...game,type,complete,unit:'cm'});
  await play('game'); await play('game'); await play('circleGame'); await play('wipeGame',false);
  await assert.rejects(db.endSession(s.id), /WAITER SIMULATOR/);
  assert.ok(db.isOpen(s.id)); assert.equal(db.progress(s.id).printable,false);
  await play('wipeGame'); assert.equal(db.progress(s.id).printable,false);
  await db.endSession(s.id, 'ổn'); assert.equal(db.progress(s.id).printable,true); await assert.rejects(db.addActivity(s.id, game), /đã kết thúc/);
  assert.deepEqual((await db.session(s.id)).session.activities[0].samples, [[0, 1, 0], [0.1, 2, 0]]);

  await as('benhnhan2'); await assert.rejects(db.patient(idA)); await assert.rejects(db.session(s.id)); await assert.rejects(db.startSession(start), /đồng ý/);
  await db.consent(); assert.ok((await db.startSession(start)).code);

  await as('bacsi'); assert.equal((await db.overview()).totals.real, 2);
  const [name, body] = await db.motionCsv(s.id); assert.match(name, /^BN0002_BT.*chuyen-dong\.csv$/); assert.match(body, /vi_tri,vi_tri_tho,don_vi/); assert.match(body, /do_that,game,0\.1,2,,cm,0/); assert.doesNotMatch(body, /count/);
  await db.addNote(idA, { text: 'riêng' }); await db.addNote(idA, { text: 'chia sẻ', shared: '1', session_id: s.id });
  await assert.rejects(db.updatePlan(idA, { level: 3, maxLevel: 2, romReps: 3, speedTrials: 6, controlTargets: 10, gameSeconds: 60 }), /Mức độ/);
  const { id } = await db.addPatient({ name: 'Thử', username: 'thu.1', password: '12345678', arm: 'R' }); await assert.rejects(db.addPatient({ name: 'Thử', username: 'THU.1', password: '12345678' }), /đã được sử dụng/);
  const [, file] = await db.backup(), keysBefore = Object.keys(localStorage).length;
  await db.deletePatient(idA); assert.ok(Object.keys(localStorage).length < keysBefore - 30); await assert.rejects(db.patient(idA));
  await assert.rejects(db.restore('{}')); await db.restore(file); assert.equal(Object.keys(localStorage).length, keysBefore);
  await as('benhnhan'); assert.deepEqual((await db.patient(idA)).notes.map((n) => n.text), ['chia sẻ']);
  await db.login({ username: 'thu.1', password: '12345678' }); assert.equal((await db.me()).user.id, id);
  await as('bacsi'); await db.changePassword({ current: password, next: 'mat-khau-moi' }); await assert.rejects(as('bacsi')); assert.ok(!(await db.demoAccounts()).some((u) => u.username === 'bacsi'));
});

test('bộ nhớ đầy: báo lỗi rõ ràng, không hỏng dữ liệu cũ', async () => {
  await as('benhnhan'); const s = await db.startSession(start), before = localStorage.getItem('armotion.db'), n = Object.keys(localStorage).length;
  localStorage.limit = db.usage().used + 100;
  await assert.rejects(db.addActivity(s.id, { ...game, samples: Array.from({ length: 4000 }, (_, i) => [i / 80, i, 0]) }), /đã đầy/);
  assert.equal(localStorage.getItem('armotion.db'), before); assert.equal(Object.keys(localStorage).length, n); localStorage.limit = 5 * 1024 * 1024;
});

test('tư thế: chỉ lưu chỉ số khi người dùng đồng ý, lưu vị trí thô riêng với vị trí đã lọc', async () => {
  localStorage.limit = 5 * 1024 * 1024; localStorage.clear(); sessionStorage.clear(); await db.init(); // bắt đầu lại từ dữ liệu trình diễn
  const p = await as('benhnhan');
  const ref = { shoulderAngle: 1.2, headTilt: -0.5, headOffset: 3, headHeight: 60, width: 0.4, center: 0.5 }, thr = p.patient.plan.posture ?? {};
  // Không đồng ý lưu: chỉ còn phương pháp và kết quả đạt
  await ruler('x'); await ruler('y');
  const s1 = await db.startSession({ ...start, posture: { method: 'camera', passed: true, save: false, ref, thr } });
  let ss = (await db.session(s1.id)).session; assert.deepEqual(Object.keys(ss.postures[0]).sort(), ['at', 'method', 'passed', 'saved']); assert.equal(ss.postures[0].saved, false);
  // Đồng ý lưu: có tư thế tham chiếu; bài tập có tóm tắt và chuỗi tư thế
  await db.addPosture(s1.id, { method: 'camera', passed: true, save: true, ref, thr });
  const summary = { okRatio: 80, validRatio: 90, adjustments: 1 }, series = [[0, 1, 0.1, 0.2, 1], [0.5, 0, null, null, null]];
  await db.addActivity(s1.id, { ...game, level: 1, samples: [[0, 1, 0, 1.4], [0.1, 2, 0, 2.6]], posture: { summary, series } });
  ss = (await db.session(s1.id)).session; assert.deepEqual(ss.postures[1].ref, ref);
  const a = ss.activities[0]; assert.deepEqual(a.posture.summary, summary); assert.deepEqual(a.posture.series, series); assert.deepEqual(a.samples, [[0, 1, 0, 1.4], [0.1, 2, 0, 2.6]]);
  // Xác nhận thủ công cần lý do
  await assert.rejects(db.addPosture(s1.id, { method: 'manual', passed: true }), /lý do/);
  await db.addPosture(s1.id, { method: 'manual', passed: true, reason: 'Máy không có camera', checks: ['Đầu thẳng'] });
  await assert.rejects(db.endSession(s1.id), /1\/3/);
  await as('bacsi');
  const [, csv] = await db.sessionCsv(s1.id); assert.match(csv, /tu_the_okRatio,80/);
  const [, mcsv] = await db.motionCsv(s1.id); assert.match(mcsv, /game,0\.1,2,2\.6,cm,0/); assert.doesNotMatch(mcsv, /count/);
  // Ngưỡng tư thế do bác sĩ chỉnh, có kiểm tra giới hạn
  const base = { level: 1, maxLevel: 2, romReps: 3, speedTrials: 6, controlTargets: 10, gameSeconds: 60, p_shoulderDeg: 6, p_headDeg: 4, p_offset: 12, p_hold: 3, p_monitor: '1', p_warnAfter: 3, p_pauseAfter: 0 };
  await db.updatePlan(p.user.id, base); assert.equal((await db.patient(p.user.id)).patient.plan.posture.offset, 12);
  await assert.rejects(db.updatePlan(p.user.id, { ...base, p_headDeg: 50 }), /góc đầu/);
});
