// Bộ công cụ kiểm thử trên trình duyệt: mở website bằng Chrome có sẵn trên máy, đăng nhập, đi tay cầm, kiểm tra sau mỗi trường hợp.
//   – Khóa chuột được giả lập đúng thứ tự sự kiện của Chrome và chặn mọi cú bấm khi đang khóa, để không lẫn chuột thật của người đang dùng máy.
//   – Đồng hồ của trang chạy nhanh hơn ở bước đặt tâm, để không phải đợi đủ 6 giây ở mỗi bài.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = process.env.E2E_ROOT || fileURLToPath(new URL('../..', import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const ok = (v, msg) => { if (!v) throw new Error(msg); };
export const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: nhận được ${JSON.stringify(a)}, cần ${JSON.stringify(b)}`);
export const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: ${a} khác ${b} quá ${tol}`);

export async function serve(port) {
  const p = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }), base = `http://localhost:${port}`;
  for (let i = 0; i < 40; i++) { try { if ((await fetch(base)).ok) return { base, stop: () => p.kill() }; } catch { await sleep(100); } }
  p.kill(); throw new Error('Không mở được máy chủ thử ở cổng ' + port);
}
export async function browser(args = []) {
  let last; for (const channel of ['chrome', 'msedge']) try { return await chromium.launch({ channel, headless: true, args: ['--use-fake-device-for-media-stream', '--force-color-profile=srgb', ...args] }); } catch (e) { last = e; }
  throw last;
}

/** Chạy trong trang trước mã của website: khóa chuột giả lập, đồng hồ nhanh, đếm vòng vẽ và luồng camera. */
function inject({ speed, store, session, real, fakeModel }) {
  if (!sessionStorage.getItem('e2e.ready')) { for (const [k, v] of Object.entries(store || {})) localStorage.setItem(k, v); for (const [k, v] of Object.entries(session || {})) sessionStorage.setItem(k, v); sessionStorage.setItem('e2e.ready', '1'); }
  // Đồng hồ chỉ chạy nhanh ở bước hiệu chỉnh và đặt tâm. Lúc đo luôn là thời gian thật, để tốc độ và quãng đường tính đúng.
  const now = performance.now.bind(performance); let last = now(), sum = last;
  performance.now = () => { const r = now(), fast = document.querySelector('.stage')?.dataset.state === 'CALIBRATING'; sum += (r - last) * (fast ? speed : 1); last = r; return sum; };
  const T = window.__t = { lockDelay: 15, locks: 0, streams: [], camDelay: 0, raf: new Set(), intervals: new Set(), detect: 0, relocks: 0 };
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => { const id = raf((t) => { T.raf.delete(id); f(t); }); T.raf.add(id); return id; }; window.cancelAnimationFrame = (id) => { T.raf.delete(id); caf(id); };
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window); window.setInterval = (...a) => { const id = si(...a); T.intervals.add(id); return id; }; window.clearInterval = (id) => { T.intervals.delete(id); ci(id); };
  if (!real) {
    let el = null, shield = null;
    const set = (v) => { el = v; if (v) { T.locks++; shield = document.createElement('div'); shield.id = '__shield'; shield.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; document.documentElement.append(shield); } else { shield?.remove(); shield = null; } document.dispatchEvent(new Event('pointerlockchange')); };
    Object.defineProperty(document, 'pointerLockElement', { get: () => el, configurable: true });
    Element.prototype.requestPointerLock = function () { return new Promise((res, no) => setTimeout(() => { if (T.denyUntil > now()) return no(new DOMException('The user has exited the lock before this request was completed.', 'SecurityError')); if (el) return res(); set(this); res(); }, T.lockDelay)); };
    document.exitPointerLock = () => setTimeout(() => el && set(null), 3);
    // Esc thật: trình duyệt tự nhả chuột rồi từ chối giữ lại trong khoảng 1,25 giây. Không khóa thì trang nhận phím Esc.
    T.esc = () => { if (el) { T.denyUntil = now() + 1250; set(null); } else dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); };
  }
  const md = navigator.mediaDevices, gum = md?.getUserMedia?.bind(md);
  if (gum) md.getUserMedia = async (c) => { if (T.camDelay) await new Promise((r) => setTimeout(r, T.camDelay)); const s = await gum(c); T.streams.push(s); return s; };
  T.fakeModel = fakeModel; T.pose = true;
}
/** Mô hình giả cho phần nhận diện: trả về một người ngồi thẳng, đủ đầu, hai vai và cánh tay. */
const MODEL = `export const FilesetResolver = { forVisionTasks: async () => ({}) };
const P = (x, y) => ({ x, y, z: 0, visibility: .95 }), lm = Array.from({ length: 33 }, () => P(.5, .5));
Object.assign(lm, { 0: P(.5, .36), 2: P(.54, .32), 5: P(.46, .32), 7: P(.58, .34), 8: P(.42, .34), 11: P(.68, .62), 12: P(.32, .62), 13: P(.74, .8), 14: P(.26, .8), 15: P(.62, .9), 16: P(.38, .9), 23: P(.62, .98), 24: P(.38, .98) });
export const PoseLandmarker = { createFromOptions: async () => ({ detectForVideo: () => { window.__t.detect++; if(window.__t.bend) lm[13]=P(.82,.68); return { landmarks: window.__t.pose ? [lm] : [] }; } }) };`;

