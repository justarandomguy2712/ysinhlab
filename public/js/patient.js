// Các trang của bệnh nhân.
import { html, mount, $, $$, toast, download, onSubmit, date, armName, mins, srcTag, Rail, stepper, redirect } from './ui.js';
import { postureCheck, thrOf } from './posture.js';
import { motion } from './motion.js';
import { db } from './store.js';
import { S, saveSession, setUser } from './state.js';
import { testDevice, rulerCalibration, measureDistance, calibrate, calibSummary, loadScale } from './device.js';
import { runActivity } from './runner.js';
import { DEFS, LEVELS } from './activities.js';
import { DEFS2 as TWO, LEVELS2 } from './activities2d.js';
import { WIPE } from './wipe-game.js';
import { calibrate2D, scale2 } from './calib2d.js';
import { elbowMeasure } from './elbow.js';
import { fmt, fmtMetric, unitOf, METRIC } from './metrics.js';

const go = (h) => { location.hash = h; }, DEFS2 = { ...TWO, wipeGame: WIPE };
// Quy trình 8 bước: bước nào đã xong thì có dấu tích xanh lá, bước đang làm tô xanh dương.
const finishLink = () => {
  const { ready, reason } = db.progress(S.session.id);
  return html`<span class="note ${ready ? 'good' : 'warn'}">${reason}</span>
    ${ready ? html`<a class="btn" href="#/p/finish">Kết thúc buổi tập</a>` : html`<button class="btn" type="button" disabled>Kết thúc buổi tập</button>`}`;
};
const TESTS = ['rom', 'speed', 'control'];
function flow() {
  const s = S.session, done = new Set();
  if (motion.ready) done.add(1);
  if (S.posture) done.add(2);
  if (s) { done.add(3); done.add(4); if (TESTS.every((t) => s.done[t])) done.add(5); if (db.progress(s.id).ready) done.add(6); }
  const links = { 1: '#/p/device' };
  if (done.has(1)) links[2] = '#/p/posture';
  if (done.has(2)) links[3] = links[4] = '#/p/calib';
  if (s) Object.assign(links, { 5: '#/p/assess', 6: '#/p/game' });
  if (done.has(6)) links[7] = '#/p/finish';
  return { done, links };
}
const steps = (n) => { const { done, links } = flow(); return stepper(n, done, links); };
const postureTag = () => !S.posture ? '' : S.posture.method === 'camera' ? html`<span class="tag good">Tư thế: đạt (camera)</span>` : html`<span class="tag good">Tư thế: xác nhận thủ công</span>`;
const sessionBar = () => { const s = S.session; return html`<div class="row small"><span class="tag blue">${s.code}</span><span class="tag">${armName(s.arm)}</span>${srcTag(s.source)}${postureTag()}${s.cal.unit === 'cm' && html`<span class="muted">Phạm vi đã hiệu chỉnh: trái ${fmt(s.cal.left, s.cal.k ? 1 : 0)}, phải ${fmt(s.cal.right, s.cal.k ? 1 : 0)} cm</span>`}</div>`; };
const validSession = () => S.session?.cal.unit === 'cm' && S.session.source === motion.source && S.session.cal.k === motion.scaleStatus().k;
const nextHash = () => !motion.ready || (!S.session && !S.posture) ? '#/p/device' : !S.posture ? '#/p/posture' : !validSession() ? '#/p/calib' : TESTS.some((t) => !S.session.done[t]) ? '#/p/assess' : !db.progress(S.session.id).ready ? '#/p/game' : '#/p/finish';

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
  const rom = last?.activities.findLast((a) => a.type === 'rom' && a.complete), ctl = last?.activities.findLast((a) => a.type === 'control' && a.complete);
  mount(el, html`<div class="stack l"><div class="stack s"><h1>Xin chào, ${p.name}</h1><p class="muted">${sessions.length ? `Bạn đã có ${sessions.length} buổi tập.` : 'Đây là buổi tập đầu tiên của bạn.'}</p></div>
    <div class="card stack">${s && sessionBar()}<h2>${s ? 'Buổi tập đang mở' : 'Buổi tập hôm nay'}</h2><p>Ngồi thẳng lưng, đặt tay lên tay cầm và tập trong mức thoải mái.</p><div class="row"><a class="btn p xl" href="${nextHash()}">${s ? 'Tiếp tục buổi tập' : 'Bắt đầu đánh giá vận động'}</a>${s && finishLink()}</div></div>
    <div class="grid2"><section class="card stack"><h2>Buổi gần nhất</h2>${last ? html`<div class="row small">${date(last.started)} <span class="tag">${armName(last.arm)}</span>${srcTag(last.source)}</div><div class="tiles">${rom?.unit === 'cm' && html`<div><b>${fmtMetric('rom', rom.metrics.rom, rom.unit)}<small> ${unitOf('rom', rom.unit)}</small></b><span>Phạm vi vận động</span></div>`}${ctl && html`<div><b>${fmt(ctl.metrics.accuracy, 0)}<small> %</small></b><span>Độ chính xác</span></div>`}</div><a href="#/p/result/${last.id}">Xem chi tiết</a>` : html`<p class="muted">Kết quả sẽ hiện ở đây sau buổi tập đầu tiên.</p>`}</section>
    <section class="card stack"><h2>Lời nhắn của bác sĩ</h2>${notes.length ? notes.slice(0, 3).map((n) => html`<div><p>${n.text}</p><p class="muted small">${n.doctor}, ${date(n.at)}</p></div>`) : html`<p class="muted">Chưa có lời nhắn nào.</p>`}</section></div></div>`);
}

