// Tiện ích giao diện dùng chung: mẫu HTML tự thoát ký tự, logo, thanh bước, thanh trượt minh họa, màn hình bài tập.
import { motion } from './motion.js';

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const part = (v) => v == null || v === false ? '' : Array.isArray(v) ? v.map(part).join('') : v instanceof Raw ? v.s : esc(v);
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + part(v[i - 1]) + x));
/** Chỉ dùng cho chuỗi do chính mã nguồn viết (biểu tượng SVG), không bao giờ cho dữ liệu người dùng nhập. */
export const raw = (s) => new Raw(s);
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const mount = (el, h) => { el.innerHTML = String(h); return el; };

// Việc cần dọn khi rời trang (tắt camera, gỡ trình nghe sự kiện).
let leaving = [];
export const onLeave = (fn) => { leaving.push(fn); };
export const runLeave = () => { const l = leaving; leaving = []; l.forEach((f) => { try { f(); } catch { /* bỏ qua */ } }); };

let tm;
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tm); tm = setTimeout(() => t.classList.remove('on'), 4500); }

/** Tải về một tệp tạo ngay trong trình duyệt. */
export function download([name, content]) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([content], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'application/json' }));
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
/** Gắn xử lý cho biểu mẫu: gom dữ liệu, khóa nút khi đang gửi, hiện lỗi ngay trong biểu mẫu. */
export function onSubmit(form, fn) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('[type=submit]', form), err = $('.err', form); b.disabled = true; if (err) mount(err, '');
    try { await fn(Object.fromEntries(new FormData(form))); } catch (x) { if (err) mount(err, html`<div class="note bad" role="alert">${x.message}</div>`); else toast(x.message); }
    b.disabled = false;
  });
}
export function dialog(content) {
  const d = document.createElement('dialog'); mount(d, content); document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => d.close()));
  return d;
}
export const date = (s) => new Date(s).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const day = (s) => new Date(s).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
export const armName = (a) => a === 'L' ? 'Tay trái' : 'Tay phải';
export const mins = (s) => s < 60 ? `${Math.round(s)} giây` : `${Math.round(s / 60)} phút`;
export const srcTag = (s) => s === 'device' ? html`<span class="tag good">Đo thật</span>` : html`<span class="tag warn">Mô phỏng</span>`;

// Nhận diện: logo Đại học Bách khoa Hà Nội dùng nguyên tệp ảnh gốc, chỉ đặt chiều cao để giữ đúng tỷ lệ 2:3.
export const LOGO = '/img/logo-bach-khoa.webp';
export const logo = (h = 48, alt = 'Logo Đại học Bách khoa Hà Nội') => html`<img class="logo" src="${LOGO}" alt="${alt}" width="${Math.round(h * 2 / 3)}" height="${h}">`;
export const UNI = 'Đại học Bách khoa Hà Nội', UNI_EN = 'Hanoi University of Science and Technology';
export const ACADEMIC = 'Dự án học tập thuộc lĩnh vực Kỹ thuật Y sinh. Không phải sản phẩm y tế chính thức và chưa được nhà trường chứng nhận.';

// Quy trình 8 bước. done: số bước đã xong liên tiếp; links: đường dẫn cho các bước đã mở.
export const STEPS = ['Thiết bị chuột', 'Tư thế', 'Tâm chuột', 'Phạm vi trái – phải', 'Đánh giá', 'Trò chơi', 'Kết quả', 'Bác sĩ xem'];
const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function stepper(current, done, links = {}) {
  return html`<nav class="stepper" aria-label="Các bước của buổi tập"><ol>${STEPS.map((s, i) => {
    const n = i + 1, st = done.has(n) ? 'ok' : n === current ? 'on' : '', href = links[n];
    const inner = html`<i>${st === 'ok' ? raw(TICK) : n}</i><span>${s}</span>`;
    return html`<li class="${st}" ${n === current && 'aria-current=step'}>${href && n !== current ? html`<a href="${href}">${inner}</a>` : inner}</li>`;
  })}</ol></nav>`;
}

/** Thanh trượt minh họa: đế, hai thanh dẫn, tay cầm và thước. Vị trí tính theo cùng đơn vị với span. */
export class Rail {
  constructor(el, { label = '' } = {}) { this.el = el; this.s = { pos: 0, span: 10, left: null, right: null, step: 1, zero: true, label }; this.draw(); }
  x(u) { return 500 + Math.max(-1.04, Math.min(1.04, u / this.s.span)) * 430; }
  set(o) { const re = ['span', 'left', 'right', 'zero', 'step'].some((k) => k in o && o[k] !== this.s[k]); Object.assign(this.s, o); if (re) this.draw(); else this.move(); }
  move() { $('.h', this.el)?.setAttribute('transform', `translate(${this.x(this.s.pos).toFixed(1)} 0)`); }
  draw() {
    const { span, left, right, step, zero } = this.s, t = [];
    const n = Math.floor(span / step);
    for (let i = -n; i <= n; i++) { const X = this.x(i * step), big = i % 5 === 0; t.push(`<path d="M${X} 168v${big ? 20 : 11}" stroke="${big ? '#475569' : '#94A3B8'}" stroke-width="${big ? 2 : 1.2}"/>`); }
    const flag = (u, s) => u == null ? '' : `<path d="M${this.x(u)} 62v106" stroke="#A50D25" stroke-width="3" stroke-dasharray="7 5"/><text x="${this.x(u)}" y="50" text-anchor="middle" fill="#A50D25" font-weight="600">${s}</text>`;
    const zone = left != null && right != null ? `<rect x="${this.x(-left)}" y="100" width="${this.x(right) - this.x(-left)}" height="50" fill="#F4C400" opacity=".28"/>` : '';
    this.el.innerHTML = `<svg class="rail" viewBox="0 0 1000 215" role="img" aria-label="Thanh trượt và vị trí tay cầm" font-family="Be Vietnam Pro, Segoe UI, sans-serif" font-size="19">
      <rect x="20" y="92" width="960" height="66" rx="10" fill="#EEF0F3"/><rect x="20" y="92" width="34" height="66" rx="8" fill="#CBD2DB"/><rect x="946" y="92" width="34" height="66" rx="8" fill="#CBD2DB"/>
      ${zone}<path d="M54 112h892M54 138h892" stroke="#94A3B8" stroke-width="7"/>
      <path d="M30 168h940" stroke="#94A3B8"/>${t.join('')}
      ${zero ? '<path d="M500 168l-9 18h18z" fill="#20252D"/><text x="500" y="209" text-anchor="middle" fill="#20252D" font-weight="600">0</text>' : ''}
      ${flag(left == null ? null : -left, 'Trái')}${flag(right, 'Phải')}
      <g class="h"><rect x="-46" y="98" width="92" height="54" rx="9" fill="#A50D25"/><rect x="-21" y="20" width="42" height="88" rx="19" fill="#C8102E"/><path d="M-11 42h22M-11 54h22M-11 66h22" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/><path d="M0 152v14" stroke="#A50D25" stroke-width="4"/></g></svg>`;
    this.move();
  }
}