let snap = null;
/** Tạo sẵn một lần dữ liệu trình diễn và một buổi tập đã hiệu chỉnh, rồi dùng lại cho mọi trường hợp. */
export async function prepare(b, base) {
  const c = await b.newContext(), p = await c.newPage(); await p.goto(base + '/#/login'); await p.waitForSelector('text=Bệnh nhân Demo A');
  snap = await p.evaluate(async () => {
    const { db } = await import('/js/store.js'), { DEMO_PASSWORD } = await import('/js/seed.js'), clear = { store: { ...localStorage } };
    await db.login({ username: 'benhnhan', password: DEMO_PASSWORD }); const u = (await db.me()).user;
    const base = { name: 'Tay cầm thử', countsPerCm: 40, cv: 1, raw: true, dpr: 1, distance: 10, trials: Array(6).fill(400) }; await db.saveDevice({ ...base, axis: 'x' }); await db.saveDevice({ ...base, axis: 'y' });
    const posture = { method: 'manual', at: new Date().toISOString(), passed: true, save: true, reason: 'Lý do khác', checks: ['Đã quan sát'] };
    const cal = { unit: 'cm', k: 40, left: 8, right: 9, range: 17, deadZone: .05, deadZoneCounts: 2, p2p: 0, drift: 0, grade: 'good', closingError: 0, countsLeft: 320, countsRight: 360 };
    const c2 = { unit: 'cm', kx: 40, ky: 40, ext: { L: 8, R: 9, U: 6, D: 6 }, deadZoneCounts: 2, p2p: 0, grade: 'good', test: {} };
    const s = await db.startSession({ arm: 'L', source: 'device', device: { name: 'Tay cầm thử', rawInput:true, dpr:1, countsPerCm: 40, ky: 40, dims: 2 }, calibration: cal, posture });
    const cal2 = { circle: { ...c2, kind: 'circle', radius: 4, dir: -1, laps: 1 }, zigzag: { ...c2, kind: 'zigzag', width: 12, height: 8, peaks: 3, dir: 1 } };
    for (const k of Object.values(cal2)) await db.addCalibration(s.id, k);
    return { uid: u.id, sid: s.id, clear, store: { ...localStorage }, user: String(u.id), ses: { ...s, arm: 'L', source: 'device', cal, cal2, done: {} }, posture };
  });
  await c.close(); return snap;
}
const INPUT = { axis: 'x', sign: 1, vsign: -1, dims: 2, tested: true };

/** Mở một phiên bệnh nhân. source: device hoặc simulated. calibrated2: đã hiệu chỉnh hai chiều. open: buổi tập đã mở. */
export async function patient(b, base, { source = 'device', open = true, calibrated2 = true, tested = true, speed = 5, viewport = { width: 1366, height: 768 }, real = false, fakeModel = true, at = '#/p', posture = snap.posture } = {}) {
  const ses = { ...snap.ses, source, ...(calibrated2 ? {} : { cal2: undefined }) }, c = await b.newContext({ viewport, acceptDownloads: true });
  await c.addInitScript(inject, { speed, real, fakeModel, store: { ...snap.store, 'armotion.input': JSON.stringify({ ...INPUT, source, tested }) }, session: { 'armotion.user': snap.user, ...(open && { ['armotion.open.' + snap.uid]: JSON.stringify(ses), ['armotion.posture.' + snap.uid]: JSON.stringify(posture) }) } });
  const p = await c.newPage(); if (fakeModel) await p.route('**/vision_bundle.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: MODEL }));
  return wrap(p, base, at);
}
export async function wrap(p, base, at) {
  p.setDefaultTimeout(6000); p.bad = []; p.base = base;
  p.on('pageerror', (e) => p.bad.push('lỗi JS: ' + e.message)); p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/favicon|Failed to load resource/.test(t)) p.bad.push('console: ' + t.slice(0, 160)); if (/chuyển trạng thái/.test(t)) p.bad.push(t); });
  await p.goto(base + '/' + at); await p.waitForSelector('main h1'); return p;
}

