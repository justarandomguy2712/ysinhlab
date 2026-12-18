// Ba bài kiểm tra và trò chơi. Mọi vị trí tính bằng đơn vị đo (cm hoặc count) so với mốc 0.
import { html } from './ui.js';
import { romMetrics, speedMetrics, controlMetrics, gameMetrics, fmt, TYPE } from './metrics.js';

// Màu ARMOTION V2.0: tay cầm đỏ, mục tiêu vàng, xanh lá chỉ khi hoàn thành mục tiêu.
const C = { ink: '#20252D', ink2: '#64748B', line: '#E5E7EB', red: '#C8102E', redD: '#A50D25', gold: '#F4C400', goldD: '#B38F00', goldL: '#FFF3B8', ok: '#16A36E', okD: '#0E7A51', okL: '#D3F1E4', track: '#EEF0F3' };
const HF = '"Be Vietnam Pro", "Segoe UI", sans-serif';
const text = (g, s, x, y, { size = 18, color = C.ink, align = 'center', weight = 600, font = HF } = {}) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const rr = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
const circle = (g, x, y, r, fill, stroke) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
const dist = (ctx, v) => `${fmt(v, ctx.unit === 'cm' ? 1 : 0)} ${ctx.unit}`;
const rand = (a, b) => a + Math.random() * (b - a);

function track(g, v, ctx, y) {
  rr(g, v.x(-ctx.span) - 10, y - 9, v.x(ctx.span) - v.x(-ctx.span) + 20, 18, 9, C.track);
  rr(g, v.x(-ctx.L), y - 9, v.x(ctx.R) - v.x(-ctx.L), 18, 9, C.goldL);
  g.strokeStyle = C.ink2; g.lineWidth = 2; g.beginPath(); g.moveTo(v.x(0), y - 26); g.lineTo(v.x(0), y + 26); g.stroke();
}
const knob = (g, x, y) => { circle(g, x, y, 25, '#fff'); circle(g, x, y, 22, C.red); circle(g, x, y, 7, '#fff'); };

function rom(ctx) {
  const N = ctx.plan.romReps, order = Array.from({ length: N * 2 }, (_, i) => i % 2 ? 'R' : 'L'); let i = 0, t0 = 0, best = 0, away = false; const past = { L: 0, R: 0 };
  const say = () => order[i] === 'L' ? ctx.say('Sang TRÁI hết mức thoải mái, rồi trở về giữa', 'Di chuyển chậm và đều. Không cố quá sức.') : ctx.say('Sang PHẢI hết mức thoải mái, rồi trở về giữa', 'Di chuyển chậm và đều. Không cố quá sức.');
  return {
    resume(t) { t0 = t; best = 0; away = false; say(); },
    frame(t, dt, pos) {
      const side = order[i], s = side === 'L' ? -1 : 1, lim = side === 'L' ? ctx.L : ctx.R, p = pos * s; best = Math.max(best, p);
      if (p > lim * 0.3) away = true;
      if (away && p < lim * 0.08) { ctx.events.push({ side, t0, t1: t }); past[side] = Math.max(past[side], best); i++; t0 = t; best = 0; away = false; if (i === order.length) ctx.finish(); else say(); }
    },
    progress: () => i / order.length,
    stat: () => html`<span><small>Lần</small>${Math.min(N, Math.floor(i / 2) + 1)}/${N}</span>`,
    draw(g, v, pos, state) {
      const y = v.H * .6, side = order[Math.min(i, order.length - 1)], s = side === 'L' ? -1 : 1; track(g, v, ctx, y);
      if (state === 'run') {
        g.fillStyle = away ? '#CBD2DB' : C.red; const ax = v.x(0) + s * v.W * .2, a = 46; g.beginPath(); g.moveTo(ax + s * a, y - 130); g.lineTo(ax - s * a * .2, y - 130 - a); g.lineTo(ax - s * a * .2, y - 130 - 16); g.lineTo(ax - s * a * 1.6, y - 130 - 16); g.lineTo(ax - s * a * 1.6, y - 130 + 16); g.lineTo(ax - s * a * .2, y - 130 + 16); g.lineTo(ax - s * a * .2, y - 130 + a); g.fill();
      }
      for (const [k, d] of [['L', -1], ['R', 1]]) if (past[k]) { const x = v.x(past[k] * d); g.strokeStyle = C.redD; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x, y + 34); g.stroke(); text(g, 'Xa nhất ' + dist(ctx, past[k]), x, y + 54, { size: 17 }); }
      knob(g, v.x(pos), y); text(g, dist(ctx, Math.abs(pos)), v.x(pos), y - 52, { size: 28 });
    },
  };
}

