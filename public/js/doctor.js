// Các trang của bác sĩ và báo cáo buổi tập (dùng chung cho cả hai vai trò).
import { html, mount, $, $$, toast, download, onSubmit, dialog, date, day, armName, mins, srcTag } from './ui.js';
import { S } from './state.js';
import { db } from './store.js';
import { lineChart, traceChart } from './charts.js';
import { TYPE, METRIC, SHOW, fmt, fmtMetric, unitOf, digits } from './metrics.js';
import { metricTiles } from './runner.js';
import { calibSummary } from './device.js';
import { LEVELS } from './activities.js';
import { sessionTable, password, bindPassword } from './patient.js';

const age = (y) => y ? new Date().getFullYear() - y + ' tuổi' : '—';
const DISCLAIMER = 'Chỉ số hỗ trợ theo dõi vận động trên thiết bị ARMOTION, không phải chẩn đoán và không kết luận mức độ hồi phục.';

export async function overview(el) {
  const { totals: t, recent } = await db.overview();
  mount(el, html`<div class="stack l"><h1>Tổng quan</h1><div class="tiles"><div><b>${t.patients}</b><span>Bệnh nhân</span></div><div><b>${t.sessions}</b><span>Buổi tập</span></div><div><b>${t.real}</b><span>Buổi đo thật</span></div><div><b>${fmt(t.seconds / 60, 0)}<small> phút</small></b><span>Thời gian luyện tập</span></div></div>
    <section class="card stack"><h2>Buổi tập gần đây</h2>${recent.length ? sessionTable(recent, '#/d/session/', true) : html`<p class="muted">Chưa có buổi tập nào.</p>`}</section></div>`);
}

const infoFields = (p = {}) => html`<label class="f wide">Họ tên<input name="name" required maxlength="80" value="${p.name || ''}"></label><label class="f">Năm sinh<input name="birth_year" type="number" min="1900" max="${new Date().getFullYear()}" value="${p.birth_year || ''}"></label><label class="f">Giới tính<select name="sex">${['', 'Nam', 'Nữ', 'Khác'].map((s) => html`<option value="${s}" ${(p.sex || '') === s && 'selected'}>${s || 'Không ghi'}</option>`)}</select></label><label class="f">Tay cần đánh giá<select name="arm">${['L', 'R'].map((a) => html`<option value="${a}" ${(p.arm || 'R') === a && 'selected'}>${armName(a)}</option>`)}</select></label><label class="f wide">Ghi chú lâm sàng<textarea name="condition" rows="3" maxlength="1000">${p.condition || ''}</textarea></label>`;

export async function patients(el) {
  const list = await db.patients();
  mount(el, html`<div class="stack l"><div class="row between"><h1>Bệnh nhân</h1><button class="btn p" id="add">Thêm bệnh nhân</button></div><section class="card stack"><label class="f" style="max-width:420px">Tìm theo tên hoặc mã<input type="search" id="q"></label><div class="scroll"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Tuổi</th><th>Tay</th><th class="n">Số buổi</th><th>Buổi gần nhất</th><th></th></tr></thead><tbody></tbody></table></div></section></div>`);
  const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const draw = () => { const q = norm($('#q', el).value), f = list.filter((p) => norm(p.name + ' ' + p.code).includes(q)); mount($('tbody', el), f.length ? f.map((p) => html`<tr><td>${p.code}</td><td><a href="#/d/patient/${p.id}"><b>${p.name}</b></a></td><td>${age(p.birth_year)}</td><td>${armName(p.arm)}</td><td class="n">${p.sessions}</td><td>${p.last ? date(p.last) : 'Chưa tập'}</td><td class="n"><a href="#/d/patient/${p.id}">Mở hồ sơ</a></td></tr>`).join('') : html`<tr><td colspan="7" class="muted">${list.length ? 'Không có bệnh nhân khớp từ khóa.' : 'Chưa có bệnh nhân. Bấm “Thêm bệnh nhân” để tạo hồ sơ.'}</td></tr>`); };
  $('#q', el).oninput = draw; draw();
  $('#add', el).onclick = () => {
    const d = dialog(html`<form class="stack"><h2>Thêm bệnh nhân</h2><div class="formgrid">${infoFields()}<label class="f">Tên đăng nhập<input name="username" required minlength="3" maxlength="60" autocomplete="off"></label><label class="f">Mật khẩu ban đầu<input name="password" type="password" required minlength="8" autocomplete="new-password"></label></div><div class="err"></div><div class="row"><button class="btn p" type="submit">Tạo hồ sơ</button><button class="btn plain" type="button" data-close>Hủy</button></div></form>`);
    onSubmit($('form', d), async (f) => { const r = await db.addPatient(f); d.close(); toast('Đã tạo hồ sơ.'); location.hash = `#/d/patient/${r.id}`; });
  };
}