/** Màn hình toàn trang cho hiệu chỉnh và bài tập. Khi chuột bị giữ bởi Pointer Lock, thao tác bằng phím. */
export class Stage {
  constructor(title) {
    this.el = document.createElement('section'); this.el.className = 'stage'; this.el.setAttribute('aria-label', title);
    mount(this.el, html`<header><div class="row" style="gap:14px">${logo(40)}<h2>${title}</h2></div><div class="stat"></div></header><div class="bar"><i></i></div>
      <div class="body"><div class="alert" role="alert"></div><div class="main"></div></div>
      <footer><div class="say" aria-live="polite"></div><div class="keys"></div></footer>`);
    document.body.append(this.el); document.body.style.overflow = 'hidden';
    this.main = $('.main', this.el); this.body = $('.body', this.el); this.handlers = {}; this.off = [];
    this.listen(window, 'keydown', (e) => {
      if (this.panelEl || e.repeat) return;
      const k = e.key === ' ' || e.key === 'Enter' ? 'ok' : e.key === 'Escape' ? 'esc' : e.key.length === 1 ? e.key.toLowerCase() : null;
      if (k && this.handlers[k]) { e.preventDefault(); this.handlers[k](); }
    }, true);
    this.listen(window, 'mousedown', () => { if (!this.panelEl && document.pointerLockElement) this.handlers.click?.(); });
    this.listen(motion, 'lost', () => this.handlers.lost?.());
    this.listen(document, 'visibilitychange', () => { if (document.hidden) this.handlers.lost?.(); });
    this.listen(window, 'hashchange', () => this.close());
  }
  listen(t, e, f, o) { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }
  on(h) { this.handlers = h; }
  say(a, b = '') { const k = a + '|' + b; if (k !== this.said) { this.said = k; mount($('.say', this.el), html`${a}${b && html`<small>${b}</small>`}`); } }
  keys(list) { mount($('.keys', this.el), list.map(([k, l]) => html`<span><kbd>${k}</kbd>${l}</span>`).join('')); }
  stat(h) { const s = String(h); if (s !== this.lastStat) { this.lastStat = s; mount($('.stat', this.el), h); } }
  progress(p) { $('.bar i', this.el).style.width = Math.max(0, Math.min(1, p)) * 100 + '%'; }
  alert(s) { const a = $('.alert', this.el); if (a.textContent !== s) a.textContent = s; }
  /** Cột bên phải (camera tư thế, trạng thái). Trả về phần tử cột, hoặc gỡ cột khi el = null. */
  side(on) {
    this.body.classList.toggle('has-side', !!on);
    if (on && !this.sideEl) { this.sideEl = document.createElement('aside'); this.sideEl.className = 'stage-side'; this.body.append(this.sideEl); }
    if (!on && this.sideEl) { this.sideEl.remove(); this.sideEl = null; }
    return this.sideEl;
  }
  /** Bật/tắt toàn màn hình. Phải gọi từ một lần bấm (chuột chưa bị giữ). */
  async fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { toast('Trình duyệt không cho bật toàn màn hình. Có thể nhấn F11.'); }
  }
  /** Bảng có nút bấm; luôn nhả chuột trước để bấm được. buttons: {id: fn} */
  panel(h, buttons = {}) {
    this.unpanel(); motion.disconnect();
    const p = this.panelEl = document.createElement('div'); p.className = 'panel'; mount(p, html`<div>${h}</div>`); this.body.append(p);
    for (const [id, fn] of Object.entries(buttons)) $(`[data-b=${id}]`, p)?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { await fn(); } catch (x) { let n = $('.perr', p); if (!n) { n = document.createElement('div'); n.className = 'note bad perr'; n.setAttribute('role', 'alert'); p.firstElementChild.append(n); } n.textContent = x.message; }
      b.disabled = false;
    });
    $('.btn.p', p)?.focus({ preventScroll: true }); p.scrollTop = 0;
    return p;
  }
  unpanel() { this.panelEl?.remove(); this.panelEl = null; }
  close() {
    if (this.closed) return; this.closed = true; this.handlers = {}; motion.disconnect(); this.off.forEach((f) => f()); this.el.remove(); document.body.style.overflow = '';
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.onclose?.();
  }
}
export const SIM_KEYS = ['← →', 'di chuyển tay cầm mô phỏng (↓ về giữa)'];
