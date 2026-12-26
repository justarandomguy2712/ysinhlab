// Webcam và nhận diện tư thế đầu – vai bằng MediaPipe Pose, chạy hoàn toàn trong trình duyệt.
//   – Mô hình chỉ được tải khi người dùng bật camera (không tải ở trang giới thiệu).
//   – Không ghi hình, không chụp ảnh, không gửi hình đi đâu. Chỉ giữ các chỉ số góc và tỷ lệ.
//   – Vòng nhận diện chạy riêng (setTimeout, 5–12 lần/giây), tách khỏi vòng đọc chuột của bài tập.
import { html, raw, mount, $, $$, dialog, toast, onLeave } from './ui.js';
import { features, checklist, Steady, DEFAULT_POSTURE, DARK } from './posture-math.js';

const BASE = '/vendor/mediapipe';
let landmarker = null, loading = null;
async function loadModel() {
  if (landmarker) return landmarker;
  loading ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import(`${BASE}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${BASE}/pose_landmarker_lite.task`, delegate }, runningMode: 'VIDEO', numPoses: 1 });
    try { landmarker = await make('GPU'); } catch { landmarker = await make('CPU'); }
    return landmarker;
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

const probe = document.createElement('canvas'); probe.width = 32; probe.height = 24;
/** Độ sáng trung bình của khung hình, 0–1. */
function brightness(v) {
  const g = probe.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, 32, 24);
  const d = g.getImageData(0, 0, 32, 24).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return s / (d.length / 4) / 255;
}

// Video luôn nằm trong trang (trình duyệt tự dừng video bị gỡ khỏi trang); khi không hiển thị thì nằm trong khung ẩn này.
const holder = Object.assign(document.createElement('div'), { className: 'cam-holder' }); holder.setAttribute('aria-hidden', 'true');
holder.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;overflow:hidden;z-index:-1';

