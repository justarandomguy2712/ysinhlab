// Hiệu chỉnh hai chiều trước bài đường tròn và ziczac:
// đặt tâm (0, 0) → giữ yên 3 giây kiểm tra rung và nhiễu → phạm vi trái, phải, lên, xuống
// → thử vẽ vòng tròn theo hai chiều hoặc thử đi một đường ziczac ngắn → đề xuất kích thước bài, người hướng dẫn xác nhận.
import { html, mount, $, Stage, SIM_KEYS, toast } from './ui.js';
import { motion } from './motion.js';
import { db } from './store.js';
import { stability2, mean } from './signal.js';
import { fmt } from './metrics.js';
import { S, saveSession } from './state.js';
import { Sweep, zigzagPoints, dist, segDist, circleView } from './geometry.js';
import { view2, cursor, rangeBox, drawRing, trailPath } from './activities2d.js';
import { ST } from './lifecycle.js';

const NAME = { circle: 'đường tròn', zigzag: 'ziczac' };
const DIRS = { L: ['TRÁI', (p) => -p.x], R: ['PHẢI', (p) => p.x], U: ['LÊN TRÊN, ra xa người', (p) => p.y], D: ['XUỐNG DƯỚI, về phía người', (p) => -p.y] };
const GRADE = { good: 'Ổn định tốt', fair: 'Chấp nhận được', fail: 'Không đạt' };

/** Đơn vị và hệ số cho bài hai chiều. Thiếu hiệu chuẩn một trục thì cả hai trục dùng count, không quy đổi giả. */
export function scale2() { const s = motion.scale2Status(), cm = !!(s.kx && s.ky); return { ...s, cm, unit: cm ? 'cm' : 'count', kx: cm ? s.kx : 1, ky: cm ? s.ky : 1 }; }

