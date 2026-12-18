// Các trang của bệnh nhân.
import { html, mount, $, $$, toast, download, onSubmit, date, armName, mins, srcTag, Rail, stepper } from './ui.js';
import { postureCheck, thrOf } from './posture.js';
import { motion } from './motion.js';
import { db } from './store.js';
import { S, saveSession, setUser } from './state.js';
import { testDevice, rulerCalibration, calibrate, calibSummary, loadScale } from './device.js';
import { runActivity } from './runner.js';
import { DEFS, LEVELS } from './activities.js';
import { fmt, fmtMetric, unitOf } from './metrics.js';

const go = (h) => { location.hash = h; };
// Quy trình 8 bước: bước nào đã xong thì có dấu tích xanh, bước đang làm tô đỏ.
const TESTS = ['rom', 'speed', 'control'];
function flow() {
  const s = S.session, done = new Set();
  if (motion.tested) done.add(1);
  if (S.posture) done.add(2);
  if (s) { done.add(3); done.add(4); if (TESTS.every((t) => s.done[t])) done.add(5); if (s.done.game) done.add(6); }
  const links = { 1: '#/p/device' };
  if (done.has(1)) links[2] = '#/p/posture';
  if (done.has(2)) links[3] = links[4] = '#/p/calib';
  if (s) Object.assign(links, { 5: '#/p/assess', 6: '#/p/game', 7: '#/p/finish' });
  return { done, links };
}
const steps = (n) => { const { done, links } = flow(); return stepper(n, done, links); };
const postureTag = () => !S.posture ? '' : S.posture.method === 'camera' ? html`<span class="tag good">Tư thế: đạt (camera)</span>` : html`<span class="tag good">Tư thế: xác nhận thủ công</span>`;
const sessionBar = () => { const s = S.session; return html`<div class="row small"><span class="tag blue">${s.code}</span><span class="tag">${armName(s.arm)}</span>${srcTag(s.source)}${postureTag()}<span class="muted">Phạm vi đã hiệu chỉnh: trái ${fmt(s.cal.left, s.cal.k ? 1 : 0)}, phải ${fmt(s.cal.right, s.cal.k ? 1 : 0)} ${s.cal.unit}</span></div>`; };
const nextHash = () => !motion.tested ? '#/p/device' : !S.posture ? '#/p/posture' : !S.session ? '#/p/calib' : TESTS.some((t) => !S.session.done[t]) ? '#/p/assess' : !S.session.done.game ? '#/p/game' : '#/p/finish';

export function consent(el) {
  mount(el, html`<div class="card stack" style="max-width:820px"><h1>Đồng ý thu thập dữ liệu</h1>
    <p>Để theo dõi tiến triển, ARMOTION cần lưu thông tin buổi tập của bạn:</p>
    <ul><li>Chuyển động của tay cầm: vị trí, tốc độ, thời gian.</li><li>Kết quả các bài kiểm tra và trò chơi.</li><li>Ghi chú bạn nhập.</li></ul>
    <p>Dữ liệu nằm ngay trong trình duyệt của máy này và không gửi qua mạng. Người dùng chung máy có thể xem được. Webcam tắt mặc định và không được ghi hình. Kết quả chỉ hỗ trợ theo dõi, không thay thế chẩn đoán của bác sĩ.</p>
    <form class="stack"><label class="c"><input type="checkbox" required><span>Tôi đã đọc và đồng ý cho lưu dữ liệu luyện tập.</span></label><div class="err"></div><div><button class="btn p" type="submit">Đồng ý và tiếp tục</button></div></form></div>`);
  onSubmit($('form', el), async () => { setUser(await db.consent()); go('#/p'); dispatchEvent(new HashChangeEvent('hashchange')); });
}

