import { cam, cameras } from './posture.js';
import { armFrame, ArmLog } from './arm-math.js';
import { html, $, mount } from './ui.js';

const number = (v, u = '°') => (v == null ? '--' : v.toFixed(1).replace('.', ',') + u);
export const armControls = html`<div class="stack s">
<label class="c"><input type="checkbox" id="overhead">Đo góc tay từ trên xuống trong trò chơi</label>
<div id="armSetup" hidden>
<p>Đặt camera cố định phía trên, gần vuông góc với bàn. Chiếu đủ sáng, để thấy hai vai, khuỷu, cổ tay và bàn tay suốt đường đi. Tránh che tay. Nếu chỉ có một camera, chuyển từ chính diện lên trên sau khi kiểm tra tư thế.</p>
<label class="f">Camera nhìn xuống<select id="topDevice"><option value="">Camera mặc định</option></select></label>
<label class="c"><input type="checkbox" id="single">Chỉ thấy một vai. Tôi xác nhận bắp tay đang hướng về trước khi đặt mốc.</label>
<p>Đặt tay lên tay cầm ở giữa, giữ yên 3 giây. Góc mở trên ảnh 2D lấy tư thế này làm 0°. Khi đo tay, camera ngừng theo dõi đầu và vai.</p>
<div id="preview" class="vbox" style="max-width:360px"><canvas></canvas></div>
<p id="armNote" role="status"></p>
<label class="c"><input type="checkbox" id="armSave">Đồng ý lưu chỉ số tay cho bác sĩ. Không lưu hình ảnh.</label>
<button type="button" class="btn sm" id="rearm">Mở lại camera và đặt lại mốc</button>
</div></div>`;

function overlay(box, f, color) {
  if (!box) return;
  const cv = $('canvas', box),
    g = cv.getContext('2d'),
    v = cam.video;
  cv.width = box.clientWidth;
  cv.height = box.clientHeight;
  if (!v?.videoWidth || !f?.pts) return;
  const aspect = v.videoWidth / v.videoHeight,
    h = Math.min(cv.height, cv.width / aspect);
  g.translate((cv.width - aspect * h) / 2, (cv.height - h) / 2);
  const pts = Object.values(f.pts).map((p) => (p && p.inside && p.v >= 0.6 ? [p.x * h, p.y * h] : null));
  g.lineWidth = 3;
  g.fillStyle = g.strokeStyle = color;
  for (const p of pts)
    if (p) {
      g.beginPath();
      g.arc(...p, 5, 0, Math.PI * 2);
      g.fill();
    }
  if (!pts.every(Boolean)) return;
  const [s, e, w] = pts,
    a = (p) => Math.atan2(p[1] - e[1], p[0] - e[0]);
  g.beginPath();
  g.moveTo(...s);
  g.lineTo(...e);
  g.lineTo(...w);
  g.stroke();
  g.beginPath();
  g.arc(...e, 18, a(s), a(w), Math.sin(a(w) - a(s)) < 0);
  g.stroke();
  if (f.valid) {
    g.font = 'bold 15px Segoe UI';
    g.fillStyle = 'white';
    g.fillText(number(f.angle), Math.min(e[0] + 6, aspect * h - 55), Math.max(16, e[1] - 12));
  }
}

