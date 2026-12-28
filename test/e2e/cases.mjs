// 55 trường hợp trong yêu cầu nghiệm thu, và phần bổ sung cho những lỗi đã tái hiện được trên bản cũ.
// Mỗi trường hợp chạy trong một phiên trình duyệt riêng. x.patient(...) mở sẵn một bệnh nhân đã hiệu chỉnh.
import * as K from './kit.mjs';
const { ok, eq, near, sleep, go, nav, press, esc, choose, click, move, ring, zig, openTask, begin, play, stat, saved, healthy, until, st, hash } = K;

const say = (p, t) => p.waitForFunction((t) => document.querySelector('.stage .say')?.textContent.includes(t), t);
const free = async (p, msg) => { await p.waitForFunction(() => !document.pointerLockElement, null, { timeout: 1000 }).catch(() => {}); const s = await p.evaluate(() => ({ lock: !!document.pointerLockElement, panel: !!document.querySelector('.panel') })); eq(s, { lock: false, panel: true }, msg); await p.click('nav[aria-label="Chính"] a >> nth=0', { trial: true }); };
/** Đang làm dở: bấm chuột để tạm dừng, bấm một mục trên menu, chọn kết thúc và chuyển trang. */
const leave = async (p, name) => { if (await st(p) !== 'PAUSED') { await click(p); await until(p, 'PAUSED'); } await free(p, 'khi tạm dừng'); await nav(p, name); await p.waitForSelector('dialog[open]'); await choose(p, 'leave'); await until(p, 'IDLE'); };
const title = (p, t) => p.waitForFunction((t) => document.querySelector('main h1')?.textContent.startsWith(t), t);
const mem = (p) => p.evaluate(async () => { const { S } = await import('/js/state.js'), { motion } = await import('/js/motion.js'); return { ses: S.session && { id: S.session.id, cal: S.session.cal, cal2: S.session.cal2, done: S.session.done }, scale: motion.scale && [motion.scale.countsPerCm, motion.scale.ky], dir: [motion.axis, motion.sign, motion.vsign, motion.dims, motion.tested] }; });
const level = (p, name, v) => p.check(`[name=${name}][value="${v}"]`);

// Các bước hiệu chỉnh
const calLR = async (p) => { await go(p, '#/p/calib', 'main form'); await p.click('main form button[type=submit]'); await until(p, 'READY'); };
const cal2 = async (p, k) => { await go(p, '#/p/assess', `[data-c=${k}]`); await p.click(`[data-c=${k}]`); await until(p, 'READY'); };
const centre = async (p, next) => { await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await say(p, next); };
const fourWays = async (p) => { for (const [d, next] of [[[-8, 0], 'PHẢI'], [[9, 0], 'LÊN'], [[0, 6], 'XUỐNG'], [[0, -6], '']]) { await move(p, [d], 8); await p.keyboard.press('Space'); if (next) await say(p, next); await move(p, [[0, 0]], 5); } };
// Đi tay trong các bài. Giữ một lát ở điểm bắt đầu vì bài yêu cầu giữ 0,25 giây.
// Làm dở thì nán lại thêm, vì dưới một giây website không coi là dữ liệu đáng lưu.
const doCircle = async (p, { R = 4, laps = 1, part = 1, n = 5 } = {}) => { await move(p, [[0, R]], 10); await sleep(420); const r = ring(R, laps); await move(p, part < 1 ? r.slice(1, Math.round(r.length * part)) : r, n); if (part < 1) await sleep(700); };
const doWipe = async (p, legs = 4, { peaks = 3, n = 24 } = {}) => { const z = zig(peaks); await move(p, [z[0]], 10); await sleep(420); await move(p, z.slice(1, legs + 1), n); if (legs < 4) await sleep(700); };
const result = async (p) => { await p.waitForFunction(() => ['COMPLETED', 'CANCELLED'].includes(document.querySelector('.stage')?.dataset.state) && document.querySelector('.panel .note.good')); return st(p); };
/** Ảnh điểm của khung vẽ bài tập. */
const pixels = (p, f, arg) => p.evaluate(`(async () => { const c = document.querySelector('.stage .main > canvas'), g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h).data, at = (x, y) => { const i = 4 * (Math.round(y) * w + Math.round(x)); return [d[i], d[i + 1], d[i + 2]]; }; return (${f})({ w, h, d, at }, ${JSON.stringify(arg)}); })()`);
const cloth = (p) => pixels(p, `({ w, h, d }) => { let n = 0, X = 0, Y = 0; for (let y = 66; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = 4 * (y * w + x); if (d[i + 2] > 140 && d[i] < 120 && d[i + 2] - d[i] > 70) { n++; X += x; Y += y; } } return { x: X / n, y: Y / n, n }; }`);
/** Đo vòng tròn trên ảnh thật: tìm mép ngoài cùng của đường mẫu xanh lá, hoặc của quỹ đạo xanh dương nằm trùng lên nó, theo bốn hướng. */
const circleSize = (p) => pixels(p, `({ w, h, at }) => { const green = (x, y) => { const [r, g, b] = at(x, y), is = (R, G, B) => Math.abs(r - R) < 26 && Math.abs(g - G) < 26 && Math.abs(b - B) < 26; return is(29, 127, 73) || is(31, 111, 196); }, cx = Math.round(w / 2), cy = Math.round(h / 2); const far = (dx, dy) => { let last = 0; for (let k = 30; k < Math.max(w, h); k++) { const x = cx + dx * k, y = cy + dy * k; if (x < 0 || y < 0 || x >= w || y >= h) break; if (green(x, y)) last = k; } return last; }; const c = Math.cos(.24), s = Math.sin(.24); return { w, h, R: far(c, s), L: far(-c, -s), D: far(-s, c), U: far(s, -c) }; }`); // lệch gần 14° để tránh cả vòng sáng nhấp nháy ở điểm bắt đầu, ngôi sao và mũi tên