export async function home(el) {
  const { sessions, notes } = await db.patient(S.user.id), p = S.patient, last = sessions.filter((s) => s.activities.length).at(-1), s = S.session;
  const rom = last?.activities.findLast((a) => a.type === 'rom'), ctl = last?.activities.findLast((a) => a.type === 'control');
  mount(el, html`<div class="stack l"><div class="stack s"><h1>Xin chào, ${p.name}</h1><p class="muted">${sessions.length ? `Bạn đã có ${sessions.length} buổi tập.` : 'Đây là buổi tập đầu tiên của bạn.'}</p></div>
    <div class="card stack">${s && sessionBar()}<h2>${s ? 'Buổi tập đang mở' : 'Buổi tập hôm nay'}</h2><p>Ngồi thẳng lưng, đặt tay lên tay cầm và tập trong mức thoải mái.</p><div class="row"><a class="btn p xl" href="${nextHash()}">${s ? 'Tiếp tục buổi tập' : 'Bắt đầu đánh giá vận động'}</a>${s && html`<a class="btn plain" href="#/p/finish">Kết thúc buổi</a>`}</div></div>
    <div class="grid2"><section class="card stack"><h2>Buổi gần nhất</h2>${last ? html`<div class="row small">${date(last.started)} <span class="tag">${armName(last.arm)}</span>${srcTag(last.source)}</div><div class="tiles">${rom && html`<div><b>${fmtMetric('rom', rom.metrics.rom, rom.unit)}<small> ${unitOf('rom', rom.unit)}</small></b><span>Phạm vi vận động</span></div>`}${ctl && html`<div><b>${fmt(ctl.metrics.accuracy, 0)}<small> %</small></b><span>Độ chính xác</span></div>`}</div><a href="#/p/result/${last.id}">Xem chi tiết</a>` : html`<p class="muted">Kết quả sẽ hiện ở đây sau buổi tập đầu tiên.</p>`}</section>
    <section class="card stack"><h2>Lời nhắn của bác sĩ</h2>${notes.length ? notes.slice(0, 3).map((n) => html`<div><p>${n.text}</p><p class="muted small">${n.doctor}, ${date(n.at)}</p></div>`) : html`<p class="muted">Chưa có lời nhắn nào.</p>`}</section></div></div>`);
}

export async function device(el) {
  await loadScale();
  const draw = () => {
    const sc = motion.scaleStatus(), sim = motion.source === 'simulated', doc = S.user.role === 'doctor';
    mount(el, html`<div class="stack l">${!doc && steps(1)}<h1>Kiểm tra thiết bị chuột</h1>${doc && html`<div class="note">Trang này để bác sĩ kiểm tra và hiệu chuẩn tay cầm. Muốn làm bài kiểm tra hoặc chơi trò chơi, hãy đăng xuất rồi đăng nhập bằng tài khoản bệnh nhân.</div>`}
      <div class="grid2"><section class="card stack"><h2>Nguồn tín hiệu</h2><div class="stack s pick" style="grid-template-columns:1fr"><label><input type="radio" name="src" value="device" ${!sim && 'checked'}><span>Tay cầm ARMOTION qua USB</span></label><label><input type="radio" name="src" value="simulated" ${sim && 'checked'}><span>Mô phỏng bằng bàn phím</span></label></div>
        ${sim ? html`<div class="note warn">Dùng để tập dượt khi chưa có thiết bị. Mọi kết quả được gắn nhãn “Mô phỏng”.</div>` : html`<p class="muted">Cắm tay cầm vào cổng USB. Máy tính nhận nó như một con chuột thông thường, nên website không phân biệt được với chuột khác. Hãy để yên chuột khác và bàn di chuột khi đo.</p>`}</section>
      <section class="card stack"><h2>Kiểm tra tín hiệu</h2><div class="row"><span class="tag ${motion.tested ? 'good' : 'warn'}">${motion.tested ? 'Đã kiểm tra' : 'Chưa kiểm tra'}</span>${motion.tested && !sim && html`<span class="muted small">Trục ${motion.axis.toUpperCase()}${motion.sign < 0 ? ', đảo chiều' : ''}</span>`}</div><p>Xem chuyển động theo thời gian thực và xác định chiều trái, phải.</p>${!sim && motion.rawInput === false && html`<div class="note warn">Trình duyệt không hỗ trợ đọc chuyển động thô. Gia tốc con trỏ vẫn tác động nên website sẽ không tính cm.</div>`}<div><button class="btn ${motion.tested ? '' : 'p'}" id="test">Kiểm tra thiết bị</button></div></section></div>
      ${!sim && html`<section class="card stack"><h2>Thước đo cm</h2><div class="row"><span class="tag ${sc.k ? 'good' : 'warn'}">${sc.k ? 'Đang dùng cm' : 'Chưa dùng được cm'}</span><span class="muted">${sc.reason}</span></div>${motion.scale && html`<p class="small muted">${motion.scale.name}: ${fmt(motion.scale.countsPerCm, 1)} count/cm, hiệu chuẩn ngày ${date(motion.scale.at)}.</p>`}
        <p>Chỉ cần làm một lần cho mỗi thiết bị, và làm lại khi thay chuột hoặc đổi DPI. Nếu bỏ qua, kết quả hiển thị bằng count.</p>
        <form class="formgrid" style="align-items:end"><label class="f">Tên thiết bị<input name="name" required maxlength="80" value="${motion.scale?.name || 'Tay cầm ARMOTION 1'}"></label><label class="f">Khoảng cách hai vạch (cm)<input name="d" type="number" min="5" max="60" step="0.1" required value="${motion.scale?.distance || 10}"></label><div><button class="btn" type="submit">Hiệu chuẩn bằng thước</button></div></form></section>`}
      ${!doc && html`<div class="row"><button class="btn p xl" id="next" ${!motion.tested && 'disabled'}>Tiếp tục: Kiểm tra tư thế</button>${!motion.tested && html`<span class="muted">Cần kiểm tra thiết bị trước.</span>`}</div>`}</div>`);
    $$('[name=src]', el).forEach((r) => { r.onchange = () => { motion.setSource(r.value); draw(); $(`[value=${r.value}]`, el).focus(); }; });
    $('#test', el).onclick = () => testDevice(draw);
    if ($('#next', el)) $('#next', el).onclick = () => go(S.posture ? '#/p/calib' : '#/p/posture');
    if ($('form', el)) onSubmit($('form', el), async (f) => { if (!motion.tested) throw Object.assign(new Error('Hãy bấm “Kiểm tra thiết bị” trước để xác định trục chuyển động.')); rulerCalibration(Number(f.d), f.name, draw); });
  };
  draw();
}