const CHARTS = [['rom', 'rom', 'Phạm vi vận động (ROM)'], ['speed', 'avgSpeed', 'Tốc độ trung bình'], ['speed', 'peakSpeed', 'Tốc độ lớn nhất'], ['control', 'accuracy', 'Độ chính xác'], ['speed', 'time', 'Thời gian hoàn thành A–B'], ['control', 'smoothness', 'Độ mượt (SPARC)']];
const COLOR = { L: '#1f6fc4', R: '#2e9e5b' };
// Mỗi buổi lấy lần làm hoàn chỉnh cuối cùng của từng bài.
const pick = (s, t) => s.activities.findLast((a) => a.type === t && a.complete);
const value = (s, t, k, unit) => { const a = pick(s, t); if (!a) return null; const dep = ['dist', 'spd'].includes(METRIC[k].u); return dep && a.unit !== unit ? null : a.metrics[k]; };

function change(k, a, b, unit) {
  const d = b - a, pct = a ? 100 * d / Math.abs(a) : null, good = METRIC[k].good;
  if (d === 0 || (pct != null && Math.abs(pct) < 5)) return html`<span class="tag">Gần như không đổi</span>`;
  const u = unitOf(k, unit), txt = `${d > 0 ? 'Tăng' : 'Giảm'} ${fmt(Math.abs(d), digits(k, unit))}${u === '%' ? ' điểm %' : u && ' ' + u}`;
  return html`<span class="tag ${good ? (d * good > 0 ? 'good' : 'warn') : ''}">${txt}</span>`;
}

