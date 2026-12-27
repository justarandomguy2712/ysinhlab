// Module 1 và 2: kiểm tra thiết bị, hiệu chuẩn thước đo, hiệu chỉnh trung tâm và giới hạn.
import { html, mount, $, $$, toast, Rail, Stage, SIM_KEYS, armName } from './ui.js';
import { motion } from './motion.js';
import { db } from './store.js';
import { stability, mean, sd } from './signal.js';
import { fmt } from './metrics.js';
import { S, saveSession } from './state.js';
import { ST } from './lifecycle.js';

const technical = () => S.user?.role === 'doctor';
const LOSE = () => 'Phần hiệu chỉnh đang làm dở sẽ không được lưu.';
const simKeys = () => motion.source === 'simulated' ? [SIM_KEYS] : [];
const signalText = () => {
  if (!motion.connected) return ['Chưa kết nối', 'warn'];
  if (!motion.lastSignal) return ['Đang chờ tín hiệu', 'warn'];
  const s = (performance.now() - motion.lastSignal) / 1000;
  return s < 1.5 ? ['Đang nhận tín hiệu', 'good'] : s < 6 ? ['Tay cầm đứng yên', 'blue'] : [`Không có tín hiệu ${Math.round(s)} giây. Nếu tay vẫn di chuyển, kiểm tra cáp USB`, 'bad'];
};

export async function loadScale() { motion.scale = await db.device(); }