export async function device(el) {
  await loadScale();
  const draw = () => {
    const sc = motion.scaleStatus(), s2 = motion.scale2Status(), sim = motion.source === 'simulated', doc = S.user.role === 'doctor';
    mount(el, html`<div class="stack l">${!doc && steps(1)}<h1>Kiểm tra thiết bị chuột</h1>${doc && html`<div class="note">Trang này để bác sĩ kiểm tra và hiệu chuẩn tay cầm. Muốn làm bài kiểm tra hoặc chơi trò chơi, hãy đăng xuất rồi đăng nhập bằng tài khoản bệnh nhân.</div>`}
      <div class="grid2"><section class="card stack"><h2>Nguồn tín hiệu</h2><div class="stack s pick" style="grid-template-columns:1fr"><label><input type="radio" name="src" value="device" ${!sim && 'checked'}><span>Tay cầm ARMOTION qua USB</span></label><label><input type="radio" name="src" value="simulated" ${sim && 'checked'}><span>Mô phỏng bằng bàn phím</span></label></div>
        ${sim ? html`<div class="note warn">Chỉ để tập thử. Không thể kết thúc buổi chính thức hoặc xuất PDF trong chế độ này. Mọi kết quả được gắn nhãn “Mô phỏng”.</div>` : html`<p class="muted">Cắm tay cầm vào cổng USB. Máy tính nhận nó như một con chuột thông thường, nên website không phân biệt được với chuột khác. Hãy để yên chuột khác và bàn di chuột khi đo.</p>`}</section>
      <section class="card stack"><h2>Kiểm tra tín hiệu</h2><div class="row"><span class="tag ${motion.tested ? 'good' : 'warn'}">${motion.tested ? 'Đã kiểm tra' : 'Chưa kiểm tra'}</span>${motion.tested && html`<span class="tag ${motion.two ? 'good' : 'warn'}">${motion.two ? 'Đi được hai chiều' : 'Chỉ một chiều trái – phải'}</span>`}${motion.tested && !sim && html`<span class="muted small">Trục ngang dùng cảm biến ${motion.axis.toUpperCase()}${motion.sign < 0 ? ', đảo chiều' : ''}</span>`}</div><p>Xem chuyển động theo thời gian thực, xác định chiều trái, phải và thử lên, xuống để biết tay cầm có đi được hai chiều không.</p>${motion.tested && !motion.two && html`<p class="muted small">Tay cầm một chiều không thể hoàn thành đủ ba trò chơi để kết thúc buổi và xuất PDF. Hệ thống không tự tạo dữ liệu hai chiều từ tay cầm một chiều.</p>`}${!sim && motion.rawInput === false && html`<div class="note warn">Trình duyệt không hỗ trợ đọc chuyển động thô. Gia tốc con trỏ vẫn tác động nên website sẽ không tính cm.</div>`}<div><button class="btn ${motion.tested ? '' : 'p'}" id="test">Kiểm tra thiết bị</button></div></section></div>
      ${!sim && html`<section class="card stack"><h2>Bắt buộc hiệu chuẩn thước để quy đổi sang cm</h2>
        <p class="note ${motion.ready ? 'good' : 'warn'}">${motion.ready ? 'Đang dùng kết quả hiệu chuẩn đã lưu. Không cần đo lại nếu chưa đổi chuột hoặc DPI. Khoảng cách tính bằng cm, tốc độ tính bằng cm/s.' : !motion.tested ? 'Kiểm tra thiết bị trước, sau đó đo bằng thước thật.' : sc.k && motion.two ? 'Đã có trục X. Cần đo thêm 6 lượt trục Y mới được tiếp tục.' : 'Cần đo 6 lượt trục X bằng thước thật mới được tiếp tục.'}</p><div class="row"><span class="tag ${sc.k ? 'good' : 'warn'}">${sc.k ? 'Trục X: đang dùng cm' : 'Trục X: chưa dùng được cm'}</span>${motion.two && html`<span class="tag ${s2.ky ? 'good' : 'warn'}">${s2.ky ? 'Trục Y: đang dùng cm' : 'Trục Y: chưa hiệu chuẩn'}</span>`}<span class="muted">${motion.two ? s2.reason : sc.reason}</span></div>
        ${motion.scale && html`<table class="small"><tr><th>Trục</th>${doc && html`<th class="n">Hệ số</th>`}<th class="n">Độ lặp lại CV</th><th class="n">Khoảng cách vạch</th><th>Ngày hiệu chuẩn</th></tr><tr><td>X ngang</td>${doc && html`<td class="n">${fmt(motion.scale.countsPerCm, 1)} count/cm</td>`}<td class="n">${fmt(motion.scale.cv, 1)} %</td><td class="n">${fmt(motion.scale.distance, 1)} cm</td><td>${date(motion.scale.at)}</td></tr>${motion.scale.ky && html`<tr><td>Y dọc</td>${doc && html`<td class="n">${fmt(motion.scale.ky, 1)} count/cm</td>`}<td class="n">${fmt(motion.scale.cvY, 1)} %</td><td class="n">${fmt(motion.scale.distanceY, 1)} cm</td><td>${date(motion.scale.atY)}</td></tr>`}</table>`}
        ${motion.scale?.verify?.length > 0 && html`<div class="stack s"><h3>Kiểm tra độ chính xác so với thước</h3><table class="small"><tr><th>Ngày</th><th>Hướng</th><th class="n">Thật</th><th class="n">Website ghi nhận</th><th class="n">Sai số tuyệt đối</th><th class="n">Sai số tương đối</th></tr>${motion.scale.verify.toReversed().slice(0, 4).map((v) => html`<tr><td>${date(v.at)}</td><td>${{ x: 'Ngang', y: 'Dọc', xy: 'Xiên' }[v.axis]}</td><td class="n">${fmt(v.actual, 1)} cm</td><td class="n">${fmt(v.measured, 2)} cm</td><td class="n">${fmt(v.abs, 2)} cm</td><td class="n">${fmt(v.rel, 1)} %</td></tr>`)}</table></div>`}
        <p>Bắt buộc trước khi tập. Đo trục X${motion.two ? ' rồi đo trục Y' : ''}. Kết quả đạt yêu cầu sẽ tự lưu cho tất cả bệnh nhân trên trình duyệt này. Làm lại khi thay chuột, đổi DPI hoặc đổi cấu hình thiết bị. Hiệu chuẩn lại trục X sẽ xóa hiệu chuẩn trục Y cũ.</p>
        <form class="formgrid" style="align-items:end"><label class="f">Tên thiết bị<input name="name" required maxlength="80" value="${motion.scale?.name || 'Tay cầm ARMOTION 1'}"></label><label class="f">Khoảng cách hai vạch, cm<input name="d" type="number" min="5" max="60" step="0.1" required value="${motion.scale?.distance || 10}"></label><div class="row"><button class="btn" type="submit">Hiệu chuẩn trục X</button>${motion.two && html`<button class="btn" type="button" id="caly" ${(!motion.tested || !sc.k) && 'disabled'}>Hiệu chuẩn trục Y</button>`}</div></form></section>`}
      <section class="card stack"><h2>Đo thử khoảng cách</h2><p>Di chuyển tay cầm giữa hai vạch đã biết trên thước để xem website ghi nhận khoảng cách ngang, dọc, tổng quãng đường, tốc độ và thời gian. Nhập khoảng cách thật để tính sai số tuyệt đối và sai số tương đối.</p><div><button class="btn" id="meas" ${!motion.ready && 'disabled'}>Đo thử và kiểm tra độ chính xác</button></div></section>
      ${!doc && html`<div class="row"><button class="btn p xl" id="next" ${!motion.ready && 'disabled'}>Tiếp tục: Kiểm tra tư thế</button>${!motion.tested && html`<span class="muted">Cần kiểm tra thiết bị trước.</span>`}${motion.tested && !motion.ready && html`<span class="note warn">Hãy hiệu chuẩn trục ${sc.k ? 'Y' : 'X'} bằng thước trước khi tiếp tục.</span>`}</div>`}</div>`);
    $$('[name=src]', el).forEach((r) => { r.onchange = () => { motion.setSource(r.value); draw(); $(`[value=${r.value}]`, el).focus(); }; });
    $('#test', el).onclick = () => testDevice(draw);
    if ($('#next', el)) $('#next', el).onclick = () => go(S.posture ? '#/p/calib' : '#/p/posture');
    if ($('form', el)) onSubmit($('form', el), async (f) => { if (!motion.tested) throw Object.assign(new Error('Hãy bấm “Kiểm tra thiết bị” trước để xác định trục chuyển động.')); rulerCalibration(Number(f.d), f.name, draw, 'x'); });
    if ($('#caly', el)) $('#caly', el).onclick = () => { const f = $('form', el); if (!f.reportValidity()) return; rulerCalibration(Number(f.d.value), f.name.value, draw, 'y'); };
    $('#meas', el).onclick = () => measureDistance(draw);
  };
  draw();
}

