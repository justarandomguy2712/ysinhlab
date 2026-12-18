// Khung chạy chung cho ba bài kiểm tra và trò chơi:
// lấy mốc giữa → giữ yên → đếm ngược → đo → (tạm dừng thì phải lấy mốc lại) → tính chỉ số → lưu.
import { html, Stage, SIM_KEYS } from './ui.js';
import { db } from './store.js';
import { motion } from './motion.js';
import { stability } from './signal.js';
import { fmtMetric, unitOf, METRIC, SHOW } from './metrics.js';
import { S, saveSession } from './state.js';

export const metricTiles = (type, m, unit, score) => html`<div class="tiles">${score != null && html`<div><b>${score}</b><span>Điểm số</span></div>`}${SHOW[type].map((k) => html`<div ${METRIC[k].hint ? html`title="${METRIC[k].hint}"` : ''}><b>${fmtMetric(k, m[k], unit)}<small> ${m[k] == null ? '' : unitOf(k, unit)}</small></b><span>${METRIC[k].l}</span></div>`)}</div>`;

/** def: { type, title, intro, level?, create(ctx), metrics(samples, events), next: {label, hash} } */
export function runActivity(def, onExit) {
  const ses = S.session, cal = ses.cal, k = cal.k || 1, st = new Stage(def.title);
  const canvas = document.createElement('canvas'); st.main.append(canvas); const g = canvas.getContext('2d');
  let state = 'idle', t = 0, seg = -1, samples = [], buf = [], mark = 0, game, saved = false;
  const L = cal.left, R = cal.right, span = Math.max(L, R) * 1.15;
  const ctx = { L, R, range: L + R, span, unit: cal.unit, plan: S.patient.plan, level: def.level, events: [], say: (a, b) => st.say(a, b), finish: () => finish(true) };
  const view = { W: 0, H: 0, x: (u) => view.W / 2 + u / span * (view.W / 2 - 50) };
  st.onclose = () => onExit?.(saved);

  const reset = () => { t = 0; seg = -1; samples = []; ctx.events = []; game = def.create(ctx); };
  const connect = async () => {
    if (motion.source !== ses.source) throw new Error('Nguồn tín hiệu đã đổi so với lúc hiệu chỉnh. Hãy hiệu chỉnh lại trước khi tập.');
    motion.setDeadZone(cal.deadZoneCounts); await motion.connect();
    const now = motion.scaleStatus().k;
    if ((now || null) !== (cal.k || null)) { motion.disconnect(); throw new Error('Điều kiện đo đã thay đổi (thước đo, mức thu phóng hoặc chế độ đọc chuột). Hãy hiệu chỉnh lại trước khi tập.'); }
    st.unpanel(); gate();
  };
  const gate = (msg) => { state = 'gate'; st.alert(msg || ''); st.say('Đưa tay cầm về chính giữa, rồi nhấn Space', 'Mọi bài tập bắt đầu từ cùng một mốc 0.'); st.keys([...(motion.source === 'simulated' ? [SIM_KEYS] : []), ['Space', 'xác nhận'], ['Esc', 'dừng ngay']]); };
  const pause = (why) => {
    if (state === 'idle' || state === 'done') return;
    state = 'idle'; st.alert('');
    st.panel(html`<h2>Đã tạm dừng</h2><p>${why} Nghỉ bao lâu tùy thích. Khi tiếp tục, bạn sẽ đưa tay cầm về giữa để lấy lại mốc, vì trong lúc nghỉ hệ thống không theo dõi tay cầm.</p>
      <div class="row"><button class="btn p" data-b="go">Tiếp tục</button>${ctx.events.length > 0 && html`<button class="btn" data-b="end">Kết thúc và lưu</button>`}<button class="btn stop" data-b="x">Kết thúc, không lưu</button></div>`, {
      go: connect, end: () => finish(false), x: () => st.close() });
  };
  const finish = (complete) => {
    state = 'done'; motion.disconnect(); st.alert(''); st.say(complete ? 'Đã hoàn thành' : 'Đã kết thúc sớm'); st.keys([]); if (complete) st.progress(1);
    const m = def.metrics(samples, ctx.events), score = game.score;
    const body = { type: def.type, duration: Math.round(t * 10) / 10, complete, level: def.level ?? null, score: score ?? null, unit: cal.unit, metrics: m, samples };
    const save = async () => { if (saved) return; await db.addActivity(ses.id, body); saved = true; ses.done[def.type] = (ses.done[def.type] || 0) + 1; saveSession(); };
    const show = (err) => st.panel(html`<h2>${complete ? 'Hoàn thành!' : 'Kết quả phần đã làm'}</h2>${metricTiles(def.type, m, cal.unit, score)}
      ${cal.unit !== 'cm' && html`<div class="note warn">Chưa có hiệu chuẩn thước đo hợp lệ nên khoảng cách và tốc độ tính bằng count, không phải cm.</div>`}
      ${ses.source === 'simulated' && html`<div class="note warn">Đây là dữ liệu mô phỏng, không phải kết quả đo trên bệnh nhân.</div>`}
      ${err ? html`<div class="note bad" role="alert">Chưa lưu được: ${err}</div>` : html`<div class="note good">Đã lưu vào buổi tập ${ses.code}.</div>`}
      <div class="row">${err ? html`<button class="btn p" data-b="retry">Lưu lại</button>` : html`<button class="btn p" data-b="next">${def.next.label}</button><button class="btn" data-b="again">Làm lại bài này</button>`}<button class="btn plain" data-b="x">Nghỉ</button></div>`, {
      retry: async () => { await save(); show(); }, next: () => { st.close(); location.hash = def.next.hash; }, again: () => { saved = false; idle(); }, x: () => st.close() });
    save().then(() => show(), (e) => show(e.message));
  };
  const idle = () => {
    state = 'idle'; reset(); st.progress(0); st.stat(''); st.say(''); st.keys([]);
    st.panel(html`<h2>${def.title}</h2>${def.intro}<div class="note">Dừng ngay nếu thấy đau, chóng mặt hoặc quá mỏi. Nhấn <kbd>Esc</kbd> hoặc bấm nút chuột bất cứ lúc nào để dừng.</div>
      <div class="row"><button class="btn p xl" data-b="go">Bắt đầu</button><button class="btn plain" data-b="x">Quay lại</button></div>`, { go: connect, x: () => st.close() });
  };

  st.on({
    ok: () => { if (state === 'gate') { motion.zero(); buf = []; mark = performance.now(); state = 'still'; st.alert(''); st.say('Giữ yên…'); } else if (state === 'run' || state === 'count') pause('Bạn vừa nhấn phím tạm dừng.'); },
    click: () => { if (state === 'run' || state === 'count') pause('Nút chuột vừa được bấm.'); },
    esc: () => pause('Bài tập đã dừng.'), lost: () => pause('Đã dừng hoặc mất kết nối chuột.'),
  });
  st.listen(motion, 'frame', (e) => {
    const { now, dt } = e.detail;
    if (state === 'still') {
      const s = (now - mark) / 1000; buf.push([s, motion.raw]);
      if (s >= 1) {
        if (!stability(buf, Math.max(3 * cal.deadZoneCounts, (cal.countsLeft + cal.countsRight) * 0.03)).ok) return gate('Tay cầm chưa đứng yên. Đưa về giữa, giữ yên rồi nhấn Space.');
        motion.zero(); state = 'count'; mark = now;
      }
    } else if (state === 'count') {
      const left = 3 - (now - mark) / 1000; st.say(`Bắt đầu sau ${Math.max(1, Math.ceil(left))}…`);
      if (left <= 0) { state = 'run'; mark = now; seg++; st.keys([...(motion.source === 'simulated' ? [SIM_KEYS] : []), ['Space', 'tạm dừng'], ['Esc', 'dừng ngay']]); game.resume(t); }
    } else if (state === 'run') {
      if (dt > 0.5) return pause('Trình duyệt bị khựng nên dữ liệu lúc đó không đáng tin cậy. Lượt đang làm sẽ được làm lại.');
      t += dt; const pos = motion.pos / k;
      // Màn hình 120–240 Hz: giới hạn ~80 mẫu/giây cho gọn dữ liệu.
      if (!samples.length || t - samples.at(-1)[0] >= 0.0125 || samples.at(-1)[2] !== seg) samples.push([Math.round(t * 1e3) / 1e3, Math.round(pos * 1e3) / 1e3, seg]);
      game.frame(t, dt, pos); if (state !== 'run') return;
      st.progress(game.progress(t)); st.stat(game.stat(t));
      st.alert(now - Math.max(motion.lastSignal, mark) > 8000 ? 'Không nhận tín hiệu từ tay cầm. Kiểm tra cáp USB nếu tay vẫn đang di chuyển.' : '');
    }
  });
  const paint = () => {
    if (st.closed) return; requestAnimationFrame(paint);
    const d = devicePixelRatio, W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(H * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); }
    Object.assign(view, { W, H }); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    game.draw(g, view, state === 'gate' || state === 'idle' ? 0 : motion.pos / k, state);
  };
  idle(); paint();
}