export const CASES = [
['XY02', 'Trang Trò chơi mở đúng hai trò sau hiệu chỉnh', async x => {
  const p = await x.patient(); await go(p,'#/p/game');
  for (const type of ['circleGame','wipeGame']) {
    await p.click('[data-play='+type+']'); await until(p,'READY');
    if (type==='wipeGame') ok((await p.textContent('.stage')).includes('WAITER SIMULATOR'),'tên trò chơi');
    await begin(p); await leave(p,'Trò chơi');
  }
  await healthy(p);
}],
['XY03', 'Chỉ đi ngang không tự mở bài hai chiều', async x => {
  const p = await x.patient(); await go(p,'#/p/device','#test'); await p.click('#test'); await press(p,'go'); await until(p,'CALIBRATING');
  await move(p,[[5,0],[-5,0],[3,0]],12); await say(p,'LÊN'); await p.keyboard.press('n'); await p.keyboard.press('Space'); await until(p,'IDLE');
  await go(p,'#/p/game'); eq(await p.locator('[data-play]').count(),0,'chưa có trục Y');
  ok((await p.textContent('main')).includes('WAITER SIMULATOR'),'vẫn hiện tên bài');
  await healthy(p);
}],
['XY01', 'Nhận trục Y sau khi đi ngang dài và kéo về đúng điểm xuất phát', async x => {
  const p = await x.patient({ calibrated2: false });
  await go(p, '#/p/device', '#test'); await p.click('#test'); await press(p,'go'); await until(p,'CALIBRATING');
  await move(p, [[8,0],[-8,0]], 16); await say(p,'LÊN');
  await move(p, [[-8,4]], 8); await say(p,'XUỐNG');
  await move(p, [[-8,0]], 8); await say(p,'hai chiều');
  await p.keyboard.press('Space'); await until(p,'IDLE'); eq((await mem(p)).dir,['x',1,-1,2,true],'X và Y');
  await healthy(p);
}],
// ── NHÓM A – HIỆU CHỈNH
['TC01', 'Đang hiệu chỉnh chuột thì quay về trang chủ', async (x) => { const p = await x.patient(), m = await mem(p); await calLR(p); await centre(p, 'TRÁI'); await move(p, [[-6, 0]]); await leave(p, 'Trang chủ'); await title(p, 'Xin chào'); eq(await mem(p), m, 'hiệu chỉnh cũ phải còn nguyên'); await healthy(p); }],
['TC02', 'Đang hiệu chuẩn khoảng cách thì chuyển sang lịch sử', async (x) => { const p = await x.patient(); await go(p, '#/p/device', '#test'); await p.click('main form button[type=submit]'); await until(p, 'READY'); await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await move(p, [[10, 0]]); await p.keyboard.press('Space'); await say(p, 'Lượt 2'); await leave(p, 'Lịch sử'); await title(p, 'Lịch sử'); eq((await mem(p)).scale, [40, 40], 'hệ số thước cũ'); await healthy(p, { page: 'Cá nhân', h1: 'Thông tin cá nhân' }); }],
['TC03', 'Đang hiệu chỉnh vị trí trung tâm thì nhấn ESC', async (x) => { const p = await x.patient(); await calLR(p); await press(p, 'go'); await until(p, 'CALIBRATING'); await esc(p); await until(p, 'PAUSED'); await free(p, 'sau Esc'); await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await say(p, 'TRÁI'); await esc(p); await until(p, 'PAUSED'); await press(p, 'x'); await healthy(p); }],
['TC04', 'Đang hiệu chỉnh đường tròn thì chuyển sang ziczac', async (x) => { const p = await x.patient(); await cal2(p, 'circle'); await centre(p, 'TRÁI'); await move(p, [[-6, 0]]); await leave(p, 'Kiểm tra'); await p.click('[data-c=zigzag]'); await until(p, 'READY'); eq(await p.locator('.stage').count(), 1, 'số màn hình đang mở'); await centre(p, 'TRÁI'); await click(p); await until(p, 'PAUSED'); await press(p, 'x'); await healthy(p); }],
['TC05', 'Đang hiệu chỉnh ziczac thì chuyển sang đường tròn', async (x) => { const p = await x.patient(); await cal2(p, 'zigzag'); await centre(p, 'TRÁI'); await fourWays(p); await say(p, 'Bắt đầu'); await leave(p, 'Kiểm tra'); await p.click('[data-c=circle]'); await until(p, 'READY'); await centre(p, 'TRÁI'); await click(p); await until(p, 'PAUSED'); await press(p, 'x'); await healthy(p); }],
['TC06', 'Thoát hiệu chỉnh giữa chừng rồi vào hiệu chỉnh lại', async (x) => { const p = await x.patient(); await calLR(p); await centre(p, 'TRÁI'); await move(p, [[-5, 0]]); await leave(p, 'Lịch sử');
  await calLR(p); await centre(p, 'TRÁI'); await move(p, [[-7, 0]]); await p.keyboard.press('Space'); await say(p, 'PHẢI'); await click(p); await until(p, 'PAUSED'); // tạm dừng giữa chừng: bên trái đã đo phải còn
  await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await say(p, 'PHẢI'); await move(p, [[8, 0]]); await p.keyboard.press('Space'); await say(p, 'trở về'); await move(p, [[0, 0]]); await p.keyboard.press('Space'); await press(p, 'ok'); await title(p, 'Chọn bài tập');
  const c = (await mem(p)).ses.cal; near(c.left, 7, .2, 'giới hạn trái'); near(c.right, 8, .2, 'giới hạn phải'); await healthy(p); }],
['TC07', 'Nhấn liên tục nút bắt đầu hiệu chỉnh nhiều lần', async (x) => { const p = await x.patient(); await go(p, '#/p/calib', 'main form'); await p.click('main form button[type=submit]', { clickCount: 6 }); eq(await p.locator('.stage').count(), 1, 'số màn hình'); if (await st(p) === 'READY') await p.evaluate(() => { const b = document.querySelector('.stage [data-b=go]'); for (let i = 0; i < 6; i++) b.click(); }); await until(p, 'CALIBRATING'); await sleep(150); eq([await p.locator('.stage').count(), await p.evaluate(() => __t.locks)], [1, 1], 'số màn hình và số lần khóa chuột'); await p.keyboard.press('Space'); await say(p, 'TRÁI'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC08', 'Chưa hiệu chỉnh xong nhưng chọn bắt đầu trò chơi', async (x) => { let p = await x.patient({ calibrated2: false }); await go(p, '#/p/assess'); eq(await p.evaluate(() => ['circleGame', 'wipeGame', 'circle', 'zigzag'].map((t) => document.querySelector(`[data-t2=${t}]`).disabled)), [true, true, true, true], 'nút bị khóa'); ok((await p.textContent('main')).includes('Cần bấm Hiệu chỉnh'), 'phải nói rõ vì sao nút bị khóa'); await healthy(p);
  p = await x.patient({ open: false }); await nav(p, 'Trò chơi'); await p.waitForFunction(() => location.hash === '#/p/posture'); await healthy(p); }],

// ── NHÓM B – TRÒ CHƠI
['TC09', 'Đang chơi trái – phải thì chuyển sang đường tròn', async (x) => { const p = await x.patient(); await play(p, 'game'); await move(p, [[4, 0], [-4, 0]]); await leave(p, 'Kiểm tra'); await play(p, 'circleGame'); eq(await p.locator('.stage').count(), 1, 'số trò chơi đang chạy'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC10', 'Đang chơi đường tròn thì chuyển sang lau bàn', async (x) => { const p = await x.patient(); await play(p, 'circleGame'); await doCircle(p, { part: .4 }); await leave(p, 'Kiểm tra'); await play(p, 'wipeGame'); await doWipe(p, 1); eq((await stat(p))['Điểm đã qua'], '1/4', 'điểm đã qua'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC11', 'Đang chơi lau bàn thì chuyển sang trái – phải', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p, 2); await leave(p, 'Trò chơi'); await title(p, 'Thu hoạch'); await play(p, 'game'); await sleep(200); eq(await st(p), 'RUNNING', 'trạng thái'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC12', 'Đang chơi thì mở lịch sử luyện tập', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await leave(p, 'Lịch sử'); await title(p, 'Lịch sử'); await healthy(p, { page: 'Trang chủ', h1: 'Xin chào, Bệnh nhân Demo A' }); }],
['TC13', 'Đang chơi thì mở hồ sơ bệnh nhân', async (x) => { const p = await x.patient(); await play(p, 'circleGame'); await leave(p, 'Cá nhân'); await title(p, 'Thông tin cá nhân'); await healthy(p); }],
['TC14', 'Đang chơi thì quay về trang chủ', async (x) => { const p = await x.patient(); await play(p, 'game'); await click(p); await until(p, 'PAUSED'); await nav(p, 'logo'); await choose(p, 'leave'); await p.waitForFunction(() => location.hash === '#/'); await title(p, 'Đo từng'); await healthy(p); }],
['TC15', 'Đang chơi thì nhấn ESC', async (x) => { for (const source of ['device', 'simulated']) { const p = await x.patient({ source }); await play(p, 'wipeGame'); const n = await p.evaluate(() => __t.locks); await esc(p); await until(p, 'PAUSED'); await free(p, 'sau Esc'); await sleep(900); eq([await st(p), await p.evaluate(() => __t.locks)], ['PAUSED', n], 'không được tự khóa lại chuột'); await press(p, 'x'); await healthy(p); } }],
['TC16', 'Tạm dừng rồi tiếp tục nhiều lần liên tiếp', async (x) => { const p = await x.patient(), z = zig(3); await play(p, 'wipeGame'); await doWipe(p, 2);
  for (let i = 0; i < 5; i++) { await click(p); await until(p, 'PAUSED'); const a = await stat(p); await sleep(350); eq(await stat(p), a, 'số liệu đổi trong lúc nghỉ'); await begin(p); const b = await stat(p); eq([b['Điểm đã qua'], b['Mặt bàn sạch'], b['Điểm số']], [a['Điểm đã qua'], a['Mặt bàn sạch'], a['Điểm số']], 'mất tiến trình sau khi tiếp tục'); }
  await move(p, [z[2]], 10); await sleep(420); await move(p, [z[3], z[4]], 24); eq(await result(p), 'COMPLETED', 'kết thúc'); const a = (await saved(p)).at(-1); eq([a.pauses, a.metrics.pauses, a.rounds[0].pauses, a.complete], [5, 5, 5, 1], 'số lần tạm dừng'); await press(p, 'x'); await healthy(p); }],
['TC17', 'Tạm dừng rồi chuyển sang trò chơi khác', async (x) => { const p = await x.patient(); await play(p, 'circleGame'); await esc(p); await until(p, 'PAUSED'); await nav(p, 'Trò chơi'); await choose(p, 'stay'); eq(await st(p), 'PAUSED', 'chọn tiếp tục thì ở lại'); await nav(p, 'Trò chơi'); await choose(p, 'leave'); await play(p, 'game'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC18', 'Chơi lại ngay sau khi kết thúc', async (x) => { const p = await x.patient(); await play(p, 'circleGame'); await doCircle(p); eq(await result(p), 'COMPLETED', 'ván một'); await press(p, 'again'); await until(p, 'READY'); await begin(p); const s = await stat(p); eq([s['Điểm'], s['Vòng'], s['Tiến trình'], s['Thời gian']], ['0', '0/1', '0%', '0 giây'], 'ván mới phải bắt đầu từ 0'); await doCircle(p); eq(await result(p), 'COMPLETED', 'ván hai'); eq((await saved(p)).filter((a) => a.type === 'circleGame').length, 2, 'số bản ghi'); await press(p, 'x'); await healthy(p); }],
['TC19', 'Kết thúc giữa chừng rồi bắt đầu lại cùng trò chơi', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p, 2); await click(p); await until(p, 'PAUSED'); await press(p, 'end'); eq(await result(p), 'CANCELLED', 'kết thúc sớm'); await press(p, 'again'); await begin(p); eq((await stat(p))['Mặt bàn sạch'], '0%', 'bàn phải bẩn lại'); await doWipe(p); eq(await result(p), 'COMPLETED', 'chơi lại'); eq((await saved(p)).map((a) => a.complete), [0, 1], 'nhãn hoàn thành'); await press(p, 'x'); await healthy(p); }],
['TC20', 'Nhấn liên tục nút bắt đầu, tạm dừng và kết thúc', async (x) => { const p = await x.patient(); await openTask(p, 'wipeGame');
  await p.evaluate(async () => { const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms)), key = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { const k = rnd(); if (k < .4) (q('.stage [data-b=go]') || q('.stage [data-b=again]'))?.click(); else if (k < .55) key(' '); else if (k < .7) __t.esc(); else if (k < .8) q('.stage .pausebtn')?.click(); else if (k < .9) q('.stage [data-b=end]')?.click(); else q('.stage [data-b=again]')?.click(); await w(25); } });
  eq(await p.locator('.stage').count(), 1, 'số màn hình'); const a = await saved(p); eq(new Set(a.map((y) => y.at + y.duration)).size, a.length, 'bản ghi trùng'); if (['CALIBRATING', 'RUNNING'].includes(await st(p))) { await sleep(800); await click(p); await until(p, 'PAUSED'); } await nav(p, 'Trang chủ'); await sleep(120); if (await p.locator('dialog[open]').count()) await choose(p, 'leave'); await healthy(p); }],
['TC21', 'Chuyển đổi liên tục giữa ba trò chơi 12 lần', async (x) => { const p = await x.patient(), T = ['game', 'circleGame', 'wipeGame']; for (let i = 0; i < 12; i++) { const t = T[i % 3]; await play(p, t); eq(await p.locator('.stage').count(), 1, 'số trò chơi đang chạy'); await move(p, [[2, 1]], 4); await leave(p, t === 'wipeGame' ? 'Trò chơi' : 'Kiểm tra'); } eq(await p.evaluate(() => __t.locks), 12, 'số lần khóa chuột'); await healthy(p); }, 60],
['TC22', 'Chơi xong một trò rồi bắt đầu trò khác, không tải lại trang', async (x) => { const p = await x.patient(); await p.evaluate(() => { window.__same = 1; }); await play(p, 'circleGame'); await doCircle(p); eq(await result(p), 'COMPLETED', 'đường tròn'); await press(p, 'x'); await play(p, 'wipeGame'); await doWipe(p); eq(await result(p), 'COMPLETED', 'lau bàn'); eq([await p.evaluate(() => window.__same), (await saved(p)).map((a) => a.type)], [1, ['circleGame', 'wipeGame']], 'bản ghi'); await press(p, 'x'); await healthy(p); }],

// ── NHÓM C – WEBCAM
['TC23', 'Đang kiểm tra webcam thì chuyển chức năng khác', async (x) => { const p = await x.patient(); await openCam(p); await nav(p, 'Thiết bị'); await title(p, 'Kiểm tra thiết bị'); eq(await live(p), 0, 'luồng camera còn mở'); await healthy(p); }],
['TC24', 'Từ chối cấp quyền webcam', async (x) => { const p = await x.patient({ deny: true }); await go(p, '#/p/posture', '#camb'); await p.click('#camb'); await p.click('[data-a=save]'); await p.waitForFunction(() => document.querySelector('#vmsg').textContent.includes('chưa cho phép')); await p.click('#manual'); await p.click('dialog [data-close]'); await p.click('#camb'); await sleep(200); ok((await p.textContent('#vmsg')).includes('chưa cho phép'), 'thử lại vẫn phải báo lý do'); await healthy(p); }],
['TC25', 'Bật và tắt webcam nhiều lần', async (x) => { const p = await x.patient(); await openCam(p); for (let i = 0; i < 6; i++) { await p.click('#camb'); eq(await live(p), 0, 'tắt lần ' + i); await p.click('#camb'); await p.waitForFunction(() => document.querySelector('#camtag').textContent === 'Camera đang hoạt động'); eq(await live(p), 1, 'bật lần ' + i); }
  await p.evaluate(async () => { __t.camDelay = 60; for (let i = 0; i < 9; i++) { document.querySelector('#camb').click(); await new Promise((r) => setTimeout(r, 35)); } __t.camDelay = 0; }); await sleep(400); ok(await live(p) <= 1, 'bấm dồn dập phải còn tối đa một luồng'); const n = await p.evaluate(async () => { const a = __t.detect; await new Promise((r) => setTimeout(r, 1000)); return __t.detect - a; }); ok(n <= 14, `chạy chồng nhiều vòng nhận diện: ${n} lần mỗi giây`); await nav(p, 'Trang chủ'); eq(await live(p), 0, 'rời trang'); await healthy(p); }],
['TC26', 'Đang nhận diện đầu và vai thì quay về trang chủ', async (x) => { const p = await x.patient(); await openCam(p); await p.waitForFunction(() => !document.querySelector('#refb').disabled); await p.click('#refb'); await p.waitForFunction(() => document.querySelector('#ph').textContent.includes('3/3')); await nav(p, 'Trang chủ'); await title(p, 'Xin chào'); eq(await live(p), 0, 'luồng camera'); await healthy(p); }],
['TC27', 'Đang dùng webcam thì mất tín hiệu camera', async (x) => { let p = await x.patient(); await openCam(p); await cut(p); await p.waitForFunction(() => document.querySelector('#vmsg').textContent.includes('Mất tín hiệu')); await p.click('#camb'); await p.waitForFunction(() => document.querySelector('#camtag').textContent === 'Camera đang hoạt động'); await healthy(p);
  p = await x.patient({ camera: true }); await play(p, 'rom'); await p.waitForFunction(() => __t.detect > 3 && document.querySelector('#ps')?.textContent.includes('đạt')); await cut(p); await p.waitForFunction(() => document.querySelector('#ps').textContent.includes('Mất tín hiệu')); eq(await st(p), 'RUNNING', 'mất camera không làm dừng bài'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC28', 'Thoát màn hình webcam rồi quay lại sử dụng', async (x) => { const p = await x.patient(); await openCam(p); await nav(p, 'Lịch sử'); await title(p, 'Lịch sử'); await openCam(p); await p.waitForFunction(() => !document.querySelector('#refb').disabled); await p.click('#refb'); await p.waitForFunction(() => !document.querySelector('#okb').disabled); await p.click('#okb'); await title(p, 'Chọn bài tập'); eq(await live(p), 0, 'xác nhận xong phải tắt camera'); await healthy(p); }],
['TC29', 'Webcam không chạy ngầm sau khi đã thoát', async (x) => { const p = await x.patient(); await p.evaluate(() => { __t.camDelay = 300; }); await go(p, '#/p/posture', '#camb'); await p.click('#camb'); await p.click('[data-a=save]'); await sleep(60); await nav(p, 'Lịch sử'); await sleep(700); const a = await p.evaluate(() => [__t.streams.length, __t.streams.filter((s) => s.active).length, __t.detect]); eq(a, [1, 0, 0], 'rời trang khi camera đang mở'); await p.evaluate(() => { __t.camDelay = 0; }); await openCam(p); await nav(p, 'Trang chủ'); const n = await p.evaluate(() => __t.detect); await sleep(500); eq(await p.evaluate(() => __t.detect), n, 'vẫn còn nhận diện ngầm'); await healthy(p); }],

// ── NHÓM D – ĐIỀU HƯỚNG VÀ TRÌNH DUYỆT
['TC30', 'Nhấn nút Back của trình duyệt khi đang chơi', async (x) => { const p = await x.patient(); await nav(p, 'Lịch sử'); await title(p, 'Lịch sử'); await nav(p, 'Kiểm tra'); await title(p, 'Chọn'); await play(p, 'circleGame'); await doCircle(p, { part: .5 }); const before = await stat(p); await p.evaluate(() => history.back()); await p.waitForSelector('dialog[open]'); await choose(p, 'stay'); eq([await hash(p), await st(p)], ['#/p/assess', 'PAUSED'], 'chọn tiếp tục thì ở lại đúng trang'); eq((await stat(p))['Tiến trình'], before['Tiến trình'], 'tiến trình');
  await begin(p); eq(await st(p), 'RUNNING', 'tiếp tục được'); await p.evaluate(() => history.back()); await p.waitForSelector('dialog[open]'); await sleep(100); eq(await p.locator('dialog[open]').count(), 1, 'số hộp thoại'); await choose(p, 'leave'); await title(p, 'Lịch sử'); await healthy(p, { page: 'Trang chủ', h1: 'Xin chào, Bệnh nhân Demo A' }); }],
['TC31', 'Nhấn Forward sau khi đã quay lại', async (x) => { const p = await x.patient(); await nav(p, 'Trò chơi'); await title(p, 'Thu hoạch'); await play(p, 'game'); await p.evaluate(() => history.back()); await choose(p, 'leave'); await title(p, 'Xin chào'); await p.evaluate(() => history.forward()); await title(p, 'Thu hoạch'); eq(await st(p), 'IDLE', 'bài cũ không được tự mở lại'); await play(p, 'game'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC32', 'Chuyển sang tab khác rồi quay lại', async (x) => { for (const source of ['device', 'simulated']) { const p = await x.patient({ source }); await play(p, 'wipeGame'); await doWipe(p, 1); await away(p, true); await until(p, 'PAUSED'); const a = await stat(p); await sleep(600); await away(p, false); await sleep(200); eq([await st(p), await stat(p)], ['PAUSED', a], 'quay lại phải đang tạm dừng, thời gian không chạy'); await begin(p); eq((await stat(p))['Điểm đã qua'], a['Điểm đã qua'], 'không làm lại từ đầu'); await leave(p, 'Trang chủ'); await healthy(p); } }],
['TC33', 'Thu nhỏ cửa sổ trình duyệt rồi mở lại', async (x) => { const p = await x.patient({ source: 'simulated' }); await play(p, 'game'); await p.evaluate(() => dispatchEvent(new Event('blur'))); await until(p, 'PAUSED'); await away(p, true); await sleep(200); await away(p, false); eq(await st(p), 'PAUSED', 'trạng thái'); await free(p, 'mở lại cửa sổ'); await begin(p); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC34', 'Thay đổi kích thước cửa sổ khi đang chơi', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p, 2); const a = await stat(p); for (const [w, h] of [[1000, 640], [1600, 900], [820, 900], [1366, 768]]) { await p.setViewportSize({ width: w, height: h }); await sleep(200); const s = await p.evaluate(() => { const c = document.querySelector('.stage .main > canvas'), m = document.querySelector('.stage .main'); return [c.width, c.height, m.clientWidth, m.clientHeight, document.documentElement.scrollWidth <= innerWidth]; }); eq(s.slice(0, 2), s.slice(2, 4), `khung vẽ ở ${w}×${h}`); ok(s[4], 'tràn ngang'); } eq(await st(p), 'RUNNING', 'vẫn đang chơi'); const b = await stat(p); eq([b['Điểm đã qua'], b['Mặt bàn sạch']], [a['Điểm đã qua'], a['Mặt bàn sạch']], 'tiến trình'); await move(p, [zig(3)[3], zig(3)[4]], 24); eq(await result(p), 'COMPLETED', 'chơi tiếp tới hết'); await press(p, 'x'); await healthy(p); }],
['TC35', 'Vào và thoát toàn màn hình', async (x) => { const p = await x.patient({ source: 'simulated' }); await openTask(p, 'circleGame'); await press(p, 'fs'); await p.waitForFunction(() => !!document.fullscreenElement); await begin(p); await p.evaluate(() => document.exitFullscreen()); await until(p, 'PAUSED'); await free(p, 'thoát toàn màn hình'); await begin(p); await leave(p, 'Trang chủ'); eq(await p.evaluate(() => !!document.fullscreenElement), false, 'toàn màn hình'); await healthy(p); }],
['TC36', 'Đăng xuất khi đang thực hiện bài tập', async (x) => { const p = await x.patient(); await play(p, 'circle'); await doCircle(p, { part: .6, n: 7 }); await click(p); await until(p, 'PAUSED'); await p.click('#out'); await choose(p, 'stay'); eq(await st(p), 'PAUSED', 'ở lại'); await p.click('#out'); await choose(p, 'leave'); await p.waitForSelector('a[href="#/login"]'); eq([await hash(p), await st(p), await p.evaluate(async () => (await import('/js/state.js')).S.user)], ['#/', 'IDLE', null], 'sau đăng xuất'); eq((await saved(p)).map((a) => [a.type, a.complete]), [['circle', 0]], 'phần đã làm'); await healthy(p, { page: null }); }],
['TC37', 'Đăng nhập bệnh nhân khác sau khi thoát bài tập', async (x) => { const p = await x.patient(); await play(p, 'game'); await click(p); await until(p, 'PAUSED'); await p.click('#out'); await choose(p, 'leave'); await p.click('a[href="#/login"]'); await p.click('text=Bệnh nhân Demo B'); await title(p, 'Đồng ý'); await p.check('main input[type=checkbox]'); await p.click('main button[type=submit]'); await title(p, 'Xin chào, Bệnh nhân Demo B'); const m = await mem(p); eq(m.ses, null, 'không được thấy buổi tập của người khác'); await nav(p, 'Lịch sử'); await p.waitForSelector('text=Chưa có buổi tập nào'); await healthy(p, { page: 'Cá nhân', h1: 'Thông tin cá nhân' }); }],
['TC38', 'Tải lại trang khi bài tập chưa hoàn thành', async (x) => { const p = await x.patient(); await play(p, 'circle'); await doCircle(p, { part: .6, n: 7 }); await p.reload(); await title(p, 'Chọn bài tập'); eq([await st(p), (await saved(p)).map((a) => a.complete)], ['IDLE', [0]], 'sau khi tải lại'); await play(p, 'rom'); eq(await st(p), 'RUNNING', 'làm bài được ngay, không phải hiệu chỉnh lại'); await leave(p, 'Trang chủ'); await healthy(p); }],

// ── NHÓM E – DỮ LIỆU VÀ KẾT QUẢ
['VT01', 'Đếm đúng vòng khi chuỗi lưu thiếu mẫu cuối, tạm dừng và làm lại', async x => {
  const p = await x.patient();
  const results = await p.evaluate(async () => {
    const { DEFS2: { circle } } = await import('/js/activities2d.js');
    const ctx = { kin:{path:0}, say() {}, finish() { this.done = true; } };
    function run(dir, laps, pause, partial) {
      Object.assign(ctx, { cfg:{R:4,dir,laps}, events:[], done:false });
      const task = circle.create(ctx), samples = [];
      let t = 0, seg = 0;
      function feed(deg, dt, keep = true) {
        const a = (90 + dir * deg) * Math.PI / 180;
        const pos = {x:4*Math.cos(a), y:4*Math.sin(a)};
        t += dt;
        if (keep) samples.push([t,pos.x,pos.y,seg]);
        task.frame(t,dt,pos);
      }
      task.resume(); feed(0,.1); feed(0,.35);
      for (let i = 1; i < 36 * laps; i++) {
        feed(i * 10, .02);
        if (pause && i === 18) {
          task.halt(); seg++; task.resume();
          feed(180,.1); feed(180,.35);
        }
      }
      // Khung hoàn thành đến trước thời điểm ghi mẫu kế tiếp.
      if (!partial) feed(360 * laps + 1, .005, false);
      task.halt();
      const m = circle.metrics(samples,ctx.events,ctx);
      return [ctx.done,m.laps,m.sweep];
    }
    return [run(-1,1,false,false),run(1,2,true,false),run(1,1,false,true)];
  });
  eq(results,[[true,1,361],[true,2,721],[false,0,350]],'góc thật và vòng đã lưu');
  await healthy(p);
}],
['TC39', 'Kết quả bài hoàn thành được lưu chính xác', async (x) => { const p = await x.patient(); await play(p, 'circle'); await doCircle(p, { n: 6 }); eq(await result(p), 'COMPLETED', 'đường tròn'); await press(p, 'x'); let a = (await saved(p))[0]; eq([a.complete, a.unit, a.metrics.laps, a.metrics.adherence], [1, 'cm', 1, 100], 'đường tròn'); near(a.metrics.meanRadius, 4, .06, 'bán kính'); near(a.metrics.path, 25.1, .8, 'quãng đường'); near(a.metrics.sweep, 361, 6, 'góc quét'); near(a.metrics.avgSpeed, a.metrics.path / a.metrics.time, .05, 'V = S / t');
  await play(p, 'rom'); for (let i = 0; i < 3; i++) for (const q of [-7, 0, 8, 0]) { await move(p, [[q, 0]], 14); await move(p, [[q, 0]], 5); } await result(p); a = (await saved(p))[1]; near(a.metrics.left, 7, .1, 'trái'); near(a.metrics.right, 8, .1, 'phải'); near(a.metrics.rom, 15, .2, 'ROM'); await press(p, 'x'); eq((await mem(p)).ses.done, { circle: 1, rom: 1 }, 'bài đã làm'); await healthy(p); }],
['TC40', 'Bài bị hủy không bị ghi nhận là hoàn thành', async (x) => { const p = await x.patient(); await play(p, 'circle'); await doCircle(p, { part: .6, n: 7 }); await leave(p, 'Kiểm tra'); const row = await p.evaluate(() => document.querySelector('[data-t2=circle]').closest('.todo').textContent); ok(row.includes('Chưa hoàn thành') && !row.includes('Đã làm'), 'nhãn trên trang chọn bài'); eq([(await saved(p)).map((a) => a.complete), (await mem(p)).ses.done], [[0], {}], 'dữ liệu');
  await play(p, 'rom'); await move(p, [[-7, 0], [0, 0]], 20); await sleep(500); await leave(p, 'Kiểm tra'); eq((await mem(p)).ses.done, {}, 'ROM dở'); await go(p, '#/p/finish'); ok((await p.textContent('main')).includes('0/3'), 'trang kết thúc'); await healthy(p); }],
['TC41', 'Không lưu trùng khi nhấn kết thúc nhiều lần', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p, 3); await click(p); await until(p, 'PAUSED'); await p.evaluate(() => { const b = document.querySelector('.stage [data-b=end]'); for (let i = 0; i < 8; i++) b.click(); }); await result(p); await p.evaluate(() => { for (let i = 0; i < 5; i++) document.querySelector('.stage [data-b=x]')?.click(); }); eq((await saved(p)).length, 1, 'số bản ghi'); await healthy(p); }],
['TC42', 'Dữ liệu trò trước không cộng dồn vào trò sau', async (x) => { const p = await x.patient(); await play(p, 'circleGame'); await doCircle(p); await result(p); await press(p, 'x'); await play(p, 'circleGame'); await doCircle(p); await result(p); await press(p, 'x'); await play(p, 'wipeGame'); await doWipe(p); await result(p); const [a, b, c] = await saved(p); near(b.metrics.path, a.metrics.path, 1, 'quãng đường hai ván giống nhau'); eq(b.score, a.score, 'điểm'); ok(b.duration < a.duration * 1.8, 'thời gian bị cộng dồn'); ok(c.metrics.path < 34 && c.score <= 130, `lau bàn: ${c.metrics.path}, ${c.score}`); const t0 = await p.evaluate((id) => JSON.parse(localStorage.getItem('armotion.samples.' + id))[0][0], c.id); ok(t0 < .2, 'mẫu đầu tiên phải bắt đầu từ 0'); await press(p, 'x'); await healthy(p); }],
['TC43', 'Hồ sơ bệnh nhân khác không bị lẫn dữ liệu', async (x) => { const p = await x.patient(); await play(p, 'circleGame'); await doCircle(p); await result(p); await press(p, 'x'); const r = await p.evaluate(async () => { const { db } = await import('/js/store.js'), { DEMO_PASSWORD: password } = await import('/js/seed.js'), a = (await db.me()).user.id, d = JSON.parse(localStorage.getItem('armotion.db')), b = d.users.find((u) => u.username === 'benhnhan2').id; await db.login({ username: 'benhnhan2', password }); const own = (await db.patient(b)).sessions.length; let other = 'xem được'; try { await db.patient(a); } catch { other = 'bị chặn'; } await db.login({ username: 'bacsi', password }); return [own, other, (await db.patient(b)).sessions.length, (await db.patient(a)).sessions.at(-1).activities.map((y) => y.type)]; }); eq(r, [0, 'bị chặn', 0, ['circleGame']], 'phân tách dữ liệu'); await p.reload(); await title(p, 'Tổng quan'); await healthy(p, { page: 'Bệnh nhân', h1: 'Bệnh nhân' }); }],
['TC44', 'Dữ liệu hiệu chuẩn vẫn còn sau khi chuyển trang', async (x) => { const p = await x.patient(), m = await mem(p); for (const n of ['Thiết bị', 'Lịch sử', 'Cá nhân', 'Trò chơi', 'Kiểm tra']) await nav(p, n); await play(p, 'circleGame'); await leave(p, 'Thiết bị'); await title(p, 'Kiểm tra thiết bị'); eq(await mem(p), m, 'hiệu chuẩn'); await play(p, 'zigzag'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC45', 'Báo cáo bác sĩ và xuất dữ liệu sau khi chơi trò mới', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p); await result(p); await press(p, 'x'); await play(p, 'circleGame'); await doCircle(p, { part: .6, n: 7 }); await leave(p, 'Kiểm tra'); await go(p, '#/p/finish'); eq(await p.locator('main button[type=submit]').count(),0,'không kết thúc khi thiếu trò'); await go(p,'#/p/result/'+K.SNAP().sid,'#csv1'); eq(await p.locator('#pdf').count(),0,'không xuất PDF buổi dở'); await p.click('#out'); await p.click('a[href="#/login"]'); await p.click('text=Bác sĩ Demo'); await title(p, 'Tổng quan'); await go(p, '#/d/session/' + K.SNAP().sid); eq(await p.locator('#pdf').count(),0,'bác sĩ cũng không xuất PDF buổi dở'); const t = await p.textContent('main');
  for (const w of ['Trò chơi WAITER SIMULATOR', 'Mức độ làm sạch mặt bàn', 'Diện tích vết bẩn ban đầu', 'Diện tích đã làm sạch', 'Số điểm đi qua đúng thứ tự', 'Số lần thay đổi hướng', 'Góc thay đổi hướng trung bình', 'Sai lệch quỹ đạo trung bình', 'Tỷ lệ bám đúng quỹ đạo', 'Tốc độ lớn nhất', 'Số lần tạm dừng', 'Chưa hoàn thành', 'Trò chơi Chinh phục vòng tròn']) ok(t.includes(w), 'báo cáo thiếu: ' + w); eq(await p.locator('.chart.path svg').count(), 2, 'số biểu đồ quỹ đạo');
  const [f] = await Promise.all([p.waitForEvent('download'), p.click('#csv1')]), csv = await (await import('node:fs/promises')).readFile(await f.path(), 'utf8'); for (const k of ['clean', 'dirtyArea', 'cleanedArea', 'points', 'turns', 'path', 'avgSpeed', 'peakSpeed', 'turnAngle', 'deviation', 'adherence', 'time', 'pauses']) ok(new RegExp(`wipeGame,1,1,[\\d.]+,${k},[\\d.]+`).test(csv), 'CSV thiếu ' + k); ok(/circleGame,0,/.test(csv), 'CSV phải ghi bài dở là chưa hoàn tất'); await healthy(p, { page: 'Bệnh nhân', h1: 'Bệnh nhân' }); }],

// ── NHÓM F – ĐƯỜNG TRÒN VÀ LAU BÀN
['TC46', 'Đường tròn hiển thị đầy đủ ở các độ phân giải', async (x) => { const p = await x.patient({ source: 'simulated' }), log = [], check = async (w, h, where) => { await p.waitForFunction(()=>{
      const c=document.querySelector('.stage .main > canvas');
      return c && c.width===Math.round(c.clientWidth*devicePixelRatio) && c.height===Math.round(c.clientHeight*devicePixelRatio);
    });
    const info = where+' '+w+'×'+h+' '+await st(p);
    const s = await circleSize(p), d = 2 * s.R, side = Math.min(s.w, s.h), q = d / (side - 28); ok(q >= .79 && q <= .91, `${where} ${w}×${h}: đường kính ${d}, bằng ${(100 * q).toFixed(0)}% cạnh ngắn`); near(s.R, s.L, 3, 'lệch tâm ngang'); near(s.R, s.D, 4, 'méo thành elip'); near(s.U, s.D, 4, info+' lệch tâm dọc'); ok(s.h / 2 - s.D > 0 && s.w / 2 - s.R > 0, 'bị cắt'); const seen = await p.evaluate((R) => { const c = document.querySelector('.stage .main > canvas'), b = c.getBoundingClientRect(), X = b.x + b.width / 2, Y = b.y + b.height / 2; return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => document.elementFromPoint(X + i * R, Y + j * R) === c); }, s.R); if (where !== 'xem lại') ok(seen, info+' bị nút hoặc bảng che'); return d; };
  for (const t of ['circle', 'circleGame']) { await play(p, t); for (const [w, h] of [[1280, 720], [1366, 768], [1536, 864], [1920, 1080]]) { await p.setViewportSize({ width: w, height: h }); await sleep(180); log.push(`${w}×${h}: ${await check(w, h, t)}px`); ok(await p.evaluate(() => getComputedStyle(document.body).overflow === 'hidden' && document.querySelector('.stage').getBoundingClientRect().bottom <= innerHeight + 1), 'phải cuộn trang'); } await leave(p, 'Kiểm tra'); }
  await p.setViewportSize({ width: 1366, height: 768 }); await openTask(p, 'circle'); await press(p, 'fs'); await p.waitForFunction(() => !!document.fullscreenElement); await begin(p); await sleep(150); await check(0, 0, 'toàn màn hình'); await doCircle(p); await result(p); await sleep(150); await check(0, 0, 'xem lại'); await press(p, 'x'); await cal2(p, 'circle'); await centre(p, 'TRÁI'); await fourWays(p); await say(p, 'vòng tròn'); await sleep(150); await check(0, 0, 'hiệu chỉnh'); await leave(p, 'Trang chủ'); await healthy(p); return log.slice(0, 4).join(', '); }, 60],
['TC47', 'Phóng to đường tròn không làm đổi khoảng cách vật lý', async (x) => { const out = await Promise.all([[1280, 720], [1920, 1080]].map(async ([width, height]) => { const p = await x.patient({ viewport: { width, height } }); await play(p, 'circle'); await sleep(100); const s = await circleSize(p); await doCircle(p, { n: 6 }); await result(p); await press(p, 'x'); const a = (await saved(p))[0]; await healthy(p); return [s.R, a.config.targetRadius, a.metrics.meanRadius, a.metrics.path, a.metrics.sweep]; })); const [a, b] = out; ok(b[0] > a[0] * 1.3, 'vòng tròn phải to hơn trên màn hình lớn'); eq([a[1], b[1]], [4, 4], 'bán kính yêu cầu'); near(a[2], b[2], .05, 'bán kính đo được'); near(a[3], b[3], .8, 'quãng đường'); near(a[4], b[4], 8, 'góc quét'); return `${2 * a[0]}px và ${2 * b[0]}px, cùng bán kính ${a[2]} cm và ${b[2]} cm`; }],
['TC48', 'Khăn lau di chuyển đúng hướng chuột', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await sleep(80); const go1 = async (dx, dy) => { await p.evaluate(([x, y]) => { for (let i = 0; i < 10; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: x / 10, movementY: y / 10 })); }, [dx, dy]); await sleep(120); return cloth(p); }; let a = await cloth(p), b = await go1(80, 0); ok(b.x > a.x + 20 && Math.abs(b.y - a.y) < 14, 'sang phải'); a = b; b = await go1(-160, 0); ok(b.x < a.x - 60, 'sang trái'); a = b; b = await go1(0, -80); ok(b.y < a.y - 20 && Math.abs(b.x - a.x) < 20, 'lên trên'); a = b; b = await go1(0, 160); ok(b.y > a.y + 60, 'xuống dưới'); a = b; b = await go1(80, -80); ok(b.x > a.x + 20 && b.y < a.y - 20, 'đi chéo'); a = b; await sleep(400); b = await cloth(p); near(b.x, a.x, 3, 'khăn tự trôi'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC49', 'Chỉ vùng khăn đi qua mới được làm sạch', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await sleep(100); const grab = () => pixels(p, `async ({ w, h, at }) => { const { boxView, zigzagPoints } = await import('/js/geometry.js'), c = .26 * 8, v = boxView(w, h, 12 + 2.5 * c, 8 + 2.5 * c, [20, 66, w - 20, h - 20]), z = zigzagPoints({ width: 12, height: 8, peaks: 3 }), out = []; for (let j = 0; j < 4; j++) { const o = []; for (const u of [.6, .7]) for (const s of [-.5, .5]) o.push(at(v.X(z[j].x + (z[j + 1].x - z[j].x) * u + s), v.Y(z[j].y + (z[j + 1].y - z[j].y) * u))); out.push(o); } return out; }`); const a = await grab(); await doWipe(p, 1); await move(p, [[-6, 0]], 14); await sleep(120); const b = await grab(), diff = (j) => a[j].reduce((s, q, i) => s + Math.abs(q[0] - b[j][i][0]) + Math.abs(q[1] - b[j][i][1]) + Math.abs(q[2] - b[j][i][2]), 0) / a[j].length; ok(diff(3) < 6, `đoạn cuối chưa lau mà đổi màu ${diff(3)}`); ok(diff(0) > 25, `đoạn đầu đã lau mà không thấy sạch, chênh ${diff(0).toFixed(0)}`); const s = parseInt((await stat(p))['Mặt bàn sạch']); ok(s > 8 && s < 45, `mới lau một đoạn mà sạch ${s}%`); await sleep(500); eq(parseInt((await stat(p))['Mặt bàn sạch']), s, 'tự sạch theo thời gian'); await leave(p, 'Trang chủ'); await healthy(p); return `lau một trên bốn đoạn: sạch ${s}%`; }],
['TC50', 'Lau lại vùng đã sạch không làm tăng phần trăm', async (x) => { const p = await x.patient(), z = zig(3); await play(p, 'wipeGame'); await doWipe(p, 1); for (let i = 0; i < 3; i++) await move(p, [z[0], z[1]], 8); const a = await stat(p); for (let i = 0; i < 5; i++) await move(p, [z[0], z[1]], 8); const b = await stat(p); eq([b['Mặt bàn sạch'], b['Điểm số']], [a['Mặt bàn sạch'], a['Điểm số']], 'lau lại năm lượt'); await leave(p, 'Trang chủ'); await healthy(p); return `giữ nguyên ${b['Mặt bàn sạch']}`; }],
['TC51', 'Không thể bỏ qua các điểm ziczac', async (x) => { const p = await x.patient(), z = zig(3); await play(p, 'wipeGame'); await move(p, [z[4]], 14); await sleep(400); eq((await stat(p))['Điểm đã qua'], '0/4', 'tới đích khi chưa bắt đầu'); await move(p, [z[0]], 14); await sleep(420); await move(p, [[0, -5.5], z[4], z[3], z[2]], 16); eq([await st(p), (await stat(p))['Điểm đã qua']], ['RUNNING', '0/4'], 'bỏ qua điểm số 1'); await move(p, z.slice(1), 16); eq(await result(p), 'COMPLETED', 'đi đúng thứ tự thì xong'); await press(p, 'x'); await healthy(p); }],
['TC52', 'Chuột đi nhanh không làm đứt vệt lau', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p, 4, { n: 1 }); eq(await result(p), 'COMPLETED', 'mỗi đoạn chỉ có một mẫu'); const a = (await saved(p))[0]; ok(a.metrics.clean > 90, `sạch ${a.metrics.clean}%`); await press(p, 'x'); await healthy(p); return `mỗi đoạn một mẫu, sạch ${a.metrics.clean}%`; }],
['TC53', 'Phần trăm làm sạch không vượt quá 100%', async (x) => { const p = await x.patient(), z = zig(3); await play(p, 'wipeGame'); await doWipe(p, 3, { n: 14 }); for (let i = 0; i < 4; i++) await move(p, [z[2], z[1], z[0], z[1], z[2], z[3]], 7); ok(parseInt((await stat(p))['Mặt bàn sạch']) <= 100, 'trong lúc chơi'); await move(p, [z[4]], 14); await result(p); const m = (await saved(p))[0].metrics; ok(m.clean <= 100 && m.cleanedArea <= m.dirtyArea, `${m.clean}%, ${m.cleanedArea}/${m.dirtyArea}`); near(m.clean, 100 * m.cleanedArea / m.dirtyArea, .06, 'công thức phần trăm'); await press(p, 'x'); await healthy(p); return `${m.cleanedArea}/${m.dirtyArea} ô, ${m.clean}%`; }],
['TC54', 'Chơi lại lau bàn khôi phục vết bẩn và tiến trình', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await sleep(100); const dark = () => pixels(p, `({ w, h, d }) => { let n = 0; for (let i = 0; i < d.length; i += 16) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (m < 205 && d[i] >= d[i + 2]) n++; } return n; }`), a = await dark(); await doWipe(p); await result(p); await press(p, 'again'); await begin(p); await sleep(100); const s = await stat(p); eq([s['Mặt bàn sạch'], s['Điểm đã qua'], s['Điểm số'], s['Thời gian']], ['0%', '0/4', '0', '0 giây'], 'số liệu'); near(await dark(), a, a * .03, 'vết bẩn trên bàn'); await leave(p, 'Trang chủ'); await healthy(p); }],
['TC55', 'Kết thúc lau bàn giữa chừng rồi sang đường tròn', async (x) => { const p = await x.patient(); await play(p, 'wipeGame'); await doWipe(p, 2); await click(p); await until(p, 'PAUSED'); await press(p, 'end'); await result(p); await press(p, 'x'); await play(p, 'circleGame'); await doCircle(p); eq(await result(p), 'COMPLETED', 'đường tròn'); await press(p, 'x'); eq((await saved(p)).map((a) => [a.type, a.complete]), [['wipeGame', 0], ['circleGame', 1]], 'bản ghi'); await healthy(p); }],

// ── BỔ SUNG: các lỗi đã tái hiện được trên bản cũ và vài tình huống hiếm
['BS01', 'Bấm Bắt đầu rồi Quay về ngay, trình duyệt khóa chuột muộn', async (x) => { const p = await x.patient(); await p.evaluate(() => { __t.lockDelay = 180; }); for (const t of ['circle', 'wipeGame', 'game']) { await openTask(p, t); await p.evaluate(() => { document.querySelector('.stage [data-b=go]').click(); document.querySelector('.stage [data-b=x]').click(); }); await sleep(320); eq(await st(p), 'IDLE', 'bài phải đóng'); eq(await p.evaluate(() => !!document.pointerLockElement), false, t); } await healthy(p); }],
['BS02', 'Bấm Bắt đầu rồi Back ngay', async (x) => { const p = await x.patient(); await nav(p, 'Kiểm tra'); await title(p, 'Chọn'); await p.evaluate(() => { __t.lockDelay = 180; }); await openTask(p, 'circle'); await p.evaluate(() => { document.querySelector('.stage [data-b=go]').click(); history.back(); }); await title(p, 'Xin chào'); await sleep(300); await healthy(p); }],
['BS03', 'Nhấn Esc rồi bấm Tiếp tục ngay, Chrome từ chối giữ chuột hơn một giây', async (x) => { const p = await x.patient(); await play(p, 'circle'); await esc(p); await until(p, 'PAUSED'); await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await until(p, 'RUNNING'); await leave(p, 'Trang chủ'); await healthy(p); }],
['BS04', 'Đang hỏi quyền camera thì bấm Back', async (x) => { const p = await x.patient(); await nav(p, 'Tư thế'); await p.click('#camb'); await p.waitForSelector('dialog[open]'); await p.evaluate(() => history.back()); await title(p, 'Xin chào'); await healthy(p); }],
['BS05', 'Bỏ dở kiểm tra thiết bị không làm mất chiều chuột đã lưu', async (x) => { const p = await x.patient(); await p.evaluate(async () => { const { motion } = await import('/js/motion.js'); Object.assign(motion, { axis: 'y', sign: -1, vsign: 1 }); motion.save(); }); const m = await mem(p); await go(p, '#/p/device', '#test'); await p.click('#test'); await press(p, 'go'); await until(p, 'CALIBRATING'); await p.evaluate(() => { for (let i = 0; i < 12; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: 10 })); }); await say(p, 'TRÁI'); await click(p); await until(p, 'PAUSED'); await press(p, 'go'); await say(p, 'TRÁI'); await leave(p, 'Lịch sử'); eq((await mem(p)).dir, m.dir, 'trục và chiều'); await healthy(p); }],
['BS06', 'Bài gặp lỗi bất ngờ vẫn có lối thoát', async (x) => { const p = await x.patient(); await play(p, 'circle'); await doCircle(p, { part: .6, n: 7 }); await p.evaluate(() => { CanvasRenderingContext2D.prototype.arc = () => { throw new Error('lỗi thử'); }; }); await until(p, 'ERROR'); await free(p, 'khi gặp lỗi'); eq((await saved(p)).map((a) => a.complete), [0], 'phần đã làm phải được lưu'); await nav(p, 'Lịch sử'); await title(p, 'Lịch sử'); p.bad.length = 0; await healthy(p, { page: 'Cá nhân', h1: 'Thông tin cá nhân' }); }],
['LU01','Chọn ở lại sau lỗi lưu rồi chuyển trang lần nữa',async x=>{
  const p=await x.patient();
  await play(p,'wipeGame');await doWipe(p,2);await click(p);await until(p,'PAUSED');
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k.startsWith('armotion.samples')){Storage.prototype.setItem=set;throw new Error('đầy');}
      return set.call(this,k,v);
    };
  });
  await nav(p,'Trang chủ');await p.click('dialog[open] [data-a=leave]');
  await p.waitForSelector('dialog[open] .err .bad');await choose(p,'stay');
  await nav(p,'Trang chủ');await choose(p,'leave');await until(p,'IDLE');
  eq((await saved(p)).map(a=>a.complete),[0],'phải thử lưu lại bài dở');
  await healthy(p);
}],
['LU02','Bản ghi đã lưu nhưng bộ nhớ tạm của thẻ đầy',async x=>{
  const p=await x.patient();
  await play(p,'wipeGame');
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k.startsWith('armotion.open.')){Storage.prototype.setItem=set;throw new Error('đầy');}
      return set.call(this,k,v);
    };
  });
  await doWipe(p);await p.waitForSelector('.stage .panel .note');
  eq((await saved(p)).map(a=>a.complete),[1],'đã ghi đúng một lần');
  eq(await p.locator('.stage [data-b=retry]').count(),0,'không yêu cầu lưu lại kết quả đã ghi');
  await p.waitForSelector('.stage .panel .note.warn');
  await press(p,'x');await healthy(p);
}],
['LU03','Quay về khi chưa ghi được kết quả cần xác nhận',async x=>{
  const p=await x.patient();
  await play(p,'wipeGame');
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k.startsWith('armotion.samples'))throw new Error('đầy');
      return set.call(this,k,v);
    };
    window.restoreStorage=()=>{Storage.prototype.setItem=set;};
  });
  await doWipe(p);await p.waitForSelector('.stage .panel .note.bad');
  await press(p,'x');await p.waitForSelector('dialog[open]');
  await p.click('dialog[open] [data-a=leave]');await p.waitForSelector('dialog[open] .err .bad');
  await choose(p,'stay');await p.evaluate(()=>restoreStorage());
  await press(p,'retry');await p.waitForSelector('.stage .panel .note.good');
  eq((await saved(p)).map(a=>a.complete),[1],'ghi đúng một lượt sau khi thử lại');
  await press(p,'x');await healthy(p);
}],
['BS07', 'Bộ nhớ đầy khi lưu: báo lỗi, lưu lại được, không mất kết quả', async (x) => { const p = await x.patient(); await play(p, 'circle'); await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('armotion.samples')) throw new Error('đầy'); return __set.call(this, k, v); }; }); await doCircle(p); await p.waitForSelector('.panel .note.bad'); await nav(p, 'Trang chủ'); await choose(p, 'stay'); await p.evaluate(() => { Storage.prototype.setItem = __set; }); await press(p, 'retry'); await p.waitForSelector('.panel .note.good'); eq((await saved(p)).map((a) => a.complete), [1], 'bản ghi'); await press(p, 'x'); await healthy(p); }],
['BS08', 'Hiệu chỉnh đường tròn, ziczac trọn vẹn, có tạm dừng giữa chừng', async (x) => { const p = await x.patient(); await cal2(p, 'circle'); await centre(p, 'TRÁI'); await fourWays(p); await say(p, 'THEO CHIỀU'); await move(p, [[0, 4.2], ...ring(4.2, 1, -1)], 4); await say(p, 'NGƯỢC'); await click(p); await until(p, 'PAUSED'); await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); await say(p, 'NGƯỢC'); await move(p, [[0, 4.2], ...ring(4.2, 1, 1)], 4); await press(p, 'ok'); await until(p, 'IDLE');
  await cal2(p, 'zigzag'); await centre(p, 'TRÁI'); await fourWays(p); await say(p, 'Bắt đầu'); await move(p, zig(3, 9.6, 7.2), 12); await press(p, 'ok'); await until(p, 'IDLE'); const c = (await mem(p)).ses.cal2; near(c.circle.ext.L, 8, .2, 'trái'); near(c.circle.ext.U, 6, .2, 'lên'); ok(c.circle.test.cw.done && c.circle.test.ccw.done && c.circle.radius <= 6, 'đường tròn'); ok(c.zigzag.test.zz.done && c.zigzag.width <= 16.2 && c.zigzag.height <= 12.2, 'ziczac'); await play(p, 'wipeGame'); await leave(p, 'Trang chủ'); await healthy(p); }, 40],
