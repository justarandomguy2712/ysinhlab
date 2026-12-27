// Biểu đồ SVG gọn nhẹ, chạy được khi không có mạng.
import { html, raw, mount, $ } from './ui.js';
import { fmt } from "./metrics.js";
import { minOf, maxOf } from "./signal.js";

function ticks(lo, hi, n = 4) {
  if (hi <= lo) hi = lo + 1;
  const size = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(size));
  const step = [1, 2, 5, 10].map(m => m * p).find(s => s >= size * (1 - 1e-10));
  const first = Math.floor(lo / step), last = Math.ceil(hi / step);
  return Array.from({length:last-first+1}, (_,i) => (first+i)*step);
}
const dec = t => t.length < 2 ? 0 : Math.max(0, Math.min(8, Math.ceil(-Math.log10(t[1] - t[0]) - 1e-8)));

/** series: [{name, color, points: [{i, label, y, full}]}], n: số vị trí trên trục ngang. */
export function lineChart(el, { title, unit, d = 1, series, labels, zero = true }) {
  const all = series.flatMap((s) => s.points.map((p) => p.y));
  if (!all.length) return mount(el, html`<h3>${title}</h3><p class="muted small">Chưa có dữ liệu phù hợp với bộ lọc.</p>`);
  const W = 560, H = 240, l = 68, r = 74, t = 16, b = 32, T = ticks(zero ? Math.min(0, minOf(all)) : minOf(all), zero ? Math.max(0, maxOf(all)) : maxOf(all)), lo = T[0], hi = T.at(-1), n = labels.length;
  const X = (i) => n < 2 ? (l + W - r) / 2 : l + i * (W - l - r) / (n - 1), Y = (v) => H - b - (v - lo) / (hi - lo) * (H - t - b), every = Math.ceil(n / 7), dd = dec(T);
  const ends = series.filter((s) => s.points.length).map((s) => ({ s, p: s.points.at(-1) }));
  const clash = ends.length > 1 && Math.abs(Y(ends[0].p.y) - Y(ends[1].p.y)) < 15 && Math.abs(X(ends[0].p.i) - X(ends[1].p.i)) < 70;
  mount(el, html`<h3>${title}${unit && html` <span class="muted small">(${unit})</span>`}</h3>
    ${series.length > 1 && html`<div class="legend">${series.map((s) => html`<span><i class="key" style="background:${s.color}"></i>${s.name}</span>`)}</div>`}
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} qua các buổi">
    ${T.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="#e1e8ed"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dd)}</text>`)}
    ${labels.map((s, i) => (n - 1 - i) % every === 0 && html`<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${s}</text>`)}
    <path class="cross" stroke="#4b6377" d=""/>
    ${series.map((s) => html`<path d="${s.points.map((p, i) => `${i ? 'L' : 'M'}${X(p.i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${s.points.map((p) => html`<circle cx="${X(p.i)}" cy="${Y(p.y)}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`)}`)}
    ${!clash && ends.filter(({p}) => fmt(p.y, d).length <= 8).map(({ p }) => html`<text class="end" x="${X(p.i) + 9}" y="${Y(p.y) + 4}">${fmt(p.y, d)}</text>`)}
    </svg><div class="tip" hidden></div></div>`);
  const box = $('.chart', el), tip = $('.tip', el), cross = $('.cross', el);
  box.onpointerdown = box.onpointermove = (e) => {
    const R = box.getBoundingClientRect(), k = W / R.width, mx = (e.clientX - R.left) * k, i = Math.max(0, Math.min(n - 1, n < 2 ? 0 : Math.round((mx - l) / (W - l - r) * (n - 1))));
    const hit = series.map((s) => [s, s.points.find((p) => p.i === i)]).filter((h) => h[1]); if (!hit.length) return box.onpointerleave();
    cross.setAttribute('d', `M${X(i)} ${t}V${H - b}`); tip.hidden = false;
    mount(tip, html`${hit[0][1].full}<br>${hit.map(([s, p]) => html`<i class="key" style="background:${s.color}"></i>${s.name}: <b>${fmt(p.y, d)} ${unit}</b><br>`)}`);
    placeTip(box, tip, X(i) / k, Math.min(...hit.map((h) => Y(h[1].y))) / k);
  };
  box.onpointerleave = () => { tip.hidden = true; cross.setAttribute('d', ''); };
}

// Tọa độ con trỏ tính theo hệ trục của SVG, kể cả khi quỹ đạo được thu nhỏ.
function placeTip(box, tip, x, y) {
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(0, Math.min(box.clientWidth - w, x - w / 2)) + 'px';
  const top = y >= h + 12 ? y - h - 12 : y + 12;
  tip.style.top = Math.max(0, Math.min(box.clientHeight - h, top)) + 'px';
}

function nearest(rows, t) {
  let a = 0, b = rows.length - 1;
  while (a < b) {
    const mid = (a + b) >> 1;
    if (rows[mid][0] < t) a = mid + 1; else b = mid;
  }
  return a && t - rows[a - 1][0] < rows[a][0] - t ? a - 1 : a;
}

function inspect(box, rows, locate, describe) {
  const svg = $('svg', box), tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true; tip.setAttribute('role', 'status'); box.append(tip);
  const marker = document.createElementNS(svg.namespaceURI, 'g');
  marker.classList.add('cursor'); svg.append(marker);
  const point = (tag, attrs) => {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    marker.append(node);
  };
  let index = -1;
  const hide = () => { tip.hidden = true; marker.replaceChildren(); index = -1; };
  function show(i) {
    if (i === index || !rows[i]) return;
    index = i;
    const { x, dots, text, top, bottom } = describe(rows[i]);
    marker.replaceChildren();
    if (top != null) point('line', { x1:x, x2:x, y1:top, y2:bottom, stroke:'#4b6377', 'stroke-dasharray':'3 3' });
    for (const [y, color] of dots) point('circle', { cx:x, cy:y, r:4.5, fill:color, stroke:'white', 'stroke-width':1.5 });
    const pos = new DOMPoint(x, dots[0]?.[0] ?? (top + bottom) / 2).matrixTransform(svg.getScreenCTM());
    const rect = box.getBoundingClientRect();
    tip.textContent = fmt(rows[i][0], 2) + ' s · ' + text;
    placeTip(box, tip, pos.x - rect.left, pos.y - rect.top);
  }
  box.tabIndex = 0;
  box.setAttribute('aria-label', svg.getAttribute('aria-label') + '. Dùng phím trái hoặc phải để xem từng mẫu.');
  box.onpointerdown = box.onpointermove = e => {
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    show(locate(pos));
  };
  box.onpointerleave = e => { if (e.pointerType !== 'touch') hide(); };
  box.onblur = box.onpointercancel = hide;
  box.onkeydown = e => {
    if (e.key === 'Escape') return hide();
    const last = rows.length - 1;
    const i = { Home:0, End:last, ArrowRight:Math.min(last, index + 1), ArrowLeft:index < 0 ? last : Math.max(0, index - 1) }[e.key];
    if (i != null) { e.preventDefault(); show(i); }
  };
}

// Tính mốc chia trước rồi dùng cả hai mốc ngoài cùng làm giới hạn vẽ.
function timeChart(el, rows, { title, unit, fields, symmetric, limit, gap, height = 230, description }) {
  const values = fields.flatMap(f => rows.map(row => row[f.i]).filter(Number.isFinite));
  if (values.length < 2) return mount(el, html`<p class="muted small">Chưa đủ mẫu hợp lệ.</p>`);
  const end = Math.max(rows.at(-1)[0], 0.01);
  const min = minOf(values), max = maxOf(values), extent = Math.max(Math.abs(min), Math.abs(max), (limit || 0) * 1.5, 0.01);
  const T = symmetric ? ticks(-extent, extent) : ticks(min, max);
  const lo = T[0], hi = T.at(-1), dd = dec(T);
  const t = 16, b = 32, H = height;
  const Y = v => H - b - (v - lo) / (hi - lo) * (H - t - b);
  const l = Math.max(48, 14 + 9 * Math.max(...T.map(v => fmt(v, dd).length)));
  mount(el, html`<div class="chart time"></div>${description && html`<p class="muted small">${description}</p>`}`);
  const box = $('.chart', el);
  let width;
  function draw() {
    const W = Math.max(280, Math.round(box.clientWidth));
    if (width === W) return;
    width = W;
    // Căn dải trạng thái cùng trục thời gian với biểu đồ tư thế phía trên.
    const strip = el.nextElementSibling;
    if (strip?.matches('.status-strip')) {
      strip.style.marginLeft = (100 * l / W) + '%';
      strip.style.marginRight = (100 * 36 / W) + '%';
    }
    const span = W - l - 36, X = v => l + v / end * span;
    const tx = ticks(0, end, Math.max(2, Math.min(9, Math.floor(span / 75)))).filter(v => v <= end);
    const path = f => {
      let d = '', up = false;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (!Number.isFinite(row[f.i])) { up = false; continue; }
        if (i && gap?.(row, rows[i-1])) up = false;
        d += (up ? 'L' : 'M') + X(row[0]).toFixed(2) + ' ' + Y(row[f.i]).toFixed(2);
        up = true;
      }
      return d;
    };
    mount(box, html`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">
      ${limit != null && html`<rect x="${l}" y="${Y(limit)}" width="${span}" height="${Y(-limit)-Y(limit)}" fill="#1d7f49" opacity=".08"/>
        <path d="M${l} ${Y(limit)}h${span}M${l} ${Y(-limit)}h${span}" stroke="#1d7f49" stroke-dasharray="5 5"/>`}
      ${T.map(v => html`<path d="M${l} ${Y(v)}h${span}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${l-8}" y="${Y(v)+4}" text-anchor="end">${fmt(v, dd)}</text>`)}
      ${tx.map(v => html`<text x="${X(v)}" y="${H-10}" text-anchor="middle">${fmt(v, dec(tx))} s</text>`)}
      ${fields.map(f => html`<path d="${path(f)}" stroke="${f.color}" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`)}
    </svg>`);
    inspect(box, rows, pos => nearest(rows, (pos.x - l) / span * end), row => {
      const valid = fields.filter(f => Number.isFinite(row[f.i]));
      return { x:X(row[0]), top:t, bottom:H-b, dots:valid.map(f => [Y(row[f.i]), f.color]),
        text:valid.length ? valid.map(f => (f.name || '') + fmt(row[f.i], 2) + ' ' + unit).join(' · ') : 'Không có dữ liệu' };
    });
  }
  draw();
  new ResizeObserver(draw).observe(box);
}

const single = [{ i:1, color:'#1f6fc4' }];
export function traceChart(el, samples, unit) {
  timeChart(el, samples, { title:'Vị trí tay cầm theo thời gian', unit, fields:single, symmetric:true,
    gap:(a,b) => a[2] !== b[2], description:`Trục dọc: vị trí (${unit}), dương là bên phải, âm là bên trái. Trục ngang: thời gian đo.` });
}

// Tư thế theo thời gian. rows: [giây, trạng thái (0 mất nhận diện, 1 đạt, 2 lệch), lệch góc đầu, lệch góc vai, lệch ngang đầu].
// Hai biểu đồ riêng vì khác đơn vị (độ và % độ rộng vai), không dùng hai trục tung.
const PSTATE = [['#b9c9d6', 'Mất nhận diện'], ['#1d7f49', 'Đạt'], ['#c77700', 'Cần điều chỉnh']];
export function postureChart(el, rows, thr) {
  if (!rows?.length) return mount(el, html`<p class="muted small">Không có dữ liệu tư thế cho bài này.</p>`);
  const end = Math.max(rows.at(-1)[0], .01), W = 1100, X = t => t / end * W;
  // Dải trạng thái: mỗi đoạn kéo dài tới mẫu kế tiếp
  const strip = rows.map((x, i) => { const x2 = i + 1 < rows.length ? rows[i + 1][0] : x[0] + 0.5; return `<rect x="${X(x[0]).toFixed(1)}" y="0" width="${Math.max(0.5, X(Math.min(end, x2)) - X(x[0])).toFixed(1)}" height="14" fill="${PSTATE[x[1]][0]}"/>`; }).join('');
  mount(el, html`<div class="stack s"><div class="legend"><span><i class="key" style="background:#1f6fc4"></i>Lệch góc đầu</span><span><i class="key" style="background:#2e9e5b"></i>Lệch góc vai</span><span><i class="swatch" style="background:#1d7f49;opacity:.35"></i>Vùng cho phép (±${thr.headDeg}° đầu, ±${thr.shoulderDeg}° vai)</span></div>
    <div class="tilt"></div>
    <div class="legend"><span><i class="key" style="background:#8a5300"></i>Lệch ngang của đầu (% độ rộng vai)</span><span><i class="swatch" style="background:#1d7f49;opacity:.35"></i>Vùng cho phép ±${thr.offset}%</span></div>
    <div class="offset"></div>
    <div class="chart status-strip"><svg preserveAspectRatio="none" style="height:16px" viewBox="0 0 ${W} 16" role="img" aria-label="Trạng thái tư thế theo thời gian"><g transform="translate(0 1)">${raw(strip)}</g></svg></div>
    <div class="legend">${PSTATE.map(([c, n]) => html`<span><i class="swatch" style="background:${c}"></i>${n}</span>`)}</div>
    <p class="muted small">Độ lệch so với tư thế tham chiếu của chính bệnh nhân, đo trên ảnh 2D. Khoảng mất nhận diện không được tính là tư thế đạt.</p></div>`);
  timeChart($('.tilt', el), rows, { title:'Góc đầu và vai theo thời gian', unit:'°', height:200,
    fields:[{ i:2, color:'#1f6fc4', name:'Đầu ' },{ i:3, color:'#2e9e5b', name:'Vai ' }],
    symmetric:true, limit:Math.max(thr.headDeg, thr.shoulderDeg) });
  timeChart($('.offset', el), rows, { title:'Lệch ngang của đầu theo thời gian', unit:'%', height:160,
    fields:[{ i:4, color:'#8a5300' }], symmetric:true, limit:thr.offset });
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
  const pad = Math.max(x1 - x0, y1 - y0, 1e-6) * 0.06, W = 860, l = 74, r = 40, t = 24, b = 36;
  const k = (W - l - r) / (x1 - x0 + 2 * pad), H = Math.min(860, Math.max(260, (y1 - y0 + 2 * pad) * k + t + b)), kk = Math.min(k, (H - t - b) / (y1 - y0 + 2 * pad));
  const X = (v) => l + (v - x0 + pad) * kk, Y = (v) => H - b - (v - y0 + pad) * kk, T = ticks(x0 - pad, x1 + pad, Math.max(1, Math.min(6, Math.floor((x1 - x0 + 2 * pad) * kk / 86)))).filter((v) => X(v) >= l - 1 && X(v) <= W - r + 1), TY = ticks(y0 - pad, y1 + pad, Math.max(1, Math.min(6, Math.floor((y1 - y0 + 2 * pad) * kk / 26)))).filter((v) => Y(v) >= t - 1 && Y(v) <= H - b + 1), dd = dec(T), dy = dec(TY);
  let d = '', seg; const step = Math.max(1, Math.floor(samples.length / 2000));
  samples.forEach((s, i) => { if (i % step && s[3] === seg && samples[i+1]?.[3] === seg) return; d += `${s[3] === seg ? 'L' : 'M'}${X(s[1]).toFixed(1)} ${Y(s[2]).toFixed(1)}`; seg = s[3]; });
  const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  mount(el, html`<div class="legend"><span><i class="key" style="background:#2e9e5b;height:4px"></i>Quỹ đạo chuẩn của bài</span><span><i class="key" style="background:#1f6fc4"></i>Quỹ đạo bệnh nhân thực hiện</span></div>
    <div class="chart path" style="max-width:${W}px"><svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="So sánh quỹ đạo mẫu và quỹ đạo thực tế">
    ${T.map((v) => html`<path d="M${X(v)} ${t}V${H - b}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${X(v)}" y="${H - 12}" text-anchor="middle">${fmt(v, dd)}</text>`)}
    ${TY.map((v) => html`<path d="M${l} ${Y(v)}H${W - r}" stroke="${v === 0 ? '#8fa5b5' : '#e1e8ed'}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, dy)}</text>`)}
    ${tmpl.lines.map((p) => html`<path d="${line(p)}" fill="none" stroke="#2e9e5b" stroke-width="4" stroke-linejoin="round" opacity=".75"/>`)}
    <path d="${d}" fill="none" stroke="#1f6fc4" stroke-width="1.8" stroke-linejoin="round"/>
    ${(tmpl.dots || []).map((p) => html`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5" fill="#16324a"/>${p.label && html`<text x="${X(p.x) + (X(p.x) > W - 86 ? -8 : 8)}" text-anchor="${X(p.x) > W - 86 ? 'end' : 'start'}" y="${Y(p.y) - 8}">${p.label}</text>`}`)}
    </svg></div><p class="muted small">Đơn vị ${unit} trên cả hai trục, cùng tỷ lệ. Trục ngang: dương là bên phải. Trục dọc: dương là đi lên, tức là ra xa người.</p>`);
  // Trục ngang ở đây là vị trí, nên chọn điểm gần con trỏ nhất trong mặt phẳng.
  inspect($('.chart', el), samples, pos => {
    let best = Infinity, index = 0;
    samples.forEach(([time,x,y], i) => {
      const dist = (X(x) - pos.x) ** 2 + (Y(y) - pos.y) ** 2;
      if (dist < best) { best = dist; index = i; }
    });
    return index;
  }, ([time,x,y]) => ({ x:X(x), dots:[[Y(y),'#1f6fc4']], text:`X ${fmt(x,2)} ${unit} · Y ${fmt(y,2)} ${unit}` }));
}

/** Góc khuỷu tay theo thời gian. Chỗ không nhận diện đủ điểm để trống, không nối. */
export function angleChart(el, rows, title='Góc khuỷu tay theo thời gian', unit='°', description='Góc tại khuỷu tay ước lượng từ webcam trên ảnh 2D. 180° là tay duỗi thẳng. Khoảng trống là lúc không nhận diện đủ vai, khuỷu tay và cổ tay.') {
  timeChart(el, rows, { title, unit, description, fields:single, gap:row => row[2] });
}
