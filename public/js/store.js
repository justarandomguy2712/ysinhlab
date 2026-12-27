// Kho dữ liệu trong LocalStorage của trình duyệt. Không có máy chủ, không gửi gì qua mạng.
//   armotion.db            tài khoản, hồ sơ, buổi tập, chỉ số, nhận xét
//   armotion.samples.<id>  chuỗi vị trí của từng bài, thưa về 20 mẫu/giây:
//                            bài một chiều [giây, vị trí sau vùng chết, đoạn, vị trí thô]
//                            bài hai chiều [giây, x, y, đoạn], trục y dương là đi lên
//                            góc khuỷu tay [giây, góc hoặc null khi không nhận diện đủ điểm]
//   armotion.samples.<id>p chuỗi tư thế của bài đó (2 mẫu/giây), chỉ khi người dùng đồng ý lưu chỉ số tư thế
// Lưu ý: ai dùng được trình duyệt này đều có thể đọc dữ liệu. Đăng nhập chỉ để tách giao diện hai vai trò.

import { validRuler } from './signal.js';
import { METRIC, unitOf } from './metrics.js';
import { DEFAULT_POSTURE, postureOf } from './posture-math.js';

const KEY = 'armotion.db', SAMPLES = 'armotion.samples.', USER = 'armotion.user';
const LIMIT = 5 * 1024 * 1024; // Chrome và Edge cho khoảng 5 triệu ký tự mỗi trang
const STEP = 0.05;
export const DEFAULT_PLAN = { level: 1, maxLevel: 2, romReps: 3, speedTrials: 6, controlTargets: 10, gameSeconds: 60, posture: DEFAULT_POSTURE };

const fail = (m) => { throw new Error(m); };
const now = () => new Date().toISOString();
const read = () => JSON.parse(localStorage.getItem(KEY));
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { fail('Bộ nhớ trình duyệt đã đầy. Vào tài khoản bác sĩ → Dữ liệu để sao lưu, rồi xóa bớt hồ sơ cũ.'); } };
const write = (d) => put(KEY, d);
const keys = () => Object.keys(localStorage).filter((k) => k === KEY || k.startsWith(SAMPLES));

// Kiểm tra dữ liệu nhập
const text = (v, max, label, need = true) => { v = String(v ?? '').trim(); if (need && !v) fail(`Thiếu ${label}.`); if (v.length > max) fail(`${label} quá dài.`); return v; };
const int = (v, lo, hi, label) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) fail(`${label} phải từ ${lo} đến ${hi}.`); return n; };
const infoOf = (b) => ({ name: text(b.name, 80, 'họ tên'), birth_year: b.birth_year ? int(b.birth_year, 1900, new Date().getFullYear(), 'Năm sinh') : null, sex: b.sex || '', arm: b.arm === 'L' ? 'L' : 'R', condition: text(b.condition, 1000, 'Ghi chú lâm sàng', false) });
const planOf = (b) => {
  const level = int(b.level, 1, 2, 'Mức độ'), maxLevel = 2;
  return { level, maxLevel, romReps: int(b.romReps, 1, 10, 'Số lần ROM'), speedTrials: int(b.speedTrials, 2, 20, 'Số lượt tốc độ'), controlTargets: int(b.controlTargets, 4, 40, 'Số mục tiêu'), gameSeconds: int(b.gameSeconds, 30, 900, 'Thời gian trò chơi'),
    posture: postureOf({ shoulderDeg: b.p_shoulderDeg, headDeg: b.p_headDeg, offset: b.p_offset, hold: b.p_hold, monitor: b.p_monitor, warnAfter: b.p_warnAfter, pauseAfter: b.p_pauseAfter }, fail) };
};
// Lần kiểm tra tư thế: nếu người dùng không đồng ý lưu chỉ số thì chỉ giữ phương pháp và kết quả đạt/không.
const postureRec = (r) => {
  if (!r || !['camera', 'manual'].includes(r.method)) fail('Thiếu kết quả kiểm tra tư thế.');
  const base = { method: r.method, at: r.at || now(), passed: !!r.passed };
  if (r.method === 'manual') return { ...base, reason: text(r.reason, 120, 'lý do'), by: text(r.by, 80, 'người xác nhận', false), checks: (r.checks || []).map((c) => text(c, 120, 'mục kiểm')), thr: r.thr };
  return r.save ? { ...base, saved: true, ref: r.ref, thr: r.thr } : { ...base, saved: false };
};