export function posture(el) {
  if (!motion.tested) return go('#/p/device');
  const p = S.posture, thr = thrOf(S.patient.plan), next = S.session ? '#/p/assess' : '#/p/calib';
  postureCheck(el, {
    thr,
    head: html`${steps(2)}<div class="stack s"><h1>Kiểm tra và hiệu chỉnh tư thế</h1><p class="muted">Giúp bệnh nhân bắt đầu mỗi buổi tập trong cùng một tư thế phù hợp, hạn chế sai lệch kết quả do thay đổi tư thế. Webcam là chức năng hỗ trợ: nếu không có camera hoặc bệnh nhân không đồng ý, người hướng dẫn xác nhận thủ công.</p></div>
      ${p && html`<div class="note good row between"><span>Buổi này đã kiểm tra tư thế lúc ${date(p.at)} (${p.method === 'camera' ? 'bằng camera' : 'xác nhận thủ công'}). Có thể kiểm tra lại nếu bệnh nhân vừa đổi chỗ ngồi.</span><a class="btn sm" href="${next}">Dùng kết quả này</a></div>`}`,
    done: async (rec) => { S.posture = rec; if (S.session) await db.addPosture(S.session.id, rec).catch((e) => toast(e.message)); saveSession(); toast(rec.method === 'camera' ? 'Tư thế đạt yêu cầu.' : 'Đã ghi xác nhận tư thế thủ công.'); go(next); },
  });
}

export async function calib(el) {
  if (!motion.tested) return go('#/p/device');
  if (!S.posture) return go('#/p/posture');
  await loadScale(); const s = S.session;
  mount(el, html`<div class="stack l">${steps(3)}<h1>Hiệu chỉnh tâm và phạm vi trái – phải</h1>
    <div class="card stack l"><div id="r"></div><p>Bước 3: đưa tay cầm về giữa thanh trượt, giữ yên để đo độ rung, rồi đặt con trỏ ảo về chính giữa (mốc 0). Bước 4: ghi giới hạn trái, phải thoải mái hôm nay và trở về giữa để kiểm tra sai lệch. Không thể bỏ qua bước này.</p>
      <form class="stack"><h3>Hôm nay tập tay nào?</h3><div class="pick">${['L', 'R'].map((a) => html`<label><input type="radio" name="arm" value="${a}" ${(s?.arm || S.patient.arm) === a && 'checked'}>${armName(a)}</label>`)}</div><div><button class="btn p xl" type="submit">Bắt đầu hiệu chỉnh</button></div></form></div>
    ${s && html`<section class="card stack"><h2>Hiệu chỉnh đang dùng</h2>${calibSummary(s.cal)}<div><a class="btn" href="#/p/assess">Dùng kết quả này</a></div></section>`}</div>`);
  new Rail($('#r', el)).set({ span: 10 });
  onSubmit($('form', el), async (f) => calibrate(f.arm, () => go('#/p/assess')));
}

