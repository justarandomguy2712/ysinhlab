// Biểu đồ SVG gọn nhẹ, chạy được khi không có mạng.
import { html, mount, $ } from './ui.js';
import { fmt } from "./metrics.js";
import { minOf, maxOf } from "./signal.js";

function ticks(lo, hi, n = 4) {
  const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw - 1e-9);
  const out = []; for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step - 1e-9; v += step) out.push(Math.round(v / step) * step); return out;
}
const dec = (t) => { const s = Math.abs(t[1] - t[0]); return s >= 1 ? 0 : s >= .1 ? 1 : 2; };

/** series: [{name, color, points: [{i, label, y, full}]}], n: số vị trí trên trục ngang. */
export function lineChart(el, { title, unit, d = 1, series, labels, zero = true }) {
  const all = series.flatMap((s) => s.points.map((p) => p.y));
  if (!all.length) return mount(el, html`<h3>${title}</h3><p class="muted small">Chưa có dữ liệu phù hợp với bộ lọc.</p>`);
  const W = 560, H = 240, l = 48, r = 58, t = 14, b = 30, T = ticks(zero ? Math.min(0, minOf(all)) : minOf(all), maxOf(all) || 1), lo = T[0], hi = T.at(-1), n = labels.length;
  const X = (i) => n < 2 ? (l + W - r) / 2 : l + i * (W - l - r) / (n - 1), Y = (v) => H - b - (v - lo) / (hi - lo) * (H - t - b), every = Math.ceil(n / 8), dd = dec(T);
  const ends = series.filter((s) => s.points.length).map((s) => ({ s, p: s.points.at(-1) }));
  const clash = ends.length > 1 && Math.abs(Y(ends[0].p.y) - Y(ends[1].p.y)) < 15 && ends[0].p.i === ends[1].p.i;
  mount(el, html`<h3>${title}${unit && html` <span class="muted small">(${unit})</span>`}</h3>
    ${series.length > 1 && html`<div class="legend">${series.map((s) => html`<span><i class="key" style="background:${s.color}"></i>${s.name}</span>`)}</div>`}
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} qua các buổi">
    ${T.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="#e1e8ed"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dd)}</text>`)}
    ${labels.map((s, i) => (n - 1 - i) % every === 0 && html`<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${s}</text>`)}
    <path class="cross" stroke="#4b6377" d=""/>
    ${series.map((s) => html`<path d="${s.points.map((p, i) => `${i ? 'L' : 'M'}${X(p.i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${s.points.map((p) => html`<circle cx="${X(p.i)}" cy="${Y(p.y)}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`)}`)}
    ${!clash && ends.map(({ p }) => html`<text class="end" x="${X(p.i) + 9}" y="${Y(p.y) + 4}">${fmt(p.y, d)}</text>`)}
    </svg><div class="tip" hidden></div></div>`);
  const box = $('.chart', el), tip = $('.tip', el), cross = $('.cross', el);
  box.onpointermove = (e) => {
    const R = box.getBoundingClientRect(), k = W / R.width, mx = (e.clientX - R.left) * k, i = Math.max(0, Math.min(n - 1, n < 2 ? 0 : Math.round((mx - l) / (W - l - r) * (n - 1))));
    const hit = series.map((s) => [s, s.points.find((p) => p.i === i)]).filter((h) => h[1]); if (!hit.length) { tip.hidden = true; return; }
    cross.setAttribute('d', `M${X(i)} ${t}V${H - b}`); tip.hidden = false;
    mount(tip, html`${hit[0][1].full}<br>${hit.map(([s, p]) => html`<i class="key" style="background:${s.color}"></i>${s.name}: <b>${fmt(p.y, d)} ${unit}</b><br>`)}`);
    tip.style.left = Math.max(90, Math.min(R.width - 90, X(i) / k)) + 'px'; tip.style.top = (Math.min(...hit.map((h) => Y(h[1].y))) / k - 12) + 'px';
  };
  box.onpointerleave = () => { tip.hidden = true; cross.setAttribute('d', ''); };
}

/** Vị trí tay cầm theo thời gian; ngắt nét ở chỗ tạm dừng. */
export function traceChart(el, samples, unit) {
  if (samples.length < 2) return mount(el, html`<p class="muted small">Không có dữ liệu chuyển động.</p>`);
  const W = 1100, H = 230, l = 56, r = 14, t = 12, b = 32, end = samples.at(-1)[0] || 1, ys = samples.map((s) => s[1]), m = Math.max(maxOf(ys), -minOf(ys), 1e-6), T = ticks(-m, m, 4), lo = T[0], hi = T.at(-1), dd = dec(T);
  const X = (v) => l + v / end * (W - l - r), Y = (v) => H - b - (v - lo) / (hi - lo) * (H - t - b), step = Math.max(1, Math.floor(samples.length / 1500));
  let d = '', seg; samples.forEach((s, i) => { if (i % step && s[2] === seg) return; d += `${s[2] === seg ? 'L' : 'M'}${X(s[0]).toFixed(1)} ${Y(s[1]).toFixed(1)}`; seg = s[2]; });
  const tx = ticks(0, end, 8).filter((v) => v <= end);
  mount(el, html`<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Vị trí tay cầm theo thời gian">
    ${T.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dd)}</text>`)}
    ${tx.map((v) => html`<text x="${X(v)}" y="${H - 10}" text-anchor="middle">${fmt(v, dec(tx.length > 1 ? tx : [0, 1]))} s</text>`)}
    <path d="${d}" fill="none" stroke="#1f6fc4" stroke-width="2" stroke-linejoin="round"/><circle r="4.5" fill="#1f6fc4" stroke="#fff" stroke-width="2" visibility="hidden"/></svg><div class="tip" hidden></div></div>
    <p class="muted small">Trục dọc: vị trí (${unit}), dương là bên phải, âm là bên trái. Trục ngang: thời gian đo.</p>`);
  const box = $('.chart', el), tip = $('.tip', el), dot = $('circle', el);
  box.onpointermove = (e) => {
    const R = box.getBoundingClientRect(), k = W / R.width, at = ((e.clientX - R.left) * k - l) / (W - l - r) * end;
    let a = 0, z = samples.length - 1; while (a < z) { const c = (a + z) >> 1; if (samples[c][0] < at) a = c + 1; else z = c; }
    const s = samples[a]; dot.setAttribute('visibility', 'visible'); dot.setAttribute('cx', X(s[0])); dot.setAttribute('cy', Y(s[1])); tip.hidden = false;
    tip.textContent = `${fmt(s[0], 2)} s · ${fmt(s[1], unit === 'cm' ? 2 : 0)} ${unit}`; tip.style.left = Math.max(80, Math.min(R.width - 80, X(s[0]) / k)) + 'px'; tip.style.top = Y(s[1]) / k - 10 + 'px';
  };
  box.onpointerleave = () => { tip.hidden = true; dot.setAttribute('visibility', 'hidden'); };
}