export function calibrate2D(kind, onDone) {
  const st = new Stage(`Hiệu chỉnh ${NAME[kind]}`, { wide: kind === 'circle' }), canvas = document.createElement('canvas'); st.main.append(canvas); const g = canvas.getContext('2d');
  const sc = scale2(), u = sc.unit, d = sc.cm ? 1 : 0, show = (v) => `${fmt(v, d)} ${u}`, keys = () => motion.source === 'simulated' ? [SIM_KEYS] : [];
  let phase = '', buf = [], t0 = 0, res = null, dz = 2, ext = { L: 0, R: 0, U: 0, D: 0 }, order = ['L', 'R', 'U', 'D'], oi = 0, tickUntil = 0;
  let test = {}, sw = null, rs = [], trail = [], pts = null, next = 0, zt0 = 0, zdev = [], guideR = 0;
  let after = 'reach'; // bước làm tiếp sau khi đặt tâm xong
  const need = () => Math.max(6 * dz / Math.min(sc.kx, sc.ky), sc.cm ? 2 : 60);

  const say = () => {
    st.alert(''); st.keys([...keys(), ...(phase === 'still' ? [] : [['Space', phase === 'cw' || phase === 'ccw' || phase === 'zz' ? 'kết thúc thử' : 'xác nhận']]), ['Esc', 'dừng']]);
    const P = { center: 0, still: 1, reach: 2, cw: 3, ccw: 4, zz: 3 }[phase] ?? 0, T = kind === 'circle' ? 5 : 4; st.progress(P / T);
    if (phase === 'center') st.say('Đặt tay cầm ở vị trí trung tâm tự nhiên, rồi nhấn Space', 'Điểm giữa màn hình là tâm. Ngồi thẳng, thả lỏng vai.');
    if (phase === 'still') st.say('Giữ yên tay cầm trong 3 giây', 'Hệ thống đang đo độ rung và nhiễu trên cả hai trục.');
    if (phase === 'reach') st.say(`Đưa tay cầm ${DIRS[order[oi]][0]} hết mức còn thoải mái, rồi nhấn Space`, 'Dừng lại ngay nếu thấy đau.');
    if (phase === 'cw' || phase === 'ccw') st.say(`Vẽ một vòng tròn ${phase === 'cw' ? 'THEO CHIỀU KIM ĐỒNG HỒ' : 'NGƯỢC CHIỀU KIM ĐỒNG HỒ'} dọc vòng hướng dẫn`, 'Đủ một vòng sẽ tự chuyển bước. Không làm được trọn vòng thì nhấn Space để ghi lại phần đã làm.');
    if (phase === 'zz') st.say(next === 0 ? 'Đưa con trỏ tới điểm Bắt đầu' : `Đi tới điểm số ${next}`, 'Đi lần lượt qua các điểm. Không làm hết được thì nhấn Space để ghi lại phần đã làm.');
  };
  const reset = () => { ext = { L: 0, R: 0, U: 0, D: 0 }; oi = 0; test = {}; after = 'reach'; trail = []; };
  const begin = async () => { motion.setDeadZone(2); motion.setScale2(sc.kx, sc.ky); await motion.connect(); st.unpanel(); st.set(ST.CALIBRATING); phase = 'center'; say(); };
  // Tạm dừng: các hướng và lượt thử đã xong được giữ. Khi tiếp tục phải đặt tâm lại, rồi làm lại đúng bước còn dở.
  const hold = (why) => {
    if (!phase) return; if (phase !== 'center' && phase !== 'still') after = phase; phase = '';
    st.paused(why, 'Những phần đã đo xong vẫn được giữ. Khi tiếp tục, bạn đặt lại tâm rồi làm tiếp bước còn dở.', { go: begin, again: () => intro() });
  };
  const intro = (msg) => {
    phase = ''; reset(); st.set(ST.READY); st.say(''); st.keys([]); st.progress(0);
    const lim = !motion.two;
    st.panel(html`<h2>Hiệu chỉnh trước bài ${NAME[kind]}</h2>${msg && html`<div class="note warn">${msg}</div>`}
      ${lim ? html`<div class="note bad">Thiết bị hiện tại chỉ được xác nhận là trượt một chiều trái – phải. Bài ${NAME[kind]} cần chuyển động hai chiều nên không thể thực hiện. Vào trang Thiết bị, bấm Kiểm tra thiết bị và làm đủ bước đẩy lên, kéo xuống nếu tay cầm đi được hai chiều.</div>` : html`
      <p>Gồm các bước: đặt tay cầm ở tâm, giữ yên 3 giây để kiểm tra rung, đưa tay sang trái, phải, lên, xuống trong mức thoải mái, rồi ${kind === 'circle' ? 'thử vẽ vòng tròn theo chiều kim đồng hồ và ngược chiều' : 'thử đi một đường ziczac ngắn'}. Hệ thống sẽ đề xuất kích thước bài phù hợp để người hướng dẫn xác nhận.</p>
      ${!sc.cm && html`<div class="note warn">${sc.reason} Kết quả sẽ tính bằng count, không hiển thị cm.</div>`}
      ${motion.source === 'simulated' && html`<div class="note warn">Đang dùng tay cầm mô phỏng. Dùng các phím mũi tên để di chuyển.</div>`}`}
      <div class="row">${!lim && html`<button class="btn p xl" data-b="go">Bắt đầu hiệu chỉnh</button>`}<button class="btn plain" data-b="x">Đóng</button></div>`, {
      go: begin, x: () => st.close() });
  };
  const unstable = () => { phase = ''; st.panel(html`<h2>Tín hiệu chưa ổn định</h2><p>${res.continuous ? 'Chuột vẫn phát sinh chuyển động dù tay cầm đứng yên.' : 'Tay cầm bị xê dịch trong lúc đo.'} ${sc.cm ? 'Hãy giữ tay cầm yên trong vùng lọc rung.' : `Dao động lớn nhất trên hai trục là ${fmt(res.p2p, 0)} count, mức cho phép là ${fmt(res.limit, 0)} count.`}</p>
    <p class="muted">Kiểm tra đế có bị rung, mắt đọc chuột có sạch và bề mặt trượt có bóng quá không. Rung tại chỗ không được tính là chuyển động của bệnh nhân.</p><div class="row"><button class="btn p" data-b="go">Đo lại độ ổn định</button><button class="btn plain" data-b="x">Đóng</button></div>`, { go: begin, x: () => { st.set(ST.CANCELLED); st.close(); } }); st.set(ST.PAUSED); };

  const startTest = () => {
    const m = Math.min(ext.L, ext.R, ext.U, ext.D);
    if (kind === 'circle') { guideR = 0.7 * m; phase = after === 'ccw' ? 'ccw' : 'cw'; sw = new Sweep(0, 0, 0.5 * guideR); rs = []; trail = []; }
    else { pts = zigzagPoints({ width: 1.2 * Math.min(ext.L, ext.R), height: 1.2 * Math.min(ext.U, ext.D), peaks: 3, dir: 1 }); next = 0; zdev = []; trail = []; phase = 'zz'; }
    say();
  };
  const endCircle = () => {
    const dir = phase === 'cw' ? -1 : 1, swept = Math.max(0, sw.total * dir);
    test[phase] = { sweep: Math.round(swept), meanRadius: rs.length ? mean(rs) : null, done: swept >= 360 };
    if (phase === 'cw') { phase = 'ccw'; sw = new Sweep(0, 0, 0.5 * guideR); rs = []; trail = []; say(); } else review();
  };
  const endZigzag = () => { test.zz = { reached: Math.max(0, next - 1), total: pts.length - 1, time: next > 0 ? (performance.now() - zt0) / 1000 : null, deviation: zdev.length ? mean(zdev) : null, done: next === pts.length }; review(); };

  const review = () => {
    phase = ''; st.progress(1);
    const m = Math.min(ext.L, ext.R, ext.U, ext.D), r1 = (v) => Math.round(v * 100) / 100;
    let body, sugg;
    if (kind === 'circle') {
      const a = test.cw, b = test.ccw, got = [a, b].filter((x) => x?.done && x.meanRadius).map((x) => x.meanRadius);
      // Đề xuất: nhỏ hơn bán kính bệnh nhân vẽ được và không vượt phạm vi đã xác nhận.
      sugg = { radius: r1(Math.min(m, got.length ? 0.9 * Math.min(...got) : 0.6 * m)), max: r1(m), dir: a?.done || !b?.done ? -1 : 1, laps: 2 };
      body = html`<table><tr><th>Lượt thử</th><th class="n">Góc quét</th><th class="n">Bán kính trung bình</th><th>Kết quả</th></tr>${[['Theo chiều kim đồng hồ', a], ['Ngược chiều kim đồng hồ', b]].map(([l, x]) => html`<tr><td>${l}</td><td class="n">${x ? x.sweep + '°' : '—'}</td><td class="n">${x?.meanRadius != null ? show(x.meanRadius) : '—'}</td><td>${x?.done ? html`<span class="tag good">Đủ một vòng</span>` : html`<span class="tag warn">Chưa trọn vòng</span>`}</td></tr>`)}</table>
        <div class="formgrid"><label class="f">Bán kính, ${u}<input id="cr" type="number" min="${sc.cm ? 1 : 20}" max="${sugg.max}" step="${sc.cm ? 0.1 : 1}" value="${sugg.radius}"></label>
          <label class="f">Chiều quay<select id="cd"><option value="-1" ${sugg.dir < 0 && 'selected'}>Theo chiều kim đồng hồ</option><option value="1" ${sugg.dir > 0 && 'selected'}>Ngược chiều kim đồng hồ</option></select></label>
          <label class="f">Số vòng của bài đánh giá<input id="cl" type="number" min="1" max="5" step="1" value="${sugg.laps}"></label></div>
        <p class="muted small">Đề xuất ${show(sugg.radius)}, tối đa ${show(sugg.max)} theo phạm vi đã xác nhận. Chu vi đường tròn mẫu là 2 × π × R.</p>`;
    } else {
      const z = test.zz, k = z?.done ? 0.85 : 0.6;
      sugg = { width: r1(k * 2 * Math.min(ext.L, ext.R)), height: r1(k * 2 * Math.min(ext.U, ext.D)), maxW: r1(2 * Math.min(ext.L, ext.R)), maxH: r1(2 * Math.min(ext.U, ext.D)), peaks: z?.done ? 4 : 3, dir: 1 };
      body = html`<table><tr><td>Điểm đi qua đúng thứ tự</td><td class="n">${z ? `${z.reached}/${z.total}` : '—'}</td></tr><tr><td>Thời gian</td><td class="n">${z?.time != null ? fmt(z.time, 1) + ' giây' : '—'}</td></tr><tr><td>Sai lệch quỹ đạo trung bình</td><td class="n">${z?.deviation != null ? show(z.deviation) : '—'}</td></tr><tr><td>Đi chéo và đổi hướng</td><td>${z?.done ? html`<span class="tag good">Thực hiện được</span>` : html`<span class="tag warn">Chưa hoàn thành</span>`}</td></tr></table>
        <div class="formgrid"><label class="f">Chiều rộng, ${u}<input id="zw" type="number" min="${sc.cm ? 2 : 50}" max="${sugg.maxW}" step="${sc.cm ? 0.1 : 1}" value="${sugg.width}"></label>
          <label class="f">Chiều cao, ${u}<input id="zh" type="number" min="${sc.cm ? 1 : 30}" max="${sugg.maxH}" step="${sc.cm ? 0.1 : 1}" value="${sugg.height}"></label>
          <label class="f">Số đỉnh<input id="zp" type="number" min="2" max="8" step="1" value="${sugg.peaks}"></label>
          <label class="f">Hướng di chuyển<select id="zd"><option value="1">Từ trái sang phải</option><option value="-1">Từ phải sang trái</option></select></label></div>
        <p class="muted small">Đề xuất theo kết quả thử. Chiều rộng tối đa ${show(sugg.maxW)}, chiều cao tối đa ${show(sugg.maxH)} theo phạm vi đã xác nhận. Khoảng cách ngang giữa hai điểm liền nhau bằng chiều rộng chia cho số đỉnh cộng một.</p>`;
    }
    const p = st.panel(html`<h2>Kết quả hiệu chỉnh ${NAME[kind]}</h2>
      <div class="tiles"><div><b>${show(ext.L)}</b><span>Sang trái</span></div><div><b>${show(ext.R)}</b><span>Sang phải</span></div><div><b>${show(ext.U)}</b><span>Lên trên</span></div><div><b>${show(ext.D)}</b><span>Xuống dưới</span></div></div>
      <table><tr><td>Tâm</td><td>(0, 0) đã đặt</td></tr><tr><td>Độ ổn định khi đứng yên</td><td>${GRADE[res.grade]}</td></tr><tr><td>Vùng lọc rung</td><td>${sc.cm ? `X ±${fmt(dz/sc.kx,2)} cm · Y ±${fmt(dz/sc.ky,2)} cm` : `±${fmt(dz,0)} count`}</td></tr></table>
      ${body}<div class="err"></div>
      <div class="row"><button class="btn p" data-b="ok">Xác nhận và lưu</button><button class="btn" data-b="re">Hiệu chỉnh lại</button><button class="btn plain" data-b="x">Đóng, không lưu</button></div>`, {
      re: () => intro(), x: () => { st.set(ST.CANCELLED); st.close(); },
      ok: async () => {
        const num = (id, lo, hi, label) => { const v = Number($(id, p).value); if (!(v >= lo && v <= hi)) throw new Error(`${label} phải từ ${fmt(lo, d)} đến ${fmt(hi, d)} ${u}.`); return v; };
        const cfg = kind === 'circle'
          ? { radius: num('#cr', sc.cm ? 1 : 20, sugg.max, 'Bán kính'), dir: Number($('#cd', p).value), laps: Math.round(Number($('#cl', p).value)) || 2 }
          : { width: num('#zw', sc.cm ? 2 : 50, sugg.maxW, 'Chiều rộng'), height: num('#zh', sc.cm ? 1 : 30, sugg.maxH, 'Chiều cao'), peaks: Math.min(8, Math.max(2, Math.round(Number($('#zp', p).value)) || 3)), dir: Number($('#zd', p).value) };
        if (cfg.laps < 1 || cfg.laps > 5) throw new Error('Số vòng phải từ 1 đến 5.');
        const cal = { kind, unit: u, kx: sc.cm ? sc.kx : null, ky: sc.cm ? sc.ky : null, ext: Object.fromEntries(Object.entries(ext).map(([k, v]) => [k, r1(v)])), deadZoneCounts: dz, p2p: res.p2p, grade: res.grade, test, ...cfg };
        await save(cal); st.set(ST.COMPLETED); st.close(); toast(`Đã lưu hiệu chỉnh ${NAME[kind]}.`); onDone?.();
      } });
  };

  st.on({ ok: () => {
    if (phase === 'center') { motion.zero(); buf = []; t0 = performance.now(); phase = 'still'; say(); }
    else if (phase === 'reach') {
      const k = order[oi]; if (ext[k] < need()) { st.alert(`Cần di chuyển ít nhất ${show(need())} để phân biệt với nhiễu.`); return; }
      oi++; if (oi < order.length) say(); else startTest();
    } else if (phase === 'cw' || phase === 'ccw') endCircle();
    else if (phase === 'zz') endZigzag();
  }, hold, esc: () => hold('Bạn vừa nhấn Esc.'), lost: () => hold('Chuột đã được nhả hoặc mất kết nối.'), keep: () => 'Phần hiệu chỉnh đang làm dở sẽ không được lưu.' });

  st.listen(motion, 'frame', (e) => {
    const now = e.detail.now, p = motion.vec();
    if (phase === 'still') {
      const s = (now - t0) / 1000, r = motion.rawVec(); if (s > 0.2) buf.push([s, r.x, r.y]); st.progress((1 + s / 3) / (kind === 'circle' ? 5 : 4));
      st.say(`Giữ yên tay cầm… ${Math.max(1, Math.ceil(3 - s))}`, 'Hệ thống đang đo độ rung và nhiễu trên cả hai trục.');
      if (s >= 3) {
        const limit = sc.cm ? 0.3 * Math.min(sc.kx, sc.ky) : 80; res = { ...stability2(buf, limit), limit };
        if (!res.ok) return unstable();
        // Tay vẫn đang giữ yên ở tâm: chốt mốc (0, 0) và áp vùng lọc rung vừa đo.
        dz = res.deadZone; motion.setDeadZone(dz); motion.zero(); tickUntil = now + 1200;
        if (after === 'reach') { phase = 'reach'; ext[order[oi]] = 0; say(); } else startTest();
      }
    } else if (phase === 'reach') { const k = order[oi]; ext[k] = Math.max(ext[k], DIRS[k][1](p)); if (ext[k] >= need()) st.alert(''); }
    else if (phase === 'cw' || phase === 'ccw') {
      sw.add(p.x, p.y); const r = Math.hypot(p.x, p.y); if (r > 0.3 * guideR) rs.push(r);
      if (r < 0.5 * guideR && Math.abs(sw.total) < 10) trail = []; else trail.push(p); // đoạn đi từ tâm ra điểm bắt đầu không thuộc vòng thử
      if (sw.total * (phase === 'cw' ? -1 : 1) >= 360) endCircle();
    } else if (phase === 'zz') {
      trail.push(p); if (next > 0) zdev.push(segDist(p, pts[next - 1], pts[next]));
      const tol = 0.15 * Math.min(Math.abs(pts[1].y) * 2, Math.abs(pts[1].x - pts[0].x) * 2);
      if (dist(p, pts[next]) <= tol) { if (next === 0) zt0 = performance.now(); next++; if (next === pts.length) endZigzag(); else say(); }
    }
  });

  const paint = () => {
    const dpr = devicePixelRatio, W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // Đo phạm vi thì nhìn thấy cả bốn hướng. Thử vẽ vòng tròn thì phóng vòng hướng dẫn to gần hết khung, bán kính thật không đổi.
    const ring = phase === 'cw' || phase === 'ccw', span = Math.max(sc.cm ? 8 : 300, ...Object.values(ext)) * 1.15, v = ring ? circleView(W, H, guideR) : view2(W, H, span), p = phase && phase !== 'center' && phase !== 'still' ? motion.vec() : { x: 0, y: 0 };
    if (!ring && Object.values(ext).some((x) => x > 0)) rangeBox(g, v, ext);
    g.strokeStyle = '#c9d6e0'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, v.Y(0)); g.lineTo(W, v.Y(0)); g.moveTo(v.X(0), 0); g.lineTo(v.X(0), H); g.stroke();
    // Điểm trung tâm, và dấu tích xanh khi đã đặt tâm thành công.
    if (performance.now() < tickUntil) { g.fillStyle = '#1d7f49'; g.beginPath(); g.arc(v.X(0), v.Y(0), 30, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(v.X(0) - 13, v.Y(0) + 1); g.lineTo(v.X(0) - 3, v.Y(0) + 11); g.lineTo(v.X(0) + 15, v.Y(0) - 10); g.stroke(); g.lineCap = 'butt'; }
    else { g.fillStyle = '#1d7f49'; g.beginPath(); g.arc(v.X(0), v.Y(0), 7, 0, 7); g.fill(); }
    if (phase === 'reach') { const k = order[oi], a = { L: [-1, 0], R: [1, 0], U: [0, 1], D: [0, -1] }[k]; g.strokeStyle = '#0b5fa8'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(v.X(0), v.Y(0)); g.lineTo(v.X(a[0] * span * .8), v.Y(a[1] * span * .8)); g.stroke(); g.setLineDash([]); }
    if (ring) drawRing(g, v, { R: guideR, tol: 0.12 * guideR, dir: phase === 'cw' ? -1 : 1, swept: Math.max(0, sw.total * (phase === 'cw' ? -1 : 1)), start: sw.total === 0 });
    if (phase === 'zz') pts.forEach((q, i) => { g.fillStyle = i < next ? '#1d7f49' : i === next ? '#0b5fa8' : '#9db0bf'; g.beginPath(); g.arc(v.X(q.x), v.Y(q.y), i === next ? 16 : 11, 0, 7); g.fill(); if (i) { g.strokeStyle = '#1d7f49'; g.lineWidth = 2; g.beginPath(); g.moveTo(v.X(pts[i - 1].x), v.Y(pts[i - 1].y)); g.lineTo(v.X(q.x), v.Y(q.y)); g.stroke(); } });
    if (ring || phase === 'zz') trailPath(g, v, trail, ring ? 4 : 2.5);
    if (phase && phase !== 'center' && phase !== 'still') cursor(g, v, p);
    st.stat(phase ? html`<span><small>Hiệu chỉnh</small>${phase === 'center' || phase === 'still' ? 'Tâm' : phase === 'reach' ? 'Phạm vi' : 'Thử bài'}</span>` : '');
  };
  intro(); st.loop(paint);
}

/** Lưu vào buổi tập đang mở. Buổi tập được tạo ở bước hiệu chỉnh trái – phải. */
async function save(cal) {
  const ses = S.session; if (!ses) throw new Error('Chưa có buổi tập. Hãy làm bước Hiệu chỉnh tâm và phạm vi trước.');
  if (ses.source !== motion.source) throw new Error('Nguồn tín hiệu đã đổi so với lúc mở buổi tập. Hãy hiệu chỉnh lại từ đầu.');
  await db.addCalibration(ses.id, cal); ses.cal2 = { ...ses.cal2, [cal.kind]: cal }; saveSession();
}