['BS09', 'Hiệu chuẩn thước sáu lượt, tạm dừng giữa chừng vẫn đúng hệ số', async (x) => { const p = await x.patient(); await go(p, '#/p/device', '#test'); await p.click('main form button[type=submit]'); await press(p, 'go'); await until(p, 'CALIBRATING'); await p.keyboard.press('Space'); for (let i = 0; i < 6; i++) { if (i === 3) { await click(p); await until(p, 'PAUSED'); await press(p, 'go'); await until(p, 'CALIBRATING'); await say(p, 'vạch B'); await p.keyboard.press('Space'); } await move(p, [[i % 2 ? -10.5 : 10.5, 0]], 6); await p.keyboard.press('Space'); } await until(p, 'IDLE'); const k = (await mem(p)).scale; near(k[0], 42, .01, 'Kx, 420 count trên 10 cm'); await healthy(p); }],
['BS10', 'Đo góc khuỷu tay: chuyển tab giữa chừng, ghi tiếp, lưu', async (x) => { const p = await x.patient(); await go(p, '#/p/assess', '#elb'); await p.click('#elb'); await until(p, 'READY'); await press(p, 'go'); await p.click('dialog [data-a=save]'); await say(p, 'Duỗi'); await p.keyboard.press('Space'); await until(p, 'RUNNING'); await sleep(700); await away(p, true); await until(p, 'PAUSED'); await sleep(500); await away(p, false); await press(p, 'go'); await until(p, 'RUNNING'); await sleep(600); await p.keyboard.press('Space'); await until(p, 'COMPLETED'); await press(p, 'save'); await until(p, 'IDLE'); const a = (await saved(p))[0]; ok(a.type === 'elbow' && a.metrics.elbowMax > 0 && a.duration < 2.2, `thời gian nghỉ bị tính vào: ${a.duration}`); eq(await live(p), 0, 'camera'); await healthy(p); }],
['BS11', 'Bài một chiều và bài ziczac chuyên môn vẫn chạy trọn như trước', async (x) => { const p = await x.patient(); await play(p, 'zigzag'); await move(p, [zig(3)[0]], 10); await sleep(420); await move(p, zig(3).slice(1), 16); eq(await result(p), 'COMPLETED', 'ziczac'); let a = (await saved(p))[0]; eq([a.metrics.points, a.metrics.pointsTotal, a.metrics.adherence, a.score], [5, 5, 100, null], 'ziczac'); near(a.metrics.path, 27.1, 1.2, 'quãng đường'); await press(p, 'x'); await openTask(p, 'sweep'); await begin(p); await p.keyboard.press('Space'); await say(p, 'BẮT ĐẦU'); await move(p, [[5, 0]]); await p.keyboard.press('Space'); await say(p, 'Quay tay'); await move(p, Array.from({ length: 13 }, (_, i) => [5 * Math.cos(i * Math.PI / 24), 5 * Math.sin(i * Math.PI / 24)]), 3); await sleep(80); await p.keyboard.press('Space'); await result(p); a = (await saved(p))[1]; near(a.metrics.maxAngle, 90, 2, 'góc quét'); await press(p, 'x'); await healthy(p); }],
['BS12', 'Khóa chuột thật của Chrome, không giả lập', async (x) => { const p = await x.patient({ real: true }), lock = () => p.evaluate(() => !!document.pointerLockElement); // không chờ tới lúc đo, vì chuột thật của người dùng máy có thể đang di chuyển
  await openTask(p, 'wipeGame'); await press(p, 'go'); await until(p, 'CALIBRATING'); eq([await lock(), await p.evaluate(async () => (await import('/js/motion.js')).motion.rawInput)], [true, true], 'giữ chuột và đọc chuyển động thô'); await p.evaluate(() => document.exitPointerLock()); await until(p, 'PAUSED'); await free(p, 'sau khi nhả'); await press(p, 'go'); await until(p, 'CALIBRATING'); eq(await lock(), true, 'giữ lại khi bấm Tiếp tục'); await leave(p, 'Lịch sử'); await title(p, 'Lịch sử');
  await openTask(p, 'circle'); await p.evaluate(() => { document.querySelector('.stage [data-b=go]').click(); document.querySelector('.stage [data-b=x]').click(); }); await sleep(500); eq(await lock(), false, 'bấm Bắt đầu rồi Quay về ngay'); await healthy(p, { page: 'Trang chủ', h1: 'Xin chào, Bệnh nhân Demo A' }); }],