class Camera extends EventTarget {
  // run: số thứ tự của lần mở. Lần mở cũ xong muộn, khi người dùng đã rời đi, thì phải tắt luồng vừa nhận chứ không được giữ.
  constructor() { super(); Object.assign(this, { run: 0, pending: null, why: '', fails: 0, stream: null, video: null, timer: 0, f: null, lm: null, live: false, dark: false, lastFrame: 0, lastT: -1, lastLight: 0, cost: 0, msg: '' }); }
  get on() { return !!this.stream; }
  emit(t) { this.dispatchEvent(new Event(t)); }
  say(m) { this.msg = m; this.emit('change'); }
  /** Mở camera. Gọi nhiều lần trong lúc đang mở thì dùng chung một lần mở. Nếu bị hủy giữa chừng thì kết thúc êm và cam.on là false. */
  start(id = this.frontId) {
    if (this.pending) return this.pending; if (this.stream) return Promise.resolve();
    const p = this.pending = this.open(++this.run, id).finally(() => { if (this.pending === p) this.pending = null; }); return p;
  }
  async open(my, id) {
    const gone = () => my !== this.run; this.why = '';
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Trình duyệt không cho dùng camera ở địa chỉ này. Camera chỉ hoạt động qua https hoặc localhost.');
    this.say('Đang mở camera…'); let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, ...(id ? {deviceId:{exact:id}} : {facingMode:'user'}) }, audio: false }); }
    catch (e) {
      if (gone()) return; this.say('');
      throw new Error(e.name === 'NotAllowedError' ? 'Trình duyệt chưa cho phép dùng camera. Bấm biểu tượng camera trên thanh địa chỉ để cho phép, hoặc chọn xác nhận tư thế thủ công.' : e.name === 'NotFoundError' ? 'Không tìm thấy camera trên máy này. Hãy chọn xác nhận tư thế thủ công.' : 'Không mở được camera. Có thể camera đang được ứng dụng khác dùng.');
    }
    if (gone()) return stream.getTracks().forEach((t) => t.stop());
    this.stream = stream; const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('aria-label', 'Hình ảnh camera trực tiếp'); v.srcObject = this.stream;
    stream.getVideoTracks()[0].onended = () => { if (!gone()) this.stop('Mất tín hiệu camera. Kiểm tra dây cắm hoặc ứng dụng khác đang dùng camera, rồi bật lại.'); };
    this.park(); await v.play().catch(() => {}); if (gone()) return;
    this.say('Đang tải mô hình nhận diện tư thế…');
    try { await loadModel(); } catch { if (gone()) return; this.stop(); throw new Error('Không tải được mô hình nhận diện tư thế. Tải lại trang rồi thử lại, hoặc chọn xác nhận tư thế thủ công.'); }
    if (gone()) return;
    this.say(''); this.lastFrame = performance.now(); this.fails = 0; this.tick(my);
  }
  /** Tắt camera. Gọi bao nhiêu lần cũng an toàn, kể cả khi camera còn đang mở. why: lý do, nếu không phải do người dùng tắt. */
  stop(why = '') {
    this.run++; this.pending = null; this.why = why; clearTimeout(this.timer); this.stream?.getTracks().forEach((t) => t.stop());
    if (this.video) { this.video.srcObject = null; this.video.remove(); }
    Object.assign(this, { stream: null, video: null, f: null, lm: null, live: false, msg: '' }); this.emit('change'); this.emit('pose');
  }
  tick(my) {
    if (my !== this.run || !this.stream) return;
    const v = this.video, now = performance.now();
    if (v.readyState >= 2 && v.videoWidth && v.currentTime !== this.lastT) {
      this.lastT = v.currentTime; this.lastFrame = now;
      // Mô hình có thể hỏng giữa chừng, ví dụ khi trình điều khiển đồ họa khởi động lại. Hỏng liên tục thì tắt camera và báo, không để treo.
      const t0 = performance.now(); let r; try { r = landmarker.detectForVideo(v, now); this.fails = 0; } catch (e) { console.warn(e); r = {}; if (++this.fails > 8) { landmarker = loading = null; return this.stop('Nhận diện tư thế bị gián đoạn. Hãy bật lại camera.'); } }
      this.cost = this.cost * 0.8 + (performance.now() - t0) * 0.2;
      this.lm = r.landmarks?.[0] ?? null; this.f = features(this.lm, v.videoWidth / v.videoHeight);
      if (now - this.lastLight > 1000) { this.lastLight = now; this.dark = brightness(v) < DARK; }
    }
    this.live = now - this.lastFrame < 1500;
    this.emit('pose');
    // Máy yếu thì nhận diện thưa hơn để không làm chậm việc đọc chuột.
    this.timer = setTimeout(() => this.tick(my), 1000 / (this.cost > 60 ? 5 : this.cost > 35 ? 8 : 12));
  }
  status() { return { on: this.on, live: this.on && this.live, dark: this.dark }; }
  /** Đưa video vào một khung hiển thị, hoặc về khung ẩn khi không ai hiển thị. */
  place(box) { const v = this.video; if (!v) return; if (v.parentNode !== box) { box.prepend(v); v.play().catch(() => {}); } }
  park() { if (!this.video) return; if (!holder.isConnected) document.body.append(holder); this.place(holder); }
}
export const cam = new Camera();

