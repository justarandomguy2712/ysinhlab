// Trò chơi WAITER SIMULATOR: khăn lau đi theo tay trên mặt bàn, bám đường ziczac và lau sạch vết bẩn dọc đường.
//   – Hình ảnh vẽ hoàn toàn bằng Canvas, nhìn từ trên xuống, không tải thêm tệp ảnh nào.
//   – Vết bẩn mờ dần theo đúng mặt nạ dùng để tính phần trăm, nên nhìn thấy sạch ở đâu thì số liệu tính sạch ở đó.
//   – Phần trăm sạch và độ bám đường là hai chỉ số riêng, không thay thế cho nhau.
import { tablePoints } from './routes.js';
import { html } from './ui.js';
import { fmt, TYPE } from './metrics.js';
import { segDist, dist, polyLength, zigzagMetrics, boxView } from './geometry.js';
import { C, text, circle, tick, windows, LEVELS2 } from './activities2d.js';
import { WipeMask, layDirt, rng } from './wipe.js';

const HUD = 58, EDGE = 12; // chừa phía trên cho thanh độ sạch, và mép quanh bàn
const layer = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** Mặt bàn gỗ sáng màu: các tấm ván ngang, vân gỗ mảnh và viền bàn. */
function paintTable(W, H, dpr) {
  const cv = layer(W * dpr, H * dpr), g = cv.getContext('2d'), rand = rng(5), x = EDGE, y = HUD, w = W - 2 * EDGE, h = H - HUD - EDGE; g.scale(dpr, dpr);
  g.shadowColor = '#16324a40'; g.shadowBlur = 16; g.shadowOffsetY = 5; g.fillStyle = '#c79f6b'; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.shadowColor = 'transparent';
  g.save(); g.beginPath(); g.roundRect(x + 5, y + 5, w - 10, h - 10, 14); g.clip();
  const n = Math.max(3, Math.round(h / 120)), ph = h / n;
  for (let i = 0; i < n; i++) {
    const top = y + i * ph, base = ['#ecd6b0', '#e8d0a7', '#eedab7'][i % 3]; g.fillStyle = base; g.fillRect(x, top, w, ph + 1);
    for (let k = 0; k < 15; k++) { // vân gỗ
      const yy = top + ph * (k + rand()) / 15, a = 1.5 + rand() * 4, f = .003 + rand() * .004, o = rand() * 6; g.strokeStyle = `rgba(150,104,52,${(.07 + rand() * .12).toFixed(3)})`; g.lineWidth = .8 + rand() * 1.4; g.beginPath();
      for (let q = 0; q <= w; q += 18) g[q ? 'lineTo' : 'moveTo'](x + q, yy + a * Math.sin(q * f + o)); g.stroke();
    }
    g.strokeStyle = '#b98f5c66'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, top); g.stroke();
  }
  const s = g.createLinearGradient(x, y, x + w, y + h); s.addColorStop(0, '#ffffff38'); s.addColorStop(.5, '#ffffff00'); s.addColorStop(1, '#7a4e1c1f'); g.fillStyle = s; g.fillRect(x, y, w, h); g.restore();
  return cv;
}
const LOOK = { coffee: ['rgba(96,58,24,.72)', 'rgba(66,36,12,.55)'], juice: ['rgba(176,92,28,.62)', 'rgba(128,58,12,.5)'], soot: ['rgba(62,66,70,.66)', 'rgba(36,40,44,.5)'] };
/** Vẽ toàn bộ bụi và vết bẩn lúc chưa lau. */
function paintDirt(W, H, dpr, v, { dust, stains }) {
  const cv = layer(W * dpr, H * dpr), g = cv.getContext('2d'), rand = rng(23), shape = (list) => { const p = new Path2D(); for (const c of list) { const x = v.X(c.x), y = v.Y(c.y), r = c.r * v.s; p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); } return p; }; g.scale(dpr, dpr);
  const film = shape(dust); g.fillStyle = 'rgba(112,108,98,.40)'; g.fill(film);
  g.save(); g.clip(film); for (const c of dust) for (let i = 0; i < 26; i++) { const a = rand() * 7, d = Math.sqrt(rand()) * c.r * v.s; g.fillStyle = rand() < .5 ? 'rgba(70,66,58,.35)' : 'rgba(240,236,226,.40)'; g.beginPath(); g.arc(v.X(c.x) + d * Math.cos(a), v.Y(c.y) + d * Math.sin(a), .7 + rand() * 1.5, 0, 7); g.fill(); } g.restore(); // hạt bụi
  for (const s of stains) {
    // Vết đã khô: giữa nhạt, mép sẫm.
    const [fill, rim] = LOOK[s.kind], x = v.X(s.x), y = v.Y(s.y), r = s.r * v.s, body = shape(s.blobs); g.fillStyle = fill; g.fill(body);
    const q = g.createRadialGradient(x, y, r * .2, x, y, r); q.addColorStop(0, 'rgba(255,236,205,.30)'); q.addColorStop(.6, 'rgba(255,236,205,.05)'); q.addColorStop(1, rim); g.save(); g.clip(body); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  }
  return cv;
}
/** Khăn lau sợi nhỏ. lift: khăn đang nhấc khỏi mặt bàn. Mép khăn là đúng vùng lau được. */
function paintCloth(g, x, y, r, tilt, lift, off) {
  const R = r * (lift ? 1.05 : 1), rim = (k) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i * Math.PI / 24, q = R * k * (1 + .022 * Math.sin(a * 6 + 1) - .012 * Math.cos(a * 4)); g[i ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); } g.closePath(); };
  g.save(); g.translate(x, y); g.rotate(tilt); if (lift) g.globalAlpha = .78;
  g.shadowColor = '#16324a66'; g.shadowBlur = lift ? 26 : 9; g.shadowOffsetX = lift ? 10 : 2; g.shadowOffsetY = lift ? 16 : 4;
  const f = g.createRadialGradient(-R * .3, -R * .35, R * .1, 0, 0, R * 1.05); f.addColorStop(0, '#5aa4e0'); f.addColorStop(.65, '#2b7cc2'); f.addColorStop(1, '#1b5f9c'); rim(.985); g.fillStyle = f; g.fill(); g.shadowColor = 'transparent';
  g.save(); rim(.97); g.clip(); g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1; for (let i = -R; i < R; i += Math.max(6, R / 11)) { g.beginPath(); g.moveTo(i, -R); g.lineTo(i, R); g.moveTo(-R, i); g.lineTo(R, i); g.stroke(); } // sợi dệt
  g.strokeStyle = 'rgba(12,58,100,.32)'; g.lineWidth = Math.max(2, R * .035); g.lineCap = 'round'; for (const [a, b, c, d, e, h] of [[-.62, -.3, -.1, -.46, .5, -.14], [-.5, .36, .05, .18, .62, .42]]) { g.beginPath(); g.moveTo(a * R, b * R); g.quadraticCurveTo(c * R, d * R, e * R, h * R); g.stroke(); } g.restore(); // nếp gấp
  g.setLineDash([7, 6]); g.strokeStyle = off ? '#ffd166' : 'rgba(255,255,255,.75)'; g.lineWidth = off ? 3 : 2; rim(.86); g.stroke(); g.setLineDash([]); g.restore();
}

