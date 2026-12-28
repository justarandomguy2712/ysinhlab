// Khung chạy chung cho mọi bài kiểm tra và trò chơi, cả một chiều lẫn hai chiều:
// lấy mốc giữa → giữ yên 3 giây, kiểm tra rung → dấu tích xanh → đếm ngược → đo → (tạm dừng thì phải lấy mốc lại) → tính chỉ số → lưu.
// Rời bài giữa chừng thì phần đã đo vẫn được lưu, ghi là chưa hoàn thành và không tính là đã làm xong bài.
// Nếu đã kiểm tra tư thế bằng camera và bác sĩ bật theo dõi, webcam chạy song song ở cột bên phải.
// Vòng nhận diện tư thế tách riêng (posture.js), không chạm vào vòng đọc chuột và thời gian đo.
import { html, mount, $, Stage, SIM_KEYS, toast } from './ui.js';
import { armCamera } from './arm-camera.js';
import { gameOptions, bindOptions } from './game-options.js';
import { rounds } from './rounds.js';
import { ST } from './lifecycle.js';
import { db } from './store.js';
import { motion } from './motion.js';
import { stability, stability2 } from './signal.js';
import { fmt, fmtMetric, unitOf, METRIC, SHOW, BRIEF } from './metrics.js';
import { view2 } from './activities2d.js';
import { scale2, calibrate2D } from './calib2d.js';
import { S, saveSession } from './state.js';
import { cam, drawOverlay, thrOf } from './posture.js';
import { PostureLog, checklist } from './posture-math.js';

export const metricTiles = (type, m, unit, score, keys = SHOW[type]) => html`<div class="tiles">${score != null && html`<div><b>${score}</b><span>Điểm số</span></div>`}${keys.map((k) => html`<div ${METRIC[k].hint ? html`title="${METRIC[k].hint}"` : ''}><b>${fmtMetric(k, m[k], unit)}<small> ${m[k] == null ? '' : unitOf(k, unit)}</small></b><span>${METRIC[k].l}</span></div>`)}</div>`;
/** Tóm tắt tư thế của một bài. Tỷ lệ đạt chỉ tính trên thời gian có dữ liệu camera hợp lệ. */
export const postureTiles = (p) => html`<div class="tiles"><div><b>${fmt(p.okRatio, 0)}<small> %</small></b><span>Thời gian tư thế đạt (trên thời gian có dữ liệu hợp lệ)</span></div><div><b>${fmt(p.validRatio, 0)}<small> %</small></b><span>Thời gian có dữ liệu camera hợp lệ</span></div><div><b>${p.adjustments ?? '—'}</b><span>Số lần cần điều chỉnh</span></div><div><b>${fmt(p.invalidTime, 0)}<small> giây</small></b><span>Mất nhận diện</span></div><div><b>${fmt(p.devTilt, 1)}<small> °</small></b><span>Lệch góc đầu trung bình</span></div><div><b>${fmt(p.devShoulder, 1)}<small> °</small></b><span>Lệch góc vai trung bình</span></div></div>`;
// Bước của bài → trạng thái chung của màn hình bài tập.
const LIFE = { idle: ST.READY, gate: ST.CALIBRATING, still: ST.CALIBRATING, count: ST.CALIBRATING, run: ST.RUNNING, paused: ST.PAUSED };
const STATE = [['', 'Chưa đủ dữ liệu nhận diện'], ['ok', 'Tư thế đạt yêu cầu'], ['warn', 'Tư thế cần điều chỉnh']];

/** def: { type, title, intro, level?, dims?, group?, cfg?, wide?, create(ctx), metrics(samples, events, ctx), next?: {label, hash} }
 *  dims = 2: bài hai chiều, dùng hiệu chỉnh hai chiều đã lưu trong buổi (ses.cal2[group]).
 *  wide: khu vực bài tập cao hết màn hình, chữ hướng dẫn nằm ở cột trái. */