const COLOR = { ok: '#1d7f49', warn: '#c77700', unknown: '#8fa5b5' };
/** Vẽ lớp phủ lên canvas đặt trùng khung video. Mọi nét đều mảnh và tránh vùng khuôn mặt. */
export function drawOverlay(cv, ref, thr, items) {
  const v = cam.video, d = devicePixelRatio, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  const f = cam.f, P = (p) => ({ x: p.x / (v ? v.videoWidth / v.videoHeight : 4 / 3) * W, y: p.y * H });
  const st = Object.fromEntries((items || []).map((i) => [i.key, i.state])), col = (k) => COLOR[st[k] || 'unknown'];
  // Trục giữa khung hình
  g.setLineDash([6, 6]); g.strokeStyle = '#ffffff88'; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
  if (!f?.points) return;
  const pt = f.points, seen = (p) => p && p.v >= 0.5 && p.inside;
  const dot = (p, c) => { if (!seen(p)) return; const q = P(p); g.beginPath(); g.arc(q.x, q.y, 4.5, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); };
  const line = (a, b, c, w = 2, dash) => { g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); };
  if (seen(pt.leftShoulder) && seen(pt.rightShoulder)) {
    const a = P(pt.leftShoulder), b = P(pt.rightShoulder), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, half = Math.abs(b.x - a.x) / 2 + 30;
    line({ x: m.x - half, y: m.y }, { x: m.x + half, y: m.y }, '#ffffffaa', 1, [5, 5]); // đường tham chiếu ngang
    line(a, b, col('shoulder'), 2.5);                                                    // đường nối hai vai
    line({ x: m.x, y: m.y }, { x: m.x, y: m.y + 40 }, '#ffffffaa', 1);                   // trục dọc thân trên
    if (f.valid) {
      // Vùng tham chiếu vị trí đầu: thước ngang ở mép trên khung, không che khuôn mặt.
      const w = Math.abs(b.x - a.x), x0 = m.x + (ref ? ref.headOffset : 0) / 100 * w, half2 = thr.offset / 100 * w, xh = m.x + f.headOffset / 100 * w, y = 14;
      if (ref) { g.fillStyle = '#1d7f4933'; g.fillRect(x0 - half2, y - 7, 2 * half2, 14); line({ x: x0 - half2, y: y - 7 }, { x: x0 - half2, y: y + 7 }, '#1d7f49', 2); line({ x: x0 + half2, y: y - 7 }, { x: x0 + half2, y: y + 7 }, '#1d7f49', 2); }
      g.beginPath(); g.moveTo(xh, y + 9); g.lineTo(xh - 7, y + 20); g.lineTo(xh + 7, y + 20); g.closePath(); g.fillStyle = col('offset'); g.fill();
    }
  }
  // Độ nghiêng đầu: vạch song song với đường nối hai mắt, đặt phía trên trán.
  const eyes = seen(pt.leftEye) && seen(pt.rightEye), [ea, eb] = eyes ? [pt.leftEye, pt.rightEye] : [pt.leftEar, pt.rightEar];
  if (seen(ea) && seen(eb)) {
    const a = P(ea), b = P(eb), k = Math.hypot(b.x - a.x, b.y - a.y), up = Math.max(28, k * (eyes ? 1.8 : 1.1)), nx = (a.y - b.y) / k, ny = (b.x - a.x) / k, s = ny > 0 ? -1 : 1;
    const o = { x: nx * up * s, y: ny * up * s };
    line({ x: a.x + o.x, y: a.y + o.y }, { x: b.x + o.x, y: b.y + o.y }, col('tilt'), 2.5);
  }
  for (const k of ['leftShoulder', 'rightShoulder']) dot(pt[k], col('shoulder'));
  for (const k of ['leftEye', 'rightEye', 'nose']) dot(pt[k], col('face'));
  for (const k of ['leftEar', 'rightEar']) dot(pt[k], COLOR.unknown);
}

const ICON = {
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1d7f49"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L22.5 21h-21z" fill="#c77700" stroke="#c77700" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 9v5.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.4" fill="#fff"/></svg>',
  unknown: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="#8fa5b5" stroke-width="2.2"/><path d="M8 12h8" stroke="#8fa5b5" stroke-width="2.2" stroke-linecap="round"/></svg>',
};
const WORD = { ok: 'Đạt yêu cầu', warn: 'Cần điều chỉnh', unknown: 'Chưa xác định' };
export const checkList = (items) => html`<ul class="checks">${items.map((i) => html`<li class="${i.state}"><span class="ic" title="${WORD[i.state]}">${raw(ICON[i.state])}</span><div><b>${i.label}</b><span class="sr">${WORD[i.state]}.</span>${i.value && html`<span class="val num">${i.value}</span>`}${i.msg && html`<span class="msg">${i.msg}</span>`}</div></li>`)}</ul>`;
export const bigCheck = () => raw('<svg class="tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#1d7f49"/><path d="M18 33l9 9 19-20" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>');