function wipeTask(ctx) {
  const lv = LEVELS2.zigzag[ctx.level], cfg = { ...ctx.cfg, peaks: lv.peaks }, pts = tablePoints(cfg), m = Math.min(cfg.width, cfg.height), tol = lv.tol * m, cloth = lv.cloth * m;
  const free=cfg.variant==='whole', zones=cfg.variant==='zones';
  const dirt=layDirt(pts,{cloth,perLeg:lv.perLeg,seed:11+(cfg.variant==='continuous'?cfg.round:0)});
  if(free){
    // Phủ cả hình chữ nhật bằng lưới bụi trong tầm khăn.
    dirt.dust=[];
    const nx=Math.ceil(cfg.width/(cloth*.42)),ny=Math.ceil(cfg.height/(cloth*.42));
    for(let i=0;i<=nx;i++) for(let j=0;j<=ny;j++) dirt.dust.push({x:cfg.width*(i/nx-.5),y:cfg.height*(j/ny-.5),r:cloth*.34});
  }
  if(zones){
    dirt.dust=[];
    dirt.stains=pts.slice(1).map(p=>({...p,kind:'coffee',r:cloth*.52,blobs:[{...p,r:cloth*.52}]}));
  }
  const mask = new WipeMask(dirt, cloth), W = windows(ctx), last = pts.length - 1;
  let phase = 'approach', next = 0, hold = null, prev = null, legIn = 0, legN = 0; // phase: approach khăn đang nhấc, track đang lau theo đường, extra lau nốt
  let art = null, seen = null, tilt = 0, fx = [], stale = true;                    // chỉ dùng để vẽ
  ctx.config = { width: cfg.width, height: cfg.height, peaks: cfg.peaks, direction: cfg.dir, spacing: cfg.width / (cfg.peaks + 1), tolerance: tol, templateLength: polyLength(pts), clothRadius: cloth, cleanTarget: lv.need, stains: dirt.stains.length };
  ctx.pts = pts; ctx.tol = tol; ctx.mask = mask;
  const pop = (p, s, kind) => fx.push({ ...p, s, kind, at: performance.now() });
  const say = () => {
    if (phase === 'approach') return ctx.say(next === 0 ? 'Đưa khăn tới điểm Bắt đầu' : `Đưa khăn về lại điểm số ${next - 1}`, next === 0 ? 'Khăn đang nhấc lên, tới nơi mới đặt xuống lau.' : 'Khăn đặt xuống đúng chỗ đã dừng rồi lau tiếp.');
    if(free) return ctx.say('Lau tự do trên mặt bàn','Lau các vùng còn bẩn đến vạch mục tiêu.');
    if(zones && phase==='track') return ctx.say('Chà sạch vùng số '+next);
    if (phase === 'extra') return ctx.say('Lau nốt những vết còn lại', `Cần sạch ít nhất ${lv.need}% mặt bàn. Đưa khăn qua các chỗ được khoanh tròn.`);
    ctx.say(`Lau tới điểm số ${next}`, 'Đi theo đường nét đứt, qua lần lượt từng điểm.');
  };
  const self = {
    score: 0,
    resume() { phase = 'approach'; hold = prev = null; say(); },
    halt() { if (phase === 'track' || phase === 'extra') { W.end(); phase = 'approach'; } prev = null; },
    frame(t, dt, p) {
      W.seen(t);
      if (phase === 'done') return;
      if (phase === 'approach') {
        if (dist(p, pts[Math.max(0, next - 1)]) > tol) { hold = null; return; }
        hold ??= t; if (t - hold < 0.25) return;
        W.begin(t); if (next === 0) { ctx.events.push({ kind: 'reach', i: 0, t, x: p.x, y: p.y }); next = 1; }
        phase = free || next > last ? 'extra' : 'track'; prev = { ...p }; say(); return;
      }
      // Lau đoạn từ vị trí trước tới vị trí này. Khăn chỉ di chuyển theo tay, không tự chạy.
      const r = mask.wipe(prev, p); if (dist(prev, p) > 1e-9) { const a = Math.max(-.22, Math.min(.22, (p.x - prev.x) / cloth * 1.6)); tilt += (a - tilt) * Math.min(1, dt * 6); }
      prev = { ...p };
      if (r) { seen = seen ? { i0: Math.min(seen.i0, r.i0), i1: Math.max(seen.i1, r.i1), j0: Math.min(seen.j0, r.j0), j1: Math.max(seen.j1, r.j1) } : r; stale = true; for (const i of r.done) { self.score += 10; ctx.events.push({ kind: 'stain', t, i }); pop(dirt.stains[i], '+10', 'clean'); } }
      if (phase === 'track') {
        const inPath = segDist(p, pts[next - 1], pts[next]) <= tol; legN++; if (inPath) legIn++;
        if (inPath) say(); else ctx.say('Đưa khăn về lại đường nét đứt', 'Không cần vội. Lau theo đường để qua đủ các điểm.');
        // Chỉ điểm kế tiếp mới được tính, nên không thể đi tắt tới đích.
        if (dist(p, pts[next]) <= tol && (!zones || mask.stains[next-1].done)) {
          const good = legIn / legN >= 0.8, pt = good ? 15 : 10; ctx.events.push({ kind: 'reach', i: next, t, x: p.x, y: p.y, good }); self.score += pt; pop(pts[next], `+${pt}`, 'point'); legIn = legN = 0; next++;
          if (next > last) { phase = 'extra'; say(); }
        }
      }
      if (phase === 'extra' && mask.percent >= lv.need) { phase = 'done'; W.end(); ctx.finish(); }
    },
    progress: () => free?mask.percent/lv.need:Math.max(0, next - 1) / last,
    stat() {
      const prev = ctx.previous, include = !prev || next > 0;
      const dirty = (prev?.dirty ?? 0) + (include ? mask.total : 0);
      const cleaned = (prev?.cleaned ?? 0) + (include ? mask.clean : 0);
      const points = (prev?.points ?? 0) + Math.max(0, next - 1);
      const count = (prev?.total ?? 0) + (include ? last : 0);
      return html`<span><small>Điểm số</small>${self.score+(ctx.prior||0)}</span>
        <span><small>${prev?'Sạch tổng cộng':'Mặt bàn sạch'}</small>${percent(dirty ? 100*cleaned/dirty : 0)}%</span>
        ${!free && html`<span><small>Điểm đã qua</small>${points}/${count}</span>`}
        <span><small>Đã xong</small>${(cfg.round||0)+(phase==='done'?1:0)} bàn</span>`;
    },
    view: (w, h) => boxView(w, h, cfg.width + 2.5 * cloth, cfg.height + 2.5 * cloth, [EDGE + 8, HUD + 8, w - EDGE - 8, h - EDGE - 8]),
    draw(g, v, p, state) {
      const now = performance.now(), dpr = devicePixelRatio, key = `${v.W}×${v.H}×${v.s}×${dpr}`, end = state === 'done';
      if (art?.key !== key) { // đổi cỡ cửa sổ thì vẽ lại các lớp nền, phần đã lau giữ nguyên
        art = { key, table: paintTable(v.W, v.H, dpr), dirt: paintDirt(v.W, v.H, dpr, v, dirt), mask: art?.mask ?? layer(mask.nx, mask.ny), mix: layer(v.W * dpr, v.H * dpr) };
        seen = { i0: 0, i1: mask.nx - 1, j0: 0, j1: mask.ny - 1 }; stale = true;
      }
      if (stale) { // chép phần bẩn còn lại của mặt nạ sang độ trong suốt của lớp vết bẩn
        if (seen) {
          const { i0, i1, j0, j1 } = seen, mg = art.mask.getContext('2d'), im = mg.createImageData(i1 - i0 + 1, j1 - j0 + 1);
          for (let j = j0, q = 3; j <= j1; j++) for (let i = i0; i <= i1; i++, q += 4) im.data[q] = 255 * mask.left[j * mask.nx + i];
          mg.putImageData(im, i0, j0); seen = null;
        }
        const x = art.mix.getContext('2d'), k = mask.cell * v.s * dpr, W0 = mask.nx * k, H0 = mask.ny * k;
        x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, art.mix.width, art.mix.height); x.drawImage(art.dirt, 0, 0); x.globalCompositeOperation = 'destination-in';
        // Lưới có trục y hướng lên, còn canvas hướng xuống, nên lật dọc khi ghép.
        x.save(); x.translate(v.X(mask.x0) * dpr, v.Y(mask.y0) * dpr); x.scale(1, -1); x.drawImage(art.mask, 0, 0, W0, H0); x.restore(); stale = false;
      }
      g.drawImage(art.table, 0, 0, v.W, v.H); g.drawImage(art.mix, 0, 0, v.W, v.H);
      // Đường hướng dẫn: hai mép vùng cho phép, nét đứt ở giữa và mũi tên trên từng đoạn.
      const X = (q) => v.X(q.x), Y = (q) => v.Y(q.y), line = (a, b) => { g.beginPath(); for (let i = a; i <= b; i++) g[i > a ? 'lineTo' : 'moveTo'](X(pts[i]), Y(pts[i])); g.stroke(); };
      if(!free){
      g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.20)'; g.lineWidth = 2 * tol * v.s; line(0, last);
      g.setLineDash([13, 12]); g.strokeStyle = '#0b5fa8'; g.lineWidth = 4; if (next <= last) line(Math.max(0, next - 1), last); g.setLineDash([]); g.lineCap = 'butt';
      for (let j = Math.max(0, next - 1); j < last; j++) { const a = pts[j], b = pts[j + 1], an = Math.atan2(Y(b) - Y(a), X(b) - X(a)); g.save(); g.translate((X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2); g.rotate(an); g.fillStyle = '#0b5fa8'; g.beginPath(); g.moveTo(15, 0); g.lineTo(-9, 11); g.lineTo(-9, -11); g.closePath(); g.fill(); g.restore(); }
      }
      if (phase === 'extra' || (next > last && !end)) mask.stains.forEach((z, i) => { if (z.done) return; const c = dirt.stains[i]; circle(g, X(c), Y(c), c.r * v.s + 8 + 3 * Math.sin(now / 260), null, '#c77700', 3); });
      const run = state === 'run', at = run || end ? p : { x: 0, y: 0 }, lift = !run || phase === 'approach', off = run && phase === 'track' && next <= last && segDist(p, pts[next - 1], pts[next]) > tol;
      if (!end) { const r = cloth * v.s, k = r * .55; paintCloth(g, Math.max(k, Math.min(v.W - k, X(at))), Math.max(k, Math.min(v.H - k, Y(at))), r, tilt, lift, off); }
      // Các điểm vẽ trên khăn để lúc nào cũng nhìn thấy điểm cần tới.
      const pr = Math.max(14, Math.min(24, tol * v.s * .5));
      pts.forEach((q, i) => {
        if(free && (i || next)) return;
        const x = X(q), y = Y(q);
        if (i < next) tick(g, x, y, pr * .85);
        else if (i === next) { circle(g, x, y, pr + 9 + 3 * Math.sin(now / 260), null, '#e0a800', 4); circle(g, x, y, pr, '#ffc93c', '#8a5f00', 3); text(g, i ? String(i) : '', x, y, { size: pr * .95 }); }
        else { g.globalAlpha = .62; circle(g, x, y, pr * .85, '#fff', C.ink2, 1.5); text(g, String(i), x, y, { size: pr * .8, color: C.ink2 }); g.globalAlpha = 1; }
        const tag = i === 0 && next === 0 ? 'Bắt đầu' : i === last && next <= last ? 'Kết thúc' : ''; if (tag) { const ly = y + pr + 24; g.font = '600 18px Bahnschrift, "Segoe UI", sans-serif'; const w = g.measureText(tag).width + 20; g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.roundRect(x - w / 2, ly - 14, w, 28, 8); g.fill(); text(g, tag, x, ly, { size: 18, color: i ? C.green : C.blue }); }
      });
      fx = fx.filter((f) => now - f.at < 900);
      for (const f of fx) { const u = (now - f.at) / 900; g.globalAlpha = 1 - u; if (f.kind === 'clean') for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6, d = 16 + 34 * u; circle(g, X(f) + d * Math.cos(a), Y(f) + d * Math.sin(a), 4 * (1 - u) + 1, '#fff', '#57a97a', 1.5); } text(g, f.s, X(f) + (f.kind === 'clean' ? 34 : -34), Y(f) - 40 - 24 * u, { size: 26, color: '#12633a' }); g.globalAlpha = 1; }
      // Thanh độ sạch, có vạch đánh dấu mức cần đạt.
      const bw = Math.min(420, v.W * .46), bx = (v.W - bw) / 2 + 60, by = 21, pc = mask.percent; text(g, ctx.previous?'Bàn này':'Độ sạch', bx - 16, by + 9, { size: 18, align: 'right' });
      g.fillStyle = '#dfe9f2'; g.beginPath(); g.roundRect(bx, by, bw, 18, 9); g.fill(); if (pc > 0) { g.fillStyle = pc >= lv.need ? C.green : '#2e9e5b'; g.beginPath(); g.roundRect(bx, by, Math.max(18, bw * pc / 100), 18, 9); g.fill(); }
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(bx + bw * lv.need / 100, by - 5); g.lineTo(bx + bw * lv.need / 100, by + 23); g.stroke(); text(g, `${percent(pc)}%`, bx + bw + 16, by + 9, { size: 20, align: 'left' });
    },
  };
  return self;
}