export function posture(el) {
  if (!motion.ready) return redirect('#/p/device');
  const p = S.posture, thr = thrOf(S.patient.plan), next = validSession() ? '#/p/assess' : '#/p/calib';
  postureCheck(el, {
    thr,
    head: html`${steps(2)}<div class="stack s"><h1>Kiểm tra và hiệu chỉnh tư thế</h1><p class="muted">Giúp bệnh nhân bắt đầu mỗi buổi tập trong cùng một tư thế phù hợp, hạn chế sai lệch kết quả do thay đổi tư thế. Webcam là chức năng hỗ trợ: nếu không có camera hoặc bệnh nhân không đồng ý, người hướng dẫn xác nhận thủ công.</p></div>
      ${p && html`<div class="note good row between"><span>Buổi này đã kiểm tra tư thế lúc ${date(p.at)} (${p.method === 'camera' ? 'bằng camera' : 'xác nhận thủ công'}). Có thể kiểm tra lại nếu bệnh nhân vừa đổi chỗ ngồi.</span><a class="btn sm" href="${next}">Dùng kết quả này</a></div>`}`,
    done: async (rec) => { S.posture = rec; if (S.session) await db.addPosture(S.session.id, rec).catch((e) => toast(e.message)); saveSession(); toast(rec.method === 'camera' ? 'Tư thế đạt yêu cầu.' : 'Đã ghi xác nhận tư thế thủ công.'); go(next); },
  });
}