function speed(ctx) {
  const N = ctx.plan.speedTrials, A = -0.6 * ctx.L, B = 0.6 * ctx.R, tol = 0.06 * ctx.range; let i = 0, mode = 'ready', since = 0, wait = 1, t0 = 0, enter = null, tr;
  const from = () => i % 2 ? B : A, to = () => i % 2 ? A : B;
  const ready = (t) => { mode = 'ready'; since = t; wait = rand(0.9, 1.8); enter = null; };
  const add = (ok, t1) => { ctx.events.push({ from: tr.from, to: tr.to, t0, t1, ok }); i++; if (i >= N) ctx.finish(); };
  return {
    resume: ready,
    frame(t, dt, pos) {
      if (mode === 'ready') {
        if (Math.abs(pos - from()) > tol) { since = t; ctx.say(`Đưa tay cầm đến điểm A (bên ${from() < 0 ? 'trái' : 'phải'})`); } else ctx.say('Giữ ở A, chờ tín hiệu', 'Khi điểm B sáng vàng, di chuyển nhanh đến B.');
        if (t - since > wait) { mode = 'go'; t0 = t; tr = { from: pos, to: to() }; ctx.say('ĐI! Di chuyển đến B', 'Nhanh trong mức thoải mái.'); }
      } else {
        if (Math.abs(pos - to()) <= tol) enter ??= t; else enter = null;
        if (enter != null && t - enter >= 0.25) { add(true, enter); ready(t); } else if (t - t0 > 10) { add(false, t); ready(t); }
      }
    },
    progress: () => i / N, stat: () => html`<span><small>Lượt</small>${Math.min(N, i + 1)}/${N}</span>`,
    draw(g, v, pos) {
      const y = v.H * .55, go = mode === 'go', w = Math.max(34, v.x(tol) - v.x(0)); track(g, v, ctx, y);
      for (const [p, s, on] of [[from(), 'A', !go], [to(), 'B', go]]) { const isB = s === 'B'; circle(g, v.x(p), y, w, on ? (isB ? C.gold : C.goldL) : '#F1F3F5'); g.lineWidth = 3; circle(g, v.x(p), y, w, null, isB ? C.goldD : C.ink2); text(g, s, v.x(p), y - w - 34, { size: 44, color: isB ? C.redD : C.ink }); }
      knob(g, v.x(pos), y); text(g, dist(ctx, Math.abs(to() - from())), v.W / 2, y + 90, { size: 18, color: C.ink2, weight: 400 }); text(g, 'Khoảng cách A–B', v.W / 2, y + 66, { size: 17, color: C.ink2, weight: 400 });
    },
  };
}

function control(ctx) {
  const N = ctx.plan.controlTargets, tol = 0.055 * ctx.range, HOLD = 0.6, LIMIT = 6; let cur = null, nextAt = 0, enter = null, flash = null, run = 0, last = 0;
  const pickTarget = (pos) => { let x, n = 0; do { let s = Math.random() < .5 ? -1 : 1; if (run >= 2) s = -last; x = s * rand(.3, .85) * (s < 0 ? ctx.L : ctx.R); n++; } while (Math.abs(x - pos) < .2 * ctx.range && n < 40); const s = Math.sign(x); run = s === last ? run + 1 : 1; last = s; return x; };
  const end = (t, hit) => { ctx.events.push({ from: cur.from, x: cur.x, t0: cur.t0, tEnter: hit ? enter : null, t1: t, hit }); flash = { x: cur.x, hit, t }; cur = null; enter = null; nextAt = t + rand(.6, 1.2); if (ctx.events.length >= N) ctx.finish(); };
  return {
    resume(t) { cur = null; enter = null; nextAt = t + .8; },
    frame(t, dt, pos) {
      if (flash && t - flash.t > .5) flash = null;
      if (!cur) { ctx.say('Chờ mục tiêu xuất hiện'); if (t >= nextAt) cur = { x: pickTarget(pos), from: pos, t0: t }; return; }
      ctx.say('Đưa con trỏ vào mục tiêu và giữ yên', 'Vòng xanh đầy là hoàn thành.');
      if (Math.abs(pos - cur.x) <= tol) { enter ??= t; if (t - enter >= HOLD) end(t, true); } else enter = null;
      if (cur && t - cur.t0 > LIMIT) end(t, false);
      if (cur) cur.p = enter != null ? (t - enter) / HOLD : 0;
    },
    progress: () => ctx.events.length / N, stat: () => html`<span><small>Hoàn thành</small>${ctx.events.filter((e) => e.hit).length}</span><span><small>Còn lại</small>${N - ctx.events.length}</span>`,
    draw(g, v, pos) {
      const y = v.H * .5, w = Math.max(36, v.x(tol) - v.x(0)); track(g, v, ctx, y);
      if (cur) { const x = v.x(cur.x); circle(g, x, y, w, C.goldL); g.lineWidth = 3; circle(g, x, y, w, null, C.goldD); if (cur.p) { g.lineWidth = 12; g.strokeStyle = C.ok; g.beginPath(); g.arc(x, y, w + 9, -Math.PI / 2, -Math.PI / 2 + Math.min(1, cur.p) * 2 * Math.PI); g.stroke(); } }
      if (flash) text(g, flash.hit ? 'Đạt' : 'Hết giờ', v.x(flash.x), y - w - 36, { size: 30, color: flash.hit ? C.okD : C.ink2 });
      knob(g, v.x(pos), y);
    },
  };
}