export async function patientDetail(el, id, tab = 'progress') {
  let { patient: p, sessions, notes } = await db.patient(id);
  const real = sessions.some((s) => s.source === 'device' && s.activities.length), F = { source: real || !sessions.length ? 'device' : 'simulated', arm: 'both', unit: 'cm' };
  mount(el, html`<div class="stack l"><div class="row between"><div class="stack s"><a href="#/d/patients">← Danh sách bệnh nhân</a><h1>${p.name}</h1><div class="row small"><span class="tag blue">${p.code}</span><span>${age(p.birth_year)}</span><span>${p.sex}</span><span class="tag">${armName(p.arm)}</span></div></div>${sessions.length > 0 && html`<button class="btn sm" id="csv">Tải CSV tất cả buổi</button>`}</div>
    <div class="tabs" role="tablist">${[['progress', 'Tiến triển'], ['compare', 'So sánh buổi'], ['history', 'Lịch sử'], ['notes', 'Nhận xét'], ['plan', 'Hồ sơ và kế hoạch']].map(([k, l]) => html`<button role="tab" data-k="${k}">${l}</button>`)}</div><div id="tab" class="stack l"></div></div>`);
  if ($('#csv', el)) $('#csv', el).onclick = async () => download(await db.patientCsv(p.id));
  const box = $('#tab', el), reload = async () => { ({ patient: p, sessions, notes } = await db.patient(id)); };

  const T = {
    progress() {
      mount(box, html`<div class="filters"><label class="f">Nguồn dữ liệu<select id="fs"><option value="device">Đo thật</option><option value="simulated">Mô phỏng</option></select></label><label class="f">Bên tay<select id="fa"><option value="both">So sánh hai tay</option><option value="L">Tay trái</option><option value="R">Tay phải</option></select></label><label class="f">Đơn vị đo<select id="fu"><option value="cm">cm (đã hiệu chuẩn)</option><option value="count">count (chưa hiệu chuẩn)</option></select></label></div><div id="out" class="stack l"></div>`);
      const out = $('#out', box); for (const [i, k] of [['#fs', 'source'], ['#fa', 'arm'], ['#fu', 'unit']]) { $(i, box).value = F[k]; $(i, box).onchange = (e) => { F[k] = e.target.value; draw(); }; }
      const draw = () => {
        const ss = sessions.filter((s) => s.source === F.source && s.activities.length && (F.arm === 'both' || s.arm === F.arm)); if (!ss.length) return mount(out, html`<div class="card"><p>${sessions.length ? 'Không có buổi tập phù hợp với bộ lọc.' : 'Bệnh nhân chưa có buổi tập nào.'}</p></div>`);
        const arms = ['L', 'R'].filter((a) => ss.some((s) => s.arm === a));
        mount(out, html`${F.source === 'simulated' && html`<div class="note warn">Biểu đồ dưới đây dùng dữ liệu mô phỏng, không phải kết quả đo trên bệnh nhân.</div>`}
          <section class="card stack"><h2>Thay đổi từ buổi đầu đến buổi gần nhất</h2><div class="grid2">${arms.map((a) => {
            const rows = CHARTS.map(([t, k, l]) => { const v = ss.filter((s) => s.arm === a).map((s) => value(s, t, k, F.unit)).filter((x) => x != null); return v.length > 1 && html`<tr><td>${l}</td><td class="n">${fmtMetric(k, v[0], F.unit)} → ${fmtMetric(k, v.at(-1), F.unit)} ${unitOf(k, F.unit)}</td><td>${change(k, v[0], v.at(-1), F.unit)}</td></tr>`; }).filter(Boolean);
            return html`<div class="stack s"><h3><i class="key" style="background:${COLOR[a]}"></i>${armName(a)}</h3>${rows.length ? html`<div class="scroll"><table>${rows}</table></div>` : html`<p class="muted">Cần ít nhất hai buổi cùng đơn vị đo để so sánh.</p>`}</div>`; })}</div><p class="muted small">Thay đổi dưới 5% được xem là gần như không đổi vì có thể nằm trong sai số đo. ${DISCLAIMER}</p></section>
          <div class="grid2">${CHARTS.map((_, i) => html`<section class="card stack s" id="c${i}"></section>`)}</div>`);
        CHARTS.forEach(([t, k, title], i) => lineChart($('#c' + i, out), { title, unit: unitOf(k, F.unit), d: digits(k, F.unit), zero: k !== 'smoothness', labels: ss.map((s) => day(s.started)),
          series: arms.map((a) => ({ name: armName(a), color: COLOR[a], points: ss.map((s, i) => ({ i, y: s.arm === a ? value(s, t, k, F.unit) : null, full: `${date(s.started)} · ${s.code}` })).filter((x) => x.y != null) })) }));
      };
      draw();
    },
    compare() {
      const ss = sessions.filter((s) => s.activities.length).toReversed(); if (ss.length < 2) return mount(box, html`<div class="card"><p>Cần ít nhất hai buổi tập để so sánh.</p></div>`);
      const B = ss[0], A = ss.slice(1).findLast((s) => s.arm === B.arm && s.source === B.source) || ss[1];
      const opt = (sel) => ss.map((s) => html`<option value="${s.id}" ${s === sel && 'selected'}>${date(s.started)} · ${armName(s.arm)}${s.source === 'simulated' ? ' · mô phỏng' : ''}</option>`);
      mount(box, html`<div class="grid2"><label class="f">Buổi thứ nhất<select id="a">${opt(A)}</select></label><label class="f">Buổi thứ hai<select id="b">${opt(B)}</select></label></div><div id="cmp" class="stack"></div>`);
      const draw = () => {
        const a = ss.find((s) => s.id === +$('#a', box).value), b = ss.find((s) => s.id === +$('#b', box).value);
        mount($('#cmp', box), html`${a.arm !== b.arm && html`<div class="note warn">Hai buổi đo ở hai tay khác nhau. Chênh lệch phản ánh khác biệt giữa hai tay, không phải tiến triển.</div>`}${a.source !== b.source && html`<div class="note bad">Một buổi đo thật và một buổi mô phỏng. Không nên so sánh hai loại dữ liệu này.</div>`}
          ${['rom', 'speed', 'control', 'game'].map((t) => { const x = pick(a, t), y = pick(b, t); if (!x && !y) return ''; return html`<section class="card stack s"><h2>${TYPE[t]}</h2>${t === 'game' && x && y && x.level !== y.level && html`<p class="note warn">Hai buổi chơi ở mức độ khác nhau.</p>`}<div class="scroll"><table><tr><th>Chỉ số</th><th class="n">Buổi thứ nhất</th><th class="n">Buổi thứ hai</th><th>Thay đổi</th></tr>${SHOW[t].map((k) => { const va = x?.metrics[k], vb = y?.metrics[k], same = x && y && (x.unit === y.unit || !['dist', 'spd'].includes(METRIC[k].u)); const c = (z, v) => z && v != null ? `${fmtMetric(k, v, z.unit)} ${unitOf(k, z.unit)}` : '—'; return html`<tr><td>${METRIC[k].l}</td><td class="n">${c(x, va)}</td><td class="n">${c(y, vb)}</td><td>${va != null && vb != null ? same ? change(k, va, vb, x.unit) : 'Khác đơn vị đo' : '—'}</td></tr>`; })}</table></div></section>`; })}<p class="muted small">${DISCLAIMER}</p>`);
      };
      $('#a', box).onchange = $('#b', box).onchange = draw; draw();
    },
    history() {
      const cs = sessions.flatMap((s) => s.calibrations.map((c) => ({ ...c, s }))).toReversed(), f = (c, v) => fmt(v, c.data.unit === 'cm' ? 1 : 0);
      mount(box, html`<section class="card stack"><h2>Buổi tập</h2>${sessions.length ? sessionTable(sessions.toReversed(), '#/d/session/') : html`<p class="muted">Chưa có buổi tập nào.</p>`}</section><section class="card stack"><h2>Hiệu chỉnh</h2>${cs.length ? html`<div class="scroll"><table><tr><th>Ngày giờ</th><th>Buổi</th><th>Tay</th><th class="n">Trái</th><th class="n">Phải</th><th class="n">Tổng</th><th>Ổn định</th></tr>${cs.map((c) => html`<tr><td>${date(c.at)}</td><td>${c.s.code}</td><td>${armName(c.s.arm)}</td><td class="n">${f(c, c.data.left)}</td><td class="n">${f(c, c.data.right)}</td><td class="n">${f(c, c.data.range)} ${c.data.unit}</td><td>${c.data.grade === 'good' ? 'Tốt' : 'Chấp nhận được'}</td></tr>`)}</table></div>` : html`<p class="muted">Chưa có lần hiệu chỉnh nào.</p>`}</section>`);
    },
    notes() {
      mount(box, html`<div class="grid2">${noteForm(sessions)}<section class="card stack"><h2>Đã ghi</h2>${notes.length ? notes.map((n) => noteItem(n, sessions)) : html`<p class="muted">Chưa có nhận xét nào.</p>`}</section></div>`);
      bindNote(box, p.id, async () => { await reload(); show('notes'); });
    },
    plan() {
      const pl = p.plan, n = (k, l, a, b) => html`<label class="f">${l}<input type="number" name="${k}" min="${a}" max="${b}" required value="${pl[k]}"></label>`, lv = (k, l) => html`<label class="f">${l}<select name="${k}">${[1, 2, 3].map((i) => html`<option value="${i}" ${pl[k] === i && 'selected'}>${LEVELS[i].name}</option>`)}</select></label>`;
      mount(box, html`<div class="grid2"><form class="card stack" id="pl"><h2>Kế hoạch tập</h2><div class="formgrid">${lv('level', 'Mức trò chơi đề nghị')}${lv('maxLevel', 'Mức cao nhất được phép')}${n('romReps', 'Số lần lặp ROM', 1, 10)}${n('speedTrials', 'Số lượt đo tốc độ', 2, 20)}${n('controlTargets', 'Số mục tiêu kiểm soát', 4, 40)}${n('gameSeconds', 'Thời gian trò chơi (giây)', 30, 300)}</div><p class="muted small">Trò chơi không tự tăng độ khó. Bệnh nhân không chọn được mức cao hơn mức cho phép.</p><div class="err"></div><div><button class="btn p" type="submit">Lưu kế hoạch</button></div></form><form class="card stack" id="inf"><h2>Thông tin bệnh nhân</h2><div class="formgrid">${infoFields(p)}</div><div class="err"></div><div><button class="btn p" type="submit">Lưu thông tin</button></div></form></div><div><button class="btn stop sm" id="del">Xóa hồ sơ bệnh nhân</button></div>`);
      $('#del', box).onclick = () => confirmBox('Xóa hồ sơ này?', `Hồ sơ của ${p.name} cùng ${sessions.length} buổi tập và mọi nhận xét sẽ bị xóa khỏi trình duyệt này. Không khôi phục được nếu chưa sao lưu.`, 'Xóa hồ sơ', async () => { await db.deletePatient(p.id); toast('Đã xóa hồ sơ.'); location.hash = '#/d/patients'; });
      onSubmit($('#pl', box), async (f) => { await db.updatePlan(p.id, f); await reload(); toast('Đã lưu kế hoạch tập.'); });
      onSubmit($('#inf', box), async (f) => { await db.updateInfo(p.id, f); toast('Đã lưu thông tin.'); patientDetail(el, id, 'plan'); });
    },
  };
  const show = (k) => { $$('.tabs button', el).forEach((b) => b.setAttribute('aria-selected', b.dataset.k === k)); T[k](); };
  $$('.tabs button', el).forEach((b) => { b.onclick = () => show(b.dataset.k); }); show(tab);
}