// Mật khẩu chỉ lưu dạng băm
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function hashOf(password, salt) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(salt), iterations: 100000 }, k, 256));
}
const secret = async (password) => { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); return { salt, hash: await hashOf(password, salt) }; };

const pub = ({ salt, hash, demo, ...u }) => {
  if (u.plan) u.plan = { ...u.plan, level: u.plan.level === 2 ? 2 : 1, maxLevel: 2 };
  return u;
};
const me = (u) => u ? { user: { id: u.id, role: u.role, name: u.name, username: u.username }, patient: u.role === 'patient' ? pub(u) : null } : { user: null, patient: null };
const current = (d) => d.users.find((u) => u.id === Number(sessionStorage.getItem(USER)));
const need = (d, role) => { const u = current(d); if (!u || u.role !== role) fail('Tài khoản không có quyền thực hiện thao tác này.'); return u; };
// Bệnh nhân chỉ xem chính mình; bác sĩ chỉ xem bệnh nhân mình phụ trách.
const patientIn = (d, id) => { const me = current(d), p = d.users.find((u) => u.id === Number(id) && u.role === 'patient'); if (!me || !p || (me.role === 'patient' ? p.id !== me.id : p.doctor_id !== me.id)) fail('Không tìm thấy bệnh nhân.'); return p; };
const sessionIn = (d, id) => { const s = d.sessions.find((x) => x.id === Number(id)); if (!s) fail('Không tìm thấy buổi tập.'); patientIn(d, s.patient_id); return s; };
const openIn = (d, id) => { need(d, 'patient'); const s = sessionIn(d, id); if (s.ended || s.interrupted) fail('Buổi tập đã kết thúc. Hãy bắt đầu buổi mới.'); return s; };
const notesIn = (d, pid) => d.notes.filter((n) => n.patient_id === pid && (current(d).role === 'doctor' || n.shared)).toReversed();
const byTime = (a, b) => a.started < b.started ? -1 : 1;

/** Giữ một mẫu mỗi 0,05 s, luôn giữ mẫu đầu của mỗi đoạn ghi. Chỉ số đã được tính từ dữ liệu đầy đủ trước đó. */
export function thin(samples) {
  const out = [], q = (v) => Math.round(v * 100) / 100; let last = -Infinity, seg;
  for (const [t, x, g = 0, r] of samples) if (g !== seg || t - last >= STEP - 1e-6) { out.push(r == null ? [q(t), q(x), g] : [q(t), q(x), g, q(r)]); last = t; seg = g; }
  return out;
}

/** Bản hai chiều của thin(): [giây, x, y, đoạn]. */
export function thinXY(samples) {
  const out = [], q = (v) => Math.round(v * 1000) / 1000; let last = -Infinity, seg;
  for (const [t, x, y, g = 0] of samples) if (g !== seg || t - last >= STEP - 1e-6) { out.push([q(t), q(x), q(y), g]); last = t; seg = g; }
  return out;
}
const pack = (a, samples) => a.format === 'xy' ? thinXY(samples) : a.format === 'angle' ? samples : thin(samples);
const REQUIRED = { game: 'Thu hoạch trái cây', circleGame: 'Chinh phục vòng tròn', wipeGame: 'WAITER SIMULATOR' };
export function gameProgress(s) {
  const missing = Object.keys(REQUIRED).filter(type => !s.activities.some(a => a.type === type && a.complete && a.unit === 'cm'));
  const count = 3 - missing.length;
  const reason = s.source !== 'device' ? 'Mô phỏng chỉ để tập thử. Hãy dùng tay cầm đã hiệu chuẩn để hoàn thành buổi tập.'
    : missing.length ? `Đã hoàn thành ${count}/3 trò chơi. Còn thiếu ${missing.map(k => REQUIRED[k]).join(', ')}.`
    : 'Đã hoàn thành 3/3 trò chơi.';
  const ready = s.source === 'device' && !missing.length && !s.interrupted;
  return { ready, reason, printable: ready && !!s.ended };
}
export const GAMES = ['game', 'circleGame', 'zigzagGame', 'wipeGame'];

