// Các trang của bác sĩ và báo cáo buổi tập (dùng chung cho cả hai vai trò).
import { html, mount, $, $$, toast, download, onSubmit, dialog, date, day, armName, mins, srcTag } from './ui.js';
import { S } from './state.js';
import { db, reportSession, gameProgress } from './store.js';
import { circles,tables,tablePoints } from './routes.js';
import { lineChart, traceChart, postureChart, pathChart, angleChart } from './charts.js';
import { zigzagPoints } from './geometry.js';
import { LEVELS2 } from './activities2d.js';
import { combine, DEFAULT_POSTURE } from './posture-math.js';
import { TYPE, GROUP, METRIC, SHOW, fmt, fmtMetric, unitOf, digits } from './metrics.js';
import { metricTiles, postureTiles } from './runner.js';
import { calibSummary } from './device.js';
import { LEVELS } from './activities.js';
import { sessionTable, password, bindPassword } from './patient.js';

const age = (y) => y ? new Date().getFullYear() - y + ' tuổi' : '—';
const DISCLAIMER = 'Chỉ số hỗ trợ theo dõi vận động trên thiết bị ARMOTION, không phải chẩn đoán và không kết luận mức độ hồi phục. Điểm trò chơi và chỉ số tư thế không được gộp thành điểm đánh giá bệnh lý.';
const sessPosture = (s) => combine(s.activities.map((a) => a.posture?.summary));
const checkText = (c) => !c ? 'Không có' : c.method === 'manual' ? `Xác nhận thủ công (${c.reason})` : c.saved === false ? 'Camera, không lưu chỉ số' : 'Camera';