export async function calib(el) {
  if (!motion.ready) return redirect('#/p/device');
  if (!S.posture) return redirect('#/p/posture');
  await loadScale();
  if (!motion.ready) return redirect('#/p/device');
  const s = validSession() ? S.session : null;
  mount(el, html`<div class="stack l">${steps(3)}<h1>Hiệu chỉnh tâm và phạm vi trái – phải</h1>
    <div class="card stack l"><div id="r"></div><p>Bước 3: đưa tay cầm về giữa thanh trượt, giữ yên để đo độ rung, rồi đặt con trỏ ảo về chính giữa (mốc 0). Bước 4: ghi giới hạn trái, phải thoải mái hôm nay và trở về giữa để kiểm tra sai lệch. Không thể bỏ qua bước này.</p>
      <form class="stack"><h3>Hôm nay tập tay nào?</h3><div class="pick">${['L', 'R'].map((a) => html`<label><input type="radio" name="arm" value="${a}" ${(S.nextArm || s?.arm || S.patient.arm) === a && 'checked'}>${armName(a)}</label>`)}</div><div><button class="btn p xl" type="submit">Bắt đầu hiệu chỉnh</button></div></form></div>
    ${s && html`<section class="card stack"><h2>Hiệu chỉnh đang dùng</h2>${calibSummary(s.cal)}<div><a class="btn" href="#/p/assess">Dùng kết quả này</a></div></section>`}</div>`);
  delete S.nextArm;
  new Rail($('#r', el)).set({ span: 10 });
  onSubmit($('form', el), async (f) => calibrate(f.arm, () => go('#/p/assess')));
}

const start = (def, again) => { runActivity(def, again); };
// Chọn bài tập: ba dạng chuyển động, mỗi dạng có hiệu chỉnh, đánh giá, trò chơi và kết quả gần nhất.
function usableRanges() {
  const ses = S.session, sc = scale2();
  if (!motion.two || !motion.tested || ses.source !== motion.source) return {};
  return Object.fromEntries(Object.entries(ses.cal2 || {}).filter(([, c]) =>
    c.unit === sc.unit && (!sc.cm || (c.kx === sc.kx && c.ky === sc.ky))));
}

const levels = (group, name) => html`<div class="grid2 pick">${[1, 2].map((l) => html`<label><input type="radio" name="${name}" value="${l}" ${l === S.patient.plan.level && 'checked'}><span>${LEVELS2[group][l].name}<br><span class="small muted" style="font-weight:400">${LEVELS2[group][l].desc}</span></span></label>`)}</div>`;