export function runActivity(def, onExit) {
  const ses = S.session, two = def.dims === 2, cal2 = two ? ses?.cal2?.[def.group] : null;
  if (!ses || (two && !cal2)) return toast('Cần hiệu chỉnh trước khi bắt đầu bài này.');
  if (!motion.ready || ses.cal.unit !== 'cm' || (two && cal2.unit !== 'cm')) return toast('Hãy hiệu chuẩn thước và phạm vi trước khi tập.');
  const cal = ses.cal, k = cal.k, st = new Stage(def.title, { wide: !!def.wide }), play = def.type === 'game' || def.type.endsWith('Game');
  const canvas = document.createElement('canvas'); st.main.append(canvas); const g = canvas.getContext('2d');
  let state = 'idle', t = 0, seg = -1, samples = [], buf = [], mark = 0, game, saved = false, saving = null, full = false, last = null, lastEv = 0, tickAt = 0;
  const to = (s) => { state = s; if (LIFE[s]) st.set(LIFE[s]); };
  const L = cal.left, R = cal.right, span = Math.max(L, R) * 1.15, unit = two ? cal2.unit : cal.unit, d = unit === 'cm' ? 1 : 0;
  const KX = two ? cal2.kx : k, KY = two ? cal2.ky : k;
  const kin = { path: 0, speed: 0 };
  const cfg = two ? { R: cal2.radius, dir: cal2.dir, laps: cal2.laps, width: cal2.width, height: cal2.height, peaks: cal2.peaks, ...def.cfg } : null;
  const ctx = { L, R, range: L + R, span, unit, ext: cal2?.ext, cfg, config: null, plan: S.patient.plan, level: def.level, events: [], kin, pauses: 0, say: (a, b) => st.say(a, b), finish: () => finish(true) };
  // Vượt xa giới hạn đã hiệu chỉnh thì vẫn vẽ tay cầm ở sát mép, không để biến mất khỏi màn hình.
  const view = { W: 0, H: 0, x: (u) => view.W / 2 + Math.max(-1.12, Math.min(1.12, u / span)) * (view.W / 2 - 50) };

  // Theo dõi tư thế
  const P = S.posture, thr = thrOf(S.patient.plan), canWatch = P?.method === 'camera' && !!P.ref && !!thr.monitor;
  let watch = canWatch, camView = 'full', log = null, pwarn = '', pstate = 0, items = [], camNote = '';
  let options, readOptions, started, ended, peak, series, lastStat, lastSample, sampleStep, positionStep, angles, speedAt, speedPath;
  const arm=armCamera(st,ses.arm,()=>state==='run',()=>t,()=>{
    watch=false; cam.stop(); st.side(false);
    const w=$('#w',st.el); if(w) w.checked=false;
  },v=>{
    if(t===lastSample && series.at(-1)?.[3]==null) {
      series.pop();
      recordSample(v);
    } else if(t-lastSample>=(sampleStep>.1?sampleStep:.001)) recordSample(v);
  });
  const side = () => {
    cam.park(); // trước khi vẽ lại cột, đưa video về khung ẩn để không bị dừng
    const el = st.side(watch && camView !== 'hidden'); if (!el) return;
    mount(el, html`<div class="row between"><h3>Theo dõi tư thế</h3><span class="muted small"><kbd>C</kbd>thu nhỏ</span></div><div class="pstate" id="ps"><i></i><span></span></div>
      ${camView === 'full' && html`<div class="vbox" id="sv"><canvas></canvas></div>`}<dl id="pdl"></dl>
      <h3>Hiệu chỉnh chuột</h3>${two ? html`<dl><dt>Tâm</dt><dd>(0, 0) đã đặt</dd><dt>Trái · phải</dt><dd>${fmt(cal2.ext.L, d)} · ${fmt(cal2.ext.R, d)} ${unit}</dd><dt>Lên · xuống</dt><dd>${fmt(cal2.ext.U, d)} · ${fmt(cal2.ext.D, d)} ${unit}</dd><dt>Ổn định</dt><dd>${cal2.grade === 'good' ? 'Tốt' : 'Chấp nhận được'}</dd></dl>` : html`<dl><dt>Tâm</dt><dd>Mốc 0 đã đặt</dd><dt>Giới hạn trái</dt><dd>${fmt(L, d)} ${cal.unit}</dd><dt>Giới hạn phải</dt><dd>${fmt(R, d)} ${cal.unit}</dd><dt>Ổn định</dt><dd>${cal.grade === 'good' ? 'Tốt' : 'Chấp nhận được'}</dd></dl>`}
      <p class="muted small">Chỉ số tư thế chỉ để quan sát, không phải chẩn đoán.${P.save ? '' : ' Không lưu chỉ số tư thế theo lựa chọn của bạn.'}</p>`);
    if (camView === 'full') cam.place($('#sv', el));
    paintSide();
  };
  const paintSide = () => {
    const el = st.sideEl; if (!el || !watch || !$('#ps',el)) return;
    if (!cam.on) pstate = 0; // camera đã tắt thì không giữ lại nhãn đạt hay lệch của lần nhận diện cuối
    const ps = $('#ps', el); ps.className = 'pstate ' + STATE[pstate][0]; ps.lastElementChild.textContent = camNote || cam.msg || cam.why || STATE[pstate][1];
    const s = log?.summary();
    mount($('#pdl', el), html`<dt>Tư thế đạt</dt><dd>${s?.okRatio == null ? '—' : fmt(s.okRatio, 0) + ' %'}</dd><dt>Cần điều chỉnh</dt><dd>${s ? s.adjustments + ' lần' : '—'}</dd><dt>Mất nhận diện</dt><dd>${s ? fmt(s.invalidTime, 0) + ' giây' : '—'}</dd>`);
    const cv = $('#sv canvas', el); if (cv) drawOverlay(cv, P.ref, thr, items);
  };
  const onPose = () => {
    if (!watch || !cam.on) return;
    const s = cam.status(), f = s.live && !s.dark ? cam.f : null;
    items = checklist(f, P.ref, thr, s, { progress: 1, need: thr.hold });
    pstate = !f?.valid ? 0 : items.slice(3, 6).every((i) => i.state === 'ok') ? 1 : 2;
    if (state === 'run' && log) {
      const r = log.add(t, f);
      pwarn = r.warn ? 'Tư thế đang lệch so với lúc hiệu chỉnh. Hãy ngồi lại như ban đầu, không cần dừng bài tập.' : '';
      if (r.pause) return hold('Tư thế lệch khỏi tư thế tham chiếu quá lâu. Hãy ngồi lại như lúc hiệu chỉnh rồi tiếp tục.');
    }
    paintSide();
  };
  const startCam = () => {
    if (!watch || cam.on) return;
    camNote = '';
    // Màn hình đã đóng thì không đụng tới camera nữa, vì lúc này camera có thể đang phục vụ trang khác.
    cam.start().then(() => { if (st.closed) return; if (!watch || state==='done') return; camNote = ''; side(); }, (e) => { if (st.closed) return; watch = false; st.side(null); st.alert(''); toast('Không bật được camera. Bài tập vẫn chạy, chỉ không theo dõi tư thế.'); console.warn(e.message); });
  };
  st.listen(cam, 'pose', onPose); st.listen(cam, 'change', paintSide);
  st.onclose = () => { cam.stop(); onExit?.(saved); };

  const reset = () => {
    arm.stop(); options=started=ended=angles=null;peak=0;series=[];lastStat=lastSample=-1;sampleStep=.1;positionStep=.0125;
    ctx.plan=S.patient.plan;ctx.level=def.level;
    saved = false; saving = null; ctx.pauses = 0; t = 0; seg = -1; samples = []; ctx.events = []; kin.path = kin.speed = 0; last = null; log = watch ? new PostureLog(P.ref, thr) : null; pwarn = ''; game = def.create(ctx); };
  const connect = async () => {
    if(play && state==='idle'){
      options=readOptions(); if(!options) return;
      arm.validate();
      if(!watch) log=null;
      ctx.level=options.level;
      ctx.plan={...S.patient.plan,gameSeconds:options.settings.seconds || Infinity};
      ctx.config=options.settings;
      game=two?rounds(def,ctx,options,()=>samples):def.create(ctx);
    }
    if (motion.source !== ses.source) throw new Error('Nguồn tín hiệu đã đổi so với lúc hiệu chỉnh. Hãy hiệu chỉnh lại trước khi tập.');
    if (two) {
      if (!motion.two) throw new Error('Thiết bị hiện tại chỉ đi một chiều nên không làm được bài này.');
      const sc = scale2();
      if (sc.unit !== cal2.unit || (sc.cm && (sc.kx !== cal2.kx || sc.ky !== cal2.ky))) throw new Error('Điều kiện đo đã thay đổi so với lúc hiệu chỉnh. Hãy hiệu chỉnh lại trước khi tập.');
      motion.setDeadZone(cal2.deadZoneCounts); motion.setScale2(KX, KY); await motion.connect();
      motion.requireScale(KX, KY);
    } else {
      motion.setDeadZone(cal.deadZoneCounts); await motion.connect();
      motion.requireScale(k);
    }
    if(state==='idle') arm.begin();
    st.unpanel(); gate();
  };
  const runKeys = (k) => st.keys([...(motion.source === 'simulated' ? [SIM_KEYS] : []), ...k, ...(watch || arm.enabled ? [['C', 'camera']] : []), ['Esc', 'dừng ngay']]);
  const gate = (msg) => {
    to('gate'); log?.gap(); last = null;
    st.alert(msg || (watch && pstate === 2 ? 'Tư thế đang lệch so với tham chiếu. Hãy ngồi lại như lúc kiểm tra tư thế.' : ''));
    st.say('Đưa tay cầm về vị trí trung tâm tự nhiên, rồi nhấn Space', two ? 'Giữ yên 3 giây. Con trỏ ảo sẽ được đặt về chính giữa khu vực bài tập, mốc (0, 0).' : 'Giữ yên 3 giây. Con trỏ ảo sẽ được đặt về giữa khu vực chơi, mốc 0.'); runKeys([['Space', 'xác nhận']]);
  };
  const extra = (h = '') => html`${h}<div class="row"><button class="btn plain sm" data-b="fs">Toàn màn hình</button>${canWatch && !arm.enabled && html`<label class="c small" style="align-items:center"><input type="checkbox" id="w" ${watch && 'checked'}><span>Theo dõi tư thế bằng camera trong bài này</span></label>`}</div>`;
  const bindExtra = (p) => { const w = $('#w', p); if (w) w.onchange = () => { watch = w.checked;
    if(watch && arm.enabled){arm.stop(); $('#overhead',p).checked=false; $('#armSetup',p).hidden=true;}
    if (watch) { log ??= new PostureLog(P.ref, thr); startCam(); side(); } else { cam.stop(); st.side(null); pwarn = ''; } }; };
  // Có dữ liệu đáng lưu không: đã đo ít nhất một giây và đã xong ít nhất một lượt, một mục tiêu hoặc một đoạn đường.
  const worth = () => (ctx.events.length > 0 || game?.meaningful) && t >= 1 && samples.length > 10;
  const recal = () => { if (st.busy) st.set(ST.CANCELLED); st.close(); if (two) calibrate2D(def.group, () => onExit?.(false)); else location.hash = '#/p/calib'; };
  const again = play ? 'Chơi lại' : 'Làm lại từ đầu';
  /** Tạm dừng: nhả chuột, ngừng tính giờ, giữ nguyên dữ liệu. Mọi cách ngắt giữa chừng đều đi qua đây. */
  const hold = (why) => {
    if (!['gate', 'still', 'count', 'run'].includes(state)) return;
    if (state === 'run') { if(play && t>lastSample+.001) recordSample(); game.halt?.(t); arm.gap(); ctx.pauses++; }
    to('paused'); st.alert(''); log?.gap(); st.say('Đã tạm dừng', 'Thời gian nghỉ không tính vào bài.'); st.keys([]);
    bindExtra(st.panel(html`<h2>Đã tạm dừng</h2><p>${why} Nghỉ bao lâu tùy thích. Khi tiếp tục, bạn sẽ đưa tay cầm về giữa để lấy lại mốc, vì trong lúc nghỉ hệ thống không theo dõi tay cầm.</p>
      <div class="row"><button class="btn p" data-b="go">Tiếp tục</button><button class="btn" data-b="again">${again}</button><button class="btn" data-b="re">Hiệu chỉnh lại</button></div>
      <div class="row">${worth() && html`<button class="btn" data-b="end">Kết thúc và lưu</button>`}<button class="btn stop" data-b="x">Kết thúc, không lưu</button></div>${extra()}`, {
      go: connect, again: () => idle(), re: recal, end: () => finish(play && options?.settings.seconds===0), x: () => { st.set(ST.CANCELLED); st.close(); }, fs: () => st.fullscreen() }));
  };
  // Ghi cùng mốc thời gian với chuột. Chỉ gắn góc vào chính lần camera nhận diện.
  const measured = v => v == null ? null : +v.toFixed(3);
  const readings = () => ({
    time: measured(t), path: measured(kin.path),
    avgSpeed: t ? measured(kin.path/t) : null, peakSpeed: measured(peak)
  });
  function recordSample(v){
    const q=measured;
    series.push([q(t),q(kin.path),q(kin.speed),q(v?.upper),q(v?.elbow),q(v?.rate),q(v?.reach),seg]);
    lastSample=t;
  }
  /** Lưu kết quả đúng một lần cho mỗi lượt làm, dù nút được bấm bao nhiêu lần. */
  const save = (complete) => {
    if (saving) return saving;
    const data=play && two ? game.results(t) : null;
    const m = data?.m ?? def.metrics(samples, ctx.events, ctx), score = game.score ?? null, ps = log && log.summary().total > 0 ? log.summary() : null;
    if(play){
      if(series.at(-1)?.[0]!==+t.toFixed(3)) recordSample();
      angles ??= arm.summary(t);
      Object.assign(m,{rounds:two?game.count:ctx.events.length, ...readings(),pauses:ctx.pauses});
      if(arm.consent && angles) Object.assign(m,angles);
      ended ??=new Date().toISOString();
    }
    const fruitRows=play && !two ? ctx.events.map((e,i)=>({
      index:i+1,done:true,duration:+(e.t1-e.t0).toFixed(3),score:e.pts,hit:+e.hit,
      path:+e.path.toFixed(3),avgSpeed:+(e.path/(e.t1-e.t0)).toFixed(3)
    })) : null;
    if(angles && arm.consent) ctx.config.reference=arm.reference;
    const body = { type: def.type, duration: play ? m.time : Math.round(t * 10) / 10, complete, pauses: ctx.pauses, level: ctx.level ?? null, score, unit, metrics: m, samples, posture: ps && P.save ? { summary: ps, series: log.series } : null,
      scale: two ? { kx: KX, ky: KY } : { kx: k },
      ...(two && { format: 'xy', dims: 2, config: ctx.config }),
      ...(play && {started,ended,config:ctx.config,series,rounds:data?.rows ?? fruitRows}) };
    const result = { m, score, ps };
    saving = db.addActivity(ses.id, body).then(() => {
      saved = true; if (complete) ses.done[def.type] = (ses.done[def.type] || 0) + 1; // chỉ bài làm trọn mới được tính là đã làm
      ses.last = { ...ses.last, [def.type]: { m: Object.fromEntries((BRIEF[def.type] || []).map((x) => [x, m[x]])), unit, score, complete } };
      // Bản ghi đã nằm trong lịch sử. Lỗi cập nhật thẻ không được làm người tập lưu lại.
      try { saveSession(); }
      catch {
        result.warning = 'Kết quả đã có trong lịch sử nhưng thẻ này chưa cập nhật được tiến độ. Hãy giữ thẻ mở và xem lại lịch sử trước khi tập tiếp.';
        if (state !== 'done') toast(result.warning);
      }
    }, (e) => { saving = null; throw e; });
    saving.result = result; return saving;
  };
  const finish = (complete) => {
    if (state === 'done') return; full = complete;
    if (state === 'run') game.halt?.(t);
    state = 'done'; st.set(complete ? ST.COMPLETED : ST.CANCELLED); motion.disconnect(); st.alert(''); st.say(complete ? 'Đã hoàn thành' : 'Đã kết thúc sớm'); st.keys([]); if (complete) st.progress(1); st.stat(hud());
    const show = ({ m, score, ps, warning }, err) => {
      if(st.closed) return;
      if (def.wide) st.el.classList.add('review'); // quỹ đạo vừa làm vẫn hiện to bên cạnh bảng kết quả
      st.panel(html`<h2>${complete ? 'Hoàn thành!' : 'Bài chưa hoàn thành'}</h2>${!complete && html`<p>Phần đã làm được ghi là chưa hoàn thành và không tính là đã làm xong bài.</p>`}${metricTiles(def.type, play?{...m,...angles}:m, unit, score, play?SHOW[def.type].filter(k=>k in m || (angles && k in angles)):BRIEF[def.type])}${BRIEF[def.type] && html`<p class="muted small">Các thông số chi tiết có trong báo cáo buổi tập.</p>`}
      ${ps && html`<h3>Tư thế trong bài</h3>${postureTiles(ps)}`}
      ${ses.source === 'simulated' && html`<div class="note warn">Đây là dữ liệu mô phỏng, không phải kết quả đo trên bệnh nhân.</div>`}
      ${warning && html`<div class="note warn" role="alert">${warning}</div>`}
      ${err ? html`<div class="note bad" role="alert">Chưa lưu được: ${err}</div>` : html`<div class="note good">Đã lưu vào buổi tập ${ses.code}.</div>`}
      <div class="row">${err ? html`<button class="btn p" data-b="retry">Lưu lại</button>` : html`${def.next && complete && html`<button class="btn p" data-b="next">${def.next.label}</button>`}<button class="btn ${!(def.next && complete) && 'p'}" data-b="again">${play ? 'Chơi lại' : 'Làm lại bài này'}</button><button class="btn" data-b="re">Hiệu chỉnh lại</button>`}<button class="btn plain" data-b="x">Quay về</button></div>`, {
      retry: () => put(), next: () => { st.close(); location.hash = def.next.hash; }, again: () => idle(), re: recal, x: () => saved ? st.close() : st.ask() });
    };
    const put = () => { const p = save(complete), r = p.result; return p.then(() => show(r), (e) => show(r, e.message)); };
    put(); cam.stop(); st.side(false);
  };
  const idle = () => {
    st.el.classList.remove('review'); to('idle'); reset(); st.progress(0); st.stat(''); st.say(''); st.keys([]); st.alert('');
    bindExtra(st.panel(html`<h2>${def.title}</h2>${play ? gameOptions(def,ctx,ses) : def.intro}<div class="note">Dừng ngay nếu thấy đau, chóng mặt hoặc quá mỏi. Nhấn <kbd>Esc</kbd> hoặc bấm nút chuột bất cứ lúc nào để tạm dừng.</div>
      ${canWatch && html`<p class="muted small">Webcam theo dõi tư thế ở cột bên phải. Lệch nhẹ trong thời gian ngắn không làm dừng bài; lệch liên tục quá ${thr.warnAfter} giây sẽ có nhắc nhở nhẹ${thr.pauseAfter ? `, quá ${thr.pauseAfter} giây bài tập tạm dừng` : ''}. Máy chạy chậm thì có thể bỏ chọn theo dõi.</p>`}
      <div class="row"><button class="btn p xl" data-b="go">Bắt đầu</button>${two && html`<button class="btn" data-b="re">Hiệu chỉnh lại</button>`}<button class="btn plain" data-b="x">Quay về</button></div>${extra()}`, { go: connect, re: recal, x: () => st.close(), fs: () => st.fullscreen() }));
    if(play){
      readOptions=bindOptions(st,ctx,ses,hand=>{S.nextArm=hand;st.close();location.hash='#/p/calib';});
      arm.bind(st.panelEl);
    }
    if(watch){startCam();side();}
  };
  const hud = (values = readings()) => html`${game.stat(t)}
    ${play && html`
      <span><small>Thời gian</small>${state==='done'?fmt(values.time,2):Math.floor(t)} giây</span>
      ${two && options?.settings.seconds>0 && html`<span><small>Còn lại</small>${Math.ceil(options.settings.seconds-t)} giây</span>`}
      ${!two && html`<span><small>Đã xong</small>${ctx.events.length} lượt</span>`}
      <span><small>Quãng đường</small>${fmt(values.path,d)} ${unit}</span>
      <span><small>Tốc độ</small>${fmt(measured(kin.speed),d)} ${unit}/s</span>
      <span><small>Trung bình</small>${t?fmt(values.avgSpeed,d):'--'} ${unit}/s</span>
      <span><small>Cao nhất</small>${fmt(values.peakSpeed,d)} ${unit}/s</span>`}
    ${watch && html`<span><small>Tư thế</small>${['—','Đạt','Cần chỉnh'][pstate]}</span>`}
    ${!play && !def.wide && html`<span><small>Hiệu chỉnh</small>${two?'Tâm (0, 0) ✓':'Tâm 0 ✓'}</span>`}`;

  st.on({
    ok: () => {
      if (state === 'gate') { motion.zero(); buf = []; mark = performance.now(); to('still'); st.alert(''); st.say('Giữ yên…'); }
      else if (state === 'run' && game.ok?.(t, two ? motion.vec() : motion.pos / k)) return;
      else if (state === 'run' || state === 'count') hold('Bạn vừa nhấn phím tạm dừng.');
    },
    hold, esc: () => hold('Bạn vừa nhấn Esc.'), lost: () => hold('Chuột đã được nhả hoặc mất kết nối.'),
    c: () => { if(arm.enabled && state!=='idle' && state!=='done') return arm.cycle(); if (!watch) return; camView = { full: 'mini', mini: 'hidden', hidden: 'full' }[camView]; side(); },
    unsaved: () => state === 'done' && !saved,
    keep: () => state === 'done' ? 'Kết quả của bài này chưa lưu được vào máy.' : worth() ? 'Phần đã làm sẽ được lưu và ghi là chưa hoàn thành.' : 'Chưa có dữ liệu nào đủ để lưu.',
    leave: async () => {
      if (state === 'done') return void await save(full);
      if (state === 'run') { game.halt?.(t); to('paused'); }
      if (state === 'paused' && worth()) { await save(false); toast('Đã lưu phần đã làm, ghi là chưa hoàn thành.'); }
    },
  });
  st.listen(motion, 'frame', (e) => {
    let { now, dt } = e.detail;
    if(unit==='cm' && state!=='idle' && motion.source==='device' && Math.abs(motion.scale.dpr-devicePixelRatio)>.01)
      return hold('Mức thu phóng đã thay đổi. Đặt lại mức cũ trước khi tiếp tục.');
    if (state === 'still') {
      // Giữ yên 3 giây để kiểm tra độ ổn định, độ rung và nhiễu trước khi lấy mốc.
      const s = (now - mark) / 1000, r = motion.rawVec(); buf.push(two ? [s, r.x, r.y] : [s, motion.raw]);
      st.say(`Giữ yên tay cầm… ${Math.max(1, Math.ceil(3 - s))}`, 'Đang kiểm tra độ rung và nhiễu.');
      if (s >= 3) {
        const ok = two ? stability2(buf, Math.max(3 * cal2.deadZoneCounts, 0.03 * Math.min(cal2.ext.L + cal2.ext.R, cal2.ext.U + cal2.ext.D) * Math.min(KX, KY))).ok
          : stability(buf, Math.max(3 * cal.deadZoneCounts, (cal.countsLeft + cal.countsRight) * 0.03)).ok;
        if (!ok) return gate('Tay cầm chưa đứng yên hoặc tín hiệu còn nhiễu. Đưa về giữa, giữ yên rồi nhấn Space.');
        motion.zero(); to('count'); mark = tickAt = now;
      }
    } else if (state === 'count') {
      const left = 3 - (now - mark) / 1000; st.say(`Đã đặt tâm. Bắt đầu sau ${Math.max(1, Math.ceil(left))}…`);
      if (left <= 0) { to('run'); mark = now; seg++; last = null; lastEv = two?motion.evPath:motion.pathX/k; started??=new Date().toISOString(); arm.gap(); kin.speed=0; speedAt=t; speedPath=kin.path; runKeys(def.keys ?? [['Space', 'tạm dừng']]); game.resume(t); }
    } else if (state === 'run') {
      if (dt > 0.5) return hold('Trình duyệt bị khựng nên dữ liệu lúc đó không đáng tin cậy. Lượt đang làm sẽ được làm lại.');
      const limit=options?.settings.seconds;
      if(limit) dt=Math.min(dt,limit-t);
      t += dt;
      if(play){
        const current=two?motion.evPath:motion.pathX/k;
        const ds=current-lastEv;lastEv=current;kin.path+=ds;
        // Đo trên cửa sổ ngắn để giảm ảnh hưởng của tần số vẽ và rung từng sự kiện.
        if(t-speedAt>=.1 || (limit && t>=limit && t-speedAt>=.025)){
          kin.speed=(kin.path-speedPath)/(t-speedAt);
          if(kin.speed>peak){
            peak=kin.speed;
            recordSample();
          }
          speedAt=t; speedPath=kin.path;
        }
        if(samples.length>=75000){
          // Khi chơi tự do lâu, giảm mật độ mẫu lưu. Quãng đường vẫn cộng theo từng sự kiện.
          samples=samples.filter((_,i)=>i%2===0);
          game.compact?.();positionStep*=2;
        }
        if(t-lastSample>=(arm.recording?Math.max(.45,sampleStep):sampleStep) || limit && t>=limit && t>lastSample){
          recordSample();
        }
        if(series.length>=10000){const top=series.findIndex(v=>v[2]===measured(peak));
          series=series.filter((_,i)=>i%2===0 || i===top);sampleStep*=2;}
      }
      if (two) {
        // Quãng đường cộng theo từng sự kiện chuột ở motion.js, ở đây chỉ lấy phần tăng thêm trong lúc đo.
        const p = motion.vec(); if(!play){ const dS = motion.evPath - lastEv; lastEv = motion.evPath; kin.path += dS; kin.speed += (dS / Math.max(dt, 1e-3) - kin.speed) * Math.min(1, dt / 0.25); }
        if (!samples.length || t - samples.at(-1)[0] >= positionStep || samples.at(-1)[3] !== seg) samples.push([Math.round(t * 1e3) / 1e3, Math.round(p.x * 1e3) / 1e3, Math.round(p.y * 1e3) / 1e3, seg]);
        game.frame(t, dt, p); if (state !== 'run') return;
      } else {
      const pos = motion.pos / k, raw = motion.raw / k;
      if (!play && last != null) { const dp = Math.abs(pos - last); kin.path += dp; kin.speed += (dp / Math.max(dt, 1e-3) - kin.speed) * Math.min(1, dt / 0.25); }
      last = pos;
      // Màn hình 120–240 Hz: giới hạn ~80 mẫu/giây cho gọn dữ liệu. Lưu cả vị trí sau vùng chết và vị trí thô.
      if (!samples.length || t - samples.at(-1)[0] >= positionStep || samples.at(-1)[2] !== seg) samples.push([Math.round(t * 1e3) / 1e3, Math.round(pos * 1e3) / 1e3, seg, Math.round(raw * 1e3) / 1e3]);
      game.frame(t, dt, pos); if (state !== 'run') return;
      }
      if(limit && t>=limit) return finish(true);
      st.progress(limit?t/limit:game.progress(t));
      if(!play || t-lastStat>=.09){st.stat(hud());lastStat=t;}
      st.alert(now - Math.max(motion.lastSignal, mark) > 8000 ? 'Không nhận tín hiệu từ tay cầm. Kiểm tra cáp USB nếu tay vẫn đang di chuyển.' : pwarn);
    }
  });
  const paint = () => {
    const dpr = devicePixelRatio, W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    Object.assign(view, { W, H }); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const rest = state !== 'run' && state !== 'count' && state !== 'done';
    if (two) game.draw(g, game.view?.(W, H) ?? view2(W, H, def.span(ctx)), rest ? { x: 0, y: 0 } : motion.vec(), state);
    else game.draw(g, view, rest ? 0 : motion.pos / k, state);
    // Dấu tích xanh khi đã đặt tâm thành công, hiện trong lúc đếm ngược.
    if (state === 'count' || (state === 'run' && performance.now() - tickAt < 600)) {
      const x = W / 2, y = two ? H / 2 : 64; g.fillStyle = '#1d7f49'; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x - 13, y + 1); g.lineTo(x - 3, y + 11); g.lineTo(x + 15, y - 10); g.stroke(); g.lineCap = 'butt';
      g.font = '600 18px Bahnschrift, "Segoe UI", sans-serif'; g.fillStyle = '#12633a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(two ? 'Đã đặt tâm (0, 0)' : 'Đã đặt tâm', x, y + 48);
    }
  };
  idle(); st.loop(paint);
}