const start = (def, again) => { runActivity(def, again); };
export function assess(el) {
  if (!S.session) return go('#/p/calib');
  const list = ['rom', 'speed', 'control'], done = S.session.done, next = list.find((t) => !done[t]);
  mount(el, html`<div class="stack l">${steps(5)}<div class="stack s"><h1>Đánh giá khả năng vận động</h1>${sessionBar()}</div>
    <section class="card">${list.map((t, i) => html`<div class="todo"><div><div class="row"><h2>${i + 1}. ${DEFS[t].title}</h2>${done[t] && html`<span class="tag good">Đã làm</span>`}</div><p>${DEFS[t].short}</p><p class="muted small">${DEFS[t].goal}</p></div><button class="btn ${t === next ? 'p' : ''}" data-t="${t}">${done[t] ? 'Làm lại' : 'Bắt đầu'}</button></div>`)}</section>
    <div class="row"><a class="btn ${next ? '' : 'p'}" href="#/p/game">Sang trò chơi</a><a class="btn plain" href="#/p/calib">Hiệu chỉnh lại chuột</a><a class="btn plain" href="#/p/posture">Kiểm tra lại tư thế</a><span class="muted">Có thể nghỉ giữa các bài bao lâu tùy thích.</span></div></div>`);
  $$('[data-t]', el).forEach((b) => { b.onclick = () => { const d = DEFS[b.dataset.t]; start({ ...d, intro: html`<p>${d.short}</p><p class="muted">${d.goal}</p>` }, () => location.hash === '#/p/assess' && assess(el)); }; });
}

export function gamePage(el) {
  if (!S.session) return go('#/p/calib');
  const pl = S.patient.plan;
  mount(el, html`<div class="stack l">${steps(6)}<div class="stack s"><h1>Trò chơi phục hồi: Hứng quả</h1>${sessionBar()}</div>
    <form class="card stack l"><p>Di chuyển tay cầm sang trái, sang phải để đưa giỏ đỏ đến dưới quả vàng. Hứng được 10 điểm, hứng đúng giữa giỏ 15 điểm. Quả chỉ xuất hiện trong phạm vi bạn đã hiệu chỉnh.</p>${S.posture?.method === 'camera' && thrOf(pl).monitor ? html`<p class="muted small">Webcam sẽ theo dõi tư thế trong lúc chơi và hiện ở cột bên phải, không che mục tiêu.</p>` : ''}
      <div class="stack s"><h3>Chọn mức độ</h3><div class="grid3 pick">${[1, 2, 3].map((l) => { const off = l > pl.maxLevel; return html`<label style="${off ? 'opacity:.55;cursor:not-allowed' : ''}"><input type="radio" name="level" value="${l}" ${l === pl.level && 'checked'} ${off && 'disabled'}><span>${LEVELS[l].name}${l === pl.level && html` <span class="tag blue">Bác sĩ đề nghị</span>`}<br><span class="small muted" style="font-weight:400">${off ? 'Bác sĩ chưa mở mức này.' : LEVELS[l].desc}</span></span></label>`; })}</div></div>
      <div class="row"><button class="btn p xl" type="submit">Chơi</button><span class="muted">Thời gian: ${pl.gameSeconds} giây</span></div></form>
    <div class="row"><a class="btn" href="#/p/finish">Kết thúc buổi tập</a><a class="btn plain" href="#/p/assess">Về bài kiểm tra</a></div></div>`);
  onSubmit($('form', el), async (f) => start({ ...DEFS.game, level: Number(f.level), intro: html`<p>Mức ${LEVELS[f.level].name.toLowerCase()}. ${LEVELS[f.level].desc}</p><p>Đường chấm dưới quả vàng chỉ nơi quả sẽ rơi. Đưa giỏ đỏ đến đó trước khi quả chạm đất. Giỏ chuyển xanh khi hứng được.</p>` }, () => location.hash === '#/p/game' && gamePage(el)));
}