async function insertUser(d, u, password) {
  const username = text(u.username, 60, 'tên đăng nhập');
  if (!/^[\w.-]{3,}$/.test(username)) fail('Tên đăng nhập cần ít nhất 3 ký tự, chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch.');
  if (String(password ?? '').length < 8) fail('Mật khẩu cần ít nhất 8 ký tự.');
  if (d.users.some((x) => x.username.toLowerCase() === username.toLowerCase())) fail('Tên đăng nhập đã được sử dụng.');
  const id = ++d.seq, row = { ...u, id, username, ...await secret(password) };
  if (u.role === 'patient') Object.assign(row, { code: 'BN' + String(id).padStart(4, '0'), consent_at: u.consent_at ?? null, plan: { ...DEFAULT_PLAN, ...u.plan } });
  d.users.push(row); return row;
}
function insertSession(d, s) {
  const id = ++d.seq, started = s.started ?? now(), n = d.sessions.length + 1;
  const row = { id, code: `BT${started.slice(2, 10).replaceAll('-', '')}-${String(n).padStart(4, '0')}`, ended: null, note: '', calibrations: [], activities: [], ...s, started };
  while (d.sessions.some((x) => x.code === row.code)) row.code = row.code.replace(/\d+$/, (v) => String(Number(v) + 1).padStart(4, '0'));
  d.sessions.push(row); return row;
}
function insertActivity(d, s, { samples, posture, series, ...a }, at = now()) {
  const id=++d.seq;
  try {
    put(SAMPLES+id,pack(a,samples));
    if(posture?.series) put(SAMPLES+id+'p',posture.series);
    if(series?.length) put(SAMPLES+id+'g',series);
  } catch(e){ removeSeries(id);throw e; }
  s.activities.push({ id, at, ...a, ...(posture && { posture: { summary: posture.summary, monitored: true } }), complete: a.complete ? 1 : 0 }); return id;
}
function removeSeries(id){for(const suffix of ['', 'p', 'g']) localStorage.removeItem(SAMPLES+id+suffix);}
const dropSamples=s=>s.activities.forEach(a=>removeSeries(a.id));

const csv = (rows) => '﻿' + rows.map((r) => r.map((v) => /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v).join(',')).join('\r\n');
const SRC = { device: 'do_that', simulated: 'mo_phong' };
const extraUnits = { score:'điểm', width:'cm', height:'cm', spacing:'cm', tolerance:'cm', clothRadius:'cm', slow:'cm/s', fast:'cm/s', duration:'s', seconds:'s', trackTime:'s', arc:'°', goal:'°' };
function csvUnit(key) {
  const k = key.replace(/^(luot_|cau_hinh_)/, '');
  return METRIC[k] ? unitOf(k, 'cm') : extraUnits[k] || '';
}