export function armCamera(st, side, active, time, disableFront, onReading) {
  let log,
    panel,
    box,
    reason = '',
    frame,
    stamp,
    lastT,
    version = 0,
    mode = 0,
    save = false;
  function paint() {
    const msg = cam.why || cam.msg || reason;
    const color = !frame?.valid && !frame?.pts ? '#8fa5b5' : msg ? '#c77700' : '#1d7f49';
    overlay(box, log?.ref && msg && frame ? { ...frame, valid: false } : frame, color);
    const note = panel?.isConnected ? $('#armNote', panel) : st.sideEl && $('#armNote', st.sideEl);
    if (note) {
      note.style.color = color === '#8fa5b5' ? '#4b6377' : color;
      note.textContent = msg || '✓ Đã đặt mốc · đang nhận diện';
    }
    const list = st.sideEl && $('#angles', st.sideEl);
    const v = log?.live;
    if (list)
      mount(
        list,
        html`<dt>Bắp tay</dt><dd>${number(v?.upper)}</dd><dt>Khuỷu tay</dt><dd>${number(v?.elbow)}</dd><dt>Mở lớn nhất</dt><dd>${number(log.upperMax)}</dd><dt>Tốc độ góc</dt><dd>${number(v?.rate, '°/s')}</dd><dt>Vai – cổ tay</dt><dd>${number(v?.reach, ' ×')}</dd>`,
      );
  }
  function sample() {
    if (!log || st.closed) return;
    const now = performance.now(),
      t = time();
    if (cam.on && stamp === cam.lastFrame && now - stamp < 450) return;
    stamp = cam.lastFrame;
    const v = cam.video;
    frame =
      cam.live && !cam.dark && v?.videoWidth && now - stamp < 450
        ? armFrame(cam.lm, side, v.videoWidth / v.videoHeight, $('#single', panel).checked)
        : null;
    reason = log.add(now / 1000, frame);
    if (cam.on && cam.dark) reason = 'Thiếu sáng. Hãy tăng ánh sáng.';
    if (active()) {
      log.record(lastT == null ? 0 : t - lastT);
      lastT = t;
      if (save) onReading(log.live);
    }
    paint();
  }
  st.listen(cam, 'pose', sample);
  function show() {
    cam.park();
    const el = st.side(true);
    mount(
      el,
      html`<h3>Góc tay 2D · ${side === 'L' ? 'trái' : 'phải'}</h3>
      ${mode !== 2 && html`<div class="vbox" id="armVideo" style="${mode ? 'width:55%' : ''}"><canvas></canvas></div>`}
      <b id="armNote"></b><dl id="angles"></dl><p class="small">Dương khi mở ra ngoài, âm khi khép vào. Khoảng cách tính theo chiều dài bắp tay lúc đặt mốc. Nhấn C để đổi cỡ hoặc ẩn hình.</p>`,
    );
    box = $('#armVideo', el);
    if (box) cam.place(box);
    paint();
  }
  function stop() {
    version++;
    if (!log) return;
    log = null;
    cam.stop();
    st.side(false);
    box = frame = null;
    lastT = stamp = null;
  }
  return {
    get enabled() {
      return !!log;
    },
    get recording() {
      return !!log && save && cam.on;
    },
    summary: (t) => log?.summary(t),
    get reference() {
      return log?.ref?.width ? 'Hai vai' : 'Một vai';
    },
    get consent() {
      return save;
    },
    bind(p) {
      panel = p;
      const top = $('#overhead', p),
        select = $('#topDevice', p);
      cameras(select);
      async function open() {
        stop();
        disableFront();
        const id = ++version;
        log = new ArmLog();
        mode = 0;
        reason = 'Đang mở camera…';
        box = $('#preview', p);
        paint();
        try {
          await cam.start(select.value);
          if (st.closed || id !== version) return;
          cameras(select);
          cam.place(box);
          sample();
        } catch (e) {
          if (id === version && !st.closed) {
            reason = e.message + ' Có thể bỏ chọn đo góc để chơi.';
            paint();
          }
        }
      }
      st.listen(top, 'change', () => {
        $('#armSetup', p).hidden = !top.checked;
        if (top.checked) open();
        else stop();
      });
      st.listen($('#rearm', p), 'click', open);
      st.listen(select, 'change', open);
      st.listen($('#single', p), 'change', open);
    },
    validate() {
      if (!log) return;
      if (!cam.on || !log.ref || !log.live || performance.now() - stamp > 450)
        throw Error('Chờ dấu tích xanh, căn lại camera hoặc bỏ chọn đo góc để chơi.');
      save = $('#armSave', panel).checked;
    },
    begin() {
      if (log) show();
    },
    cycle() {
      mode = (mode + 1) % 3;
      show();
    },
    gap() {
      log?.gap();
      lastT = null;
    },
    stop,
  };
}
