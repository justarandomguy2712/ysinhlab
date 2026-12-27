// Bài tập và trò chơi hai chiều: đường tròn, ziczac, đo góc quét bằng chuột. Trò chơi lau bàn nằm ở wipe-game.js.
// Vị trí tính bằng cm, hoặc count khi chưa hiệu chuẩn cả hai trục, so với mốc (0, 0). Trục y dương là đi lên.
import { html } from './ui.js';
import { fmt, TYPE } from './metrics.js';
import { Sweep, zigzagPoints, segDist, dist, circleMetrics, zigzagMetrics, sweepMetrics, polyLength, circleView } from './geometry.js';

export const C = { ink: '#16324a', ink2: '#4b6377', line: '#d5dfe7', blue: '#0b5fa8', green: '#1d7f49', greenL: '#cfe9d9', blueL: '#d6e7f6', warn: '#c77700', trail: '#1f6fc4' };
const HF = 'Bahnschrift, "Segoe UI", sans-serif';
export const text = (g, s, x, y, { size = 18, color = C.ink, align = 'center', weight = 600 } = {}) => { g.font = `${weight} ${size}px ${HF}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
export const circle = (g, x, y, r, fill, stroke, w = 2) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.lineWidth = w; g.strokeStyle = stroke; g.stroke(); } };
export const tick = (g, x, y, r) => { circle(g, x, y, r, C.green); g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, r / 4); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r * .45, y + r * .05); g.lineTo(x - r * .1, y + r * .4); g.lineTo(x + r * .5, y - r * .35); g.stroke(); g.lineCap = 'butt'; };
const u2 = (ctx, v) => `${fmt(v, ctx.unit === 'cm' ? 1 : 0)} ${ctx.unit}`;

/** Khung nhìn hai chiều: cùng một tỷ lệ cho trục ngang và trục dọc để hình tròn không bị méo. */
export function view2(W, H, span) {
  const s = Math.max(1e-6, Math.min(W / 2 - 40, H / 2 - 50) / span);
  return { W, H, s, X: (u) => W / 2 + u * s, Y: (u) => H / 2 - u * s };
}
/** Con trỏ điều khiển, bán kính r điểm ảnh. Ra ngoài khung thì vẫn vẽ ở sát mép. */
export function cursor(g, v, p, color = C.blue, r = 14) {
  const m = r + 2, x = Math.max(m, Math.min(v.W - m, v.X(p.x))), y = Math.max(m, Math.min(v.H - m, v.Y(p.y)));
  circle(g, x, y, r * 1.22, '#fff'); circle(g, x, y, r, color); circle(g, x, y, r * .36, '#fff');
}
const star = (g, x, y, r, fill, stroke) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .5 : r; g[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke(); };
/** Vùng phạm vi đã xác nhận lúc hiệu chỉnh: trái, phải, lên, xuống. */
export function rangeBox(g, v, ext) {
  g.setLineDash([6, 6]); g.strokeStyle = '#8fa5b5'; g.lineWidth = 1.5;
  g.strokeRect(v.X(-ext.L), v.Y(ext.U), (ext.L + ext.R) * v.s, (ext.U + ext.D) * v.s); g.setLineDash([]);
  g.strokeStyle = '#c9d6e0'; g.lineWidth = 1; g.beginPath(); g.moveTo(v.X(-ext.L), v.Y(0)); g.lineTo(v.X(ext.R), v.Y(0)); g.moveTo(v.X(0), v.Y(ext.U)); g.lineTo(v.X(0), v.Y(-ext.D)); g.stroke();
}
export const trailPath = (g, v, trail, w = 2.5) => { if (trail.length < 2) return; g.strokeStyle = C.trail; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); trail.forEach((p, i) => g[i && !p.cut ? 'lineTo' : 'moveTo'](v.X(p.x), v.Y(p.y))); g.stroke(); };
/** Mũi tên đặt trên đường tròn tại góc a (độ), chỉ theo chiều dir. */
function arrowOn(g, v, R, a, dir, color = C.green, n = 13) {
  const r = a * Math.PI / 180, x = v.X(R * Math.cos(r)), y = v.Y(R * Math.sin(r)), tx = -Math.sin(r) * dir, ty = -Math.cos(r) * dir;
  g.fillStyle = color; g.beginPath(); g.moveTo(x + tx * n, y + ty * n); g.lineTo(x - tx * n * .6 + ty * n * .7, y - ty * n * .6 - tx * n * .7); g.lineTo(x - tx * n * .6 - ty * n * .7, y - ty * n * .6 + tx * n * .7); g.closePath(); g.fill();
}

/**
 * Vòng tròn hướng dẫn dùng chung cho hiệu chỉnh, bài đánh giá, trò chơi và lúc xem lại kết quả.
 * swept: góc đã đi đúng chiều, tính bằng độ. start: đang chờ người tập tới điểm bắt đầu.
 */
export function drawRing(g, v, { partial=false, R, tol, dir, swept = 0, start = false, done = false }) {
  const cx = v.X(0), cy = v.Y(0), Rp = R * v.s, band = Math.max(18, 2 * tol * v.s), lap = done ? 360 : swept % 360, A = (deg) => -deg * Math.PI / 180, a0 = 90;
  circle(g, cx, cy, Rp, null, C.greenL, band);                              // vùng dung sai
  g.setLineDash([2, 5]); circle(g, cx, cy, Rp + band / 2, null, '#8cc4a2', 1.5); circle(g, cx, cy, Rp - band / 2, null, '#8cc4a2', 1.5); g.setLineDash([]);
  circle(g, cx, cy, Rp, null, C.green, 3);                                  // đường dẫn
  const n = Math.max(12, Math.min(22, Rp * .055)); for (let k = 0; k < 8; k++) if (!partial && k * 45 + 22.5 > lap) arrowOn(g, v, R, a0 + dir * (22.5 + k * 45), dir, C.green, n);
  if (lap > 0.5) {                                                          // phần vòng hiện tại đã đi
    g.lineCap = 'round'; g.strokeStyle = C.green; g.lineWidth = Math.max(8, Math.min(16, band * .3)); g.beginPath(); g.arc(cx, cy, Rp, A(a0), A(a0 + dir * lap), dir > 0); g.stroke(); g.lineCap = 'butt';
  }
  g.strokeStyle = '#b6c6d2'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 13, cy); g.lineTo(cx + 13, cy); g.moveTo(cx, cy - 13); g.lineTo(cx, cy + 13); g.stroke(); circle(g, cx, cy, 6, C.ink2); // tâm
  const sx = v.X(0), sy = v.Y(R), sr = Math.max(15, Math.min(28, band * .42)), beat = start ? 4 * Math.sin(performance.now() / 260) : 0;
  if (start) { g.setLineDash([9, 8]); g.strokeStyle = C.blue; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - 20); g.lineTo(sx, sy + Math.max(sr, band / 2) + 40); g.stroke(); g.setLineDash([]); circle(g, sx, sy, sr + 7 + beat, null, '#7fb2dd', 4); }
  circle(g, sx, sy, sr, start ? C.blueL : '#fff', C.blue, 4); circle(g, sx, sy, sr * .34, C.blue);
  text(g, 'Bắt đầu', sx, sy + Math.max(sr, band / 2) + 22, { size: 20, color: C.blue });
  return { cx, cy, Rp, band };
}

// ── Các mức độ của trò chơi: chỉnh vùng dung sai, số vật phẩm và số vòng. Không bao giờ vượt phạm vi đã xác nhận.
export const LEVELS2 = {
  circle: {
    1: { name: 'Dễ', desc: 'Vùng dung sai rộng, 6 ngôi sao, 1 vòng.', tol: 0.25, items: 6, laps: 1 },
    2: { name: 'Trung bình', desc: 'Vùng dung sai vừa, 8 ngôi sao mỗi vòng, 2 vòng.', tol: 0.18, items: 8, laps: 2 },
    3: { name: 'Khó', desc: 'Vùng dung sai hẹp, 12 ngôi sao mỗi vòng, 3 vòng.', tol: 0.12, items: 12, laps: 3 },
  },
  // Trò chơi lau bàn. cloth: bán kính khăn so với cạnh ngắn của bài; perLeg: số vết bẩn mỗi đoạn; need: % sạch cần đạt.
  zigzag: {
    1: { name: 'Dễ', desc: 'Khăn lớn, đường dẫn rộng, 3 lần đổi hướng, ít vết bẩn.', tol: 0.22, peaks: 3, cloth: 0.26, perLeg: 1, need: 70 },
    2: { name: 'Trung bình', desc: 'Khăn vừa, đường dẫn hẹp hơn, 5 lần đổi hướng, nhiều vết bẩn hơn.', tol: 0.16, peaks: 5, cloth: 0.2, perLeg: 2, need: 80 },
    3: { name: 'Khó', desc: 'Khăn nhỏ, đường dẫn hẹp, 7 lần đổi hướng, nhiều vết bẩn nhất.', tol: 0.11, peaks: 7, cloth: 0.145, perLeg: 2, need: 85 },
  },
};

/**
 * Bộ khung chung cho bài có khoảng đo: chỉ đo khi người tập đã vào đúng đường mẫu.
 * Khi tạm dừng, khoảng đo đang mở được đóng lại; lúc tiếp tục phải quay lại đường mẫu rồi mới đo tiếp.
 */
export function windows(ctx) {
  let win = null, lastT = 0;
  return {
    get open() { return !!win; },
    seen(t) { lastT = t; },
    begin(t) { win = { kind: 'track', t0: t, p0: ctx.kin.path }; },
    end() { if (!win) return; ctx.events.push({ ...win, t1: lastT, p1: ctx.kin.path }); win = null; },
    time(t) { return ctx.events.filter((e) => e.kind === 'track').reduce((s, e) => s + e.t1 - e.t0, 0) + (win ? t - win.t0 : 0); },
  };
}

// ── Đường tròn: bài đánh giá và trò chơi dùng chung một bộ máy.
function circleResult(samples, events, ctx) {
  const { targetRadius: R, direction: dir, laps, tolerance: tol } = ctx.config;
  return circleMetrics(samples, events, { R, dir, laps, tol }, ctx.circleSweep?.total);
}

function circleTask(ctx, game) {
  const { R, dir, goal=360, variant, laps: L0 } = ctx.cfg, lv = game ? LEVELS2.circle[ctx.level] : null, laps = game ? 1 : L0, tol = game ? lv.tol * R : Math.max(ctx.cfg.tol ?? 0.15 * R, 1e-6);
  const S0 = { x: 0, y: R }, W = windows(ctx), sw = new Sweep(0, 0, 0.5 * R), trail = [];
  // Giữ cùng bộ đo góc cho lúc xét hoàn thành và lúc tính kết quả của lượt này.
  ctx.circleSweep = sw;
  const collect=game && variant==='stars', N = collect ? lv.items : 0, items = Array.from({ length: N * laps }, (_, i) => ({ a: 90 + dir * (i + 1) * 360 / N, done: false }));
  let phase = 'approach', first = true, hold = null, next = 0, legIn = 0, legN = 0, swept = 0;
  let returning=false;
  let lit = 0, glow = null, pops = []; // hiệu ứng hiển thị, không tham gia tính chỉ số
  ctx.config = { targetRadius: R, direction: dir, laps, tolerance: tol, ...(game && { items: N || (variant==='half'?2:1) }) };
  const self = {
    score: game ? 0 : undefined,
    arcSweep:()=>returning?360-swept:swept,
    resume() { phase = 'approach'; hold = null; say(); },
    halt() { if (phase === 'track') { W.end(); sw.gap(); trail.push({ ...trail.at(-1), cut: true }); } phase = phase === 'done' ? 'done' : 'approach'; first = false; },
    frame(t, dt, p) {
      W.seen(t); const r = Math.hypot(p.x, p.y);
      if (phase === 'approach') {
        const okp = first ? dist(p, S0) <= tol : Math.abs(r - R) <= tol;
        if (okp) { hold ??= t; if (t - hold >= 0.3) { phase = 'track'; sw.gap(); sw.add(p.x,p.y); W.begin(t); trail.push({ ...p, cut: true }); say(); } } else hold = null;
        return;
      }
      if (phase !== 'track') return;
      sw.add(p.x, p.y); swept = Math.max(0, sw.total * dir); trail.push({ x: p.x, y: p.y }); if (trail.length > 4000) trail.splice(1, 1);
      const inBand = Math.abs(r - R) <= tol; legN++; if (inBand) legIn++;
      if (!game || !inBand || (variant!=='pace' && goal===360)) ctx.say(inBand ? (collect ? 'Thu các ngôi sao theo thứ tự' : 'Đi tiếp theo đường tròn') : 'Đưa con trỏ về gần đường tròn', inBand ? `Đi theo chiều mũi tên. Còn ${Math.max(0, laps - Math.floor(swept / 360))} vòng.` : 'Đi chậm lại một chút, bám theo vòng xanh.');
      if (game && !collect) {
        const a=(90+dir*goal)*Math.PI/180, target=returning?S0:{x:R*Math.cos(a),y:R*Math.sin(a)};
        const reached=dist(p,target)<=tol && (returning ? swept<=3 : swept>=goal-1e-6);
        if(variant==='pace' && inBand) {
          const {slow,fast}=ctx.cfg;
          ctx.say(ctx.kin.speed<slow?'Di chuyển nhanh hơn':ctx.kin.speed>fast?'Di chuyển chậm hơn':'Tốc độ phù hợp','Mục tiêu '+slow+'–'+fast+' '+ctx.unit+'/s');
        } else if(goal<360 && inBand) ctx.say(returning?'Quay lại điểm bắt đầu':'Đi theo cung '+goal+'° tới điểm vàng');
        if(reached){
          const good=legIn/legN>=.8;
          self.score+=good?15:10; ctx.events.push({kind:'item',t,hit:true,good});
          if(variant==='half' && !returning){ returning=true;legIn=legN=0;return; }
          phase='done';W.end();ctx.finish();
        }
        return;
      }
      if (game) {
        const it = items[next];
        // Vật phẩm chỉ tính khi đã quét đủ góc tới nó, để không thể cắt ngang tâm mà nhặt.
        if (it && swept >= (next + 1) * 360 / N - 360 / N / 2 && dist(p, { x: R * Math.cos(it.a * Math.PI / 180), y: R * Math.sin(it.a * Math.PI / 180) }) <= tol * 1.3) {
          it.done = true; next++; const good = legN && legIn / legN >= 0.8; self.score += good ? 15 : 10; ctx.events.push({ kind: 'item', t, hit: true, good }); pops.push({ x: p.x, y: p.y, s: `+${good ? 15 : 10}`, at: performance.now() }); legIn = legN = 0;
        }
      }
      if (swept >= laps * 360 && (!game || next >= items.length)) { phase = 'done'; W.end(); ctx.finish(); }
    },
    progress: () => variant==='half' ? (returning?1-swept/360:swept/360) : Math.min(1,swept/(laps*goal)),
    stat: t=>html`${game && html`<span><small>Điểm</small>${self.score+(ctx.prior||0)}</span>`}
      <span><small>${goal<360?'Lượt':'Vòng'}</small>${game ? ctx.cfg.round+(phase==='done'?1:0) : Math.min(laps,Math.floor(swept/360))}${game ? (ctx.cfg.roundCount?'/'+ctx.cfg.roundCount:'') : '/'+laps}</span>
      <span><small>Tiến trình</small>${Math.floor(Math.min(100,100*self.progress()))}%</span>
      ${!game && html`<span><small>Thời gian</small>${fmt(W.time(t),0)} giây</span>`}`,
    view: (w, h) => circleView(w, h, R, tol),
    draw(g, v, p, state) {
      const now = performance.now(), end = state === 'done', wait = state === 'run' && phase === 'approach' && first;
      // Lúc xem lại thì bỏ dải tiến trình để thấy rõ quỹ đạo thật của tay so với đường mẫu.
      const { cx, cy, Rp, band } = drawRing(g, v, { R, tol, dir, partial:goal<360, swept: end ? 0 : swept, start: wait, done: !end && swept >= laps * 360 });
      if(goal<360){
        const a=(90+dir*goal)*Math.PI/180;
        g.strokeStyle=C.blue;g.lineWidth=6;g.beginPath();g.arc(cx,cy,Rp,-Math.PI/2,-a,dir>0);g.stroke();
        arrowOn(g,v,R,90+dir*goal/2,returning?-dir:dir,C.blue,15);
        circle(g,returning?cx:v.X(R*Math.cos(a)),returning?cy-Rp:v.Y(R*Math.sin(a)),14,'#ffc93c',C.ink,2);
      }
      // Vừa đi xong một phần tám vòng thì đoạn đó sáng lên rồi mờ dần.
      const part = Math.floor(swept / 45); if (part > lit) { if (state === 'run') glow = { k: part - 1, t: now }; lit = part; }
      const age = glow ? (now - glow.t) / 650 : 1;
      if (age < 1 && goal===360) { const a = (d) => -(90 + dir * d) * Math.PI / 180; g.globalAlpha = .55 * (1 - age); g.strokeStyle = '#57c98a'; g.lineWidth = band * (.7 + .5 * age); g.beginPath(); g.arc(cx, cy, Rp, a(glow.k * 45), a(glow.k * 45 + 45), dir > 0); g.stroke(); g.globalAlpha = 1; }
      trailPath(g, v, trail, 4);
      if (game && !end) items.forEach((it, i) => {
        if (i % N === N - 1 && (wait || state !== 'run' || swept < 45)) return; // ngôi sao cuối vòng trùng điểm bắt đầu, đi rồi mới hiện
        const r0 = it.a * Math.PI / 180, x = v.X(R * Math.cos(r0)), y = v.Y(R * Math.sin(r0)), r = Math.max(15, Math.min(32, Rp * .08));
        if (it.done) { if (i >= next - N) tick(g, x, y, r * .72); }
        else if (i === next) { circle(g, x, y, r + 5 + 3 * Math.sin(now / 260), null, '#e0a800', 3); star(g, x, y, r, '#ffc93c', '#a87400'); }
        else if (i < next + N) star(g, x, y, r * .78, '#ffe9a6', '#c9a040');
      });
      pops = pops.filter((q) => now - q.at < 900); for (const q of pops) { const u = (now - q.at) / 900; g.globalAlpha = 1 - u; text(g, q.s, v.X(q.x), v.Y(q.y) - 34 - 26 * u, { size: 30, color: '#12633a' }); g.globalAlpha = 1; }
      // Thông tin đặt trong lòng vòng tròn, không che đường đi.
      text(g, goal<360 ? `Cung ${goal}°` : game ? `Vòng ${(ctx.cfg.round||0)+1}` : `Vòng ${Math.min(laps, Math.floor(swept / 360) + 1)}/${laps}`, cx, cy + Rp * .3, { size: Math.max(20, Math.min(34, Rp * .11)), color: C.ink2 });
      text(g, `Bán kính trên mặt bàn ${u2(ctx, R)}`, cx, cy + Rp * .3 + 32, { size: 16, color: C.ink2, weight: 400 });
      if (end) return;
      const r = Math.max(14, Math.min(24, tol * v.s * .55));
      if (state === 'run') cursor(g, v, p, phase === 'track' && Math.abs(Math.hypot(p.x, p.y) - R) > tol ? C.warn : C.blue, r); else cursor(g, v, { x: 0, y: 0 }, C.blue, r);
    },
  };
  const say = () => phase === 'approach' ? ctx.say(first ? 'Đưa con trỏ tới điểm Bắt đầu ở đỉnh vòng tròn' : 'Đưa con trỏ về lại đường tròn', `Sau đó đi theo chiều ${dir < 0 ? 'kim đồng hồ' : 'ngược kim đồng hồ'}, ${goal<360?goal+'°':laps+' vòng'}.`) : ctx.say('Đi theo đường tròn');
  return self;
}

// ── Ziczac: bài đánh giá.
function zigzagTask(ctx) {
  const cfg = ctx.cfg, pts = zigzagPoints(cfg);
  const tol = Math.max(ctx.cfg.tol ?? 0.12 * Math.min(cfg.width, cfg.height), 1e-6), W = windows(ctx), trail = [];
  let phase = 'approach', next = 0, hold = null, legIn = 0, legN = 0;
  ctx.config = { width: cfg.width, height: cfg.height, peaks: cfg.peaks, direction: cfg.dir, spacing: cfg.width / (cfg.peaks + 1), tolerance: tol, templateLength: polyLength(pts) };
  ctx.pts = pts; ctx.tol = tol;
  const self = {
    resume() { phase = 'approach'; hold = null; say(); },
    halt() { if (phase === 'track') { W.end(); trail.push({ ...trail.at(-1), cut: true }); } if (phase !== 'done') phase = 'approach'; },
    frame(t, dt, p) {
      W.seen(t);
      // Lúc bắt đầu, hoặc sau tạm dừng: quay về điểm vừa đi qua rồi mới đo tiếp.
      const back = pts[Math.max(0, next - 1)];
      if (phase === 'approach') {
        if (dist(p, next === 0 ? pts[0] : back) <= tol) { hold ??= t; if (t - hold >= 0.25) {
          phase = 'track'; W.begin(t); trail.push({ ...p, cut: true });
          if (next === 0) { ctx.events.push({ kind: 'reach', i: 0, t, x: p.x, y: p.y }); next = 1; }
          say();
        } } else hold = null;
        return;
      }
      if (phase !== 'track') return;
      trail.push({ x: p.x, y: p.y }); if (trail.length > 4000) trail.splice(1, 1);
      const d = segDist(p, pts[next - 1], pts[next]), inPath = d <= tol; legN++; if (inPath) legIn++;
      ctx.say(inPath ? `Đi tới điểm số ${next}` : 'Đưa con trỏ về lại đường dẫn', inPath ? 'Đi qua các điểm theo đúng thứ tự, không bỏ điểm nào.' : 'Không cần vội. Bám theo dải xanh.');
      // Chỉ điểm kế tiếp mới được tính, không thể bỏ qua điểm để về đích.
      if (dist(p, pts[next]) <= tol) {
        const good = legN && legIn / legN >= 0.8; ctx.events.push({ kind: 'reach', i: next, t, x: p.x, y: p.y, good });
        legIn = legN = 0; next++;
        if (next === pts.length) { phase = 'done'; W.end(); ctx.finish(); }
      }
    },
    progress: () => Math.max(0, next - 1) / (pts.length - 1),
    stat: (t) => html`<span><small>Mục tiêu</small>${Math.max(0, next - 1)}/${pts.length - 1}</span><span><small>Thời gian</small>${fmt(W.time(t), 0)} giây</span>`,
    draw(g, v, p, state) {
      rangeBox(g, v, ctx.ext);
      const path = () => { g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](v.X(q.x), v.Y(q.y))); };
      g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = C.greenL; g.lineWidth = Math.max(8, 2 * tol * v.s); path(); g.stroke();
      g.strokeStyle = C.green; g.lineWidth = 2.5; path(); g.stroke(); g.lineCap = 'butt';
      pts.forEach((q, i) => {
        const x = v.X(q.x), y = v.Y(q.y), r = Math.max(13, Math.min(22, tol * v.s));
        if (i < next) tick(g, x, y, r);
        else if (i === next) { circle(g, x, y, r + 6, C.blueL, C.blue, 3); text(g, String(i), x, y, { size: 16, color: C.ink }); }
        else { circle(g, x, y, r, '#fff', C.ink2, 1.5); text(g, String(i), x, y, { size: 15, color: C.ink2 }); }
        if (i === 0) text(g, 'Bắt đầu', x, y - r - 20, { size: 16, color: C.blue });
        if (i === pts.length - 1) text(g, 'Đích', x, y - r - 20, { size: 16, color: C.green });
      });
      trailPath(g, v, trail);
      if (state === 'run' || state === 'done') cursor(g, v, p, phase === 'track' && next < pts.length && segDist(p, pts[next - 1], pts[next]) > tol ? C.warn : C.blue); else cursor(g, v, { x: 0, y: 0 });
    },
  };
  const say = () => phase === 'approach' ? ctx.say(next === 0 ? 'Đưa con trỏ tới điểm Bắt đầu' : `Đưa con trỏ về lại điểm số ${next - 1}`, 'Sau đó đi lần lượt qua các điểm được đánh số.') : ctx.say(`Đi tới điểm số ${next}`);
  return self;
}

// ── Đo góc quét bằng chuột. Tâm quay do người hướng dẫn đặt, không mặc định là vị trí ban đầu của tay cầm.
function sweepTask(ctx) {
  const { target, dir } = ctx.cfg, MINR = ctx.unit === 'cm' ? 2 : 80;
  let phase = 'center', Cp = null, Sp = null, sw = null, win = null, lastT = 0, cur = 0, omega = 0, lastA = 0, trail = [];
  ctx.config = { targetAngle: target, direction: dir };
  const say = () => phase === 'center' ? ctx.say('Đặt tay cầm đúng TÂM QUAY đã đánh dấu trên mặt bàn, rồi nhấn Space', 'Tâm quay thường là vị trí khuỷu tay. Không cần trùng với điểm giữa vừa đặt.')
    : phase === 'start' ? ctx.say('Đưa tay cầm tới VỊ TRÍ BẮT ĐẦU, rồi nhấn Space', `Cách tâm quay ít nhất ${u2(ctx, MINR)}. Hướng từ tâm tới đây được tính là 0°.`)
    : ctx.say(`Quay tay ${dir < 0 ? 'theo chiều kim đồng hồ' : 'ngược chiều kim đồng hồ'} hết mức thoải mái, rồi nhấn Space`, target ? `Góc mục tiêu ${target}°. Dừng ngay nếu thấy đau.` : 'Dừng ngay nếu thấy đau.');
  const self = {
    resume() { if (phase === 'sweep') { phase = 'center'; Cp = Sp = null; } say(); },
    halt() { if (win) { ctx.events.push({ ...win, t1: lastT, p1: ctx.kin.path }); win = null; } },
    ok(t, p) {
      if (phase === 'center') { Cp = { ...p }; phase = 'start'; say(); return true; }
      if (phase === 'start') {
        if (dist(p, Cp) < MINR) { ctx.say('Vị trí bắt đầu quá gần tâm quay', `Đưa tay cầm ra xa tâm ít nhất ${u2(ctx, MINR)} rồi nhấn Space.`); return true; }
        Sp = { ...p }; Object.assign(ctx.config, { cx: Cp.x, cy: Cp.y, sx: Sp.x, sy: Sp.y }); sw = new Sweep(Cp.x, Cp.y, 0.3 * dist(Sp, Cp), Math.atan2(Sp.y - Cp.y, Sp.x - Cp.x) * 180 / Math.PI); win = { kind: 'sweep', t0: t, p0: ctx.kin.path, C: Cp, S: Sp }; trail = [{ ...Sp }]; phase = 'sweep'; say(); return true;
      }
      if (phase === 'sweep') { self.halt(); phase = 'done'; ctx.finish(); return true; }
      return false;
    },
    frame(t, dt, p) {
      lastT = t; if (phase !== 'sweep') return;
      const a = sw.add(p.x, p.y); omega += ((a - lastA) / Math.max(dt, 1e-3) - omega) * Math.min(1, dt / 0.25); lastA = cur = a; trail.push({ x: p.x, y: p.y });
    },
    progress: () => phase === 'sweep' && target ? Math.min(1, Math.max(0, cur * dir) / target) : 0,
    stat: () => phase === 'sweep' ? html`<span><small>Góc hiện tại</small>${fmt(cur, 0)}°</span><span><small>Lớn nhất</small>${fmt(sw.max, 0)}°</span><span><small>Nhỏ nhất</small>${fmt(sw.min, 0)}°</span><span><small>Tốc độ góc</small>${fmt(Math.abs(omega), 0)}°/s</span>` : '',
    draw(g, v, p, state) {
      rangeBox(g, v, ctx.ext);
      if (Cp) {
        const cx = v.X(Cp.x), cy = v.Y(Cp.y); circle(g, cx, cy, 8, C.ink, '#fff', 2); text(g, 'Tâm quay', cx, cy + 22, { size: 15, color: C.ink2, weight: 400 });
        if (Sp) {
          // Thước đo góc có cỡ tối thiểu để luôn dễ nhìn; quỹ đạo thật vẫn vẽ đúng tỷ lệ.
          const R = Math.max(dist(Sp, Cp) * v.s, 120), a0 = Math.atan2(Sp.y - Cp.y, Sp.x - Cp.x), A = (deg) => -(a0 + deg * Math.PI / 180);
          // Thước đo góc: vạch mỗi 15°, nhãn mỗi 45°, cung mục tiêu và cung đã quét.
          g.strokeStyle = '#c9d6e0'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
          for (let d = -180; d < 180; d += 15) { const r = A(d), big = d % 45 === 0; g.strokeStyle = big ? C.ink2 : '#9db0bf'; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(cx + Math.cos(r) * (R - (big ? 14 : 8)), cy + Math.sin(r) * (R - (big ? 14 : 8))); g.lineTo(cx + Math.cos(r) * R, cy + Math.sin(r) * R); g.stroke(); if (big) text(g, `${d}°`, cx + Math.cos(r) * (R + 24), cy + Math.sin(r) * (R + 24), { size: 14, color: C.ink2, weight: 400 }); }
          if (target) { g.strokeStyle = C.greenL; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, R - 30, Math.min(A(0), A(dir * target)), Math.max(A(0), A(dir * target))); g.stroke(); const r = A(dir * target); g.strokeStyle = C.green; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(r) * R, cy + Math.sin(r) * R); g.stroke(); }
          g.strokeStyle = C.blue; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(A(0)) * R, cy + Math.sin(A(0)) * R); g.stroke(); text(g, '0°', cx + Math.cos(A(0)) * (R + 24), cy + Math.sin(A(0)) * (R + 24), { size: 16, color: C.blue });
          if (sw) { g.strokeStyle = C.trail; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, R - 48, Math.min(A(sw.min), A(sw.max)), Math.max(A(sw.min), A(sw.max))); g.stroke(); text(g, `${fmt(cur, 0)}°`, cx, cy - 34, { size: 30 }); }
        }
      }
      trailPath(g, v, trail);
      cursor(g, v, state === 'run' || state === 'done' ? p : { x: 0, y: 0 });
    },
  };
  return self;
}

const views = (ctx) => Math.max(ctx.ext.L, ctx.ext.R, ctx.ext.U, ctx.ext.D) * 1.12;
export const DEFS2 = {
  circle: { type: 'circle', group: 'circle', dims: 2, wide: true, title: TYPE.circle, create: (c) => circleTask(c, false), metrics: (s, e, c) => circleResult(s, e, c), span: views,
    short: 'Đi theo đường tròn hướng dẫn, đúng chiều mũi tên, đủ số vòng.', goal: 'Đo bán kính thực hiện, góc quét, tốc độ, sai lệch quỹ đạo và tỷ lệ bám đúng đường tròn.' },
  circleGame: { type: 'circleGame', group: 'circle', dims: 2, wide: true, title: TYPE.circleGame, create: (c) => circleTask(c, true), metrics: (s, e, c) => ({ ...circleResult(s, e, c), ...itemStats(e, c.config.items) }), span: views },
  sweep: { type: 'sweep', group: 'circle', dims: 2, title: TYPE.sweep, create: sweepTask, metrics: (s, e, c) => sweepMetrics(s, e, { target: c.config.targetAngle, dir: c.config.direction }), span: views, keys: [['Space', 'xác nhận bước']],
    short: 'Đặt tâm quay, chọn vị trí bắt đầu, rồi quay tay quanh tâm.', goal: 'Đo góc quét quỹ đạo của tay cầm, không phải góc khớp tay.' },
  zigzag: { type: 'zigzag', group: 'zigzag', dims: 2, title: TYPE.zigzag, create: zigzagTask, metrics: (s, e, c) => zigzagMetrics(s, e, { pts: c.pts, tol: c.tol, height: c.config.height }), span: views,
    short: 'Đi lần lượt qua các điểm đánh số dọc đường ziczac, từ điểm Bắt đầu tới Đích.', goal: 'Đo quãng đường, tốc độ, số lần và góc đổi hướng, sai lệch quỹ đạo.' },
};
const itemStats = (e, total) => { const it = e.filter((x) => x.kind === 'item'); return { hit: it.length, accuracy: total ? Math.round(1000 * it.filter((x) => x.good).length / total) / 10 : null }; };