/** Kiểm tra thiết bị: xác định trục, chiều trái – phải, rồi thử lên – xuống để biết tay cầm có đi được hai chiều không. */
export function testDevice(done) {
  const st = new Stage('Kiểm tra thiết bị'), before = { axis: motion.axis, sign: motion.sign, vsign: motion.vsign }; let ok = false, held = 0;
  // Bỏ dở thì trả lại trục và chiều đã lưu lần trước, để các bài khác không bị chạy ngược.
  st.onclose = () => { if (!ok) Object.assign(motion, before); done(); };
  mount(st.main, html`<div class="center"><span class="tag" id="sig"></span><canvas id="scope" style="position:static;width:min(1000px,90vw);height:300px"></canvas><div class="muted num" id="dx"></div></div>`);
  const cv = $('#scope', st.el), g = cv.getContext('2d'), hist = []; let phase = 0, ext = 0, base = [0, 0], dims = null;
  const restart = () => { st.set(ST.READY); st.say(''); st.progress(0); return st.panel(html`<h2>Kiểm tra tín hiệu chuột</h2><p>Trình duyệt sẽ giữ con trỏ để đọc chuyển động tương đối. Vị trí con trỏ trên màn hình không ảnh hưởng kết quả. Trong lúc kiểm tra, đừng chạm vào chuột khác hay bàn di chuột vì máy tính cộng dồn tín hiệu của mọi chuột.</p>
    <p>Có bốn bước: sang phải, sang trái, đẩy lên, kéo xuống. Nếu tay cầm chỉ trượt được trái – phải, ở bước đẩy lên hãy nhấn phím <kbd>N</kbd>.</p>
    <div class="row"><button class="btn p" data-b="go">Bắt đầu kiểm tra</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
    go: async () => { await motion.connect(); st.unpanel(); st.set(ST.CALIBRATING); phase = 1; ext = 0; dims = null; hist.length = 0; motion.axis = 'x'; motion.sign = 1; motion.vsign = -1; motion.setDeadZone(2); step(); }, x: () => st.close() }); };
  // Tiếp tục đúng bước đang dở. Mốc đo cũ không còn nên bước đó đo lại từ vị trí hiện tại của tay cầm.
  const resume = async () => { await motion.connect(); st.unpanel(); st.set(ST.CALIBRATING); phase = held; ext = 0; base = [0, 0]; hist.length = 0; step(); };
  const hold = (why) => { if (!phase) return; held = phase; phase = 0; st.paused(why, 'Các bước đã xong vẫn được giữ, bước đang dở làm lại từ đầu bước.', { go: resume, again: restart }); };
  const step = () => {
    st.progress((phase - 1) / 4);
    if (phase === 1) st.say('Di chuyển tay cầm sang PHẢI', 'Hệ thống nhận biết trục và chiều lắp của chuột.');
    if (phase === 2) st.say('Di chuyển tay cầm sang TRÁI');
    if (phase === 3) st.say('Đẩy tay cầm LÊN TRÊN, tức là ra xa người', 'Đẩy thẳng ra xa. Nếu Y đứng yên, kiểm tra cảm biến. Chỉ nhấn N khi tay cầm thực sự chỉ đi ngang.');
    if (phase === 4) st.say('Kéo tay cầm XUỐNG DƯỚI, về phía người');
    if (phase === 5) st.say(dims === 2 ? 'Thiết bị đi được hai chiều' : 'Thiết bị chỉ đi một chiều trái – phải', dims === 2 ? 'Dùng được cả bài trái – phải, đường tròn và ziczac. Nhấn Space để hoàn tất.' : 'Chỉ dùng được các bài trái – phải. Bài đường tròn và ziczac sẽ bị khóa. Nhấn Space để hoàn tất.');
    st.keys([...simKeys(), ...(phase === 3 || phase === 4 ? [['N', 'chỉ trượt trái – phải']] : []), ...(phase === 5 ? [['Space', 'hoàn tất']] : []), ['Esc', 'dừng']]);
  };
  const oneDim = () => { if (phase === 3 || phase === 4) { dims = 1; phase = 5; step(); } };
  st.on({ ok: () => { if (phase === 5) { ok = true; motion.tested = true; motion.dims = dims; motion.save();
      if (S.session && (dims !== 2 || before.axis !== motion.axis || before.sign !== motion.sign || before.vsign !== motion.vsign)) {
        S.session.cal2 = {}; saveSession();
      } st.set(ST.COMPLETED); st.close(); toast(dims === 2 ? 'Đã xác nhận thiết bị đi được hai chiều.' : 'Đã xác nhận thiết bị một chiều.'); } }, n: oneDim, hold, esc: () => hold('Bạn vừa nhấn Esc.'), lost: () => hold('Chuột đã được nhả hoặc mất kết nối.'), keep: () => 'Kết quả kiểm tra thiết bị lần trước vẫn được giữ.' });
  st.listen(motion, 'frame', (e) => {
    const [dx, dy] = motion.dxy;
    if (phase === 1 && (motion.source === 'simulated' ? dx : Math.max(Math.abs(dx), Math.abs(dy))) > 80) {
      motion.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'; motion.sign = Math.sign(motion.axis === 'x' ? dx : dy);
      motion.raw = Math.max(Math.abs(dx), Math.abs(dy)); ext = motion.raw; hist.length = 0; phase = 2; step();
    } else if (phase === 2) { ext = Math.max(ext, motion.raw); if (motion.raw < ext - 80) { phase = 3; base = [dx, dy]; hist.length = 0; step(); } }
    else if (phase === 3) {
      // Trục dọc là trục còn lại. Phải lớn hơn hẳn phần trôi ngang để không nhầm với tay đi chéo.
      const h = (motion.axis === 'x' ? dx - base[0] : dy - base[1]), o = (motion.axis === 'x' ? dy - base[1] : dx - base[0]);
      // Bỏ phần trượt ngang còn dư khi hướng dẫn vừa đổi sang bước đẩy lên.
      if (Math.abs(h) > 20 && Math.abs(h) >= Math.abs(o)) base = [dx, dy];
      else if (Math.abs(o) > 80 && Math.abs(o) > 1.5 * Math.abs(h)) {
        motion.vsign = Math.sign(o); base = [dx, dy]; ext = 0; phase = 4; step();
      }
    } else if (phase === 4) {
      const o = (motion.axis === 'x' ? dy - base[1] : dx - base[0]) * motion.vsign;
      // Đo chiều về từ điểm xa nhất, kể cả khi tay còn đẩy lên sau khi qua ngưỡng.
      ext = Math.max(ext, o);
      if (ext - o > 80) { dims = 2; phase = 5; step(); }
    }
    const [txt, cls] = signalText(), sig = $('#sig', st.el); sig.textContent = txt; sig.className = 'tag ' + cls;
    const horizontal = (motion.axis === 'x' ? dx : dy) * motion.sign;
    const vertical = (motion.axis === 'x' ? dy : dx) * motion.vsign;
    $('#dx', st.el).textContent = !technical() ? `Ngang X: ${horizontal ? 'có tín hiệu' : '—'} · Dọc Y: ${vertical ? 'có tín hiệu' : '—'}` : `Ngang X: ${fmt(horizontal, 0)} count · Dọc Y: ${fmt(vertical, 0)} count · ${motion.source === 'simulated' ? 'tín hiệu mô phỏng' : motion.rawInput ? 'chuyển động thô, không gia tốc' : 'có gia tốc con trỏ của hệ điều hành'}`;
    hist.push([e.detail.now, phase >= 3 ? vertical : horizontal]); while (hist[0][0] < e.detail.now - 6000) hist.shift();
    const d = devicePixelRatio, W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const m = Math.max(200, ...hist.map((p) => Math.abs(p[1]))) * 1.1;
    g.strokeStyle = '#d5dfe7'; g.strokeRect(.5, .5, W - 1, H - 1); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    g.fillStyle = '#4b6377'; g.font = '15px Segoe UI'; g.fillText(phase >= 3 ? 'Dọc Y ↑' : 'Phải ↑', 10, 22); g.fillText(phase >= 3 ? 'Dọc Y ↓' : 'Trái ↓', 10, H - 12); g.fillText('6 giây gần nhất', W - 120, H - 12);
    g.strokeStyle = '#1f6fc4'; g.lineWidth = 2.5; g.beginPath(); hist.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](W - (e.detail.now - p[0]) / 6000 * W, H / 2 - p[1] / m * H / 2)); g.stroke(); g.lineWidth = 1;
  });
  restart();
}

/** Hiệu chuẩn count/cm bằng thước thật: 6 lượt A↔B, kiểm tra độ lặp lại. axis: 'x' ngang hoặc 'y' dọc. */
export function rulerCalibration(D, name, done, axis = 'x') {
  const Y = axis === 'y', st = new Stage(Y ? 'Hiệu chuẩn thước đo · trục Y dọc' : 'Hiệu chuẩn thước đo · trục X ngang'), N = 6; st.onclose = done; let d = [], phase = 0; // phase: 1 đặt vào vạch xuất phát, 2 đang đo giữa hai vạch
  const dpr = devicePixelRatio, baseId = motion.scale?.id;
  const A = Y ? 'A, gần người' : 'A, bên trái', B = Y ? 'B, xa người' : 'B, bên phải';
  mount(st.main, html`<div class="center">${Y ? html`<div class="big num" id="v" style="min-height:110px">${!technical() && html`A ↔ B · ${fmt(D, 1)} cm`}</div>` : html`<div id="r" style="width:min(1000px,92vw)"></div>`}<table style="width:auto" id="t"></table></div>`);
  const rail = Y ? null : new Rail($('#r', st.el)); rail?.set({ span: D * 1.3 / 2, step: D / 10, zero: false, left: D / 2, right: D / 2, pos: -D / 2 });
  if (rail) $$('text', st.el).forEach((t) => { t.textContent = t.textContent === 'Trái' ? 'Vạch A' : 'Vạch B'; });
  // Trục X dùng đúng số đọc trái – phải như các bài một chiều; trục Y dùng số đọc dọc, lên là dương.
  const read = () => Y ? motion.ry : motion.raw;
  const table = () => mount($('#t', st.el), html`<tr>${Array.from({ length: N }, (_, i) => html`<th class="n" style="padding:6px 16px">Lượt ${i + 1}</th>`)}</tr><tr>${Array.from({ length: N }, (_, i) => html`<td class="n" style="padding:6px 16px">${d[i] ? (technical() ? fmt(d[i], 0) : '✓') : '—'}</td>`)}</tr>`);
  const step = () => {
    table(); st.progress(d.length / N);
    if (phase === 1) st.say(`Đặt tay cầm đúng vạch ${d.length % 2 ? B : A}, rồi nhấn Space`, `Hai vạch A và B cách nhau ${fmt(D)} cm theo thước thật.`);
    else { const toB = d.length % 2 === 0; st.say(`Đưa tay cầm đến đúng vạch ${toB ? 'B' : 'A'}, rồi nhấn Space`, `Lượt ${d.length + 1}/${N}. Thử lúc nhanh, lúc chậm để kiểm tra độ lặp lại.`); rail?.set({ pos: toB ? D / 2 : -D / 2 }); }
    st.keys([...simKeys(), ['Space', 'xác nhận tới vạch'], ['Esc', 'dừng']]);
  };
  const intro = (msg) => { phase = 0; st.set(ST.READY); st.say(''); st.keys([]); st.panel(html`<h2>Hiệu chuẩn trục ${Y ? 'Y theo phương dọc' : 'X theo phương ngang'}</h2>${msg && html`<div class="note warn">${msg}</div>`}
    <p>Đặt chuột trên mặt phẳng có thước. Dán hai vạch ${A} và ${B}, cách nhau đúng ${fmt(D)} cm đo bằng thước${Y ? ', theo phương dọc ra xa người' : ''}. Bạn sẽ đưa tay cầm qua lại giữa hai vạch ${N} lượt. Nhấn Space tại vạch A để lấy mốc, sau đó nhấn Space mỗi khi đến vạch đích. Hệ thống tự lưu khi độ biến thiên của 6 lượt không quá 5%.</p>
    <p class="muted small">Con số này cho biết độ lặp lại của phép đo. Muốn biết độ chính xác so với thước, dùng mục Đo thử và kiểm tra độ chính xác sau khi hiệu chuẩn.</p>
    <div class="row"><button class="btn p" data-b="go">Bắt đầu</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
    go: async () => { await motion.connect(); if (!motion.rawInput) { intro('Trình duyệt không hỗ trợ đọc chuyển động thô nên không thể hiệu chuẩn cm đáng tin cậy. Hãy dùng Chrome hoặc Edge bản mới trên Windows.'); return; } d = []; phase = 1; st.unpanel(); st.set(ST.CALIBRATING); step(); }, x: () => st.close() }); };
  const finish = async () => {
    phase = 0; st.progress(1); const m = mean(d), cv = sd(d) / m * 100, k = m / D, ok = cv <= 5;
    if (ok) {
      try {
        await db.saveDevice({ axis, name, sensorAxis: motion.axis, baseId, countsPerCm: k, cv, raw: true, dpr, distance: D, trials: d });
        await loadScale();
        st.set(ST.COMPLETED); st.close();
        toast(!Y && motion.two ? 'Đã lưu trục X. Hãy hiệu chuẩn tiếp trục Y.' : 'Đã lưu hiệu chuẩn thước đo.');
      } catch (e) { intro(e.message); }
      return;
    }
    st.panel(html`<h2>Chưa đạt độ lặp lại</h2>
      <div class="tiles"><div><b>${fmt(cv, 1)}<small> %</small></b><span>sai số lặp lại CV</span></div><div><b>${fmt(Math.max(...d.map((x) => Math.abs(x - m))) / k, 2)}<small> cm</small></b><span>lệch lớn nhất giữa các lượt</span></div></div>
      <p>Các lượt đo chưa đều. Hãy căn đúng vạch rồi đo lại.</p>
      <div class="row"><button class="btn" data-b="re">Làm lại</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
      re: () => intro(), x: () => st.close() });
  };
  // Mỗi lượt đều lấy mốc lại ở vạch xuất phát, nên các lượt đã xong vẫn dùng được sau khi tạm dừng.
  const resume = async () => { await motion.connect(); st.unpanel(); st.set(ST.CALIBRATING); phase = 1; step(); };
  const hold = (why) => { if (!phase) return; phase = 0; st.paused(why, `Đã xong ${d.length}/${N} lượt. Lượt đang dở sẽ đo lại từ vạch xuất phát.`, { go: resume, again: () => intro() }); };
  st.on({ ok: () => {
    if (phase && (!motion.rawInput || Math.abs(dpr - devicePixelRatio) > 0.01)) {
      motion.disconnect(); intro('Tín hiệu thô hoặc mức thu phóng đã thay đổi. Hãy đóng và mở lại phần hiệu chuẩn.'); return;
    }
    if (phase === 1) { motion.zero(); phase = 2; step(); return; }
    if (phase !== 2) return;
    const c = read() * (d.length % 2 ? -1 : 1);
    if (c < 50) { st.alert('Quãng di chuyển quá nhỏ hoặc sai chiều. Đưa tay cầm tới đúng vạch rồi nhấn Space.'); return; }
    st.alert(''); d.push(c); motion.zero(); if (d.length === N) { table(); return finish(); } else step();
  }, hold, esc: () => hold('Bạn vừa nhấn Esc.'), lost: () => hold('Chuột đã được nhả hoặc mất kết nối.'), keep: LOSE });
  if (Y && technical()) st.listen(motion, 'frame', () => { if (phase === 2) $('#v', st.el).textContent = `${fmt(Math.abs(read()), 0)} count`; });
  table(); intro();
}

/** Đo thử khoảng cách và kiểm tra độ chính xác so với thước thật.
 *  Hiển thị khoảng cách ngang, dọc, tổng quãng đường, tốc độ hiện tại, trung bình, lớn nhất và thời gian. */
export function measureDistance(done) {
  if (!motion.ready) return toast('Hãy hiệu chuẩn thước trước khi đo.');
  const st = new Stage('Đo thử khoảng cách'); st.onclose = done;
  const two = motion.two, s2 = motion.scale2Status(), kx = motion.scaleStatus().k;
  // Thiết bị một chiều: bỏ trục dọc. Thiết bị hai chiều: chỉ dùng cm khi cả hai trục đã hiệu chuẩn.
  const KX = kx, KY = two ? s2.ky : Infinity, u = 'cm', dd = 1;
  mount(st.main, html`<div class="center"><div class="tiles" id="live" style="width:min(1000px,94vw)"></div></div>`);
  let phase = '', t0 = 0, last = 0, speed = 0, peak = 0, p0 = 0, prevS = 0, cfg = { D: null, axis: 'x' }, res = null;
  const val = () => { const p = motion.vec(), t = (performance.now() - t0) / 1000, S = motion.evPath - p0; return { x: p.x, y: two ? p.y : 0, S, t, v: speed, avg: t > 0 ? S / t : 0, peak }; };
  const tiles = (r) => html`<div><b>${fmt(r.x, dd)}<small> ${u}</small></b><span>Khoảng cách ngang</span></div>${two && html`<div><b>${fmt(r.y, dd)}<small> ${u}</small></b><span>Khoảng cách dọc</span></div>`}<div><b>${fmt(r.S, dd)}<small> ${u}</small></b><span>Tổng quãng đường</span></div><div><b>${fmt(r.v, dd)}<small> ${u}/s</small></b><span>Tốc độ hiện tại</span></div><div><b>${fmt(r.avg, dd)}<small> ${u}/s</small></b><span>Tốc độ trung bình</span></div><div><b>${fmt(r.peak, dd)}<small> ${u}/s</small></b><span>Tốc độ lớn nhất</span></div><div><b>${fmt(r.t, 1)}<small> giây</small></b><span>Thời gian thực hiện</span></div>`;
  const intro = (msg) => {
    phase = ''; st.set(ST.READY); st.say(''); st.keys([]);
    const p = st.panel(html`<h2>Đo thử khoảng cách</h2>${msg && html`<div class="note warn">${msg}</div>`}
      <p>Đặt tay cầm tại vạch xuất phát rồi nhấn Space để lấy mốc. Di chuyển đến vạch đích rồi nhấn Space lần nữa. Muốn kiểm tra độ chính xác, nhập khoảng cách thật đo bằng thước, nên khác khoảng cách đã dùng lúc hiệu chuẩn.</p>
      <div class="formgrid"><label class="f">Khoảng cách thật trên thước, cm<input id="dd" type="number" min="1" max="60" step="0.1" placeholder="Không bắt buộc" value="${cfg.D ?? ''}"></label>
        <label class="f">Hướng di chuyển<select id="ax"><option value="x">Ngang, theo trục X</option>${two && html`<option value="y" ${cfg.axis === 'y' && 'selected'}>Dọc, theo trục Y</option><option value="xy" ${cfg.axis === 'xy' && 'selected'}>Đường thẳng xiên</option>`}</select></label></div>
      <div class="row"><button class="btn p" data-b="go">Bắt đầu</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
      go: async () => {
        const D = Number($('#dd', p).value); cfg = { D: D > 0 ? D : null, axis: $('#ax', p).value }; await ready();
      }, x: () => st.close() });
  };
  const ready = async () => {
        motion.setDeadZone(2); motion.setScale2(KX, KY); await motion.connect(); motion.requireScale(KX, two ? KY : null); st.unpanel(); st.set(ST.CALIBRATING); phase = 'ready';
        st.say('Đặt tay cầm đúng vạch xuất phát, rồi nhấn Space'); st.keys([...simKeys(), ['Space', 'lấy mốc'], ['Esc', 'dừng']]); mount($('#live', st.el), tiles({ x: 0, y: 0, S: 0, t: 0, v: 0, avg: 0, peak: 0 }));
  };
  const hold = (why) => { if (!phase) return; phase = ''; st.paused(why, 'Lượt đo đang dở sẽ đo lại từ vạch xuất phát.', { go: ready, again: () => intro() }); };
  const result = () => {
    phase = ''; st.set(ST.COMPLETED); const r = res, m = cfg.axis === 'x' ? Math.abs(r.x) : cfg.axis === 'y' ? Math.abs(r.y) : Math.hypot(r.x, r.y), D = cfg.D;
    const err = D ? Math.abs(m - D) : null, rel = D ? err / D * 100 : null;
    st.panel(html`<h2>Kết quả đo</h2><div class="tiles">${tiles(r)}</div>
      ${D ? html`<h3>Độ chính xác so với thước</h3><div class="tiles"><div><b>${fmt(D, 1)}<small> cm</small></b><span>Khoảng cách thật</span></div><div><b>${fmt(m, 2)}<small> cm</small></b><span>Website ghi nhận</span></div><div><b>${fmt(err, 2)}<small> cm</small></b><span>Sai số tuyệt đối</span></div><div><b>${fmt(rel, 1)}<small> %</small></b><span>Sai số tương đối</span></div></div>
        <p class="muted small">Sai số tuyệt đối bằng trị tuyệt đối của hiệu giữa khoảng cách website ghi nhận và khoảng cách thật. Sai số tương đối bằng sai số tuyệt đối chia khoảng cách thật, nhân 100%. Đây là độ chính xác, khác với sai số lặp lại CV lúc hiệu chuẩn.</p>` : html`<p class="muted small">Không nhập khoảng cách thật nên không tính sai số.</p>`}
      ${D && motion.source === 'simulated' && html`<p class="muted small">Tay cầm mô phỏng dùng thước quy ước nên kết quả này không được lưu.</p>`}<div class="row">${D && motion.source !== 'simulated' && html`<button class="btn p" data-b="save">Lưu kết quả kiểm tra</button>`}<button class="btn" data-b="re">Đo lại</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
      save: async () => { motion.requireScale(KX, two ? KY : null); await db.verifyDevice({ axis: cfg.axis, actual: D, measured: Math.round(m * 1000) / 1000, abs: Math.round(err * 1000) / 1000, rel: Math.round(rel * 100) / 100 }); await loadScale(); toast('Đã lưu kết quả kiểm tra độ chính xác.'); st.close(); }, re: () => intro(), x: () => st.close() });
  };
  st.on({ ok: () => {
    if (phase === 'ready') { motion.zero(); p0 = motion.evPath; t0 = last = performance.now(); speed = peak = prevS = 0; phase = 'run'; st.set(ST.RUNNING); st.say('Di chuyển đến vạch đích, rồi nhấn Space'); st.keys([...simKeys(), ['Space', 'kết thúc đo'], ['Esc', 'dừng']]); }
    else if (phase === 'run') { if (!motion.ready) return hold('Điều kiện đo đã thay đổi. Hãy kiểm tra lại thước đo.'); res = val(); result(); }
  }, hold, esc: () => hold('Bạn vừa nhấn Esc.'), lost: () => hold('Chuột đã được nhả hoặc mất kết nối.'), keep: () => 'Lượt đo đang dở sẽ không được lưu.' });
  st.listen(motion, 'frame', (e) => {
    if (phase !== 'run') return;
    const now = e.detail.now, dt = Math.max(1e-3, (now - last) / 1000); last = now;
    const S = motion.evPath - p0; speed += ((S - prevS) / dt - speed) * Math.min(1, dt / 0.25); prevS = S; peak = Math.max(peak, speed);
    mount($('#live', st.el), tiles(val()));
  });
  intro();
}

const GRADE = { good: ['Ổn định tốt', 'good'], fair: ['Chấp nhận được', 'warn'], fail: ['Không đạt', 'bad'] };
export const calibSummary = (c) => {
  if (c.unit !== 'cm') return html`<p>Thiếu hiệu chuẩn thước đo.</p>`;
  const d = 1, u = 'cm', [gt, gc] = GRADE[c.grade] || GRADE.fail;
  return html`<div class="tiles"><div><b>${fmt(c.left, d)}<small> ${u}</small></b><span>Giới hạn trái</span></div><div><b>${fmt(c.right, d)}<small> ${u}</small></b><span>Giới hạn phải</span></div><div><b>${fmt(c.range, d)}<small> ${u}</small></b><span>Tổng phạm vi</span></div></div>
    <table><tr><td>Trung tâm</td><td>0 ${u}</td></tr><tr><td>Độ ổn định khi đứng yên</td><td><span class="tag ${gc}">${gt}</span></td></tr><tr><td>Vùng chết (Dead Zone)</td><td>±${fmt(c.deadZone, d + 1)} ${u}</td></tr><tr><td>Sai lệch khi trở về giữa</td><td>${fmt(c.closingError, d + 1)} ${u} (${fmt(100 * c.closingError / c.range, 1)}% phạm vi)</td></tr></table>`;
};

/** Hiệu chỉnh bắt buộc trước buổi tập. */
export function calibrate(arm, onDone) {
  const st = new Stage(`Hiệu chỉnh · ${armName(arm)}`);
  mount(st.main, html`<div class="center"><div id="r" style="width:min(1080px,94vw)"></div><div class="big num" id="v" style="min-height:110px"></div></div>`);
  const rail = new Rail($('#r', st.el)), V = $('#v', st.el); let phase = '', k = null, left = 0, right = 0, buf = [], t0 = 0, res, dz = 2, after = 'left', held = ''; // after: bước làm tiếp sau khi đặt tâm xong
  const show = c => fmt(c / k, 1);
  const PH = {
    center: ['Đưa tay cầm về chính giữa, rồi nhấn Space', 'Đặt tay lên tay cầm, ngồi thẳng, thả lỏng vai.', 0],
    still: ['Giữ yên tay trong 3 giây', 'Hệ thống đang đo độ rung và độ trôi của tín hiệu.', 1],
    left: ['Di chuyển sang TRÁI đến mức còn thoải mái, rồi nhấn Space', 'Dừng lại ngay nếu thấy đau.', 2],
    right: ['Di chuyển sang PHẢI đến mức còn thoải mái, rồi nhấn Space', 'Dừng lại ngay nếu thấy đau.', 3],
    back: ['Đưa tay cầm trở về chính giữa, rồi nhấn Space', 'Bước này kiểm tra sai lệch của tín hiệu.', 4],
  };
  const go = (p) => {
    phase = p; const [a, b, i] = PH[p]; st.say(a, b); st.progress(i / 5); st.alert('');
    st.stat(html`<span><small>${i < 2 ? 'Bước 3 · Tâm chuột' : 'Bước 4 · Phạm vi trái – phải'}</small>${i + 1}/5</span>`); st.keys([...simKeys(), ...(p === 'still' ? [] : [['Space', 'xác nhận']]), ['Esc', 'dừng ngay']]);
    if (p === 'center') { rail.set({ pos: 0, left: null, right: null, span: 10, step: 1 }); V.textContent = ''; }
    if (p === 'still') { buf = []; t0 = performance.now(); }
  };
  const intro = (msg) => { phase = ''; after = 'left'; left = right = 0; st.set(ST.READY); st.say(''); st.keys([]); st.stat(''); st.progress(0); V.textContent = ''; st.panel(html`<h2>Hiệu chỉnh trước buổi tập</h2>${msg && html`<div class="note warn">${msg}</div>`}
    <p>Có năm bước ngắn. <b>Tâm chuột:</b> đưa tay cầm về giữa thanh trượt, giữ yên 3 giây để đo độ ổn định, rồi con trỏ ảo được đặt về chính giữa và quy ước là 0. <b>Phạm vi:</b> sang trái, sang phải đến mức thoải mái, rồi trở về giữa. Chỉ di chuyển trong phạm vi thoải mái.</p>
    ${motion.source === 'simulated' && html`<div class="note warn">Đang dùng tay cầm mô phỏng. Buổi tập sẽ được gắn nhãn “Mô phỏng”.</div>`}
    <div class="row"><button class="btn p xl" data-b="go">Bắt đầu hiệu chỉnh</button><button class="btn plain" data-b="x">Đóng</button></div>`, {
    go: begin, x: () => st.close() }); };
  const begin = async () => { motion.setDeadZone(2); await motion.connect(); k = motion.scaleStatus().k; motion.requireScale(k); st.unpanel(); st.set(ST.CALIBRATING); go('center'); };
  // Tạm dừng: bên đã đo xong được giữ. Mốc giữa không còn hiệu lực nên khi tiếp tục phải đặt tâm lại rồi mới đo bước còn dở.
  // Dừng ở bước trở về giữa thì đo lại bên phải, vì bước đó so với mốc giữa của chính lượt đo này.
  const hold = (why) => {
    if (!phase) return; held = phase; phase = ''; after = held === 'right' || held === 'back' ? 'right' : held === 'left' ? 'left' : after;
    st.paused(why, after === 'right' ? 'Phạm vi bên trái đã đo vẫn được giữ. Khi tiếp tục, bạn đặt lại tâm rồi đo bên phải.' : 'Khi tiếp tục, bạn đặt lại tâm rồi đo tiếp.', { go: begin, again: () => intro() });
  };
  const unstable = () => { phase = ''; st.panel(html`<h2>Tín hiệu chưa ổn định</h2><p>${res.continuous || Math.abs(res.drift) > res.limit / 2 ? 'Chuột vẫn phát sinh chuyển động dù tay cầm đứng yên.' : 'Tay cầm bị xê dịch trong lúc đo.'} Dao động đo được là ${show(res.p2p)} cm, mức cho phép là ${show(res.limit)} cm.</p>
    <p class="muted">Kiểm tra đế có bị rung, mắt đọc chuột có sạch và bề mặt trượt có bóng quá không. Dữ liệu rung không được tính là chuyển động của bệnh nhân.</p><div class="row"><button class="btn p" data-b="go">Đo lại độ ổn định</button><button class="btn plain" data-b="x">Đóng</button></div>`, { go: begin, x: () => { st.set(ST.CANCELLED); st.close(); } }); st.set(ST.PAUSED); };
  const review = () => {
    phase = ''; const range = left + right, close = Math.abs(motion.pos), e = close / range, round = (c) => Math.round(c / k * 1000) / 1000;
    const cal = { unit: 'cm', k, left: round(left), right: round(right), range: round(range), deadZone: round(dz), deadZoneCounts: dz, p2p: round(res.p2p), drift: round(res.drift), grade: res.grade, closingError: round(close), countsLeft: left, countsRight: right };
    const bad = e > 0.15; st.progress(1);
    st.panel(html`<h2>Kết quả hiệu chỉnh</h2>${calibSummary(cal)}
      ${bad ? html`<div class="note bad">Tay cầm lệch quá 15% phạm vi khi trở về giữa. Chuột có thể bị trượt hoặc mất tín hiệu. Cần hiệu chỉnh lại.</div>` : e > 0.05 && html`<div class="note warn">Sai lệch khi trở về giữa trên 5%. Nên hiệu chỉnh lại để kết quả chính xác hơn.</div>`}
      <div class="row">${!bad && html`<button class="btn p" data-b="ok">Xác nhận và tiếp tục</button>`}<button class="btn ${bad && 'p'}" data-b="re">Hiệu chỉnh lại</button><button class="btn plain" data-b="x">Đóng, không lưu</button></div>`, {
      re: () => intro(), x: () => { st.set(ST.CANCELLED); st.close(); }, ok: async () => { await store(arm, cal); st.set(ST.COMPLETED); st.close(); onDone(); } });
  };
  const need = () => Math.max(6 * dz, k);
  st.on({ ok: () => {
    if (phase === 'center') { motion.zero(); go('still'); }
    else if (phase === 'left' || phase === 'right') {
      if ((phase === 'left' ? left : right) < need()) { st.alert(`Cần di chuyển ít nhất ${show(need())} cm để phân biệt với nhiễu.`); return; }
      if (phase === 'left') { rail.set({ left }); go('right'); } else { rail.set({ right }); go('back'); }
    } else if (phase === 'back') review();
  }, hold, esc: () => hold('Bạn vừa nhấn Esc.'), lost: () => hold('Chuột đã được nhả hoặc mất kết nối.'), keep: LOSE });
  st.listen(motion, 'frame', (e) => {
    if (phase === 'still') {
      const s = (e.detail.now - t0) / 1000; V.textContent = Math.max(1, Math.ceil(3 - s)); st.progress((1 + s / 3) / 5);
      if (s > 0.2) buf.push([s, motion.raw]);
      if (s >= 3) {
        const limit = 0.3 * k; res = { ...stability(buf, limit), limit };
        if (!res.ok) return unstable();
        // Tay vẫn đang giữ yên ở mốc giữa: chốt mốc 0 và áp vùng chết vừa đo.
        dz = res.deadZone; motion.setDeadZone(dz); motion.zero(); right = 0; if (after === 'left') left = 0; rail.set({ span: Math.max(8 * k, left * 1.15), step: k, left: left || null, right: null }); go(after);
      }
    } else if (phase === 'left' || phase === 'right' || phase === 'back') {
      const p = motion.pos;
      if (phase === 'left') left = Math.max(left, -p); if (phase === 'right') right = Math.max(right, p);
      if (phase !== 'back' && (phase === 'left' ? left : right) >= need()) st.alert('');
      const span = Math.max(rail.s.span, Math.abs(p) * 1.15);
      rail.set({ pos: p, ...(span !== rail.s.span && { span, step: k }) }); V.textContent = `${show(Math.abs(p))} cm`;
      if (motion.lastSignal && e.detail.now - motion.lastSignal > 10000) st.alert('Không nhận tín hiệu từ tay cầm. Kiểm tra cáp USB nếu tay vẫn đang di chuyển.');
    }
  });
  intro();
}

async function store(arm, cal) {
  motion.requireScale(cal.k);
  const source = motion.source, cur = S.session;
  // Buổi tập đã bị đóng ở nơi khác, ví dụ ở một thẻ khác, thì mở buổi mới thay vì báo lỗi mãi.
  if (cur && cur.arm === arm && cur.source === source && cur.cal.unit === cal.unit && cur.cal.k === cal.k && db.isOpen(cur.id)) { await db.addCalibration(cur.id, cal); cur.cal = cal; }
  else {
    if (cur) await db.endSession(cur.id).catch(() => {});
    const s2 = motion.scale2Status();
    const device = source === 'simulated' ? { name: 'Tay cầm mô phỏng', rawInput: true, countsPerCm: cal.k, ky: s2.ky, dims: 2 } : { name: motion.scale?.name || 'Chuột USB', rawInput: motion.rawInput, countsPerCm: cal.k, cv: cal.k ? motion.scale.cv : null, ky: s2.ky, cvY: s2.ky ? motion.scale.cvY : null, dpr: devicePixelRatio, axis: motion.axis, sign: motion.sign, vsign: motion.vsign, dims: motion.dims ?? 1 };
    const s = await db.startSession({ arm, source, device, calibration: cal, posture: S.posture });
    S.session = { ...s, arm, source, cal, done: {} };
  }
  saveSession();
}
