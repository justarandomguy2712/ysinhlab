// Biểu đồ SVG gọn nhẹ, chạy được khi không có mạng.
import { html, raw, mount, $ } from './ui.js';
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

// Tư thế theo thời gian. rows: [giây, trạng thái (0 mất nhận diện, 1 đạt, 2 lệch), lệch góc đầu, lệch góc vai, lệch ngang đầu].
// Hai biểu đồ riêng vì khác đơn vị (độ và % độ rộng vai), không dùng hai trục tung.
const PSTATE = [['#b9c9d6', 'Mất nhận diện'], ['#1d7f49', 'Đạt'], ['#c77700', 'Cần điều chỉnh']];
export function postureChart(el, rows, thr) {
  if (!rows?.length) return mount(el, html`<p class="muted small">Không có dữ liệu tư thế cho bài này.</p>`);
  const end = Math.max(rows.at(-1)[0], 1), W = 1100, l = 56, r = 14, X = (t) => l + t / end * (W - l - r), tx = ticks(0, end, 8).filter((v) => v <= end);
  const panel = (series, unit, lim, H) => {
    const t = 10, b = 26, ys = series.flatMap((s) => rows.map((x) => x[s.i]).filter((v) => v != null)), m = Math.max(lim * 1.5, ...ys.map(Math.abs), 1), T = ticks(-m, m, 4), lo = T[0], hi = T.at(-1), Y = (v) => H - b - (v - lo) / (hi - lo) * (H - t - b);
    const path = (i) => { let d = '', up = false; rows.forEach((x) => { if (x[i] == null) { up = false; return; } d += `${up ? 'L' : 'M'}${X(x[0]).toFixed(1)} ${Y(x[i]).toFixed(1)}`; up = true; }); return d; };
    return html`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Độ lệch tư thế (${unit}) theo thời gian">
      <rect x="${l}" y="${Y(lim)}" width="${W - l - r}" height="${Y(-lim) - Y(lim)}" fill="#1d7f49" opacity=".08"/>
      ${T.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dec(T))}</text>`)}
      <path d="M${l} ${Y(lim)}H${W - r}M${l} ${Y(-lim)}H${W - r}" stroke="#1d7f49" stroke-dasharray="5 5"/>
      ${series.map((s) => html`<path d="${path(s.i)}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`)}
      ${tx.map((v) => html`<text x="${X(v)}" y="${H - 6}" text-anchor="middle">${fmt(v, 0)} s</text>`)}</svg>`;
  };
  // Dải trạng thái: mỗi đoạn kéo dài tới mẫu kế tiếp
  const strip = rows.map((x, i) => { const x2 = i + 1 < rows.length ? rows[i + 1][0] : x[0] + 0.5; return `<rect x="${X(x[0]).toFixed(1)}" y="0" width="${Math.max(0.5, X(Math.min(end, x2)) - X(x[0])).toFixed(1)}" height="14" fill="${PSTATE[x[1]][0]}"/>`; }).join('');
  mount(el, html`<div class="stack s"><div class="legend"><span><i class="key" style="background:#1f6fc4"></i>Lệch góc đầu</span><span><i class="key" style="background:#2e9e5b"></i>Lệch góc vai</span><span><i class="swatch" style="background:#1d7f49;opacity:.35"></i>Vùng cho phép (±${thr.headDeg}° đầu, ±${thr.shoulderDeg}° vai)</span></div>
    <div class="chart">${panel([{ i: 2, color: '#1f6fc4' }, { i: 3, color: '#2e9e5b' }], '°', Math.max(thr.headDeg, thr.shoulderDeg), 200)}</div>
    <div class="legend"><span><i class="key" style="background:#8a5300"></i>Lệch ngang của đầu (% độ rộng vai)</span><span><i class="swatch" style="background:#1d7f49;opacity:.35"></i>Vùng cho phép ±${thr.offset}%</span></div>
    <div class="chart">${panel([{ i: 4, color: '#8a5300' }], '%', thr.offset, 150)}</div>
    <div class="chart"><svg viewBox="0 0 ${W} 16" role="img" aria-label="Trạng thái tư thế theo thời gian"><g transform="translate(0 1)">${raw(strip)}</g></svg></div>
    <div class="legend">${PSTATE.map(([c, n]) => html`<span><i class="swatch" style="background:${c}"></i>${n}</span>`)}</div>
    <p class="muted small">Độ lệch so với tư thế tham chiếu của chính bệnh nhân, đo trên ảnh 2D. Khoảng mất nhận diện không được tính là tư thế đạt.</p></div>`);
}

/**
 * Quỹ đạo hai chiều: quỹ đạo chuẩn của bài và quỹ đạo bệnh nhân thực hiện trên cùng một hệ tọa độ.
 * Trục X và trục Y dùng chung một tỷ lệ nên hình tròn hiện đúng là hình tròn.
 * samples: [[giây, x, y, đoạn]]; tmpl: { lines: [[{x, y}]], dots: [{x, y, label}] }.
 */
export function pathChart(el, samples, unit, tmpl) {
  if (samples.length < 2) return mount(el, html`<p class="muted small">Không có dữ liệu chuyển động.</p>`);
  const all = [...samples.map((s) => ({ x: s[1], y: s[2] })), ...tmpl.lines.flat(), ...(tmpl.dots || [])];
  const x0 = minOf(all.map((p) => p.x)), x1 = maxOf(all.map((p) => p.x)), y0 = minOf(all.map((p) => p.y)), y1 = maxOf(all.map((p) => p.y));
  // Hình vẽ to gần hết bề ngang thẻ và luôn thấp hơn một màn hình, để xem trọn quỹ đạo mà không phải cuộn.
  const pad = Math.max(x1 - x0, y1 - y0, 1e-6) * 0.06, W = 860, l = 50, r = 14, t = 14, b = 34;
  const k = (W - l - r) / (x1 - x0 + 2 * pad), H = Math.min(860, Math.max(260, (y1 - y0 + 2 * pad) * k + t + b)), kk = Math.min(k, (H - t - b) / (y1 - y0 + 2 * pad));
  const X = (v) => l + (v - x0 + pad) * kk, Y = (v) => H - b - (v - y0 + pad) * kk, T = ticks(x0 - pad, x1 + pad, 6).filter((v) => X(v) >= l - 1 && X(v) <= W - r + 1), TY = ticks(y0 - pad, y1 + pad, 6).filter((v) => Y(v) >= t - 1 && Y(v) <= H - b + 1), dd = dec(T.length > 1 ? T : [0, 1]);
  let d = '', seg; const step = Math.max(1, Math.floor(samples.length / 2000));
  samples.forEach((s, i) => { if (i % step && s[3] === seg) return; d += `${s[3] === seg ? 'L' : 'M'}${X(s[1]).toFixed(1)} ${Y(s[2]).toFixed(1)}`; seg = s[3]; });
  const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  mount(el, html`<div class="legend"><span><i class="key" style="background:#2e9e5b;height:4px"></i>Quỹ đạo chuẩn của bài</span><span><i class="key" style="background:#1f6fc4"></i>Quỹ đạo bệnh nhân thực hiện</span></div>
    <div class="chart path" style="max-width:${W}px"><svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="So sánh quỹ đạo mẫu và quỹ đạo thực tế">
    ${T.map((v) => html`<path d="M${X(v)} ${t}V${H - b}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${X(v)}" y="${H - 12}" text-anchor="middle">${fmt(v, dd)}</text>`)}
    ${TY.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dd)}</text>`)}
    ${tmpl.lines.map((p) => html`<path d="${line(p)}" fill="none" stroke="#2e9e5b" stroke-width="4" stroke-linejoin="round" opacity=".75"/>`)}
    <path d="${d}" fill="none" stroke="#1f6fc4" stroke-width="1.8" stroke-linejoin="round"/>
    ${(tmpl.dots || []).map((p) => html`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5" fill="#16324a"/>${p.label && html`<text x="${X(p.x) + 8}" y="${Y(p.y) - 8}">${p.label}</text>`}`)}
    </svg></div><p class="muted small">Đơn vị ${unit} trên cả hai trục, cùng tỷ lệ. Trục ngang: dương là bên phải. Trục dọc: dương là đi lên, tức là ra xa người.</p>`);
}

/** Góc khuỷu tay theo thời gian. Chỗ không nhận diện đủ điểm để trống, không nối. */
export function angleChart(el, rows, title='Góc khuỷu tay theo thời gian', unit='°', description='Góc tại khuỷu tay ước lượng từ webcam trên ảnh 2D. 180° là tay duỗi thẳng. Khoảng trống là lúc không nhận diện đủ vai, khuỷu tay và cổ tay.') {
  const ok = rows.filter((x) => x[1] != null); if (ok.length < 2) return mount(el, html`<p class="muted small">Chưa đủ mẫu hợp lệ.</p>`);
  const W=1100,H=220,l=70,r=14,t=12,b=32,end=Math.max(rows.at(-1)[0],1);
  const lo=Math.floor(minOf(ok.map(x=>x[1]))), hi=Math.max(lo+1,Math.ceil(maxOf(ok.map(x=>x[1]))));
  const X = (v) => l + v / end * (W - l - r), Y = (v) => H - b - (v - lo) / Math.max(1, hi - lo) * (H - t - b), T = ticks(lo, hi, 4), tx = ticks(0, end, 8).filter((v) => v <= end);
  let d = '', up = false; rows.forEach((x) => { if (x[2]) up=false; if (x[1] == null) { up = false; return; } d += `${up ? 'L' : 'M'}${X(x[0]).toFixed(1)} ${Y(x[1]).toFixed(1)}`; up = true; });
  mount(el, html`<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">
    ${T.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="#e1e8ed"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dec(T))}${unit}</text>`)}
    ${tx.map((v) => html`<text x="${X(v)}" y="${H - 10}" text-anchor="middle">${fmt(v, 0)} s</text>`)}
    <path d="${d}" fill="none" stroke="#1f6fc4" stroke-width="2" stroke-linejoin="round"/></svg></div>
    <p class="muted small">${description}</p>`);
}