export async function overview(el) {
  const { totals: t, recent } = await db.overview();
  mount(el, html`<div class="stack l"><h1>Tổng quan</h1><div class="kpis"><div class="kpi"><span>Bệnh nhân</span><b>${t.patients}</b></div><div class="kpi"><span>Buổi tập</span><b>${t.sessions}</b><em>${t.real} buổi đo thật</em></div><div class="kpi"><span>Thời gian luyện tập</span><b>${fmt(t.seconds / 60, 0)}<small> phút</small></b></div><div class="kpi posture"><span>Buổi có theo dõi tư thế</span><b>${t.posture}</b><em>bằng camera, có lưu chỉ số</em></div></div>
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

// Biểu đồ của bài hai chiều và góc khuỷu chỉ hiện khi bệnh nhân đã có dữ liệu bài đó.
const EXTRA = [['circle', 'radialError', 'Đường tròn: sai lệch quỹ đạo'], ['circle', 'adherence', 'Đường tròn: tỷ lệ bám đúng'], ['zigzag', 'deviation', 'Ziczac: sai lệch quỹ đạo'], ['zigzag', 'adherence', 'Ziczac: tỷ lệ bám đúng'], ['sweep', 'totalSweep', 'Tổng góc quét bằng chuột'], ['elbow', 'elbowRange', 'Biên độ góc khuỷu tay']];
for(const type of ['game','circleGame','wipeGame']){
  for(const key of ['path','avgSpeed','upperRange','elbowRange']){
    EXTRA.push([type,key,TYPE[type]+' · '+METRIC[key].l]);
  }
}
const COND = ['targetRadius', 'direction', 'laps', 'width', 'height', 'peaks', 'targetAngle', 'arm','variant','seconds','roundCount','arc','slow','fast','reference'];
/** Hai lần làm có cùng điều kiện bài không: cùng kích thước, chiều, số vòng, mức độ. Khác điều kiện thì không so tăng giảm. */
const sameCond = (x, y) => !!x && !!y && !x.unscaled && !y.unscaled && (x.level ?? null) === (y.level ?? null) && COND.every((k) => typeof x.config?.[k]==='number' && typeof y.config?.[k]==='number' && Math.abs(x.config[k]-y.config[k])<1e-6 || x.config?.[k] === y.config?.[k]);
const levelName = (a) => !a.level ? '' : GROUP[a.type] === 'lr' ? LEVELS[a.level].name : LEVELS2[GROUP[a.type]]?.[a.level]?.name || '';
const dirName = (d) => d < 0 ? 'theo chiều kim đồng hồ' : 'ngược chiều kim đồng hồ';
/** Mô tả điều kiện của bài hai chiều để bác sĩ biết hai lần làm có so sánh được không. */
function condText(a) {
  if (a.unscaled) return 'Thiếu hiệu chuẩn thước ở lần đo này.';
  const c = a.config; if (!c) return '';
  const u = a.unit, n = (v) => fmt(v, u === 'cm' ? 1 : 0);
  if(c.variant){
    const duration=c.seconds===0?'Tự do':c.seconds?c.seconds+' giây':c.roundCount+' lượt';
    const size=c.targetRadius?(c.variant==='radius'?'Bán kính ban đầu ':'Bán kính ')+n(c.targetRadius)+' '+u:c.width?n(c.width)+' × '+n(c.height)+' '+u:'';
    return [circles[c.variant]||tables[c.variant]||'Thu hoạch trái cây',duration,size,c.arc && c.arc+'°',c.fast && c.slow+'–'+c.fast+' '+u+'/s',c.reference].filter(Boolean).join(' · ');
  }
  if (GROUP[a.type] === 'circle' && a.type !== 'sweep') return `Bán kính ${n(c.targetRadius)} ${u} · ${dirName(c.direction)} · ${c.laps} vòng · dung sai ±${n(c.tolerance)} ${u}`;
  if (a.type === 'sweep') return `Góc mục tiêu ${c.targetAngle}° · ${dirName(c.direction)}`;
  if (GROUP[a.type] === 'zigzag') return `Rộng ${n(c.width)} × cao ${n(c.height)} ${u} · ${c.peaks} đỉnh · khoảng cách ngang giữa hai điểm ${n(c.spacing)} ${u} · ${c.direction < 0 ? 'phải sang trái' : 'trái sang phải'}${a.type === 'wipeGame' ? ` · bán kính khăn ${n(c.clothRadius)} ${u} · cần sạch từ ${c.cleanTarget}%` : ''}`;
  if (a.type === 'elbow') return `Bên tay: ${armName(c.arm)}`;
  return '';
}
/** Quỹ đạo chuẩn của bài để vẽ cạnh quỹ đạo thực tế. */
function tmplOf(a) {
  const c = a.config || {};
  if(a.type==='wipeGame' && c.variant) {
    if(c.variant==='whole') return {lines:[],dots:[]};
    const pts=tablePoints(c);
    return {lines:c.variant==='continuous' && a.rounds?.length>1?[pts,tablePoints({...c,round:1})]:[pts],dots:[pts[0],pts.at(-1)]};
  }
  if(a.type==='circleGame' && c.variant){
    const radii=c.variant==='radius'?[...new Set(a.rounds.map(r=>r.targetRadius))]:[c.targetRadius];
    const goal=c.arc || (c.variant==='half'?180:360);
    return {lines:radii.map(r=>Array.from({length:145},(_,i)=>{
      const theta=(90+c.direction*i*goal/144)*Math.PI/180;
      return {x:r*Math.cos(theta),y:r*Math.sin(theta)};
    })),dots:[{x:0,y:0,label:'Tâm'}]};
  }
  if (a.type === 'circle' || a.type === 'circleGame') { const R = c.targetRadius; return { lines: [Array.from({ length: 145 }, (_, i) => ({ x: R * Math.cos(i * Math.PI / 72), y: R * Math.sin(i * Math.PI / 72) }))], dots: [{ x: 0, y: 0, label: 'Tâm' }, { x: 0, y: R, label: 'Bắt đầu' }] }; }
  if (GROUP[a.type] === 'zigzag') { const p = zigzagPoints({ width: c.width, height: c.height, peaks: c.peaks, dir: c.direction }); return { lines: [p], dots: [{ ...p[0], label: 'Bắt đầu' }, { ...p.at(-1), label: 'Đích' }] }; }
  if (a.type === 'sweep' && c.cx != null) {
    const C = { x: c.cx, y: c.cy }, S = { x: c.sx, y: c.sy }, R = Math.hypot(S.x - C.x, S.y - C.y), a0 = Math.atan2(S.y - C.y, S.x - C.x), span = (c.targetAngle || 0) * Math.PI / 180 * (c.direction || 1);
    return { lines: [[C, S], Array.from({ length: 61 }, (_, i) => ({ x: C.x + R * Math.cos(a0 + span * i / 60), y: C.y + R * Math.sin(a0 + span * i / 60) }))], dots: [{ ...C, label: 'Tâm quay' }, { ...S, label: '0°' }] };
  }
  return { lines: [] };
}
const CHARTS = [['rom', 'rom', 'Phạm vi vận động (ROM)'], ['speed', 'avgSpeed', 'Tốc độ trung bình'], ['speed', 'peakSpeed', 'Tốc độ lớn nhất'], ['control', 'accuracy', 'Độ chính xác'], ['speed', 'time', 'Thời gian hoàn thành A–B'], ['control', 'smoothness', 'Độ mượt (SPARC)']];
const COLOR = { L: '#1f6fc4', R: '#2e9e5b' };
// Mỗi buổi lấy lần làm hoàn chỉnh cuối cùng của từng bài.
const pick = (s, t) => s.activities.findLast((a) => a.type === t && a.complete);
const value = (s, t, k, unit) => { const a = pick(s, t); if (!a) return null; const dep = ['dist', 'spd'].includes(METRIC[k].u); return dep && a.unit !== unit ? null : a.metrics[k]; };

/** Giá trị gần nhất của một chỉ số, kèm buổi đo. */
function latest(sessions, t, k) { for (const s of sessions.toReversed()) { const a = pick(s, t); if (a?.metrics[k] != null) return { v: a.metrics[k], unit: a.unit, s }; } return null; }
function kpis(sessions) {
  const when = (x) => x ? `${date(x.s.started)}${x.s.source === 'simulated' ? ' · mô phỏng' : ''}` : 'Chưa có dữ liệu';
  const card = (label, t, k) => { const x = latest(sessions, t, k); return html`<div class="kpi"><span>${label}</span><b>${x ? html`${fmtMetric(k, x.v, x.unit)}<small> ${unitOf(k, x.unit)}</small>` : '—'}</b><em>${when(x)}</em></div>`; };
  const ps = sessions.toReversed().map((s) => ({ s, p: sessPosture(s) })).find((x) => x.p?.okRatio != null);
  return html`<div class="kpis">${card('Phạm vi vận động', 'rom', 'rom')}${card('Tốc độ trung bình', 'speed', 'avgSpeed')}${card('Tốc độ lớn nhất', 'speed', 'peakSpeed')}${card('Độ chính xác', 'control', 'accuracy')}${card('Thời gian phản hồi', 'control', 'reaction')}
    <div class="kpi posture"><span>Thời gian tư thế đạt</span><b>${ps ? html`${fmt(ps.p.okRatio, 0)}<small> %</small>` : '—'}</b><em>${ps ? `trên ${fmt(ps.p.validRatio, 0)}% thời gian có dữ liệu camera · ${date(ps.s.started)}${ps.s.source === "simulated" ? " · mô phỏng" : ""}` : 'Chưa có buổi theo dõi tư thế'}</em></div></div>`;
}

function change(k, a, b, unit) {
  const d = b - a, pct = a ? 100 * d / Math.abs(a) : null, good = METRIC[k].good;
  if (d === 0 || (pct != null && Math.abs(pct) < 5)) return html`<span class="tag">Gần như không đổi</span>`;
  const u = unitOf(k, unit), txt = `${d > 0 ? 'Tăng' : 'Giảm'} ${fmt(Math.abs(d), digits(k, unit))}${u === '%' ? ' điểm %' : u && ' ' + u}`;
  return html`<span class="tag ${good ? (d * good > 0 ? 'good' : 'warn') : ''}">${txt}</span>`;
}

export async function patientDetail(el, id, tab = 'progress') {
  let { patient: p, sessions, notes } = await db.patient(id);
  sessions = sessions.map(reportSession);
  const real = sessions.some((s) => s.source === 'device' && s.activities.length), F = { source: real || !sessions.length ? 'device' : 'simulated', arm: 'both', unit: 'cm' };
  mount(el, html`<div class="stack l"><div class="row between"><div class="stack s"><a href="#/d/patients">← Danh sách bệnh nhân</a><h1>${p.name}</h1><div class="row small"><span class="tag blue">${p.code}</span><span>${age(p.birth_year)}</span><span>${p.sex}</span><span class="tag">${armName(p.arm)}</span></div></div>${sessions.length > 0 && html`<button class="btn sm" id="csv">Tải CSV tất cả buổi</button>`}</div>
    ${kpis(sessions.filter((s) => s.activities.length))}<p class="muted small">Giá trị gần nhất của từng chỉ số. ${DISCLAIMER}</p>
    <div class="tabs" role="tablist">${[['progress', 'Tiến triển'], ['posture', 'Phân tích tư thế'], ['compare', 'So sánh buổi'], ['history', 'Lịch sử'], ['notes', 'Nhận xét'], ['plan', 'Hồ sơ và kế hoạch']].map(([k, l]) => html`<button role="tab" data-k="${k}">${l}</button>`)}</div><div id="tab" class="stack l"></div></div>`);
  if ($('#csv', el)) $('#csv', el).onclick = async () => download(await db.patientCsv(p.id));
  const box = $('#tab', el), reload = async () => { ({ patient: p, sessions, notes } = await db.patient(id)); sessions = sessions.map(reportSession); };

  const T = {
    progress() {
      mount(box, html`<div class="filters"><label class="f">Nguồn dữ liệu<select id="fs"><option value="device">Đo thật</option><option value="simulated">Mô phỏng</option></select></label><label class="f">Bên tay<select id="fa"><option value="both">So sánh hai tay</option><option value="L">Tay trái</option><option value="R">Tay phải</option></select></label></div><div id="out" class="stack l"></div>`);
      const out = $('#out', box); for (const [i, k] of [['#fs', 'source'], ['#fa', 'arm']]) { $(i, box).value = F[k]; $(i, box).onchange = (e) => { F[k] = e.target.value; draw(); }; }
      const draw = () => {
        const ss = sessions.filter((s) => s.source === F.source && s.activities.length && (F.arm === 'both' || s.arm === F.arm)); if (!ss.length) return mount(out, html`<div class="card"><p>${sessions.length ? 'Không có buổi tập phù hợp với bộ lọc.' : 'Bệnh nhân chưa có buổi tập nào.'}</p></div>`);
        const arms = ['L', 'R'].filter((a) => ss.some((s) => s.arm === a)), charts = [...CHARTS, ...EXTRA.filter(([t,k]) => ss.some(s => value(s,t,k,F.unit)!=null))];
        mount(out, html`${F.source === 'simulated' && html`<div class="note warn">Biểu đồ dưới đây dùng dữ liệu mô phỏng, không phải kết quả đo trên bệnh nhân.</div>`}
          <section class="card stack"><h2>Thay đổi từ buổi đầu đến buổi gần nhất</h2><div class="grid2">${arms.map((a) => {
            const rows = charts.map(([t, k, l]) => {
              const sa = ss.filter((s) => s.arm === a && value(s, t, k, F.unit) != null); if (sa.length < 2) return null;
              const v0 = value(sa[0], t, k, F.unit), v1 = value(sa.at(-1), t, k, F.unit), same = (GROUP[t] === 'lr' && t!=='game') || sameCond(pick(sa[0], t), pick(sa.at(-1), t));
              return html`<tr><td>${l}</td><td class="n">${fmtMetric(k, v0, F.unit)} → ${fmtMetric(k, v1, F.unit)} ${unitOf(k, F.unit)}</td><td>${same ? change(k, v0, v1, F.unit) : html`<span class="tag">Khác điều kiện bài, không so sánh</span>`}</td></tr>`;
            }).filter(Boolean);
            return html`<div class="stack s"><h3><i class="key" style="background:${COLOR[a]}"></i>${armName(a)}</h3>${rows.length ? html`<div class="scroll"><table>${rows}</table></div>` : html`<p class="muted">Cần ít nhất hai buổi cùng đơn vị đo để so sánh.</p>`}</div>`; })}</div><p class="muted small">Thay đổi dưới 5% được xem là gần như không đổi vì có thể nằm trong sai số đo. ${DISCLAIMER}</p></section>
          <div class="grid2">${charts.map((_, i) => html`<section class="card stack s" id="c${i}"></section>`)}</div>`);
        charts.forEach(([t, k, title], i) => lineChart($('#c' + i, out), { title, unit: unitOf(k, F.unit), d: digits(k, F.unit), zero: k !== 'smoothness', labels: ss.map((s) => day(s.started)),
          series: arms.map((a) => ({ name: armName(a), color: COLOR[a], points: ss.map((s, i) => ({ i, y: s.arm === a ? value(s, t, k, F.unit) : null, full: `${date(s.started)} · ${s.code} ${pick(s,t)?.config?.variant ? condText(pick(s,t)):''}` })).filter((x) => x.y != null) })) }));
      };
      draw();
    },
    posture() {
      const rows = sessions.filter((s) => s.activities.length || s.postures?.length).map((s) => ({ s, p: sessPosture(s), c: s.postures?.at(-1) })), withP = rows.filter((r) => r.p);
      if (!rows.length) return mount(box, html`<div class="card"><p>Bệnh nhân chưa có buổi tập nào.</p></div>`);
      const f1 = (v, u = '') => v == null ? '—' : fmt(v, 1) + u;
      mount(box, html`<div class="note">Chỉ số tư thế được đo bằng webcam trên ảnh 2D, so với tư thế tham chiếu ghi đầu mỗi buổi. Tỷ lệ tư thế đạt chỉ tính trên khoảng thời gian có dữ liệu nhận diện hợp lệ; thời gian mất nhận diện được hiện riêng. Các chỉ số chỉ phục vụ quan sát và nghiên cứu, không suy luận rằng mọi chuyển động đầu hoặc vai là bất thường.</div>
        <section class="card stack"><h2>Theo buổi tập</h2><div class="scroll"><table><tr><th>Ngày giờ</th><th>Tay</th><th>Kiểm tra tư thế</th><th class="n">Dữ liệu hợp lệ</th><th class="n">Tư thế đạt</th><th class="n">Cần điều chỉnh</th><th class="n">Góc đầu TB</th><th class="n">Góc vai TB</th><th class="n">Lệch ngang đầu</th><th class="n">Mất nhận diện</th><th></th></tr>
          ${rows.toReversed().map(({ s, p, c }) => html`<tr><td>${date(s.started)} ${s.source === 'simulated' ? html`<span class="tag warn">Mô phỏng</span>` : ''}</td><td>${armName(s.arm)}</td><td>${checkText(c)}</td><td class="n">${f1(p?.validRatio, ' %')}</td><td class="n">${f1(p?.okRatio, ' %')}</td><td class="n">${p ? p.adjustments + ' lần' : '—'}</td><td class="n">${f1(p?.meanHeadTilt, '°')}</td><td class="n">${f1(p?.meanShoulder, '°')}</td><td class="n">${f1(p?.devOffset, ' %')}</td><td class="n">${p ? fmt(p.invalidTime, 0) + ' s' : '—'}</td><td class="n"><a href="#/d/session/${s.id}">Xem</a></td></tr>`)}</table></div>
          <p class="muted small">Góc đầu, góc vai: góc nghiêng trung bình so với phương ngang trên ảnh. Lệch ngang đầu: độ lệch trung bình so với tham chiếu, tính theo % độ rộng vai. Không quy đổi ra cm.</p></section>
        ${withP.length ? html`<div class="grid2"><section class="card stack s" id="pc0"></section><section class="card stack s" id="pc1"></section></div>
          <section class="card stack"><div class="row between"><h2>Diễn biến tư thế trong buổi</h2><label class="f" style="min-width:280px">Buổi tập<select id="ps">${withP.toReversed().map(({ s }) => html`<option value="${s.id}">${date(s.started)} · ${armName(s.arm)}</option>`)}</select></label></div><div id="pt" class="stack l"></div></section>` : html`<div class="card"><p class="muted">Chưa có buổi nào có lưu chỉ số tư thế từ camera.</p></div>`}`);
      if (!withP.length) return;
      const labels = withP.map(({ s }) => day(s.started)), full = (s) => `${date(s.started)} · ${s.code}`;
      lineChart($('#pc0', box), { title: 'Thời gian tư thế đạt', unit: '%', d: 0, labels, series: [{ name: 'Tư thế đạt', color: '#1f6fc4', points: withP.map(({ s, p }, i) => ({ i, y: p.okRatio, full: full(s) })).filter((x) => x.y != null) }] });
      lineChart($('#pc1', box), { title: 'Độ lệch góc so với tham chiếu', unit: '°', d: 1, labels, series: [{ name: 'Đầu', color: '#1f6fc4', points: withP.map(({ s, p }, i) => ({ i, y: p.devTilt, full: full(s) })).filter((x) => x.y != null) }, { name: 'Vai', color: '#2e9e5b', points: withP.map(({ s, p }, i) => ({ i, y: p.devShoulder, full: full(s) })).filter((x) => x.y != null) }] });
      const one = async () => {
        const { session: ss } = await db.session($('#ps', box).value), thr = ss.postures?.findLast((c) => c.thr)?.thr || p.plan.posture || DEFAULT_POSTURE, out = $('#pt', box);
        mount(out, html`${ss.activities.filter((a) => a.posture).map((a, i) => html`<div class="stack s"><h3>${TYPE[a.type]}</h3>${postureTiles(a.posture.summary)}<div id="pa${i}"></div></div>`)}`);
        ss.activities.filter((a) => a.posture).forEach((a, i) => postureChart($('#pa' + i, out), a.posture.series, thr));
      };
      $('#ps', box).onchange = one; one();
    },
    compare() {
      const ss = sessions.filter((s) => s.activities.length).toReversed(); if (ss.length < 2) return mount(box, html`<div class="card"><p>Cần ít nhất hai buổi tập để so sánh.</p></div>`);
      const B = ss[0], A = ss.slice(1).findLast((s) => s.arm === B.arm && s.source === B.source) || ss[1];
      const opt = (sel) => ss.map((s) => html`<option value="${s.id}" ${s === sel && 'selected'}>${date(s.started)} · ${armName(s.arm)}${s.source === 'simulated' ? ' · mô phỏng' : ''}</option>`);
      mount(box, html`<div class="grid2"><label class="f">Buổi thứ nhất<select id="a">${opt(A)}</select></label><label class="f">Buổi thứ hai<select id="b">${opt(B)}</select></label></div><div id="cmp" class="stack"></div>`);
      const draw = () => {
        const a = ss.find((s) => s.id === +$('#a', box).value), b = ss.find((s) => s.id === +$('#b', box).value);
        mount($('#cmp', box), html`${a.arm !== b.arm && html`<div class="note warn">Hai buổi đo ở hai tay khác nhau. Chênh lệch phản ánh khác biệt giữa hai tay, không phải tiến triển.</div>`}${a.source !== b.source && html`<div class="note bad">Một buổi đo thật và một buổi mô phỏng. Không nên so sánh hai loại dữ liệu này.</div>`}
          ${Object.keys(TYPE).map((t) => { const x = pick(a, t), y = pick(b, t); if (!x && !y) return ''; const two = GROUP[t] !== 'lr' || t==='game', diff = two && x && y && !sameCond(x, y); return html`<section class="card stack s"><h2>${TYPE[t]}</h2>${t === 'game' && x && y && x.level !== y.level && html`<p class="note warn">Hai buổi chơi ở mức độ khác nhau.</p>`}${diff && html`<p class="note warn">Hai lần làm khác điều kiện bài: ${condText(x)} so với ${condText(y)}${x.level !== y.level ? ', khác mức độ' : ''}. Không hiển thị mức tăng giảm.</p>`}<div class="scroll"><table><tr><th>Chỉ số</th><th class="n">Buổi thứ nhất</th><th class="n">Buổi thứ hai</th><th>Thay đổi</th></tr>${SHOW[t].filter(k=>k in (x?.metrics||{}) || k in (y?.metrics||{})).map((k) => { const va = x?.metrics[k], vb = y?.metrics[k], same = x && y && (x.unit === y.unit || !['dist', 'spd'].includes(METRIC[k].u)); const c = (z, v) => z && v != null ? `${fmtMetric(k, v, z.unit)} ${unitOf(k, z.unit)}` : '—'; return html`<tr><td>${METRIC[k].l}</td><td class="n">${c(x, va)}</td><td class="n">${c(y, vb)}</td><td>${va != null && vb != null ? !same ? 'Khác đơn vị đo' : diff ? 'Khác điều kiện' : change(k, va, vb, x.unit) : '—'}</td></tr>`; })}</table></div></section>`; })}
          ${(() => { const pa = sessPosture(a), pb = sessPosture(b); if (!pa && !pb) return ''; const r = (l, k, u) => html`<tr><td>${l}</td><td class="n">${pa?.[k] == null ? '—' : fmt(pa[k], 1) + u}</td><td class="n">${pb?.[k] == null ? '—' : fmt(pb[k], 1) + u}</td></tr>`;
            return html`<section class="card stack s"><h2>Tư thế</h2><div class="scroll"><table><tr><th>Chỉ số</th><th class="n">Buổi thứ nhất</th><th class="n">Buổi thứ hai</th></tr><tr><td>Kiểm tra trước buổi</td><td class="n">${checkText(a.postures?.at(-1))}</td><td class="n">${checkText(b.postures?.at(-1))}</td></tr>${r('Thời gian có dữ liệu hợp lệ', 'validRatio', ' %')}${r('Thời gian tư thế đạt', 'okRatio', ' %')}${r('Số lần cần điều chỉnh', 'adjustments', '')}${r('Lệch góc đầu trung bình', 'devTilt', '°')}${r('Lệch góc vai trung bình', 'devShoulder', '°')}${r('Lệch ngang đầu trung bình', 'devOffset', ' %')}</table></div><p class="muted small">Tư thế tham chiếu được ghi lại mỗi buổi nên số đo giữa các buổi chỉ so sánh tương đối.</p></section>`; })()}<p class="muted small">${DISCLAIMER}</p>`);
      };
      $('#a', box).onchange = $('#b', box).onchange = draw; draw();
    },
    history() {
      const all = sessions.flatMap((s) => s.calibrations.map((c) => ({ ...c, s }))).toReversed(), cs = all.filter((c) => !c.data.kind), c2 = all.filter((c) => c.data.kind), f = (c, v) => fmt(v, c.data.unit === 'cm' ? 1 : 0);
      mount(box, html`<section class="card stack"><h2>Buổi tập</h2>${sessions.length ? sessionTable(sessions.toReversed(), '#/d/session/') : html`<p class="muted">Chưa có buổi tập nào.</p>`}</section><section class="card stack"><h2>Hiệu chỉnh</h2>${cs.length ? html`<div class="scroll"><table><tr><th>Ngày giờ</th><th>Buổi</th><th>Tay</th><th class="n">Trái</th><th class="n">Phải</th><th class="n">Tổng</th><th>Ổn định</th></tr>${cs.map((c) => html`<tr><td>${date(c.at)}</td><td>${c.s.code}</td><td>${armName(c.s.arm)}</td><td class="n">${f(c, c.data.left)}</td><td class="n">${f(c, c.data.right)}</td><td class="n">${f(c, c.data.range)} ${c.data.unit}</td><td>${c.data.grade === 'good' ? 'Tốt' : 'Chấp nhận được'}</td></tr>`)}</table></div>` : html`<p class="muted">Chưa có lần hiệu chỉnh nào.</p>`}</section>
        ${c2.length > 0 && html`<section class="card stack"><h2>Hiệu chỉnh hai chiều</h2>${cal2Table(c2.map((c) => ({ at: c.at, s: c.s, d: c.data })))}</section>`}`);
    },
    notes() {
      mount(box, html`<div class="grid2">${noteForm(sessions)}<section class="card stack"><h2>Đã ghi</h2>${notes.length ? notes.map((n) => noteItem(n, sessions)) : html`<p class="muted">Chưa có nhận xét nào.</p>`}</section></div>`);
      bindNote(box, p.id, async () => { await reload(); show('notes'); });
    },
    plan() {
      const pl = p.plan, pp = { ...DEFAULT_POSTURE, ...pl.posture }, pn = (k, l, a, b, st) => html`<label class="f">${l}<input type="number" name="p_${k}" min="${a}" max="${b}" step="${st}" required value="${pp[k]}"></label>`, n = (k, l, a, b) => html`<label class="f">${l}<input type="number" name="${k}" min="${a}" max="${b}" required value="${pl[k]}"></label>`, lv = (k, l) => html`<label class="f">${l}<select name="${k}">${[1, 2].map((i) => html`<option value="${i}" ${pl[k] === i && 'selected'}>${LEVELS[i].name}</option>`)}</select></label>`;
      mount(box, html`<div class="grid2"><form class="card stack" id="pl"><h2>Kế hoạch tập</h2><div class="formgrid">${lv('level', 'Mức trò chơi đề nghị')}${n('romReps', 'Số lần lặp ROM', 1, 10)}${n('speedTrials', 'Số lượt đo tốc độ', 2, 20)}${n('controlTargets', 'Số mục tiêu kiểm soát', 4, 40)}${n('gameSeconds', 'Thời gian trò chơi (giây)', 30, 900)}</div><p class="muted small">Trò chơi không tự tăng độ khó. Bệnh nhân luôn có thể chọn Dễ hoặc Trung bình.</p>
        <fieldset class="stack s"><legend>Ngưỡng tư thế (thử nghiệm)</legend><div class="formgrid">${pn('shoulderDeg', 'Lệch góc vai tối đa (°)', 1, 20, .5)}${pn('headDeg', 'Lệch góc đầu tối đa (°)', 1, 20, .5)}${pn('offset', 'Lệch ngang đầu tối đa (% độ rộng vai)', 3, 40, 1)}${pn('hold', 'Giữ ổn định trước khi xác nhận (giây)', 1, 10, .5)}${pn('warnAfter', 'Nhắc nhở khi lệch liên tục (giây)', 1, 30, .5)}${pn('pauseAfter', 'Tạm dừng khi lệch liên tục (giây, 0 = không dừng)', 0, 60, 1)}</div>
          <label class="c"><input type="checkbox" name="p_monitor" value="1" ${pp.monitor && 'checked'}><span>Theo dõi tư thế bằng camera trong lúc tập (bỏ chọn nếu máy yếu: chỉ kiểm tra trước khi tập)</span></label>
          <p class="muted small">Đây là ngưỡng kỹ thuật thử nghiệm, không phải tiêu chuẩn lâm sàng đã được xác nhận. Điều chỉnh theo khả năng của từng bệnh nhân.</p></fieldset><div class="err"></div><div><button class="btn p" type="submit">Lưu kế hoạch</button></div></form><form class="card stack" id="inf"><h2>Thông tin bệnh nhân</h2><div class="formgrid">${infoFields(p)}</div><div class="err"></div><div><button class="btn p" type="submit">Lưu thông tin</button></div></form></div><div><button class="btn stop sm" id="del">Xóa hồ sơ bệnh nhân</button></div>`);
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
  const { session, patient: p, notes } = await db.session(id), s = reportSession(session), doc = S.user.role === 'doctor', cal = s.calibrations.findLast((c) => !c.data.kind)?.data;
  const progress = gameProgress(s);
  el.classList.toggle('no-print', !progress.printable);
  const cal2 = s.calibrations.filter((c) => c.data.kind).map((c) => ({ at: c.at, s, d: c.data }));
  mount(el, html`<div class="stack l"><div class="stack s"><a class="no-print" href="${doc ? `#/d/patient/${p.id}` : '#/p/history'}">← ${doc ? p.name : 'Lịch sử luyện tập'}</a><p class="print-only"><b>ARMOTION</b> · Báo cáo đánh giá vận động tay và tư thế</p><div class="row between"><h1>Kết quả buổi tập</h1><div class="row no-print">${progress.printable && html`<button class="btn sm" id="pdf">Xuất PDF</button>`}<button class="btn sm" id="csv1">CSV chỉ số</button><button class="btn sm" id="csv2">CSV chuyển động</button></div></div>
      <div class="row small"><span class="tag blue">${s.code}</span><span>${p.code} · ${p.name}</span><span>${date(s.started)}</span><span class="tag">${armName(s.arm)}</span>${srcTag(s.source)}<span>${mins(s.activities.reduce((a, x) => a + x.duration, 0))} luyện tập</span></div></div>
    ${!progress.printable && html`<p class="note warn">${progress.reason} Chỉ xuất PDF sau khi hoàn thành đủ ba trò và kết thúc buổi.</p>`}
    ${s.source === 'simulated' && html`<div class="note warn">Dữ liệu mô phỏng, không phải kết quả đo trên bệnh nhân.</div>`}${s.activities.some(a => a.unscaled) && html`<div class="note warn">Các bài cũ thiếu hiệu chuẩn được giữ lại nhưng không thể xác định khoảng cách và tốc độ thực tế.</div>`}
    ${postureSection(s)}
    ${s.activities.length ? s.activities.map((a, i) => html`<section class="card stack"><div class="row"><h2>${TYPE[a.type] || a.type}</h2>${a.level && html`<span class="tag">Mức ${levelName(a).toLowerCase()}</span>`}${!a.complete && html`<span class="tag warn">Chưa hoàn thành</span>`}<span class="muted small">${fmt(a.duration, a.rounds ? 2 : 0)} giây${a.pauses > 0 ? ` · tạm dừng ${a.pauses} lần` : ''}</span></div>${condText(a) && html`<p class="muted small">${condText(a)}</p>`}${metricTiles(a.type, a.metrics, a.unit, a.score,SHOW[a.type].filter(k=>k in a.metrics))}
      ${a.started && html`<p class="small">Bắt đầu ${new Date(a.started).toLocaleString('vi-VN')} · Kết thúc ${new Date(a.ended).toLocaleString('vi-VN')}</p>`}
      ${a.metrics.upperMax!=null && html`<p>Góc ước lượng trên ảnh 2D. Mở ra ngoài mang dấu dương so với mốc ban đầu. Khoảng trống là lúc thiếu dữ liệu.</p>`}
      ${a.rounds?.length>0 && html`<details class="round-report"><summary>Kết quả từng lượt</summary><div class="scroll"><table><tr><th>Lượt</th><th>Giây</th><th>Điểm</th><th>Đường đi · cm</th><th>Tốc độ · cm/s</th><th>${a.type==='circleGame'?'Bán kính · cm':a.type==='game'?'Hứng trúng':'Sạch %'}</th>${a.type!=='game' && html`<th>Bám đường %</th>`}</tr>
       ${a.rounds.map(r=>html`<tr><td>${r.index}${r.done?'':' · dở'}</td><td>${fmt(r.duration,2)}</td><td>${r.score}</td><td>${fmt(r.path)}</td><td>${fmt(r.avgSpeed)}</td><td>${a.type==='circleGame'?fmt(r.targetRadius):a.type==='game'?(r.hit==null?'—':r.hit?'Có':'Không'):fmt(r.clean)}</td>${a.type!=='game' && html`<td>${fmt(r.adherence)}</td>`}</tr>`)}
       </table></div></details>`}
      <div id="live${i}" class="stack"></div>${a.type === 'sweep' && html`<p class="muted small">Góc quét quỹ đạo của tay cầm quanh tâm quay đã đặt. Đây không phải góc khớp tay.</p>`}${a.type === 'wipeGame' && html`<p class="muted small">Mức độ làm sạch là diện tích vết bẩn đã lau sạch chia cho diện tích ban đầu, đếm theo ô của trò chơi. Độ chính xác khi bám đường xem ở tỷ lệ bám đúng quỹ đạo và sai lệch quỹ đạo.</p>`}${a.type === 'elbow' && html`<p class="muted small">Góc khuỷu tay ước lượng từ webcam trên ảnh 2D, không đo động tác xoay sấp – ngửa cẳng tay.</p>`}${a.dims === 2 && !a.unscaled && html`<h3>Quỹ đạo mẫu và quỹ đạo thực tế</h3>`}<div id="t${i}"></div>${a.posture && html`<h3>Tư thế trong bài</h3>${postureTiles(a.posture.summary)}<div id="pp${i}"></div>`}</section>`) : html`<div class="card"><p>Buổi này chưa có bài nào được lưu.</p></div>`}
    ${cal && html`<section class="card stack"><h2>Hiệu chỉnh</h2>${calibSummary(cal)}<p class="muted small">Thiết bị: ${s.device.name || '—'}${s.device.cv != null ? ` · sai số lặp lại ${fmt(s.device.cv, 1)}%` : ''}${s.device.cvY != null ? ` · sai số lặp lại trục Y ${fmt(s.device.cvY, 1)}%` : ''}${s.device.dims === 1 ? ' · thiết bị một chiều' : s.device.dims === 2 ? ' · thiết bị hai chiều' : ''}</p></section>`}
    ${cal2.length > 0 && html`<section class="card stack"><h2>Hiệu chỉnh hai chiều</h2>${cal2Table(cal2)}</section>`}
    ${s.note && html`<section class="card stack s"><h2>Ghi chú của bệnh nhân</h2><p>${s.note}</p></section>`}
    ${notes.length > 0 && html`<section class="card stack"><h2>Nhận xét của bác sĩ</h2>${notes.map((n) => noteItem(n))}</section>`}${doc && noteForm([], s.id)}<p class="muted small">${DISCLAIMER}</p></div>`);
  const thr = s.postures?.findLast((c) => c.thr)?.thr || p.plan?.posture || DEFAULT_POSTURE;
  s.activities.forEach((a, i) => {
    const box = $('#t' + i, el);
    if(a.series?.length) {
      const live=$('#live'+i,el);
      if (a.series.some(r => r[1] != null && r[1] !== '')) {
        const hint = document.createElement('p');
        hint.className = 'small muted no-print';
        hint.textContent = 'Rê chuột hoặc chạm vào biểu đồ để xem số đo theo giây. Dùng phím ← và → để xem từng mẫu.';
        live.append(hint);
      }
      for(const [k,title,u] of [[1,'Quãng đường',a.unit],[2,'Tốc độ',a.unit+'/s'],[3,'Góc bắp tay','°'],[4,'Góc khuỷu tay','°'],
        [5,'Tốc độ góc bắp tay','°/s'],[6,'Khoảng cách vai – cổ tay','× chiều dài bắp tay ban đầu']]){
        if(a.unscaled && k <= 2) continue;
        const rows = a.series.map((r,j) => [r[0],r[k],j>0 && r[7]!==a.series[j-1][7]]);
        if(rows.filter(r => Number.isFinite(r[1])).length < 2) continue;
        const head=document.createElement('h3'),chart=document.createElement('div');
        chart.className='plot'; head.textContent=title+' theo thời gian · '+u; live.append(chart);
        angleChart(chart,rows,title+' theo thời gian',u,'');
        chart.prepend(head);
      }
    }
    if (a.unscaled) box.hidden = true; else if (a.format === 'xy') pathChart(box, a.samples, a.unit, tmplOf(a)); else if (a.format === 'angle') angleChart(box, a.samples); else traceChart(box, a.samples, a.unit);
    if (a.posture) postureChart($('#pp' + i, el), a.posture.series, thr);
  });
  $('#csv1', el).onclick = async () => download(await db.sessionCsv(s.id));
  $('#csv2', el).onclick = async () => download(await db.motionCsv(s.id));
  if (progress.printable) $('#pdf', el).onclick = () => { if (!db.progress(s.id).printable) return; const t = document.title; document.title = `${p.code}_${s.code}`; toast('Trong hộp thoại in, chọn “Lưu dưới dạng PDF”.'); print(); document.title = t; };
  if (doc) bindNote(el, p.id, () => report(el, id));
}

/** Phần tư thế của báo cáo: phương pháp xác nhận, tư thế tham chiếu, ngưỡng và tổng hợp cả buổi. */
function postureSection(s) {
  const cs = s.postures || [], c = cs.at(-1), sum = sessPosture(s), f1 = (v, u) => v == null ? '—' : fmt(v, 1) + u;
  if (!cs.length && !sum) return html`<section class="card stack s"><h2>Tư thế</h2><p class="muted">Buổi này không có kiểm tra tư thế (buổi tạo trước khi có tính năng tư thế hoặc chưa thực hiện).</p></section>`;
  const t = c?.thr;
  return html`<section class="card stack"><h2>Tư thế</h2>
    ${c ? html`<div class="scroll"><table><tr><td class="muted">Phương pháp xác nhận trước buổi</td><td>${c.method === 'camera' ? `Camera nhận diện đầu và vai${c.saved === false ? ' (người dùng chọn không lưu chỉ số)' : ''}` : 'Người hướng dẫn xác nhận thủ công'} · ${date(c.at)}${cs.length > 1 ? ` · ${cs.length} lần kiểm tra trong buổi` : ''}</td></tr>
      ${c.method === 'manual' && html`<tr><td class="muted">Lý do không dùng camera</td><td>${c.reason}</td></tr><tr><td class="muted">Đã quan sát</td><td>${c.checks.join('; ')}${c.by ? ` · Người xác nhận: ${c.by}` : ''}</td></tr>`}
      ${c.ref && html`<tr><td class="muted">Tư thế tham chiếu</td><td>Góc vai ${f1(c.ref.shoulderAngle, '°')} · góc đầu ${f1(c.ref.headTilt, '°')} · lệch ngang đầu ${f1(c.ref.headOffset, '% độ rộng vai')} · độ rộng vai ${fmt(c.ref.width * 100, 0)}% chiều cao khung hình</td></tr>`}
      ${t && html`<tr><td class="muted">Ngưỡng thử nghiệm</td><td>Vai ±${t.shoulderDeg}° · đầu ±${t.headDeg}° · lệch ngang ±${t.offset}% · giữ ổn định ${t.hold} giây · nhắc sau ${t.warnAfter} giây lệch${t.pauseAfter ? ` · tạm dừng sau ${t.pauseAfter} giây` : ''}</td></tr>`}</table></div>` : html`<p class="muted">Buổi này không có kiểm tra tư thế trước khi tập.</p>`}
    ${sum ? html`<h3>Tổng hợp các bài có theo dõi</h3>${postureTiles(sum)}` : html`<p class="muted">Không có dữ liệu theo dõi tư thế trong lúc tập.</p>`}
    <p class="muted small">Góc đo trên ảnh 2D, không phải góc vận động khớp cổ thực tế. Tỷ lệ tư thế đạt chỉ tính trên thời gian có dữ liệu nhận diện hợp lệ. Chỉ số tư thế không phải chẩn đoán.</p></section>`;
}

/** Bảng các lần hiệu chỉnh hai chiều: phạm vi bốn hướng, độ ổn định, kết quả thử và kích thước bài đã xác nhận. */
function cal2Table(list) {
  const n = (d, v) => fmt(v, d.unit === 'cm' ? 1 : 0);
  return html`<div class="scroll"><table><tr><th>Ngày giờ</th><th>Dạng</th><th class="n">Trái · phải · lên · xuống</th><th>Ổn định</th><th>Kết quả thử</th><th>Kích thước bài đã xác nhận</th></tr>${list.map(({ at, d }) => html`<tr><td>${date(at)}</td><td>${d.kind === 'circle' ? 'Đường tròn' : 'Ziczac'}</td><td class="n">${n(d, d.ext.L)} · ${n(d, d.ext.R)} · ${n(d, d.ext.U)} · ${n(d, d.ext.D)} ${d.unit}</td><td>${d.grade === 'good' ? 'Tốt' : 'Chấp nhận được'}</td>
    <td>${d.kind === 'circle' ? `Chiều kim đồng hồ ${d.test?.cw?.sweep ?? '—'}°, ngược chiều ${d.test?.ccw?.sweep ?? '—'}°` : `Qua ${d.test?.zz?.reached ?? '—'}/${d.test?.zz?.total ?? '—'} điểm`}</td>
    <td>${d.kind === 'circle' ? `Bán kính ${n(d, d.radius)} ${d.unit}, ${dirName(d.dir)}, ${d.laps} vòng` : `${n(d, d.width)} × ${n(d, d.height)} ${d.unit}, ${d.peaks} đỉnh`}</td></tr>`)}</table></div>`;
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