['BS13', 'Bấm đúp vào Bắt đầu và Tiếp tục không làm bài dừng ngay', async (x) => { for (const source of ['device', 'simulated']) { const p = await x.patient({ source, speed: 1 }); await openTask(p, 'circle'); await p.dblclick('.stage [data-b=go]'); await until(p, 'CALIBRATING'); await sleep(350); eq(await st(p), 'CALIBRATING', 'sau khi bấm đúp Bắt đầu'); await sleep(400); await click(p); await until(p, 'PAUSED'); await p.dblclick('.stage [data-b=go]'); await until(p, 'CALIBRATING'); await sleep(350); eq(await st(p), 'CALIBRATING', 'sau khi bấm đúp Tiếp tục'); await sleep(400); await leave(p, 'Trang chủ'); await healthy(p); } }],
['BS14', 'Buổi tập bị kết thúc ở thẻ khác thì mở được buổi mới', async (x) => { const p = await x.patient(); await p.evaluate(async (sid) => { const { db } = await import('/js/store.js'); for (const type of ['game','circleGame','wipeGame']) await db.addActivity(sid,{type,complete:true,level:1,duration:2,unit:'cm',metrics:{},samples:[]}); await db.endSession(sid); }, K.SNAP().sid); await nav(p, 'Kiểm tra'); await title(p, 'Hiệu chỉnh tâm'); eq((await mem(p)).ses, null, 'buổi cũ phải được bỏ'); await p.click('main form button[type=submit]'); await until(p, 'READY'); await centre(p, 'TRÁI'); await move(p, [[-7, 0]]); await p.keyboard.press('Space'); await say(p, 'PHẢI'); await move(p, [[8, 0]]); await p.keyboard.press('Space'); await say(p, 'trở về'); await move(p, [[0, 0]]); await p.keyboard.press('Space'); await press(p, 'ok'); await title(p, 'Chọn bài tập'); ok((await mem(p)).ses.id !== K.SNAP().sid, 'phải là buổi mới'); await healthy(p); }],
['BS15', 'Rời bài khi camera đang mở, trang Tư thế mở camera ngay sau đó không bị tắt nhầm', async (x) => { const p = await x.patient({ camera: true }); await go(p, '#/p/assess'); await p.evaluate(() => { __t.camDelay = 250; }); await openTask(p, 'circle'); await sleep(40); await press(p, 'x'); await p.evaluate(() => { __t.camDelay = 0; }); await openCam(p); await sleep(500); eq([await live(p), await p.textContent('#camtag')], [1, 'Camera đang hoạt động'], 'camera của trang Tư thế'); await healthy(p); }],
['BS16', 'Kết quả trò chơi ziczac cũ vẫn xem, so sánh và xuất được', async (x) => { const p = await x.patient(); await p.evaluate(async (sid) => { const { db } = await import('/js/store.js'), samples = Array.from({ length: 60 }, (_, i) => [i / 20, -6 + i / 5, 2 * Math.sin(i / 5), 0]); await db.addActivity(sid, { type: 'zigzagGame', duration: 3, complete: true, level: 1, score: 60, unit: 'cm', format: 'xy', dims: 2, metrics: { hit: 4, points: 5, pointsTotal: 5, accuracy: 90, adherence: 90, deviation: .3, templateLength: 27.1, path: 28, avgSpeed: 9, peakSpeed: 20, turns: 3, time: 3 }, config: { width: 12, height: 8, peaks: 3, direction: 1, spacing: 3, tolerance: 1.7 }, samples, posture: null }); }, K.SNAP().sid); await go(p, '#/p/result/' + K.SNAP().sid); const t = await p.textContent('main'); ok(t.includes('Trò chơi Hành trình ziczac') && t.includes('Mức dễ') && t.includes('60'), 'báo cáo'); eq(await p.locator('.chart.path svg').count(), 1, 'biểu đồ'); await p.evaluate(async () => { const { db } = await import('/js/store.js'), { DEMO_PASSWORD: password } = await import('/js/seed.js'); await db.login({ username: 'bacsi', password }); }); await p.reload(); await title(p, 'Tổng quan'); await go(p, '#/d/patient/' + K.SNAP().uid); await p.click('[data-k=compare]'); await p.waitForSelector('#cmp h2:has-text("Hành trình ziczac")'); await p.click('[data-k=history]'); await healthy(p, { page: 'Bệnh nhân', h1: 'Bệnh nhân' }); }],