// Chỉ lọc bản dùng cho báo cáo. Không gán hệ số hiện tại cho dữ liệu thô của buổi cũ.
export function reportSession(s) {
  const activities = s.activities.map(a => {
    if (a.unit === 'cm' || a.format === 'angle') return a;
    const keep = obj => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => !['cm','cm/s'].includes(csvUnit(k))));
    return { ...a, unscaled:true, unit:'', metrics:keep(a.metrics), config:keep(a.config),
      rounds:a.rounds?.map(keep), samples:a.samples?.map(v => a.format === 'xy' ? [v[0],'','',v[3]] : [v[0],'',v[2],'']),
      series:a.series?.map(([t,,, ...rest]) => [t,'','',...rest]) };
  });
  return { ...s, activities, calibrations:s.calibrations.filter(c => c.data.unit === 'cm') };
}
const metricCsv = (p, ss) => csv([['ma_benh_nhan', 'ma_buoi', 'ngay_gio', 'nguon_du_lieu', 'ben_tay', 'bai', 'hoan_tat', 'muc_do', 'thoi_luong_s', 'chi_so', 'gia_tri', 'don_vi_do_dai','dang_bai','bat_dau','ket_thuc','luot','ma_bai','don_vi_chi_so'],
  ...ss.map(reportSession).flatMap((s) => s.activities.flatMap((x) => [...Object.entries(x.metrics).filter(([, v]) => v === null || typeof v === 'number'), ...(x.score != null ? [['score', x.score]] : [])]
    .concat(Object.entries(x.config || {}).filter(([, v]) => typeof v === 'number').map(([k, v]) => ['cau_hinh_' + k, v]))
    .concat(Object.entries(x.posture?.summary || {}).map(([k, v]) => ['tu_the_' + k, v]))
    .concat((x.rounds||[]).flatMap(r=>Object.entries(r).filter(([,v])=>typeof v==='number'||typeof v==='boolean').map(([k,v])=>['luot_'+k,+v,r.index])))
    .map(([k, v, index]) => [p.code, s.code, s.started, SRC[s.source], s.arm === 'L' ? 'trai' : 'phai', x.type, x.complete, x.level ?? '', x.duration, k, v ?? '', k.startsWith('tu_the_') ? '' : x.unit ?? '', x.config?.variant??'',x.started??'',x.ended??'',index??'',x.id,csvUnit(k)])))]);