const noteForm = (sessions, fixed) => html`<form class="card stack no-print" id="nf"><h2>Nhận xét chuyên môn</h2>${fixed ? html`<input type="hidden" name="session_id" value="${fixed}">` : html`<label class="f">Về buổi tập<select name="session_id"><option value="">Nhận xét chung</option>${sessions.toReversed().map((s) => html`<option value="${s.id}">${date(s.started)} · ${armName(s.arm)}</option>`)}</select></label>`}<label class="f">Nội dung<textarea name="text" rows="4" required maxlength="4000"></textarea></label><label class="c"><input type="checkbox" name="shared" value="1"><span>Cho bệnh nhân xem nhận xét này</span></label><div class="err"></div><div><button class="btn p" type="submit">Lưu nhận xét</button></div></form>`;
const noteItem = (n, sessions) => { const s = sessions?.find((x) => x.id === n.session_id); return html`<div style="white-space:pre-line"><p>${n.text}</p><p class="muted small">${n.doctor}, ${date(n.at)}${s && ` · buổi ${s.code}`} ${n.shared ? html`<span class="tag good">Bệnh nhân xem được</span>` : html`<span class="tag">Chỉ bác sĩ</span>`}</p></div>`; };
const bindNote = (el, pid, after) => onSubmit($('#nf', el), async (f) => { await db.addNote(pid, f); toast('Đã lưu nhận xét.'); await after(); });