const percent = v => (+v.toFixed(3)).toLocaleString('vi-VN', {maximumFractionDigits:1});
export const WIPE = {
  type: 'wipeGame', group: 'zigzag', dims: 2, wide: true, title: TYPE.wipeGame, create: wipeTask,
  metrics(s,e,c) {
    // Với đường dọc và đường theo hàng, đếm số lần đảo hướng trên trục ngang.
    const horizontal=['vertical','rows'].includes(c.cfg.variant);
    const rotate=p=>({x:p.y,y:-p.x});
    const samples=horizontal?s.map(([t,x,y,g])=>[t,y,-x,g]):s;
    const events=horizontal?e.map(p=>p.kind==='reach'?{...p,...rotate(p)}:p):e;
    const m=zigzagMetrics(samples,events,{pts:horizontal?c.pts.map(rotate):c.pts,tol:c.tol,height:horizontal?c.config.width:c.config.height});
    // Mốc 0 chỉ để đặt khăn xuống trước khi đi tới điểm số 1.
    m.points = Math.max(0, m.points - 1);
    m.pointsTotal--;
    return {...m,clean:+c.mask.percent.toFixed(3),dirtyArea:c.mask.total,cleanedArea:c.mask.clean,stainsDone:c.mask.stainsDone,pauses:c.pauses};
  },
};