export const db = {
  /** Lần đầu mở trên trình duyệt này: tạo tài khoản và dữ liệu trình diễn. */
  async init() {
    if (localStorage.getItem(KEY)) return;
    const { seed } = await import('./seed.js'), d = { version: 1, seq: 0, users: [], devices: [], sessions: [], notes: [] };
    await seed(d, { insertUser, insertSession, insertActivity }); write(d);
  },

  // Tài khoản
  async me() { return me(current(read())); },
  async demoAccounts() { return read().users.filter((u) => u.demo).map((u) => ({ username: u.username, name: u.name, role: u.role })); },
  async login({ username, password }) {
    const u = read().users.find((x) => x.username.toLowerCase() === String(username).trim().toLowerCase());
    if (!u || await hashOf(String(password), u.salt) !== u.hash) fail('Tên đăng nhập hoặc mật khẩu không đúng.');
    sessionStorage.setItem(USER, u.id); globalThis.navigator?.storage?.persist?.().catch(() => {});
    return me(u);
  },
  async logout() { sessionStorage.removeItem(USER); },
  async changePassword({ current: old, next }) {
    const id = current(read())?.id, find = (d) => d.users.find((x) => x.id === id), u = find(read());
    if (!u || await hashOf(String(old), u.salt) !== u.hash) fail('Mật khẩu hiện tại không đúng.');
    if (String(next).length < 8) fail('Mật khẩu mới cần ít nhất 8 ký tự.');
    const s = await secret(next), d = read(); Object.assign(find(d), s, { demo: false }); write(d);
  },
  async consent() { const d = read(), u = need(d, 'patient'); u.consent_at = now(); write(d); return me(u); },

  // Hiệu chuẩn thước đo của thiết bị
  async device() { return read().devices.at(-1) ?? null; },
  /** Trục X lưu thành bản ghi mới và bỏ hiệu chuẩn Y cũ, vì đổi chuột hoặc DPI làm cả hai trục thay đổi.
   *  Trục Y được ghép vào bản ghi trục X gần nhất. */
  async saveDevice(x) {
    if (!validRuler(x.trials, x.distance, x.countsPerCm, x.cv) || x.raw !== true || !Number.isFinite(x.dpr)) fail('Kết quả hiệu chuẩn không đạt, không thể lưu.');
    const d = read(), prev = d.devices.at(-1), name = text(x.name, 80, 'tên thiết bị'), at = now();
    if (x.axis === 'y') {
      if (x.baseId != null && x.baseId !== prev?.id) fail('Thước đã thay đổi. Mở lại trang Thiết bị và đo lại trục Y.');
      if (!prev?.countsPerCm) fail('Cần hiệu chuẩn trục X trước khi hiệu chuẩn trục Y.');
      if (Math.abs(prev.dpr - x.dpr) > 0.01) fail('Mức thu phóng trình duyệt khác lúc hiệu chuẩn trục X. Hãy hiệu chuẩn lại trục X trước.');
      d.devices.push({ ...prev, name, id: ++d.seq, ky: x.countsPerCm, cvY: x.cv, distanceY: x.distance, trialsY: x.trials, atY: at, verify: (prev.verify || []).filter((v) => v.axis === 'x') });
    } else d.devices.push({ name, sensorAxis:x.sensorAxis, countsPerCm: x.countsPerCm, cv: x.cv, raw: true, dpr: x.dpr, distance: x.distance, trials: x.trials, id: ++d.seq, at });
    write(d);
  },
  /** Kết quả kiểm tra độ chính xác bằng một khoảng cách khác đã biết trên thước. Giữ 10 lần gần nhất. */
  async verifyDevice(v) {
    const d = read(), dev = d.devices.at(-1); if (!dev) fail('Chưa có hiệu chuẩn thước đo.');
    if (!['x', 'y', 'xy'].includes(v.axis) || !(v.actual > 0 && v.actual <= 100) || !(v.measured >= 0)) fail('Kết quả kiểm tra không hợp lệ.');
    dev.verify = [...(dev.verify || []), { axis: v.axis, actual: v.actual, measured: v.measured, abs: v.abs, rel: v.rel, at: now() }].slice(-10); write(d);
  },

  // Buổi tập
  async startSession({ arm, source, device, calibration, posture, previous }) {
    const d = read(), u = need(d, 'patient'); if (!u.consent_at) fail('Cần đồng ý thu thập dữ liệu trước khi bắt đầu.');
    if (source === 'device') {
      const r = d.devices.at(-1);
      if (!r?.raw || !validRuler(r.trials, r.distance, r.countsPerCm, r.cv) || calibration?.unit !== 'cm' ||
          !device?.rawInput || !Number.isFinite(device.dpr) || Math.abs(r.dpr - device.dpr) > 0.01 ||
          calibration.k !== r.countsPerCm || device.countsPerCm !== r.countsPerCm || ![1, 2].includes(device.dims) ||
          (device.dims === 2 && (!validRuler(r.trialsY, r.distanceY, r.ky, r.cvY) || device.ky !== r.ky))) {
        fail('Hãy hiệu chuẩn thước đo cm trong mục Thiết bị trước khi tập.');
      }
    }
    if (previous) {
      const old = sessionIn(d, previous);
      if (!old.ended && !old.interrupted) {
        if (gameProgress(old).ready) old.ended = now();
        else old.interrupted = now();
      }
    }
    const s = insertSession(d, { patient_id: u.id, arm, source, device, postures: posture ? [postureRec(posture)] : [] }); s.calibrations.push({ id: ++d.seq, at: now(), data: calibration }); write(d);
    return { id: s.id, code: s.code };
  },
  /** Buổi tập này còn mở không. Buổi có thể đã được kết thúc ở một thẻ khác của trình duyệt. */
  isOpen(sid) { const s = read().sessions.find((x) => x.id === Number(sid)); return !!s && !s.ended && !s.interrupted; },
  progress(sid) { return gameProgress(sessionIn(read(), sid)); },
  async addPosture(sid, rec) { const d = read(), s = openIn(d, sid); (s.postures ??= []).push(postureRec(rec)); write(d); },
  async addCalibration(sid, data) { const d = read(); openIn(d, sid).calibrations.push({ id: ++d.seq, at: now(), data }); write(d); },
  async addActivity(sid, a) {
    const d = read(), s = openIn(d, sid);
    if (s.source === 'device' && a.format !== 'angle' && a.unit !== 'cm') fail('Cần hiệu chuẩn thước để lưu số đo bằng cm.');
    if (GAMES.includes(a.type) && ![1, 2].includes(a.level)) fail('Chỉ có mức Dễ và Trung bình.');
    const id = insertActivity(d, s, a);
    try { write(d); } catch (e) { removeSeries(id); throw e; }
  },
  async endSession(sid, note) {
    const d = read(), s = openIn(d, sid), progress = gameProgress(s);
    if (!progress.ready) fail(progress.reason);
    s.ended = now();
    if (note) s.note = text(note, 1000, 'Ghi chú');
    write(d);
  },
  async session(id) {
    const d = read(), s = sessionIn(d, id), p = patientIn(d, s.patient_id);
    s.activities.forEach((a) => { a.series=JSON.parse(localStorage.getItem(SAMPLES+a.id+'g')) || []; a.samples = JSON.parse(localStorage.getItem(SAMPLES + a.id)) || []; if (a.posture) a.posture.series = JSON.parse(localStorage.getItem(SAMPLES + a.id + 'p')) || []; });
    s.postures ??= [];
    return { session: s, patient: pub(p), notes: notesIn(d, p.id).filter((n) => n.session_id === s.id) };
  },

  // Bệnh nhân
  async patients() {
    const d = read(), u = need(d, 'doctor');
    return d.users.filter((p) => p.doctor_id === u.id).map((p) => { const ss = d.sessions.filter((s) => s.patient_id === p.id).sort(byTime); return { ...pub(p), sessions: ss.length, last: ss.at(-1)?.started }; }).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  },
  async patient(id) { const d = read(), p = patientIn(d, id); return { patient: pub(p), sessions: d.sessions.filter((s) => s.patient_id === p.id).sort(byTime), notes: notesIn(d, p.id) }; },
  async addPatient(f) { const d = read(), u = need(d, 'doctor'), row = await insertUser(d, { role: 'patient', doctor_id: u.id, username: f.username, ...infoOf(f) }, f.password); write(d); return { id: row.id }; },
  async updatePlan(id, plan) { const d = read(); need(d, 'doctor'); patientIn(d, id).plan = planOf(plan); write(d); },
  async updateInfo(id, info) { const d = read(); need(d, 'doctor'); Object.assign(patientIn(d, id), infoOf(info)); write(d); },
  async deletePatient(id) {
    const d = read(); need(d, 'doctor'); const p = patientIn(d, id); d.sessions.filter((s) => s.patient_id === p.id).forEach(dropSamples);
    d.sessions = d.sessions.filter((s) => s.patient_id !== p.id); d.notes = d.notes.filter((n) => n.patient_id !== p.id); d.users = d.users.filter((u) => u.id !== p.id); write(d);
  },
  async addNote(pid, f) {
    const d = read(), u = need(d, 'doctor'), p = patientIn(d, pid), sid = f.session_id ? sessionIn(d, f.session_id).id : null;
    d.notes.push({ id: ++d.seq, patient_id: p.id, session_id: sid, doctor: u.name, at: now(), text: text(f.text, 4000, 'nội dung nhận xét'), shared: f.shared ? 1 : 0 }); write(d);
  },
  async overview() {
    const d = read(), u = need(d, 'doctor'), ps = new Map(d.users.filter((p) => p.doctor_id === u.id).map((p) => [p.id, p.name])), ss = d.sessions.filter((s) => ps.has(s.patient_id)).sort(byTime).reverse();
    return { totals: { patients: ps.size, sessions: ss.length, real: ss.filter((s) => s.source === 'device').length, posture: ss.filter((s) => s.activities.some((a) => a.posture)).length, seconds: ss.flatMap((s) => s.activities).reduce((a, x) => a + x.duration, 0) }, recent: ss.slice(0, 8).map((s) => ({ ...s, patient: ps.get(s.patient_id) })) };
  },

  // Xuất tệp: trả về [tên tệp, nội dung]
  async patientCsv(id) { const { patient: p, sessions } = await db.patient(id); return [`${p.code}_tat-ca-buoi.csv`, metricCsv(p, sessions)]; },
  async sessionCsv(id) { const { patient: p, session: s } = await db.session(id); return [`${p.code}_${s.code}_chi-so.csv`, metricCsv(p, [s])]; },
  async motionCsv(id) {
    const { patient: p, session: s } = await db.session(id);
    const row = (a, v) => a.format === 'xy' ? [v[0], v[1], '', a.unit, v[3], v[2], ''] : a.format === 'angle' ? [v[0], '', '', 'do', '', '', v[1] ?? ''] : [v[0], v[1], v[3] ?? '', a.unit, v[2], '', ''];
    const header=['ma_benh_nhan','ma_buoi','nguon_du_lieu','bai','thoi_gian_s','vi_tri','vi_tri_tho','don_vi','doan_ghi','vi_tri_y','goc_khuyu_do','quang_duong','toc_do','goc_bap_tay_do','toc_do_goc_do_s','vai_co_tay_tuong_doi','ma_bai','loai_mau','don_vi_quang_duong','don_vi_toc_do'];
    return [`${p.code}_${s.code}_chuyen-dong.csv`,csv([header,...reportSession(s).activities.flatMap(a=>{
      const prefix=[p.code,s.code,SRC[s.source],a.type];
      const pos=a.samples.map(v=>[...prefix,...row(a,v),'','','','','',a.id,'vi_tri','','']);
      const live=a.series.map(([t,path,speed,upper,elbow,rate,reach,seg])=>[...prefix,t,'','',a.unit,seg,'',elbow??'',path,speed,upper??'',rate??'',reach??'',a.id,'trong_game',a.unit || '',a.unit === 'cm' ? 'cm/s' : '']);
      return pos.concat(live).sort((a,b)=>a[4]-b[4]);
    })])];
  },

  // Sao lưu
  usage() { const used = Object.keys(localStorage).reduce((n, k) => n + k.length + localStorage.getItem(k).length, 0); return { used, limit: LIMIT }; },
  async backup() {
    need(read(), 'doctor'); const t = new Date(), z = (n) => String(n).padStart(2, '0');
    return [`armotion_sao-luu_${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}.json`, JSON.stringify({ app: 'armotion', version: 1, data: Object.fromEntries(keys().map((k) => [k, JSON.parse(localStorage.getItem(k))])) })];
  },
  async restore(json) {
    need(read(), 'doctor'); let b; try { b = JSON.parse(json); } catch { fail('Tệp không đọc được. Hãy chọn tệp sao lưu .json của ARMOTION.'); }
    const d = b?.app === 'armotion' && b.version === 1 && b.data?.[KEY];
    if (!d || !['users', 'sessions', 'devices', 'notes'].every((k) => Array.isArray(d[k])) || !d.users.some((u) => u.role === 'doctor')) fail('Đây không phải tệp sao lưu của ARMOTION.');
    const old = keys().map((k) => [k, localStorage.getItem(k)]), clear = () => keys().forEach((k) => localStorage.removeItem(k));
    clear();
    try { for (const [k, v] of Object.entries(b.data)) if (k === KEY || k.startsWith(SAMPLES)) put(k, v); }
    catch (e) { clear(); old.forEach(([k, v]) => localStorage.setItem(k, v)); throw e; } // không đủ chỗ: trả lại như cũ
    sessionStorage.clear();
  },
  async reset() { need(read(), 'doctor'); keys().forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); await db.init(); },
};