// Trò chơi: giỏ hứng quả. Mục tiêu luôn nằm trong giới hạn đã hiệu chỉnh.
export const LEVELS = {
  1: { name: 'Cơ bản', desc: 'Quả rơi chậm, gần vị trí giữa.', f: [.18, .48], w: .11, fall: 5.5, sway: 0 },
  2: { name: 'Trung bình', desc: 'Quả ở xa hơn và rơi nhanh hơn.', f: [.38, .78], w: .09, fall: 4.3, sway: 0 },
  3: { name: 'Nâng cao', desc: 'Quả đung đưa khi rơi, giỏ nhỏ hơn.', f: [.3, .85], w: .07, fall: 4, sway: .1 },
};
const FRUIT = [0, 1, 0, 1]; // 1: quả có cuống dài, để các lượt trông khác nhau
function game(ctx) {
  const lv = LEVELS[ctx.level], T = ctx.plan.gameSeconds, w = lv.w * ctx.range; let it = null, nextAt = .5, pops = [], last = 0, run = 0, n = 0;
  const self = {
    score: 0,
    resume(t) { it = null; nextAt = t + .6; ctx.say('Đưa giỏ đỏ đến hứng quả vàng', 'Di chuyển sớm, không cần vội.'); },
    frame(t, dt, pos) {
      pops = pops.filter((p) => t - p.t < 1);
      if (!it) {
        if (t >= T) return ctx.finish();
        if (t >= nextAt) {
          let x, tries = 0; do { let s = Math.random() < .5 ? -1 : 1; if (run >= 2) s = -last; x = s * rand(...lv.f) * (s < 0 ? ctx.L : ctx.R); } while (Math.abs(x - pos) < w * 1.6 && ++tries < 40);
          const s = Math.sign(x); run = s === last ? run + 1 : 1; last = s; it = { x0: x, x, from: pos, t0: t, kind: FRUIT[n++ % 4] };
        }
        return;
      }
      it.u = Math.max(0, (t - it.t0 - .6) / lv.fall);
      const lim = it.x0 < 0 ? ctx.L : ctx.R; if (lv.sway) it.x = Math.sign(it.x0) * Math.min(lim * .95, Math.abs(it.x0 + Math.sin(it.u * 6) * lv.sway * lim));
      if (it.u >= 1) {
        const d = Math.abs(it.x - pos), hit = d <= w, pts = hit ? (d < w / 3 ? 15 : 10) : 0; self.score += pts;
        ctx.events.push({ from: it.from, x: it.x, t0: it.t0, t1: t, hit }); pops.push({ x: it.x, t, at: performance.now() / 1000, s: hit ? `+${pts}` : 'Trượt', hit }); it = null; nextAt = t + .5;
      }
    },
    progress: (t) => t / T, stat: (t) => html`<span><small>Điểm</small>${self.score}</span><span><small>Thời gian</small>${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} / ${Math.floor(T / 60)}:${String(T % 60).padStart(2, '0')}</span><span><small>Mục tiêu</small>${ctx.events.filter((e) => e.hit).length}/${ctx.events.length}</span>`,
    draw(g, v, pos) {
      const { W, H } = v, top = H * .16, ground = H - 34, by = ground - 46;
      g.fillStyle = '#F7F8FA'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(v.x(-ctx.span), 0, v.x(ctx.span) - v.x(-ctx.span), ground);
      // Đường tham chiếu: vùng thoải mái (vàng nhạt), mốc giữa và hai giới hạn đã hiệu chỉnh
      g.fillStyle = C.goldL; g.fillRect(v.x(-ctx.L), ground, v.x(ctx.R) - v.x(-ctx.L), 10);
      g.fillStyle = '#E5E7EB'; g.fillRect(0, ground + 10, W, H);
      g.strokeStyle = '#CBD2DB'; g.lineWidth = 1.5; g.setLineDash([6, 8]); for (const u of [-ctx.L, ctx.R]) { g.beginPath(); g.moveTo(v.x(u), top * .6); g.lineTo(v.x(u), ground); g.stroke(); } g.setLineDash([]);
      g.strokeStyle = C.ink2; g.lineWidth = 2; g.beginPath(); g.moveTo(v.x(0), ground); g.lineTo(v.x(0), ground + 22); g.stroke();
      text(g, 'Trái', v.x(-ctx.L), top * .45, { size: 15, color: C.ink2, weight: 500 }); text(g, 'Phải', v.x(ctx.R), top * .45, { size: 15, color: C.ink2, weight: 500 }); text(g, '0', v.x(0), ground + 32, { size: 14, color: C.ink2 });
      if (it) {
        const x = v.x(it.x), y = top + (it.u || 0) * (by - top); g.setLineDash([4, 10]); g.strokeStyle = '#94A3B8'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 26); g.lineTo(x, by); g.stroke(); g.setLineDash([]);
        circle(g, x, y, 24, C.gold); g.lineWidth = 2.5; circle(g, x, y, 24, null, C.goldD); circle(g, x - 8, y - 8, 6, '#ffffffaa');
        g.strokeStyle = '#6B4A2B'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 4, y - (it.kind ? 38 : 32)); g.stroke(); g.fillStyle = '#4D8B5C'; g.beginPath(); g.ellipse(x + 14, y - 31, 11, 5, -.4, 0, 7); g.fill();
      }
      const bx = v.x(pos), bw = Math.max(30, v.x(w) - v.x(0)), hit = pops.some((p) => p.hit && performance.now() / 1000 - p.at < .45);
      const body = hit ? C.ok : C.red, rim = hit ? C.okD : C.redD;
      g.strokeStyle = rim; g.lineWidth = 6; g.beginPath(); g.ellipse(bx, by + 4, bw * .72, 40, 0, Math.PI, 0); g.stroke();
      g.beginPath(); g.moveTo(bx - bw, by); g.lineTo(bx + bw, by); g.lineTo(bx + bw * .78, by + 48); g.lineTo(bx - bw * .78, by + 48); g.closePath(); g.fillStyle = body; g.fill();
      g.strokeStyle = '#ffffff55'; g.lineWidth = 2; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(bx - bw + i * 4, by + i * 16); g.lineTo(bx + bw - i * 4, by + i * 16); g.stroke(); }
      rr(g, bx - bw - 5, by - 7, bw * 2 + 10, 14, 7, rim);
      for (const p of pops) text(g, p.s, v.x(p.x), by - 70, { size: 34, color: p.hit ? C.okD : C.ink2 });
    },
  };
  return self;
}

export const DEFS = {
  rom: { type: 'rom', title: TYPE.rom, create: rom, metrics: romMetrics, next: { label: 'Tiếp: Tốc độ vận động', hash: '#/p/assess' }, short: 'Sang trái và phải hết mức thoải mái, trở về giữa sau mỗi lần.', goal: 'Đo khoảng cách xa nhất mỗi bên. ROM = trái + phải.' },
  speed: { type: 'speed', title: TYPE.speed, create: speed, metrics: speedMetrics, next: { label: 'Tiếp: Kiểm soát vận động', hash: '#/p/assess' }, short: 'Chờ điểm B sáng vàng, rồi đi từ A đến B.', goal: 'Đo quãng đường, thời gian và tốc độ. V = S / t.' },
  control: { type: 'control', title: TYPE.control, create: control, metrics: controlMetrics, next: { label: 'Tiếp: Trò chơi', hash: '#/p/game' }, short: 'Đưa con trỏ vào mục tiêu và giữ yên trong chốc lát.', goal: 'Đo độ chính xác, phản hồi, độ ổn định và độ mượt.' },
  game: { type: 'game', title: TYPE.game, create: game, metrics: gameMetrics, next: { label: 'Xem kết quả buổi tập', hash: '#/p/finish' } },
};
