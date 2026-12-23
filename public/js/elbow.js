// Ước lượng góc khuỷu tay bằng webcam từ ba điểm vai, khuỷu tay, cổ tay.
//   – Dùng lại camera và mô hình nhận diện của phần tư thế; nhận diện đầu và vai vẫn giữ nguyên.
//   – Không ghi hình, không chụp ảnh. Chỉ lưu chuỗi góc nếu người dùng đồng ý.
//   – Thiếu điểm thì ghi là không có dữ liệu, không tự tạo số đo.
import { html, mount, $, Stage, toast } from './ui.js';
import { cam, askCamera } from './posture.js';
import { elbowOf } from './posture-math.js';
import { elbowMetrics } from './geometry.js';
import { db } from './store.js';
import { S, saveSession } from './state.js';
import { fmt } from './metrics.js';
import { metricTiles } from './runner.js';
import { ST } from './lifecycle.js';

export function elbowMeasure(arm, onExit) {
  const st = new Stage(`Góc khuỷu tay bằng webcam · ${arm === 'L' ? 'tay trái' : 'tay phải'}`);
  mount(st.main, html`<div class="center"><div class="elbow"><div class="vbox" id="ev"><canvas></canvas><div class="vmsg" id="em"></div></div>
    <div class="stack s"><div class="pstate" id="es"><i></i><span></span></div><div class="tiles" id="et"></div>
    <p class="muted small">Góc ước lượng trên ảnh 2D. 180° là tay duỗi thẳng. Đặt camera nhìn ngang, vuông góc với mặt phẳng cử động của cánh tay để số đo sát hơn. Webcam không đo được động tác xoay sấp – ngửa cẳng tay.</p></div></div></div>`);
  const box = $('#ev', st.el), ov = $('canvas', box);
  let consent = null, rec = false, t0 = 0, series = [], cur = null, saved = false, stopAt = 0; // stopAt: lúc bắt đầu tạm dừng, để không tính thời gian nghỉ

  const stats = () => elbowMetrics(series);
  const paint = (fresh) => {
    const f = cam.lm ? elbowOf(cam.lm, arm, cam.video ? cam.video.videoWidth / cam.video.videoHeight : 4 / 3) : { valid: false, reason: cam.on ? 'Không nhận diện được người trong khung hình.' : 'Camera chưa bật.' };
    cur = f.valid && cam.live ? f.angle : null;
    if (rec && fresh) { const t = (performance.now() - t0) / 1000; series.push([Math.round(t * 100) / 100, cur == null ? null : Math.round(cur * 10) / 10]); }
    const es = $('#es', st.el); es.className = 'pstate ' + (cur != null ? 'ok' : 'warn'); es.lastElementChild.textContent = cur != null ? 'Đã nhận diện đủ vai, khuỷu tay và cổ tay' : (cam.msg || cam.why || f.reason);
    const m = stats();
    mount($('#et', st.el), html`<div><b>${cur == null ? '—' : fmt(cur, 0)}<small> °</small></b><span>Góc hiện tại</span></div><div><b>${fmt(m.elbowMax, 0)}<small> °</small></b><span>Góc lớn nhất</span></div><div><b>${fmt(m.elbowMin, 0)}<small> °</small></b><span>Góc nhỏ nhất</span></div><div><b>${fmt(m.elbowRange, 0)}<small> °</small></b><span>Biên độ thay đổi</span></div>`);
    $('#em', st.el).textContent = cam.on ? cam.msg : 'Camera chưa bật'; $('#em', st.el).hidden = cam.on && !cam.msg;
    draw(ov, f);
    if (rec) st.stat(html`<span><small>Đang ghi</small>${fmt(series.at(-1)?.[0] ?? 0, 0)} giây</span>`);
  };
  const draw = (cv, f) => {
    const d = devicePixelRatio, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const v = cam.video, a = v ? v.videoWidth / v.videoHeight : 4 / 3, P = (p) => ({ x: p.x / a * W, y: p.y * H }), pts = f.pts;
    if (!pts) return;
    const col = f.valid ? '#1d7f49' : '#c77700', seen = (p) => p && p.v >= 0.5 && p.inside;
    const [s, e, w] = [pts.shoulder, pts.elbow, pts.wrist].map((p) => seen(p) ? P(p) : null);
    g.lineWidth = 4; g.strokeStyle = col; g.lineCap = 'round';
    if (s && e) { g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(e.x, e.y); g.stroke(); }
    if (e && w) { g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(w.x, w.y); g.stroke(); }
    if (f.valid) {
      // Cung góc tại khuỷu tay, đi theo phía góc nhỏ hơn 180°.
      const a1 = Math.atan2(s.y - e.y, s.x - e.x), a2 = Math.atan2(w.y - e.y, w.x - e.x); let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      g.lineWidth = 3; g.strokeStyle = '#ffd54d'; g.beginPath(); g.arc(e.x, e.y, 34, a1, a1 + da, da < 0); g.stroke();
      const am = a1 + da / 2; g.font = '600 20px Bahnschrift, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#16324a'; g.strokeText(`${Math.round(f.angle)}°`, e.x + Math.cos(am) * 62, e.y + Math.sin(am) * 62); g.fillStyle = '#fff'; g.fillText(`${Math.round(f.angle)}°`, e.x + Math.cos(am) * 62, e.y + Math.sin(am) * 62);
    }
    for (const p of [s, e, w]) if (p) { g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
  };
  // Mỗi lần mô hình nhận diện xong một khung hình thì ghi một mẫu; đổi trạng thái camera chỉ vẽ lại.
  st.listen(cam, 'pose', () => { if (cam.on) paint(true); });
  st.listen(cam, 'change', () => { if (rec && !cam.on) return hold(cam.why || 'Camera đã tắt.'); paint(false); });
  st.onclose = () => { cam.stop(); onExit?.(saved); };
  /** Đang ghi mà bị ngắt: giữ phần đã ghi, mở lại camera nếu cần rồi ghi tiếp. */
  const hold = (why) => {
    if (!rec) { if (!st.panelEl) intro(why); return; }
    rec = false; stopAt = performance.now();
    st.paused(why, `Đã ghi được ${fmt(series.at(-1)?.[0] ?? 0, 0)} giây, phần này vẫn được giữ.`, {
      go: async () => { await cam.start(); if (!cam.on) return; cam.place(box); st.unpanel(); st.set(ST.RUNNING); t0 += performance.now() - stopAt; rec = true; ready(); }, again: () => intro() });
  };

  const intro = (msg) => {
    rec = false; st.set(ST.READY); st.stat(''); st.keys([]); st.say('');
    st.panel(html`<h2>Ước lượng góc khuỷu tay</h2>${msg && html`<div class="note warn">${msg}</div>`}
      <p>Webcam nhận diện ba điểm vai, khuỷu tay và cổ tay của ${arm === 'L' ? 'tay trái' : 'tay phải'}, rồi tính góc tại khuỷu tay từ hai đoạn vai – khuỷu và khuỷu – cổ tay.</p>
      <ul class="tight"><li>Đặt camera sao cho thấy trọn cánh tay từ vai đến cổ tay.</li><li>Ngồi nghiêng một chút để cánh tay không che thân người.</li><li>Đủ ánh sáng, tay áo không che khuỷu tay.</li></ul>
      <div class="note">Đây là góc khớp ước lượng từ ảnh webcam, khác với góc quét quỹ đạo của tay cầm và khác với góc đổi hướng trong bài ziczac. Không dùng thay cho thước đo góc khớp chuyên dụng.</div>
      <div class="row"><button class="btn p" data-b="go">${cam.on ? 'Tiếp tục' : 'Bật camera'}</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
      go: async () => {
        consent ??= await askCamera(); if (!consent) return;
        await cam.start(); if (!cam.on || st.closed) return; cam.place(box); st.unpanel(); series = []; ready();
      }, x: () => st.close() });
  };
  const ready = () => { st.say('Duỗi rồi gập khuỷu tay trong mức thoải mái', 'Nhấn Space để bắt đầu ghi, nhấn Space lần nữa để kết thúc.'); st.keys([['Space', rec ? 'kết thúc ghi' : 'bắt đầu ghi'], ['Esc', 'dừng']]); };
  const finish = () => {
    rec = false; st.set(ST.COMPLETED); st.stat(''); const m = stats(), ok = m.elbowMax != null;
    const body = { type: 'elbow', format: 'angle', duration: m.time ?? 0, complete: ok, level: null, score: null, unit: null, metrics: m, samples: series, posture: null, config: { arm } };
    const can = !!S.session && consent?.save;
    const save = async () => { if (saved) return; await db.addActivity(S.session.id, body); saved = true; S.session.done.elbow = (S.session.done.elbow || 0) + 1; S.session.last = { ...S.session.last, elbow: { m: { elbowMax: m.elbowMax, elbowMin: m.elbowMin, elbowRange: m.elbowRange }, unit: null } }; saveSession(); toast('Đã lưu số đo góc khuỷu tay.'); };
    st.panel(html`<h2>${ok ? 'Kết quả đo góc khuỷu tay' : 'Chưa có số đo'}</h2>
      ${ok ? metricTiles('elbow', m, null, null, ['elbowMax', 'elbowMin', 'elbowRange', 'validRatio']) : html`<div class="note warn">Trong lúc ghi không lần nào nhận diện đủ ba điểm vai, khuỷu tay và cổ tay nên không có số đo. Hãy chỉnh camera rồi ghi lại.</div>`}
      ${ok && !can && html`<p class="muted small">${!S.session ? 'Chưa có buổi tập đang mở nên kết quả không được lưu.' : 'Bạn đã chọn không lưu chỉ số nên kết quả không được lưu.'}</p>`}
      <div class="row">${ok && can && html`<button class="btn p" data-b="save">Lưu vào buổi tập</button>`}<button class="btn" data-b="again">Ghi lại</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
      save: async () => { await save(); st.close(); }, again: () => { series = []; st.set(ST.READY); st.unpanel(); cam.place(box); ready(); }, x: () => st.close() });
  };
  st.on({ ok: () => { if (!cam.on) return; if (!rec) { rec = true; t0 = performance.now(); series = []; st.set(ST.RUNNING); ready(); } else finish(); }, hold, esc: () => hold('Bạn vừa nhấn Esc.'), keep: () => 'Phần đang ghi sẽ không được lưu.' });
  intro();
}