// ── Thao tác như người dùng
export const st = (p) => p.evaluate(() => document.querySelector('.stage')?.dataset.state ?? 'IDLE');
export const until = (p, s) => p.waitForFunction((s) => (document.querySelector('.stage')?.dataset.state ?? 'IDLE') === s, s, { polling: 30 });
export const hash = (p) => p.evaluate(() => location.hash);
export const go = async (p, h, sel = 'main h1') => { await p.evaluate((h) => { location.hash = h; }, h); await p.waitForFunction((h) => location.hash === h && !document.querySelector('main')?.textContent.startsWith('Đang tải'), h); await p.waitForSelector(sel); };
export const nav = (p, name) => p.click(name === 'logo' ? '.brand' : `nav[aria-label="Chính"] a:text-is("${name}")`);
export const press = (p, b) => p.click(`.stage [data-b=${b}]`);
export const esc = (p) => p.evaluate(() => __t.esc());
export const choose = async (p, a) => { await p.click(`dialog[open] [data-a=${a}]`); await p.waitForFunction(() => !document.querySelector('dialog[open]')); };
/** Bấm chuột vào giữa màn hình, sau một nhịp ngắn như người thật. */
export const click = async (p, x = 683, y = 400) => { await sleep(80); await p.mouse.click(x, y); };
/** Di chuột thật qua sự kiện mousemove, theo đường gấp khúc các điểm tính bằng cm so với mốc 0. steps: số khung hình mỗi đoạn. */
export const move = (p, pts, steps = 14) => p.evaluate(async ([pts, steps]) => {
  const { motion: m } = await import('/js/motion.js'), feed = (x, y) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y }));
  for (const [x, y] of pts) { const a = m.rx, b = m.ry; for (let i = 1; i <= steps; i++) { if (!m.connected) return; const tx = Math.round(a + (x * 40 - a) * i / steps), ty = Math.round(b + (y * 40 - b) * i / steps); if (tx !== m.rx || ty !== m.ry) { if (m.source === 'device') feed(tx - m.rx, -(ty - m.ry)); else m.feed(tx - m.rx, -(ty - m.ry)); } await new Promise(requestAnimationFrame); } }
}, [pts, steps]);
export const ring = (R, laps = 1, dir = -1, n = 40) => Array.from({ length: Math.round(n * laps) + 2 }, (_, i) => { const a = (90 + dir * i * 360 / n) * Math.PI / 180; return [R * Math.cos(a), R * Math.sin(a)]; });
export const zig = (peaks, w = 12, h = 8) => Array.from({ length: peaks + 2 }, (_, i) => [-w / 2 + i * w / (peaks + 1), i === 0 || i === peaks + 1 ? 0 : (i % 2 ? 1 : -1) * h / 2]);
const PAGE = { game: '#/p/game', rom: '#/p/assess', speed: '#/p/assess', control: '#/p/assess', circle: '#/p/assess', circleGame: '#/p/assess', sweep: '#/p/assess', zigzag: '#/p/assess', wipeGame: '#/p/assess' };
/** Mở màn hình bài tập tới bảng giới thiệu. */
export async function openTask(p, t) {
  if (await hash(p) !== PAGE[t]) await go(p, PAGE[t]);
  await p.click(t === 'game' ? 'main form button[type=submit]' : ['rom', 'speed', 'control'].includes(t) ? `[data-t=${t}]` : `[data-t2=${t}]`); await until(p, 'READY');
}
/** Bấm Bắt đầu hoặc Tiếp tục, đặt tâm bằng Space, đợi tới lúc đo. */
export async function begin(p) { await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await until(p, 'RUNNING'); await p.waitForSelector('.stage .stat span'); }
export const play = async (p, t) => { await openTask(p, t); await begin(p); };
export const stat = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.stage .stat span')].map((s) => [s.querySelector('small').textContent, s.textContent.slice(s.querySelector('small').textContent.length)])));
/** Các bài đã lưu trong buổi đang mở, đọc thẳng từ bộ nhớ trình duyệt. */
export const saved = (p) => p.evaluate((sid) => JSON.parse(localStorage.getItem('armotion.db')).sessions.find((s) => s.id === sid).activities.map(({ samples, ...a }) => a), snap.sid);
export const SNAP = () => snap;

/** Điều kiện nghiệm thu chung, chạy sau mỗi trường hợp: trang phản hồi, bấm được menu, không còn gì chạy ngầm. */
export async function healthy(p, { page = 'Lịch sử', h1 = 'Lịch sử luyện tập' } = {}) {
  await p.waitForFunction(() => !document.querySelector('.stage') && !document.querySelector('dialog[open]'), null, { timeout: 3000 }).catch(() => { throw new Error('còn màn hình bài tập hoặc hộp thoại chắn trang'); });
  if (page) { await nav(p, page); await p.waitForFunction((t) => document.querySelector('main h1')?.textContent === t, h1, { timeout: 3000 }).catch(() => { throw new Error('bấm menu không chuyển trang'); }); }
  await sleep(60);
  const s = await p.evaluate(async () => { const { motion } = await import('/js/motion.js'), { cam } = await import('/js/posture.js'), m = document.querySelector('#main');
    return { lock: !!document.pointerLockElement, wanted: motion.wanted, connected: motion.connected, stages: document.querySelectorAll('.stage').length, inert: m.hasAttribute('inert'), overflow: document.body.style.overflow, navOn: document.body.classList.contains('nav-on'), cams: __t.streams.filter((x) => x.active).length, cam: cam.on, raf: __t.raf.size, intervals: __t.intervals.size, disabled: [...document.querySelectorAll('nav a, #out')].some((e) => e.disabled) }; });
  eq(s, { lock: false, wanted: false, connected: false, stages: 0, inert: false, overflow: '', navOn: false, cams: 0, cam: false, raf: 0, intervals: 0, disabled: false }, 'sau khi rời bài'); ok(!p.bad.length, p.bad.join(' | '));
}