export function assess(el) {
  if (!motion.ready) return redirect('#/p/device');
  if (!validSession()) return redirect('#/p/calib');
  const ses = S.session, list = ['rom', 'speed', 'control'], done = ses.done, next = list.find((t) => !done[t]), two = motion.tested && motion.two, c2 = usableRanges(), pl = S.patient.plan;
  const again = () => location.hash === '#/p/assess' && assess(el);
  const tag = (t) => done[t] ? html`<span class="tag good">Đã làm</span>` : ses.last?.[t]?.complete === false && html`<span class="tag warn">Chưa hoàn thành</span>`;
  const last = (t) => { const x = ses.last?.[t]; return x && x.unit !== 'count' && html`<p class="small">${x.complete === false ? 'Lần gần nhất, chưa hoàn thành' : 'Kết quả gần nhất'}: ${Object.entries(x.m).map(([k, v]) => `${METRIC[k].l.toLowerCase()} ${fmtMetric(k, v, x.unit)}${unitOf(k, x.unit) ? ' ' + unitOf(k, x.unit) : ''}`).join(' · ')}${x.score != null ? ` · ${x.score} điểm` : ''}</p>`; };
  const dirName = (d) => d < 0 ? 'theo chiều kim đồng hồ' : 'ngược chiều kim đồng hồ', u = (c) => c.unit;
  const calStatus = (k) => { const c = c2[k]; if (!c) return html`<span class="tag warn">Chưa hiệu chỉnh</span>`;
    return html`<span class="tag good">Đã hiệu chỉnh</span> <span class="muted small">${k === 'circle' ? `Bán kính ${fmt(c.radius, c.unit === 'cm' ? 1 : 0)} ${u(c)}, ${dirName(c.dir)}, ${c.laps} vòng` : `Rộng ${fmt(c.width, c.unit === 'cm' ? 1 : 0)} × cao ${fmt(c.height, c.unit === 'cm' ? 1 : 0)} ${u(c)}, ${c.peaks} đỉnh`}</span>`; };
  const row = (title, body, btn) => html`<div class="todo"><div class="stack s">${title}${body}</div>${btn}</div>`;
  // Nút bị mờ thì phải nói rõ vì sao, để người dùng không tưởng website bị hỏng.
  const need = (k) => two && !c2[k] && html`<p class="small"><b>Cần bấm Hiệu chỉnh ở mục trên trước rồi mới làm được.</b></p>`;
  const lock = !two && html`<div class="note warn">Tay cầm hiện tại chỉ được xác nhận là trượt một chiều trái – phải nên chưa làm được bài này. Nếu tay cầm đi tự do, hãy kiểm tra đủ bốn hướng. <a class="btn sm" href="#/p/device">Kiểm tra X và Y</a></div>`;
  mount(el, html`<div class="stack l">${steps(5)}<div class="stack s"><h1>Chọn bài tập</h1>${sessionBar()}</div>
    <section class="card stack"><h2>1. Chuyển động trái – phải</h2>
      ${row(html`<div class="row"><h3>Hiệu chỉnh tâm và phạm vi</h3><span class="tag good">Đã hiệu chỉnh</span></div>`, html`<p class="muted small">Bắt buộc trước buổi tập, đã làm ở bước 3 và 4.</p>`, html`<a class="btn plain" href="#/p/calib">Hiệu chỉnh lại</a>`)}
      ${list.map((t, i) => row(html`<div class="row"><h3>Đánh giá ${i + 1}: ${DEFS[t].title}</h3>${tag(t)}</div>`, html`<p>${DEFS[t].short}</p><p class="muted small">${DEFS[t].goal}</p>`, html`<button class="btn ${t === next ? 'p' : ''}" data-t="${t}">${done[t] ? 'Làm lại' : 'Bắt đầu'}</button>`))}
      ${row(html`<div class="row"><h3>Trò chơi: Thu hoạch trái cây</h3>${tag('game')}</div>`, html`<p class="muted small">Di chuyển giỏ sang trái, sang phải để hứng trái cây.</p>`, html`<a class="btn ${next ? '' : 'p'}" href="#/p/game">Chơi</a>`)}</section>

    <section class="card stack"><h2>2. Chuyển động đường tròn</h2>${lock}
      ${row(html`<div class="row"><h3>Hiệu chỉnh đường tròn</h3>${calStatus('circle')}</div>`, html`<p class="muted small">Đặt tâm, đo phạm vi bốn hướng, thử vẽ vòng tròn theo hai chiều, rồi xác nhận bán kính phù hợp.</p>`, html`<button class="btn ${two && !c2.circle ? 'p' : ''}" data-c="circle" ${!two && 'disabled'}>${c2.circle ? 'Hiệu chỉnh lại' : 'Hiệu chỉnh'}</button>`)}
      ${row(html`<div class="row"><h3>Đánh giá: ${DEFS2.circle.title}</h3>${tag('circle')}</div>`, html`<p>${DEFS2.circle.short}</p><p class="muted small">${DEFS2.circle.goal}</p>${need('circle')}${last('circle')}`, html`<button class="btn ${c2.circle && !done.circle ? 'p' : ''}" data-t2="circle" ${(!two || !c2.circle) && 'disabled'}>${done.circle ? 'Làm lại' : 'Bắt đầu'}</button>`)}
      ${row(html`<div class="row"><h3>Đo góc quét bằng chuột</h3>${tag('sweep')}</div>`, html`<p>${DEFS2.sweep.short} ${DEFS2.sweep.goal}</p><div class="formgrid"><label class="f">Góc mục tiêu, độ<input id="sa" type="number" min="5" max="270" step="5" value="90"></label><label class="f">Chiều quay<select id="sd"><option value="1">Ngược chiều kim đồng hồ</option><option value="-1">Theo chiều kim đồng hồ</option></select></label></div>${last('sweep')}`, html`<button class="btn" data-t2="sweep" ${(!two || !c2.circle) && 'disabled'}>${done.sweep ? 'Đo lại' : 'Bắt đầu'}</button>`)}
      ${row(html`<div class="row"><h3>Trò chơi: Chinh phục vòng tròn</h3>${tag('circleGame')}</div>`, html`<p class="muted small">Chọn một trong 8 dạng chơi, từ thu sao đến đi theo cung góc và giữ tốc độ.</p>${levels('circle', 'lc')}${need('circle')}${last('circleGame')}`, html`<button class="btn" data-t2="circleGame" ${(!two || !c2.circle) && 'disabled'}>Chơi</button>`)}</section>

    <section class="card stack"><h2>3. Chuyển động ziczac</h2>${lock}
      ${row(html`<div class="row"><h3>Hiệu chỉnh ziczac</h3>${calStatus('zigzag')}</div>`, html`<p class="muted small">Đặt tâm, đo phạm vi ngang và dọc, thử đi một đường ziczac ngắn, rồi xác nhận chiều rộng, chiều cao phù hợp.</p>`, html`<button class="btn ${two && !c2.zigzag ? 'p' : ''}" data-c="zigzag" ${!two && 'disabled'}>${c2.zigzag ? 'Hiệu chỉnh lại' : 'Hiệu chỉnh'}</button>`)}
      ${row(html`<div class="row"><h3>Đánh giá: ${DEFS2.zigzag.title}</h3>${tag('zigzag')}</div>`, html`<p>${DEFS2.zigzag.short}</p><p class="muted small">${DEFS2.zigzag.goal}</p>${need('zigzag')}${last('zigzag')}`, html`<button class="btn ${c2.zigzag && !done.zigzag ? 'p' : ''}" data-t2="zigzag" ${(!two || !c2.zigzag) && 'disabled'}>${done.zigzag ? 'Làm lại' : 'Bắt đầu'}</button>`)}
      ${row(html`<div class="row"><h3>Trò chơi: WAITER SIMULATOR</h3>${tag('wipeGame')}</div>`, html`<p class="muted small">Chọn một trong 9 kiểu lau, từ đường ziczac đến lau tự do trên cả mặt bàn.</p>${levels('zigzag', 'lz')}${need('zigzag')}${last('wipeGame')}`, html`<button class="btn" data-t2="wipeGame" ${(!two || !c2.zigzag) && 'disabled'}>Chơi</button>`)}</section>

    <section class="card stack"><h2>Góc khuỷu tay bằng webcam</h2>
      ${row(html`<div class="row"><h3>Ước lượng góc khuỷu tay</h3>${tag('elbow')}</div>`, html`<p class="muted small">Webcam nhận diện vai, khuỷu tay và cổ tay để ước lượng góc tại khuỷu tay. Góc này khác với góc quét của tay cầm.</p><div class="pick" style="max-width:420px">${['L', 'R'].map((a) => html`<label><input type="radio" name="ea" value="${a}" ${ses.arm === a && 'checked'}>${armName(a)}</label>`)}</div>${last('elbow')}`, html`<button class="btn" id="elb">Đo góc</button>`)}</section>

    <div class="row">${finishLink()}<a class="btn plain" href="#/p/posture">Kiểm tra lại tư thế</a><span class="muted">Có thể nghỉ giữa các bài bao lâu tùy thích.</span></div></div>`);
  $$('[data-t]', el).forEach((b) => { b.onclick = () => { const d = DEFS[b.dataset.t]; start({ ...d, intro: html`<p>${d.short}</p><p class="muted">${d.goal}</p>` }, again); }; });
  $$('[data-c]', el).forEach((b) => { b.onclick = () => calibrate2D(b.dataset.c, again); });
  $$('[data-t2]', el).forEach((b) => { b.onclick = () => {
    const t = b.dataset.t2, d = DEFS2[t], game = t.endsWith('Game'), group = d.group, lv = game ? Number($(`[name=${group === 'circle' ? 'lc' : 'lz'}]:checked`, el)?.value || 1) : undefined;
    const cfg = t === 'sweep' ? { target: Math.min(270, Math.max(5, Number($('#sa', el).value) || 90)), dir: Number($('#sd', el).value) } : undefined;
    const intro = game ? html`<p>Mức ${LEVELS2[group][lv].name.toLowerCase()}. ${LEVELS2[group][lv].desc}</p><p>${group === 'circle' ? 'Đi theo chiều mũi tên, thu các ngôi sao màu vàng theo thứ tự. Bám sát vòng xanh để được thêm điểm.' : `Đưa khăn tới điểm Bắt đầu, rồi lau theo đường nét đứt qua từng điểm theo đúng số thứ tự. Cần sạch ít nhất ${LEVELS2.zigzag[lv].need}% mặt bàn. Không phải giữ nút chuột và không tính giờ gấp.`}</p><p class="muted small">Bấm chuột hoặc nhấn Space để tạm dừng. Trong bảng tạm dừng có nút chơi lại, hiệu chỉnh lại và kết thúc.</p>`
      : t === 'sweep' ? html`<p>${d.short}</p><p>Góc mục tiêu ${cfg.target}°, quay ${dirName(cfg.dir)}.</p><p class="muted">${d.goal} Nhấn Esc để tạm dừng.</p>` : html`<p>${d.short}</p><p class="muted">${d.goal}</p>`;
    start({ ...d, level: lv, cfg, intro }, again);
  }; });
  $('#elb', el).onclick = () => elbowMeasure($('[name=ea]:checked', el)?.value || ses.arm, again);
}