/** Ngưỡng tư thế của bệnh nhân (bản cũ chưa có thì dùng mặc định). */
export const thrOf = (plan) => ({ ...DEFAULT_POSTURE, ...plan?.posture });
const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) / 1000 : v]));

/** Trình duyệt có thể chỉ cho xem tên thiết bị sau khi đã cấp quyền. */
export async function cameras(select) {
  if (!select || !navigator.mediaDevices?.enumerateDevices) return;
  const list = await navigator.mediaDevices.enumerateDevices().catch(()=>[]);
  const id=select.value;
  select.length=1;
  list.filter(d=>d.kind==='videoinput' && d.deviceId).forEach((d,i)=>select.add(new Option(d.label || 'Camera '+(i+1),d.deviceId)));
  select.value=id || '';
}
/** Hỏi đồng ý trước khi bật camera. Trả về { save } hoặc null nếu không đồng ý. */
export function askCamera() {
  return new Promise((done) => {
    const d = dialog(html`<div class="stack"><h2>Bật camera để kiểm tra tư thế?</h2>
      <ul class="stack s" style="margin:0;padding-left:22px"><li>Hình ảnh chỉ được xử lý ngay trên máy này để nhận diện đầu và hai vai.</li><li>ARMOTION không ghi hình, không chụp ảnh và không gửi hình ảnh đi đâu.</li><li>Camera tự tắt khi rời màn hình kiểm tra hoặc khi kết thúc bài tập.</li><li>Nếu đồng ý lưu, chỉ các chỉ số góc và tỷ lệ (không có hình) được ghi vào buổi tập để bác sĩ xem.</li></ul>
      <p class="muted small">Các chỉ số tư thế chỉ phục vụ quan sát, không dùng để chẩn đoán.</p>
      <div class="stack s"><button class="btn p" data-a="save">Bật camera và lưu chỉ số tư thế</button><button class="btn" data-a="live">Bật camera, không lưu chỉ số</button><button class="btn plain" data-a="no">Không dùng camera</button></div></div>`);
    let v = null; $$('[data-a]', d).forEach((b) => { b.onclick = () => { v = b.dataset.a === 'no' ? null : { save: b.dataset.a === 'save' }; d.close(); }; });
    d.addEventListener('close', () => done(v));
  });
}

/**
 * Màn hình kiểm tra tư thế (bước 2). thr: ngưỡng của bệnh nhân. done(record) được gọi khi xác nhận.
 * record = { method: 'camera' | 'manual', at, passed, save, ref?, thr?, reason?, checks? }
 */