export async function report(el, id) {
  const { session: s, patient: p, notes } = await db.session(id), doc = S.user.role === 'doctor', cal = s.calibrations.at(-1)?.data, unit = cal?.unit;
  mount(el, html`<div class="stack l"><div class="stack s"><a class="no-print" href="${doc ? `#/d/patient/${p.id}` : '#/p/history'}">← ${doc ? p.name : 'Lịch sử luyện tập'}</a><p class="print-only"><b>ARMOTION</b> · Báo cáo đánh giá vận động tay</p><div class="row between"><h1>Kết quả buổi tập</h1><div class="row no-print"><button class="btn sm" id="pdf">Xuất PDF</button><button class="btn sm" id="csv1">CSV chỉ số</button><button class="btn sm" id="csv2">CSV chuyển động</button></div></div>
      <div class="row small"><span class="tag blue">${s.code}</span><span>${p.code} · ${p.name}</span><span>${date(s.started)}</span><span class="tag">${armName(s.arm)}</span>${srcTag(s.source)}<span>${mins(s.activities.reduce((a, x) => a + x.duration, 0))} luyện tập</span></div></div>
    ${s.source === 'simulated' && html`<div class="note warn">Dữ liệu mô phỏng, không phải kết quả đo trên bệnh nhân.</div>`}${unit === 'count' && html`<div class="note warn">Buổi này chưa có hiệu chuẩn thước đo hợp lệ. Khoảng cách và tốc độ tính bằng count, không quy đổi được sang cm và không so sánh được giữa các thiết bị.</div>`}
    ${s.activities.length ? s.activities.map((a, i) => html`<section class="card stack"><div class="row"><h2>${TYPE[a.type]}</h2>${a.level && html`<span class="tag">Mức ${LEVELS[a.level].name.toLowerCase()}</span>`}${!a.complete && html`<span class="tag warn">Kết thúc sớm</span>`}<span class="muted small">${fmt(a.duration, 0)} giây</span></div>${metricTiles(a.type, a.metrics, a.unit, a.score)}<div id="t${i}"></div></section>`) : html`<div class="card"><p>Buổi này chưa có bài nào được lưu.</p></div>`}
    ${cal && html`<section class="card stack"><h2>Hiệu chỉnh</h2>${calibSummary(cal)}<p class="muted small">Thiết bị: ${s.device.name || '—'}${s.device.countsPerCm ? ` · ${fmt(s.device.countsPerCm, 1)} count/cm` : ''}${s.device.cv != null ? ` · sai số lặp lại ${fmt(s.device.cv, 1)}%` : ''}</p></section>`}
    ${s.note && html`<section class="card stack s"><h2>Ghi chú của bệnh nhân</h2><p>${s.note}</p></section>`}
    ${notes.length > 0 && html`<section class="card stack"><h2>Nhận xét của bác sĩ</h2>${notes.map((n) => noteItem(n))}</section>`}${doc && noteForm([], s.id)}<p class="muted small">${DISCLAIMER}</p></div>`);
  s.activities.forEach((a, i) => traceChart($('#t' + i, el), a.samples, a.unit));
  $('#csv1', el).onclick = async () => download(await db.sessionCsv(s.id));
  $('#csv2', el).onclick = async () => download(await db.motionCsv(s.id));
  $('#pdf', el).onclick = () => { const t = document.title; document.title = `${p.code}_${s.code}`; toast('Trong hộp thoại in, chọn “Lưu dưới dạng PDF”.'); print(); document.title = t; };
  if (doc) bindNote(el, p.id, () => report(el, id));
}

function confirmBox(title, body, label, fn) {
  const d = dialog(html`<div class="stack"><h2>${title}</h2><p>${body}</p><div class="row"><button class="btn stop" id="yes">${label}</button><button class="btn plain" data-close autofocus>Hủy</button></div></div>`);
  $('#yes', d).onclick = async () => { d.close(); try { await fn(); } catch (e) { toast(e.message); } };
}

export async function data(el) {
  const { used, limit } = db.usage(), pct = Math.min(100, 100 * used / limit);
  mount(el, html`<div class="stack l"><h1>Dữ liệu</h1><div class="note">Toàn bộ dữ liệu nằm trong trình duyệt của máy này. Xóa dữ liệu duyệt web, dùng trình duyệt khác hay máy khác thì không còn thấy dữ liệu. Hãy sao lưu sau mỗi ngày đo.</div>
    <div class="grid2"><section class="card stack"><h2>Sao lưu</h2><p>Tải về một tệp chứa mọi hồ sơ và buổi tập. Tệp có thông tin bệnh nhân nên cần cất ở nơi an toàn.</p><div><button class="btn p" id="bk">Tải tệp sao lưu</button></div></section>
    <section class="card stack"><h2>Khôi phục hoặc chuyển máy</h2><p>Chọn tệp sao lưu để nạp vào trình duyệt này. Dữ liệu đang có sẽ bị thay thế.</p><label class="f">Tệp sao lưu<input type="file" id="rs" accept=".json,application/json"></label></section></div>
    <section class="card stack"><h2>Dung lượng</h2><p>Đã dùng ${fmt(used / 1048576, 2)} trên khoảng ${fmt(limit / 1048576, 0)} MB (${fmt(pct, 0)}%).</p><div class="stage-bar" style="height:12px;border-radius:6px;background:#dfe9f2;overflow:hidden"><div style="height:100%;width:${pct}%;background:${pct > 80 ? 'var(--bad)' : 'var(--blue)'}"></div></div>${pct > 80 && html`<p class="note warn">Sắp đầy. Hãy sao lưu rồi xóa bớt hồ sơ cũ.</p>`}<p class="muted small">Một buổi tập đầy đủ chiếm khoảng 0,04 MB.</p></section>
    <section class="card stack"><h2>Đưa về ban đầu</h2><p>Xóa mọi dữ liệu trên trình duyệt này và tạo lại dữ liệu trình diễn.</p><div><button class="btn stop" id="rst">Xóa tất cả</button></div></section></div>`);
  $('#bk', el).onclick = async () => download(await db.backup());
  const leave = () => location.reload();
  $('#rs', el).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const t = await f.text(); e.target.value = ''; confirmBox('Thay thế dữ liệu hiện có?', `Dữ liệu trên trình duyệt này sẽ được thay bằng nội dung tệp ${f.name}. Sau đó bạn cần đăng nhập lại.`, 'Thay thế', async () => { await db.restore(t); leave(); }); };
  $('#rst', el).onclick = () => confirmBox('Xóa tất cả dữ liệu?', 'Mọi hồ sơ và buổi tập trên trình duyệt này sẽ bị xóa. Không khôi phục được nếu chưa sao lưu.', 'Xóa tất cả', async () => { await db.reset(); leave(); });
}

export function account(el) { mount(el, html`<div class="stack l"><h1>Tài khoản</h1><div style="max-width:560px">${password()}</div></div>`); bindPassword(el); }