export function gamePage(el) {
  if (!motion.ready) return redirect('#/p/device');
  if (!validSession()) return redirect('#/p/calib');
  const pl = S.patient.plan, ranges = usableRanges();
  const again = () => location.hash === '#/p/game' && gamePage(el);
  const gameCard = type => {
    const { group, title } = DEFS2[type], ready = ranges[group];
    return html`<section class="card stack"><h2>${title}</h2>${levels(group, type)}
      ${!motion.tested || !motion.two ? html`<p>Chưa xác nhận trục Y. Kiểm tra đủ bốn hướng nếu tay cầm đi tự do trên bàn.</p><div><a class="btn" href="#/p/device">Kiểm tra X và Y</a></div>`
        : S.session.source !== motion.source ? html`<a class="btn" href="#/p/calib">Hiệu chỉnh lại tay cầm</a>`
        : html`<div class="row">${ready && html`<button class="btn p" data-play="${type}">Chơi</button>`}
          <button class="btn" data-c="${group}">${ready ? 'Hiệu chỉnh lại' : 'Hiệu chỉnh'} ${group === 'circle' ? 'đường tròn' : 'ziczac'}</button></div>`}
    </section>`;
  };
  mount(el, html`<div class="stack l">${steps(6)}<div class="stack s"><h1>Thu hoạch trái cây</h1>${sessionBar()}</div>
    <form class="card stack l"><p>Di chuyển tay cầm sang trái, sang phải để đưa giỏ đến dưới trái cây. Hứng được 10 điểm, hứng đúng giữa giỏ 15 điểm. Trái cây chỉ xuất hiện trong phạm vi bạn đã hiệu chỉnh.</p>${S.posture?.method === 'camera' && thrOf(pl).monitor ? html`<p class="muted small">Webcam sẽ theo dõi tư thế trong lúc chơi và hiện ở cột bên phải, không che mục tiêu.</p>` : ''}
      <div class="stack s"><h3>Chọn mức độ</h3><div class="grid2 pick">${[1, 2].map((l) => html`<label><input type="radio" name="level" value="${l}" ${l === pl.level && 'checked'}><span>${LEVELS[l].name}${l === pl.level && html` <span class="tag blue">Bác sĩ đề nghị</span>`}<br><span class="small muted" style="font-weight:400">${LEVELS[l].desc}</span></span></label>` )}</div></div>
      <div class="row"><button class="btn p xl" type="submit">Chơi</button><span class="muted">Mặc định ${pl.gameSeconds} giây · có thể đổi trước khi chơi</span></div></form>
    ${['circleGame', 'wipeGame'].map(gameCard)}
    <div class="row">${finishLink()}<a class="btn plain" href="#/p/assess">Về bài kiểm tra</a></div></div>`);
  $$('[data-c]', el).forEach(b => { b.onclick = () => calibrate2D(b.dataset.c, again); });
  $$('[data-play]', el).forEach(b => { b.onclick = () => start({ ...DEFS2[b.dataset.play], level: Number($(`[name="${b.dataset.play}"]:checked`, el).value) }, again); });
  onSubmit($('form', el), async (f) => start({ ...DEFS.game, level: Number(f.level), intro: html`<p>Mức ${LEVELS[f.level].name.toLowerCase()}. ${LEVELS[f.level].desc}</p><p>Đường chấm dưới trái cây chỉ nơi nó sẽ rơi. Đưa giỏ đến đó trước khi trái chạm đất.</p>` }, () => location.hash === '#/p/game' && gamePage(el)));
}