export function postureCheck(el, { thr, head = '', done }) {
  let phase = 'off', ref = null, consent = null, passed = false, fault = '', steady = new Steady(thr.hold), items = [];
  mount(el, html`<div class="stack l">${head}<div class="pose"><div class="pose-video"><div class="vbox" id="vbox"><canvas id="ov"></canvas><div class="vmsg" id="vmsg"></div></div>
      <label class="f">Chính diện · đầu và vai<select id="front"><option value="">Camera mặc định</option></select></label><div class="row between"><span class="tag" id="camtag">Camera đang tắt</span><button class="btn sm" id="camb">Bật camera</button></div></div>
    <section class="card stack pose-side" aria-live="polite"><div class="row between"><h2>Kiểm tra tư thế</h2><span class="tag" id="ph"></span></div><div id="guide"></div><div id="list"></div>
      <div class="hold" id="holdbox" hidden><div class="row between small"><span>Giữ ổn định</span><span class="num" id="holdtxt"></span></div><div class="meter"><i id="holdbar"></i></div></div>
      <div id="pass" class="passed" hidden>${bigCheck()}<div><b>Tư thế đạt yêu cầu</b><span class="muted small">Tư thế được giữ ổn định trong ${thr.hold} giây so với tư thế tham chiếu.</span></div></div>
      <div class="row"><button class="btn p" id="refb" hidden disabled>Ghi tư thế tham chiếu</button><button class="btn p" id="okb" hidden disabled>Xác nhận và tiếp tục</button><button class="btn" id="reb" hidden>Hiệu chỉnh lại</button></div>
      <p class="small"><a href="#" id="manual">Không dùng camera: người hướng dẫn xác nhận thủ công</a></p></section></div>
    <p class="muted small">Ngưỡng thử nghiệm cho bệnh nhân này: lệch góc vai ≤ ${thr.shoulderDeg}°, lệch góc đầu ≤ ${thr.headDeg}°, lệch ngang đầu ≤ ${thr.offset}% độ rộng vai, giữ ổn định ${thr.hold} giây. Đây là ngưỡng kỹ thuật, không phải tiêu chuẩn lâm sàng. Góc đo trên ảnh 2D, không phải góc khớp cổ thực tế.</p></div>`);
  const box = $('#vbox', el), ov = $('#ov', el);
  const GUIDE = {
    off: html`<p>Trước khi bật camera:</p><ul class="tight"><li>Ngồi đối diện camera, camera đặt ở vị trí cố định.</li><li>Khuôn mặt và hai vai nằm trọn trong khung hình.</li><li>Đủ ánh sáng, không ngồi ngược sáng.</li><li>Không để tóc, khẩu trang hay đồ vật che mặt hoặc vai.</li></ul>`,
    ref: html`<p><b>Ghi tư thế tham chiếu.</b> Bệnh nhân ngồi ở tư thế thoải mái, phù hợp với khả năng vận động, và giữ yên. Khi tư thế ổn định, người hướng dẫn bấm “Ghi tư thế tham chiếu”.</p>`,
    check: html`<p><b>Kiểm tra so với tham chiếu.</b> Giữ tư thế như lúc ghi. Khi mọi tiêu chí đạt liên tục ${thr.hold} giây, dấu tích xanh sẽ hiện.</p>`,
  };
  const setPhase = (p) => {
    phase = p; steady = new Steady(thr.hold); passed = false;
    mount($('#guide', el), GUIDE[p]); $('#ph', el).textContent = { off: 'Bước 1/3: Camera', ref: 'Bước 2/3: Tham chiếu', check: 'Bước 3/3: Kiểm tra' }[p];
    $('#refb', el).hidden = p !== 'ref'; $('#okb', el).hidden = p !== 'check'; $('#reb', el).hidden = p !== 'check'; $('#holdbox', el).hidden = p === 'off'; $('#pass', el).hidden = true;
    $('#refb', el).disabled = $('#okb', el).disabled = true; update();
  };
  const camUi = () => {
    const on = cam.on; $('#camb', el).textContent = on ? 'Tắt camera' : 'Bật camera'; $('#camb', el).className = on ? 'btn sm' : 'btn sm p';
    const tag = $('#camtag', el); tag.textContent = !on ? 'Camera đang tắt' : cam.msg || (cam.live ? 'Camera đang hoạt động' : 'Không nhận được hình'); tag.className = 'tag ' + (!on ? '' : cam.msg ? 'warn' : cam.live ? 'good' : 'bad');
    $('#vmsg', el).textContent = !on ? cam.msg || fault || cam.why || 'Camera chưa bật' : cam.msg; $('#vmsg', el).hidden = on && !cam.msg;
    if (on) cam.place(box);
  };
  const update = () => {
    const t = performance.now() / 1000, f = cam.f, s = cam.status(), ok = s.live && f?.valid && !s.dark;
    let prog = 0;
    if (phase === 'ref') prog = steady.add(t, ok, ok ? f : null, thr);
    if (phase === 'check') {
      const pre = checklist(f, ref, thr, s, { progress: 0, need: thr.hold }).slice(0, 6).every((i) => i.state === 'ok');
      prog = steady.add(t, pre);
      if (prog >= 1 && !passed) { passed = true; $('#pass', el).hidden = false; $('#okb', el).disabled = false; }
    }
    items = phase === 'off' ? checklist(null, null, thr, s, { progress: 0, need: thr.hold }) : checklist(f, phase === 'check' ? ref : null, thr, s, { progress: prog, need: thr.hold });
    if (phase === 'ref') { const st = items.at(-1); if (ok) { st.label = 'Tư thế ổn định để ghi tham chiếu'; if (prog < 1) st.msg = `Hãy giữ nguyên tư thế trong ${Math.max(1, Math.ceil(thr.hold * (1 - prog)))} giây.`; } $('#refb', el).disabled = prog < 1; }
    mount($('#list', el), checkList(items));
    $('#holdbar', el).style.width = prog * 100 + '%'; $('#holdtxt', el).textContent = `${(prog * thr.hold).toFixed(1).replace('.', ',')} / ${thr.hold} giây`;
    drawOverlay(ov, phase === 'check' ? ref : null, thr, items);
  };
  const start = async () => {
    consent ??= await askCamera(); if (!consent) return; fault = '';
    try { await cam.start(); if (cam.on && phase === 'off') { cameras($('#front',el)); setPhase('ref'); } } catch (e) { fault = e.message; toast(e.message); camUi(); }
  };
  const front=$('#front',el);
  cameras(front).then(()=>{if(cam.frontId) front.value=cam.frontId;});
  front.onchange=()=>{ cam.frontId=front.value; if(cam.on || cam.pending){cam.stop();setPhase('off');start();} };
  $('#camb', el).onclick = () => { if (cam.on) { cam.stop(); setPhase('off'); } else start(); };
  $('#refb', el).onclick = () => { ref = steady.mean(); setPhase('check'); toast('Đã ghi tư thế tham chiếu.'); };
  $('#reb', el).onclick = () => { ref = null; setPhase('ref'); };
  $('#okb', el).onclick = () => { const rec = { method: 'camera', at: new Date().toISOString(), passed: true, save: consent.save, ref: round(ref), thr }; cam.stop(); done(rec); };
  $('#manual', el).onclick = (e) => { e.preventDefault(); manual(thr, (rec) => { cam.stop(); done(rec); }); };
  let seen = false; // nhãn camera phải đổi ngay khi hình bắt đầu về hoặc ngừng về
  const onPose = () => { if (!document.body.contains(el)) return; if (cam.live !== seen) { seen = cam.live; camUi(); } update(); };
  cam.addEventListener('pose', onPose); cam.addEventListener('change', camUi);
  onLeave(() => { cam.removeEventListener('pose', onPose); cam.removeEventListener('change', camUi); cam.stop(); });
  setPhase('off'); camUi();
}