export async function finish(el) {
  const s = S.session; if (!s) return go('#/p');
  const n = Object.keys(s.done).length;
  mount(el, html`<div class="stack l">${steps(7)}<h1>Xem và lưu kết quả</h1>${sessionBar()}<form class="card stack" style="max-width:820px"><p>${n ? `Bạn đã làm ${n}/4 bài trong buổi này.` : 'Buổi này chưa có bài nào được lưu.'}</p><label class="f">Bạn cảm thấy thế nào? (không bắt buộc)<textarea name="note" rows="3" maxlength="1000" placeholder="Ví dụ: hơi mỏi vai ở bài cuối"></textarea></label><div class="err"></div><div class="row"><button class="btn p" type="submit">Lưu và xem kết quả</button><a class="btn plain" href="#/p/assess">Tập tiếp</a></div></form></div>`);
  onSubmit($('form', el), async (f) => { await db.endSession(s.id, f.note); S.session = null; S.posture = null; saveSession(); toast('Đã lưu buổi tập.'); go(`#/p/result/${s.id}`); });
}

export const sessionTable = (sessions, base, who) => html`<div class="scroll"><table><tr><th>Ngày giờ</th>${who && html`<th>Bệnh nhân</th>`}<th>Tay</th><th>Nguồn</th><th class="n">ROM</th><th class="n">Độ chính xác</th><th class="n">Điểm</th><th class="n">Thời gian</th><th></th></tr>${sessions.map((s) => {
  const f = (t) => s.activities.findLast((a) => a.type === t), rom = f('rom'), c = f('control'), g = f('game');
  return html`<tr><td>${date(s.started)}</td>${who && html`<td>${s.patient}</td>`}<td>${armName(s.arm)}</td><td>${srcTag(s.source)}</td><td class="n">${rom ? `${fmtMetric('rom', rom.metrics.rom, rom.unit)} ${rom.unit}` : '—'}</td><td class="n">${c ? fmt(c.metrics.accuracy, 0) + '%' : '—'}</td><td class="n">${g?.score ?? '—'}</td><td class="n">${mins(s.activities.reduce((a, x) => a + x.duration, 0))}</td><td class="n"><a href="${base}${s.id}">Xem</a></td></tr>`; })}</table></div>`;

export async function history(el) {
  const { sessions } = await db.patient(S.user.id);
  mount(el, html`<div class="stack l"><div class="row between"><h1>Lịch sử luyện tập</h1>${sessions.length > 0 && html`<button class="btn sm" id="csv">Tải CSV</button>`}</div><section class="card">${sessions.length ? sessionTable(sessions.toReversed(), '#/p/result/') : html`<div class="stack"><p>Chưa có buổi tập nào.</p><div><a class="btn p" href="${nextHash()}">Bắt đầu buổi đầu tiên</a></div></div>`}</section></div>`);
  if ($('#csv', el)) $('#csv', el).onclick = async () => download(await db.patientCsv(S.user.id));
}

export function profile(el) {
  const p = S.patient;
  mount(el, html`<div class="stack l"><h1>Thông tin cá nhân</h1><div class="grid2"><section class="card"><table>${[['Mã bệnh nhân', p.code], ['Họ tên', p.name], ['Năm sinh', p.birth_year ?? '—'], ['Giới tính', p.sex || '—'], ['Tay cần đánh giá', armName(p.arm)], ['Mức trò chơi được mở', LEVELS[p.plan.maxLevel].name], ['Đồng ý lưu dữ liệu', date(p.consent_at)]].map(([a, b]) => html`<tr><td class="muted">${a}</td><td>${b}</td></tr>`)}</table><p class="muted small">Cần sửa thông tin, hãy báo bác sĩ phụ trách.</p></section>${password()}</div></div>`);
  bindPassword(el);
}
export const password = () => html`<form class="card stack" id="pw"><h2>Đổi mật khẩu</h2><label class="f">Mật khẩu hiện tại<input type="password" name="current" required autocomplete="current-password"></label><label class="f">Mật khẩu mới (ít nhất 8 ký tự)<input type="password" name="next" required minlength="8" autocomplete="new-password"></label><div class="err"></div><div><button class="btn" type="submit">Đổi mật khẩu</button></div></form>`;
export const bindPassword = (el) => onSubmit($('#pw', el), async (f) => { await db.changePassword(f); $('#pw', el).reset(); toast('Đã đổi mật khẩu.'); });