export async function finish(el) {
  const s = S.session; if (!s) return redirect('#/p');
  const progress = db.progress(s.id);
  if (!progress.ready) {
    mount(el, html`<div class="stack l">${steps(6)}<h1>Chưa thể kết thúc buổi tập</h1>
      <section class="card stack"><p>${progress.reason}</p><p>Bài dở được lưu riêng. Bạn có thể nghỉ và quay lại sau.</p>
      <div class="row"><a class="btn p" href="#/p/game">Về trò chơi</a><a class="btn" href="#/p/device">Thiết bị</a></div></section></div>`);
    return;
  }
  const {session} = await db.session(s.id);
  const n = new Set(session.activities.filter(a => a.complete).map(a => a.type)).size, half = Object.values(s.last || {}).filter((x) => x.complete === false).length;
  mount(el, html`<div class="stack l">${steps(7)}<h1>Xem và lưu kết quả</h1>${sessionBar()}<form class="card stack" style="max-width:820px"><p>${n ? `Bạn đã làm xong ${n} loại bài trong buổi này.` : 'Buổi này chưa có bài nào làm xong.'}${half > 0 ? ` Có ${half} bài kết thúc giữa chừng, được ghi là chưa hoàn thành.` : ''}</p><label class="f">Bạn cảm thấy thế nào? (không bắt buộc)<textarea name="note" rows="3" maxlength="1000" placeholder="Ví dụ: hơi mỏi vai ở bài cuối"></textarea></label><div class="err"></div><div class="row"><button class="btn p" type="submit">Lưu và xem kết quả</button><a class="btn plain" href="#/p/assess">Tập tiếp</a></div></form></div>`);
  onSubmit($('form', el), async (f) => { await db.endSession(s.id, f.note); S.session = null; S.posture = null; saveSession(); toast('Đã lưu buổi tập.'); go(`#/p/result/${s.id}`); });
}