const MANUAL = [['head', 'Đầu thẳng, ở khoảng giữa hai vai'], ['shoulders', 'Hai vai cân, thả lỏng'], ['seat', 'Ngồi vững, lưng tựa, tư thế thoải mái'], ['reach', 'Tay đặt lên tay cầm mà không phải với hoặc nghiêng người']];
function manual(thr, done) {
  const d = dialog(html`<form class="stack"><h2>Xác nhận tư thế thủ công</h2><p>Người hướng dẫn quan sát trực tiếp và xác nhận từng mục. Báo cáo sẽ ghi rõ tư thế được xác nhận thủ công, không có số đo từ camera.</p>
    <label class="f">Lý do không dùng camera<select name="reason" required><option value="">Chọn lý do</option><option>Máy không có camera</option><option>Người bệnh không đồng ý dùng camera</option><option>Camera hoặc máy tính không đủ hoạt động ổn định</option><option>Lý do khác</option></select></label>
    <fieldset class="stack s"><legend>Đã quan sát và thấy đạt:</legend>${MANUAL.map(([k, l]) => html`<label class="c"><input type="checkbox" name="${k}" required><span>${l}</span></label>`)}</fieldset>
    <label class="f">Người xác nhận (không bắt buộc)<input name="by" maxlength="80" autocomplete="off"></label><div class="err"></div>
    <div class="row"><button class="btn p" type="submit">Xác nhận tư thế</button><button class="btn plain" type="button" data-close>Hủy</button></div></form>`);
  $('form', d).onsubmit = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); d.close(); done({ method: 'manual', at: new Date().toISOString(), passed: true, save: true, reason: f.reason, by: (f.by || '').trim().slice(0, 80), checks: MANUAL.map(([, l]) => l), thr }); };
}