...['stars','cw','ccw','alternate','half','arc','radius','pace'].map((v,i)=>['VC'+i,'Vòng tròn '+v,async x=>{
  const p=await x.patient();await openTask(p,'circleGame');await p.selectOption('#variant',v);
  if(v==='pace'){await p.fill('#slow','1');await p.fill('#fast','8');}
  await begin(p);
  const count=v==='radius'?3:v==='alternate'?2:1;
  for(let j=0;j<count;j++){
    const r=4-j, R=v==='radius'?r:4;
    await move(p,[[0,R]],8);await sleep(440);
    const path=ring(R,1,v==='ccw'||v==='alternate'&&j===1?1:-1);
    if(v==='half') await move(p,[...path.slice(0,21),...path.slice(0,20).reverse()],4);
    else await move(p,v==='arc'?path.slice(0,11):path,4);
  }
  eq(await result(p),'COMPLETED',v);
  const [a]=await saved(p);eq(a.rounds.length,count,v);ok(a.score>0 && a.metrics.path>0 && a.metrics.avgSpeed>0,'điểm và tốc độ');
  if(v==='radius'){
    eq(a.rounds.map(r=>r.targetRadius),[4,3,2],'bán kính từng lượt');
    ok(a.metrics.targetRadius==null,'không lấy bán kính lượt đầu đại diện cả bài');
  }
  eq(a.metrics.rounds,count,'số lượt');await press(p,'x');await healthy(p);
}]),
...['basic','reverse','vertical','rows','columns','diagonal','zones','whole','continuous'].map((v,i)=>['LB'+i,'Lau bàn '+v,async x=>{
  const p=await x.patient();await openTask(p,'wipeGame');await p.selectOption('#variant',v);await begin(p);
  for(let j=0;j<(v==='continuous'?2:1);j++){
    const pts=await p.evaluate(async([variant,round])=>(await import('/js/routes.js')).tablePoints({width:12,height:8,variant,round,peaks:3}).map(q=>[q.x,q.y]),[v,j]);
    await move(p,[pts[0]],8);await sleep(440);
    for(const [x,y] of pts.slice(1)) {
      await move(p,[[x,y]],10);
      if(v==='zones') await move(p,[[x-1,y],[x+1,y],[x,y]],6);
    }
    if(v==='whole') await move(p,[[6,-2],[-6,-2],[-6,2],[6,2]],16);
  }
  if(v==='continuous'){await click(p);await until(p,'PAUSED');await press(p,'end');}
  eq(await result(p),'COMPLETED',v);
  const [a]=await saved(p);ok(a.metrics.rounds>=(v==='continuous'?2:1) && a.score>0 && a.rounds[0].clean>=70,'lượt và điểm');
  if(v==='continuous'){
    const h=await stat(p);
    eq(h['Điểm đã qua'],a.metrics.points+'/'+a.metrics.pointsTotal,'tổng số mốc');
    // Khi máy chậm, giữ ở cuối bàn thứ hai đủ lâu sẽ hạ khăn ở đầu bàn thứ ba.
    eq(a.metrics.points,8,'hai bàn đã đi hết');
    eq(a.metrics.pointsTotal,4*a.rounds.filter(r=>r.dirtyArea>0).length,'chỉ tính mốc của bàn đã hạ khăn');
    eq(h['Sạch tổng cộng'],a.metrics.clean.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%','tổng độ sạch');
  }
  await press(p,'x');await healthy(p);
}]),
...['game','circleGame','wipeGame'].map((type,i)=>['TD'+i,'Góc tay trong '+type,async x=>{
  const p=await x.patient();await openTask(p,type);await p.selectOption('#duration','custom');await p.fill('#seconds','4');
  await p.check('#overhead');if(i!==2) await p.check('#armSave');
  await p.waitForSelector('#armNote:has-text("✓")',{timeout:12000});await begin(p);
  await p.waitForFunction(()=>!document.querySelector('#angles').textContent.includes('--'));
  ok(await p.evaluate(()=>document.querySelector('#armVideo').getBoundingClientRect().left>=document.querySelector('.main > canvas').getBoundingClientRect().right-1),'camera che bài');
  await p.evaluate(()=>{__t.bend=true;});await move(p,[[3,4]],12);await sleep(400);
  await p.evaluate(()=>{__t.pose=false;});await p.waitForSelector('#angles:has-text("--")');await cut(p);
  eq(await result(p),'COMPLETED',type);eq(await live(p),0,'tắt camera');
  const [a]=await saved(p);near(a.metrics.path,i?5:3,.05,'quãng đường');near(a.metrics.avgSpeed,a.metrics.path/4,.01,'vận tốc');
  if(i!==2) ok(a.metrics.upperRange>5 && a.metrics.armValid<100 && a.metrics.armValid>0,'biên độ và tín hiệu');
  else ok(!('upperRange' in a.metrics),'không lưu góc');
  await press(p,'x');await go(p,'#/p/result/'+K.SNAP().sid);eq(await p.locator('#live0 svg').count(),i===2?2:6,'biểu đồ');await healthy(p);
}]),
['TD3','Từ chối camera tay vẫn chơi được',async x=>{
  const p=await x.patient({deny:true});await openTask(p,'game');await p.check('#overhead');
  await p.waitForSelector('#armNote:has-text("bỏ chọn")');await p.uncheck('#overhead');await begin(p);await leave(p,'Trang chủ');await healthy(p);
}],
['TD4','Chuyển trang khi đang theo dõi tay',async x=>{
  const p=await x.patient({camera:true});await openTask(p,'wipeGame');await p.check('#overhead');
  await p.waitForSelector('#armNote:has-text("✓")',{timeout:12000});await begin(p);await leave(p,'Trò chơi');await healthy(p);
}],
...[30,60,120,180,300,600,900,17].map(sec=>['TG'+sec,'Đồng hồ mô phỏng '+sec+' giây',async x=>{
  const p=await x.patient();await openTask(p,'game');await p.selectOption('#duration',sec===17?'custom':String(sec));
  if(sec===17) await p.fill('#seconds','17');await begin(p);
  await p.evaluate(async sec=>{
    const {motion}=await import('/js/motion.js');
    for(let i=0;i<=sec*5 && motion.connected;i++){
      motion.feed(i%2?40:-40,0);
      motion.dispatchEvent(new CustomEvent('frame',{detail:{now:performance.now(),dt:.2}}));
    }
  },sec);
  eq(await result(p),'COMPLETED','hết giờ');const [a]=await saved(p);eq(a.duration,sec,'thời gian');ok(a.metrics.path>0 && a.metrics.rounds>0,'dữ liệu');
  await press(p,'x');await healthy(p);
}]),
['DL01','Đối chiếu ba trò từ màn hình tới báo cáo in và CSV',async x=>{
  const p=await x.patient(),sid=K.SNAP().sid,tiles=[];
  for(const type of ['wipeGame','circleGame','game']){
    if(type==='game'){
      await openTask(p,type);await p.selectOption('#duration','custom');await p.fill('#seconds','7');await begin(p);
      await move(p,[[2,0],[-2,0]],15);await sleep(3000);
    }else{
      await play(p,type);
      if(type==='wipeGame')await doWipe(p);else await doCircle(p);
    }
    eq(await result(p),'COMPLETED',type);
    const h=await stat(p),a=(await saved(p)).at(-1),m=a.metrics;
    if(type==='wipeGame'){
      eq(h['Điểm đã qua'],m.points+'/'+m.pointsTotal,'mốc đã qua');
      eq(h['Mặt bàn sạch'],Number(m.clean).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%','độ sạch');
    }else if(type==='circleGame')eq(parseInt(h['Vòng']),m.laps,'vòng');
    else ok(m.rounds>0 && m.rounds===m.hit+m.miss,'số trái đã rơi');
    eq(+(h['Điểm số'] ?? h['Điểm']),a.score,'điểm');
    eq(a.duration,m.time,'thời lượng');
    const motion=await p.evaluate(async sid=>(await (await import('/js/store.js')).db.motionCsv(sid))[1],sid);
    const live=motion.split('\r\n').map(v=>v.split(',')).filter(v=>v[16]===String(a.id) && v[17]==='trong_game');
    eq([+live.at(-1)[4],+live.at(-1)[11]],[m.time,m.path],'mẫu cuối CSV');
    eq(Math.max(...live.map(v=>+v[12])),m.peakSpeed,'đỉnh tốc độ CSV');
    for(const [label,k] of [['Quãng đường','path'],['Trung bình','avgSpeed'],['Cao nhất','peakSpeed']])
      eq(h[label].split(' ')[0],m[k].toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1}),label);
    tiles.push(await p.locator('.stage .tiles').first().textContent());
    await p.click('.stage [data-b=x]:visible');await until(p,'IDLE');
  }
  await go(p,'#/p/finish','textarea[name=note]');await p.click('main form button[type=submit]');await p.waitForSelector('#pdf');
  await p.emulateMedia({media:'print'});
  const csvs=await p.evaluate(async sid=>{
    const {db}=await import('/js/store.js'),{patient}=await db.session(sid);
    return [(await db.sessionCsv(sid))[1],(await db.patientCsv(patient.id))[1]];
  },sid);
  for(const [i,a] of (await saved(p)).entries()){
    const section=p.locator('#live'+i).locator('..');
    eq(await section.locator('.tiles').first().textContent(),tiles[i],'bản in và kết quả '+a.type);
    ok(await section.locator('details table').isVisible(),'in từng lượt '+a.type);
    for(const csv of csvs){
      const rows=csv.split('\r\n').map(r=>r.split(',')).filter(r=>r[16]===String(a.id));
      for(const [key,value] of Object.entries({...a.metrics,score:a.score})){
        if(typeof value==='number')eq(rows.find(r=>r[9]===key)?.[10],String(value),a.type+' '+key);
      }
      for(const r of a.rounds)eq(rows.find(v=>v[9]==='luot_score' && +v[15]===r.index)?.[10],String(r.score),'điểm lượt');
    }
  }
  const pdf=await p.pdf({format:'A4'});
  ok(pdf.length>1000,'tạo PDF');
  await p.emulateMedia({media:'screen'});
  await healthy(p);
}],
['END01','Ba trò riêng biệt, luôn mở hai mức và chỉ in PDF sau khi kết thúc',async x=>{
  const p=await x.patient(),sid=K.SNAP().sid;
  await p.evaluate(()=>{
    const db=JSON.parse(localStorage['armotion.db']);
    db.users.find(u=>u.id===Number(sessionStorage['armotion.user'])).plan.maxLevel=1;
    localStorage['armotion.db']=JSON.stringify(db);
  });
  await p.reload();await go(p,'#/p/assess','[name=lc]');
  for(const name of ['lc','lz'])eq(await p.locator('[name='+name+']:enabled').count(),2,'luôn có hai mức');
  await go(p,'#/p/game','[name=level]');
  for(const name of ['level','circleGame','wipeGame'])eq(await p.locator('[name='+name+']:enabled').count(),2,'hai mức trên thẻ trò chơi');
  for(const [i,type] of ['game','circleGame','wipeGame'].entries()){
    await openTask(p,type);
    eq(await p.locator('#difficulty option:enabled').allTextContents(),['Dễ','Trung bình'],'chỉ còn hai mức');
    await p.selectOption('#difficulty','2');await p.selectOption('#duration','custom');await p.fill('#seconds','2');
    await begin(p);await move(p,[[1,0],[2,0]],4);await result(p);await press(p,'x');await until(p,'IDLE');
    await go(p,'#/p/finish');
    if(i<2){
      ok((await p.innerText('main')).includes((i+1)+'/3'),'đếm từng trò');
      eq(await p.locator('main form').count(),0,'không chốt sớm');
      await go(p,'#/p/result/'+sid,'#csv1');
      eq(await p.locator('#pdf').count(),0,'không có PDF');
      await p.emulateMedia({media:'print'});ok(!await p.isVisible('#csv1') && !await p.isVisible('main h1'),'bản in bị chặn');await p.emulateMedia({media:'screen'});
    }
  }
  await p.click('main form button[type=submit]');await p.waitForSelector('#pdf');
  eq((await saved(p)).map(a=>a.level),[2,2,2],'không khóa mức trung bình');await healthy(p);
}],
['CM04','Chưa có đủ sáu lượt đo dù có hệ số thì phải đo thước lại',async x=>{
  const p=await x.patient({open:false});
  await p.evaluate(()=>{
    const d=JSON.parse(localStorage['armotion.db']);d.devices.at(-1).trials=[400];localStorage['armotion.db']=JSON.stringify(d);
  });
  await p.reload();await p.click('a:has-text("Bắt đầu đánh giá vận động")');
  await p.waitForSelector('#next:disabled');ok((await p.innerText('main')).includes('Bắt buộc'),'phải đo lại');
  await healthy(p);
}],
['BD01','Mốc chia nằm trong biểu đồ và đọc đúng mẫu theo giây ở nhiều kích thước',async x=>{
  const p=await x.patient(),sid=K.SNAP().sid;
  await p.evaluate(async id=>{
    const {db}=await import('/js/store.js');
    await db.addActivity(id,{type:'game',level:1,complete:true,score:25,duration:30,unit:'cm',metrics:{path:26.2,avgSpeed:.87},
      samples:[[0,0,0,0],[19.27,3.52,0,3.52],[30,1,0,1]],
      series:[[0,0,0,-11,99,0,1,0],[10,8.3,17.3,15,105,102,1.4,0],[15,9,1,null,null,null,null,0],[20,15,2,18,110,2,1.5,1],[30,26.2,0,19,114,0,1.5,1]],
      posture:{summary:{},series:[[0,1,0,0,0],[.5,2,10,5,3],[1,0,null,null,null]]}});
  },sid);
  await go(p,'#/p/result/'+sid,'#live0 .chart');
  const plots=p.locator('#live0 .chart');
  eq(await plots.count(),6,'đủ sáu chuỗi');
  for(const width of [1366,390,768,1920]){
    await p.setViewportSize({width,height:800});await sleep(150);
    const issues=await p.evaluate(()=>{
      const errors=[];
      for(const svg of document.querySelectorAll('main .chart svg')){
        const frame=svg.getBoundingClientRect(), labels=[...svg.querySelectorAll('text')];
        for(const [i,node] of labels.entries()){
          const r=node.getBoundingClientRect();
          if(r.left<frame.left-1 || r.top<frame.top-1 || r.right>frame.right+1 || r.bottom>frame.bottom+1)errors.push('tràn '+node.textContent);
          for(const other of labels.slice(i+1)){
            const b=other.getBoundingClientRect();
            if(r.left<b.right && r.right>b.left && r.top<b.bottom && r.bottom>b.top)errors.push(node.textContent+' chèn '+other.textContent);
          }
        }
      }
      return errors;
    });
    eq(issues,[],'mốc chia ở '+width);
    const speed=plots.nth(1);
    await speed.hover({position:{x:2,y:50}});
    await speed.press('Home');await speed.press('ArrowRight');
    const tip=speed.locator('.tip');
    eq(await tip.innerText(),'10,00 s · 17,30 cm/s','đơn vị tốc độ');
    await speed.press('End');
    ok(await tip.evaluate(t=>{const b=t.getBoundingClientRect(),r=t.parentElement.getBoundingClientRect();return b.right<=r.right+1 && b.top>=r.top-1 && b.left>=r.left-1}),'nhãn nằm trong khung');
    await speed.press('Escape');ok(await tip.isHidden(),'ẩn nhãn');
  }
  const angle=plots.nth(2);await angle.press('Home');await angle.press('ArrowRight');await angle.press('ArrowRight');
  ok((await angle.locator('.tip').innerText()).includes('Không có dữ liệu'),'không nội suy góc bị mất');
  const distance=plots.first();
  await distance.hover({position:{x:50,y:100}});
  ok((await distance.locator('.tip').innerText()).endsWith('0,00 cm'),'rê chuột đọc quãng đường');
  await p.emulateMedia({media:'print'});ok(await distance.locator('.tip').isHidden(),'ẩn chú thích khi in');
  await p.emulateMedia({media:'screen'});await healthy(p);
}],
['CM03','Dùng chung thước giữa hai bệnh nhân, đổi mức thu phóng thì chặn tập',async x=>{
  const p=await x.patient({open:false});
  await p.evaluate(async()=>{
    const {db}=await import('/js/store.js'),{DEMO_PASSWORD:password}=await import('/js/seed.js');
    await db.saveDevice({axis:'y',name:'Thử',countsPerCm:60,cv:1,raw:true,dpr:1,distance:10,trials:Array(6).fill(600)});
    await db.logout();await db.login({username:'benhnhan2',password});await db.consent();
  });
  await p.reload();await go(p,'#/p/device','#next:enabled');
  eq((await mem(p)).scale,[40,60],'tài khoản khác dùng cùng thước');
  await p.click('#meas');await press(p,'go');await until(p,'CALIBRATING');
  await p.keyboard.press('Space');await move(p,[[3,6]],10);await p.keyboard.press('Space');
  await until(p,'COMPLETED');
  const numbers=await p.locator('.panel .tiles b').allInnerTexts();
  eq(numbers.slice(0,3).map(v=>parseFloat(v.replace(',','.'))),[3,4,5],'đo xiên đúng hệ số từng trục');
  await press(p,'x');await until(p,'IDLE');
  await p.evaluate(()=>{Object.defineProperty(window,'devicePixelRatio',{value:1.25,configurable:true});location.hash='#/p/posture'});
  await p.waitForSelector('#next:disabled');await healthy(p);
}],
['CM01','Thiếu X chặn vào bài, đo không đều không tự lưu',async x=>{
  const p=await x.patient({open:false});
  await p.evaluate(()=>{
    const d=JSON.parse(localStorage['armotion.db']); d.devices=[];localStorage['armotion.db']=JSON.stringify(d);
  });
  await go(p,'#/p/device','#next');
  ok(await p.isDisabled('#next'),'thiếu X');
  await p.evaluate(()=>{location.hash='#/p/assess'});
  await p.waitForFunction(()=>location.hash==='#/p/device' && document.querySelector('#test'));
  await p.click('main form button[type=submit]');await press(p,'go');await until(p,'CALIBRATING');
  await p.keyboard.press('Space');
  for(const v of [10,-10,10,-10,10,-5]){await move(p,[[v,0]],6);await p.keyboard.press('Space')}
  await p.waitForSelector('.stage h2:has-text("Chưa đạt")');
  await press(p,'x');await until(p,'IDLE');eq((await mem(p)).scale,null,'không lưu');
  await healthy(p);
}],
['CM02','Báo cáo in và CSV dùng cm và cm/s, không đổi số đo cũ theo thước mới',async x=>{
  const p=await x.patient(), sid=K.SNAP().sid;
  const values=await p.evaluate(async id=>{
    const {db}=await import('/js/store.js');
    const body={type:'game',level:1,complete:true,score:25,duration:2,unit:'cm',metrics:{path:10,avgSpeed:5},samples:[[0,0,0,0],[2,10,0,10]],series:[[0,0,0,null,null,null,null,0],[2,10,5,null,null,null,null,0]]};
    await db.addActivity(id,body);
    // Khôi phục một bản ghi cũ ngay trong kho thử, vì API mới chặn ghi bằng count.
    const d=JSON.parse(localStorage['armotion.db']);
    d.sessions.find(s=>s.id===id).activities.push({...body,id:++d.seq,unit:'count',metrics:{path:9999,avgSpeed:4999}});
    localStorage['armotion.samples.'+d.seq]=JSON.stringify([[0,9999,0,9999]]);
    localStorage['armotion.db']=JSON.stringify(d);
    for (const type of ['circleGame','wipeGame']) await db.addActivity(id,{...body,type});
    const a=(await db.sessionCsv(id))[1], b=(await db.motionCsv(id))[1], c=(await db.patientCsv((await db.me()).user.id))[1];
    return [a,b,c,(await db.session(id)).session.activities.find(x=>x.unit==='count').metrics.path];
  },sid);
  const [a,b,c,raw]=values;
  eq(raw,9999,'giữ bản gốc');
  for(const csv of [a,c])ok(/,avgSpeed,5,cm,.*?,cm\/s\r?$/m.test(csv) && /,path,10,cm,.*?,cm\r?$/m.test(csv),'đơn vị chỉ số');
  ok(b.includes(',trong_game,cm,cm/s') && b.includes(',10,10,cm,'),'đơn vị chuỗi');
  ok(!/\bcount\b|,9999,/.test(a+b+c),'loại số thô');
  await go(p,'#/p/result/'+sid,'#csv1');
  eq(await p.locator('#pdf').count(),0,'chưa chốt buổi');
  await go(p,'#/p/finish','main form');await p.click('main button[type=submit]');await p.waitForSelector('#pdf');
  const chart=p.locator('#live0 .chart').first();
  await chart.press('End');ok(await chart.locator('.tip').isVisible(),'hiện số đo trên màn hình');
  await p.emulateMedia({media:'print'});ok(await chart.locator('.tip').isHidden(),'ẩn nhãn trong PDF');
  const t=await p.innerText('main');
  ok(t.includes('cm/s') && t.includes('thiếu hiệu chuẩn') && !/count|9999/i.test(t),'báo cáo in');
  ok((await p.pdf()).length>1000,'tạo PDF');
  await p.emulateMedia({media:'screen'});await healthy(p);
}],
['KT01','Đo thước trục Y, giữ nguyên hệ số X',async x=>{
  const p=await x.patient();await go(p,'#/p/device','#caly');await p.click('#caly');
  await press(p,'go');await until(p,'CALIBRATING');await p.keyboard.press('Space');
  for(let i=0;i<6;i++){await move(p,[[0,i%2?-15:15]],8);await p.keyboard.press('Space');}
  await until(p,'IDLE');eq((await mem(p)).scale,[40,60],'hai hệ số');await healthy(p);
}],
['KT02','Chặn lối tắt khi thiếu Y, tự lưu và dùng lại sau tải trang',async x=>{
  const p=await x.patient();
  await p.evaluate(async()=>{
    const {db}=await import('/js/store.js');
    await db.saveDevice({axis:'x',name:'Thử',countsPerCm:40,cv:1,raw:true,dpr:1,distance:10,trials:Array(6).fill(400)});
  });
  await go(p,'#/p/device','#caly');
  ok(await p.isDisabled('#next') && await p.isDisabled('#meas'),'thiếu Y');
  await p.evaluate(()=>{location.hash='#/p/game'});
  await p.waitForFunction(()=>location.hash==='#/p/device' && document.querySelector('#caly'));
  await p.click('#caly');
  ok(!/count/i.test(await p.innerText('.stage')),'hướng dẫn chỉ hiện cm');
  await press(p,'go');await until(p,'CALIBRATING');
  await p.keyboard.press('Space');
  for(let i=0;i<6;i++){
    await move(p,[[0,i%2?-12:12]],6);
    ok(!/count/i.test(await p.innerText('.stage')),'ẩn đơn vị thô');
    await p.keyboard.press('Space');
  }
  await until(p,'IDLE');await p.reload();await p.waitForSelector('#next:enabled');
  eq((await mem(p)).scale,[40,48],'dùng lại hai hệ số');
  ok(!/count/i.test(await p.innerText('main')),'chỉ hiện cm');
  await healthy(p);
}],
['KT03','Đổi tay phải phải đo lại phạm vi',async x=>{
  const p=await x.patient();await openTask(p,'circleGame');await p.selectOption('#hand','R');await press(p,'go');
  await p.waitForSelector('input[name=arm][value=R]:checked');eq(await st(p),'IDLE','thoát màn hình chơi');await healthy(p);
}],
['KT04','Không cộng thời gian nghỉ và quãng đường đặt tâm',async x=>{
  const p=await x.patient();await openTask(p,'circleGame');await p.selectOption('#duration','custom');await p.fill('#seconds','5');await begin(p);
  for(let i=0;i<2;i++){
    await move(p,[[3,4]],10);await click(p);await until(p,'PAUSED');await sleep(420);
    await begin(p);
  }
  await move(p,[[3,4]],10);await result(p);
  const [a]=await saved(p);eq(a.pauses,2,'tạm dừng');near(a.metrics.path,15,.1,'đường đi');near(a.metrics.avgSpeed,3,.02,'tốc độ');
  await press(p,'x');await healthy(p);
}],
['KT05','Camera ẩn vẫn đo, tắt khi kết thúc, lưu chuỗi và CSV đúng thời gian',async x=>{
  const p=await x.patient();await openTask(p,'game');await p.selectOption('#duration','custom');await p.fill('#seconds','4');
  await p.check('#overhead');await p.check('#armSave');await p.waitForSelector('#armNote:has-text("✓")',{timeout:12000});await begin(p);
  await p.keyboard.press('c');await p.keyboard.press('c');eq(await p.locator('#armVideo').count(),0,'ẩn hình');
  await sleep(600);await p.evaluate(()=>{__t.bend=true;});await result(p);eq(await live(p),0,'tắt camera');
  const [a]=await saved(p);ok(a.metrics.upperRange>5,'góc thay đổi khi ẩn');
  await press(p,'x');
  const r=await p.evaluate(async sid=>{
    const {db}=await import('/js/store.js'),{DEMO_PASSWORD:password}=await import('/js/seed.js');
    await db.login({username:'bacsi',password});
    const csv=(await db.motionCsv(sid))[1], m=(await db.sessionCsv(sid))[1];
    const rows=csv.split('\n').slice(1).filter(s=>s.includes('trong_game')).map(s=>s.split(','));
    return [rows.some(v=>v[10] && v[13] && +v[4]>0 && +v[4]<=4),m.includes('armValid'),m.includes('upperRange')];
  },K.SNAP().sid);
  eq(r,[true,true,true],'CSV');await p.reload();await healthy(p,{page:'Bệnh nhân',h1:'Bệnh nhân'});
}],
['KT06','Đổi kiểu, hai vòng liên tiếp trong ván tính giờ',async x=>{
  const p=await x.patient();await openTask(p,'circleGame');await p.selectOption('#variant','arc');await p.selectOption('#variant','cw');
  await p.selectOption('#duration','custom');await p.fill('#seconds','8');await begin(p);
  for(let i=0;i<2;i++) await doCircle(p,{n:2});
  await p.waitForSelector('.stage[data-state=COMPLETED]',{timeout:10000});
  const [a]=await saved(p);eq(a.metrics.rounds,2,'hai vòng');eq(a.metrics.laps,2,'vòng đủ');
  eq(a.score,a.rounds.reduce((s,r)=>s+r.score,0),'tổng điểm');near(a.metrics.path,a.rounds.reduce((s,r)=>s+r.path,0),.01,'tổng đường');
  await press(p,'x');await healthy(p);
}],
...([30,45,60,120,180].map(angle=>['CG'+angle,'Cung '+angle+' độ',async x=>{
  const p=await x.patient();await openTask(p,'circleGame');await p.selectOption('#variant','arc');await p.selectOption('#arc',String(angle));
  await begin(p);await move(p,[[0,4]],8);await sleep(440);
  await move(p,ring(4,1,-1,72).slice(0,angle/5+2),3);await result(p);
  const [a]=await saved(p);eq(a.metrics.laps,0,'không tự tính vòng');eq(a.metrics.rounds,1,'một cung');near(a.metrics.sweep,angle,5.2,'góc quét');
  await press(p,'x');await healthy(p);
}])),
['KT07','Tay phải, camera bị che và phục hồi',async x=>{
  const p=await x.patient();
  await p.evaluate(async()=>{const {S}=await import('/js/state.js');S.session.arm='R';});
  await openTask(p,'game');eq(await p.inputValue('#hand'),'R','tay phải');await p.check('#overhead');await p.check('#armSave');
  await p.waitForSelector('#armNote:has-text("✓")',{timeout:12000});
  await begin(p);await p.waitForFunction(()=>!document.querySelector('#angles').textContent.includes('--'));
  await p.evaluate(()=>{__t.pose=false;});await p.waitForSelector('#angles:has-text("--")');
  await p.evaluate(()=>{__t.pose=true;});await p.waitForFunction(()=>!document.querySelector('#angles').textContent.includes('--'));
  await leave(p,'Lịch sử');await healthy(p,{page:'Cá nhân',h1:'Thông tin cá nhân'});
}],
['KT08','Bán kính quá giới hạn và tốc độ chưa được chỉ định',async x=>{
  const p=await x.patient();await openTask(p,'circleGame');await p.fill('#R','5');await press(p,'go');eq(await st(p),'READY','vượt phạm vi');
  await p.fill('#R','4');await p.selectOption('#variant','pace');await press(p,'go');eq(await st(p),'READY','thiếu tốc độ');
  await p.fill('#slow','5');await p.fill('#fast','3');await press(p,'go');await p.waitForSelector('.perr');eq(await st(p),'READY','ngưỡng ngược');
  await press(p,'x');await healthy(p);
}],
...(process.env.E2E_LONG ? [60,180,300,600,900].map((seconds,i)=>['REAL'+seconds,'Chơi đủ '+seconds+' giây',async x=>{
  const type=['game','wipeGame','circleGame'][i%3], p=await x.patient();
  await openTask(p,type);await p.selectOption('#duration',String(seconds));
  if(i===4){
    await p.check('#overhead');await p.check('#armSave');
    await p.waitForSelector('#armNote:has-text("✓")',{timeout:12000});
  }
  await begin(p);
  await p.evaluate(async()=>{
    const {motion}=await import('/js/motion.js');
    const start=performance.now();
    const id=setInterval(()=>{
      if(!motion.connected){clearInterval(id);return;}
      const a=(performance.now()-start)/1200;
      if(a<.8) motion.feed(-240-motion.rx,motion.ry);
      else motion.feed(Math.round(160*Math.sin(a))-motion.rx,motion.ry-Math.round(135*Math.cos(a)));
    },60);
  });
  await sleep(3000);
  const path=parseFloat((await stat(p))['Quãng đường'].replaceAll('.','').replace(',','.'));
  ok(path>=6 && path<40,'Kiểm tra tín hiệu đầu vào sau 3 giây, quãng đường '+path);
  await p.waitForSelector('.stage[data-state=COMPLETED]',{timeout:(seconds+15)*1000});
  const [a]=await saved(p);eq(a.duration,seconds,'đủ thời gian');ok(a.metrics.path>seconds && a.metrics.path<seconds*5 && a.metrics.avgSpeed>0,'đường đi '+a.metrics.path);
  if(i===4) ok(a.metrics.armValid>50,'nhận diện tay');
  await press(p,'x');await healthy(p);
},seconds]):[]),
];

// Trợ giúp cho nhóm webcam và nhóm chuyển thẻ
async function openCam(p) { await go(p, '#/p/posture', '#camb'); await p.click('#camb'); await p.click('dialog [data-a=save]'); await p.waitForFunction(() => document.querySelector('#camtag').textContent === 'Camera đang hoạt động'); }
const live = (p) => p.evaluate(() => __t.streams.filter((s) => s.active).length);
const cut = (p) => p.evaluate(() => { const t = __t.streams.at(-1).getVideoTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
const away = (p, on) => p.evaluate((on) => { Object.defineProperty(document, 'hidden', { get: () => on, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, on);