export const sessionTable = (sessions, base, who) => html`<div class="scroll"><table><tr><th>Ngày giờ</th>${who && html`<th>Bệnh nhân</th>`}<th>Tay</th><th>Nguồn</th><th class="n">ROM</th><th class="n">Độ chính xác</th><th class="n">Điểm</th><th class="n">Thời gian</th><th></th></tr>${sessions.map((s) => {
  const f = (t) => s.activities.findLast((a) => a.type === t && a.complete), rom = f('rom'), c = f('control'), g = f('game');
  return html`<tr><td>${date(s.started)}</td>${who && html`<td>${s.patient}</td>`}<td>${armName(s.arm)}</td><td>${srcTag(s.source)}</td><td class="n">${rom?.unit === 'cm' ? `${fmtMetric('rom', rom.metrics.rom, rom.unit)} ${rom.unit}` : '—'}</td><td class="n">${c ? fmt(c.metrics.accuracy, 0) + '%' : '—'}</td><td class="n">${g?.score ?? '—'}</td><td class="n">${mins(s.activities.reduce((a, x) => a + x.duration, 0))}</td><td class="n"><a href="${base}${s.id}">Xem</a></td></tr>`; })}</table></div>`;

export async function history(el) {
  const { sessions } = await db.patient(S.user.id);
  mount(el, html`<div class="stack l"><div class="row between"><h1>Lịch sử luyện tập</h1>${sessions.length > 0 && html`<button class="btn sm" id="csv">Tải CSV</button>`}</div><section class="card">${sessions.length ? sessionTable(sessions.toReversed(), '#/p/result/') : html`<div class="stack"><p>Chưa có buổi tập nào.</p><div><a class="btn p" href="${nextHash()}">Bắt đầu buổi đầu tiên</a></div></div>`}</section></div>`);
  if ($('#csv', el)) $('#csv', el).onclick = async () => download(await db.patientCsv(S.user.id));
}

export function profile(el) {
  const p = S.patient;
  mount(el, html`<div class="stack l"><h1>Thông tin cá nhân</h1><div class="grid2"><section class="card"><table>${[['Mã bệnh nhân', p.code], ['Họ tên', p.name], ['Năm sinh', p.birth_year ?? '—'], ['Giới tính', p.sex || '—'], ['Tay cần đánh giá', armName(p.arm)], ['Mức trò chơi', 'Dễ và Trung bình'], ['Đồng ý lưu dữ liệu', date(p.consent_at)]].map(([a, b]) => html`<tr><td class="muted">${a}</td><td>${b}</td></tr>`)}</table><p class="muted small">Cần sửa thông tin, hãy báo bác sĩ phụ trách.</p></section>${password()}</div></div>`);
  bindPassword(el);
}
export const password = () => html`<form class="card stack" id="pw"><h2>Đổi mật khẩu</h2><label class="f">Mật khẩu hiện tại<input type="password" name="current" required autocomplete="current-password"></label><label class="f">Mật khẩu mới (ít nhất 8 ký tự)<input type="password" name="next" required minlength="8" autocomplete="new-password"></label><div class="err"></div><div><button class="btn" type="submit">Đổi mật khẩu</button></div></form>`;
export const bindPassword = (el) => onSubmit($('#pw', el), async (f) => { await db.changePassword(f); $('#pw', el).reset(); toast('Đã đổi mật khẩu.'); });
