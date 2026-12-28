// Tiện ích giao diện dùng chung: mẫu HTML tự thoát ký tự, thanh bước, thanh trượt minh họa, màn hình bài tập.
import { motion } from './motion.js';
import { ST, Life, Scope } from './lifecycle.js';

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const part = (v) => v == null || v === false ? '' : Array.isArray(v) ? v.map(part).join('') : v instanceof Raw ? v.s : esc(v);
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + part(v[i - 1]) + x));
/** Chỉ dùng cho chuỗi do chính mã nguồn viết (biểu tượng SVG), không bao giờ cho dữ liệu người dùng nhập. */
export const raw = (s) => new Raw(s);
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const mount = (el, h) => { el.innerHTML = String(h); return el; };

// Việc cần dọn khi rời trang (tắt camera, gỡ trình nghe sự kiện). Hộp thoại còn mở cũng được đóng, để không chặn trang mới.
let leaving = [];
export const onLeave = (fn) => { leaving.push(fn); };
export const runLeave = () => { const l = leaving; leaving = []; l.forEach((f) => { try { f(); } catch { /* bỏ qua */ } }); closeDialogs(); };
/** Chuyển hướng thay cho trang hiện tại, không thêm mục vào lịch sử. Nhờ vậy nút Quay lại của trình duyệt không bị kẹt. */
export const redirect = (h) => { history.replaceState(history.state, '', h); dispatchEvent(new Event('hashchange')); };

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
const dialogs = new Set();
export const closeDialogs = () => [...dialogs].forEach((d) => d.close());
export function dialog(content) {
  const d = document.createElement('dialog'); mount(d, content); document.body.append(d); d.showModal(); dialogs.add(d);
  d.addEventListener('close', () => { dialogs.delete(d); d.remove(); });
  $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => d.close()));
  return d;
}
export const date = (s) => new Date(s).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const day = (s) => new Date(s).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
export const armName = (a) => a === 'L' ? 'Tay trái' : 'Tay phải';
export const mins = (s) => s < 60 ? `${Math.round(s)} giây` : `${Math.round(s / 60)} phút`;
export const srcTag = (s) => s === 'device' ? html`<span class="tag good">Đo thật</span>` : html`<span class="tag warn">Mô phỏng</span>`;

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
    for (let i = -n; i <= n; i++) { const X = this.x(i * step), big = i % 5 === 0; t.push(`<path d="M${X} 168v${big ? 20 : 11}" stroke="${big ? '#4b6377' : '#8fa5b5'}" stroke-width="${big ? 2 : 1.2}"/>`); }
    const flag = (u, s) => u == null ? '' : `<path d="M${this.x(u)} 62v106" stroke="#0b5fa8" stroke-width="3" stroke-dasharray="7 5"/><text x="${this.x(u)}" y="50" text-anchor="middle" fill="#0b5fa8" font-weight="600">${s}</text>`;
    const zone = left != null && right != null ? `<rect x="${this.x(-left)}" y="100" width="${this.x(right) - this.x(-left)}" height="50" fill="#1d7f49" opacity=".14"/>` : '';
    this.el.innerHTML = `<svg class="rail" viewBox="0 0 1000 215" role="img" aria-label="Thanh trượt và vị trí tay cầm" font-family="Segoe UI, sans-serif" font-size="19">
      <rect x="20" y="92" width="960" height="66" rx="10" fill="#e4ebf0"/><rect x="20" y="92" width="34" height="66" rx="8" fill="#aebfcc"/><rect x="946" y="92" width="34" height="66" rx="8" fill="#aebfcc"/>
      ${zone}<path d="M54 112h892M54 138h892" stroke="#8399a8" stroke-width="7"/>
      <path d="M30 168h940" stroke="#8fa5b5"/>${t.join('')}
      ${zero ? '<path d="M500 168l-9 18h18z" fill="#1d7f49"/><text x="500" y="209" text-anchor="middle" fill="#12633a" font-weight="600">0</text>' : ''}
      ${flag(left == null ? null : -left, 'Trái')}${flag(right, 'Phải')}
      <g class="h"><rect x="-46" y="98" width="92" height="54" rx="9" fill="#084a84"/><rect x="-21" y="20" width="42" height="88" rx="19" fill="#0b5fa8"/><path d="M-11 42h22M-11 54h22M-11 66h22" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/><path d="M0 152v14" stroke="#084a84" stroke-width="4"/></g></svg>`;
    this.move();
  }
}

// Bài đang mở. Cả website chỉ có tối đa một bài nhận tín hiệu chuột và bàn phím tại một thời điểm.
let current = null;
export const stage = () => current;
/** Làm fn khi không còn bài dở. Đang có bài dở thì tạm dừng và hỏi trước. */
export function guard(fn) { if (current?.busy) return current.ask(fn); current?.close(); return fn(); }

const NAV_KEYS = [' ', 'Enter'];
/**
 * Màn hình toàn trang cho hiệu chỉnh và bài tập. Khi chuột bị giữ bởi Pointer Lock, thao tác bằng phím; bấm chuột là tạm dừng.
 * Mọi trình nghe sự kiện, vòng vẽ và bộ hẹn giờ đăng ký qua scope, đóng màn hình là dọn hết.
 * handlers: { ok, esc, lost, hold(lý do), leave(), keep(), unsaved() }.
 *   hold  tạm dừng và hiện bảng có nút. Bấm chuột, mất chuột, đổi thẻ, bấm sang chức năng khác đều đi qua đây.
 *   leave lưu phần đã làm, được gọi khi người dùng chọn kết thúc để chuyển trang. keep là câu cho biết phần đó có được lưu không.
 *   unsaved cho biết bài đã xong nhưng chưa lưu được.
 * wide: xếp chữ hướng dẫn sang cột trái để khu vực bài tập cao hết màn hình.
 */
export class Stage {
  constructor(title, { wide = false } = {}) {
    current?.close(); current = this;
    this.life = new Life(); this.scope = new Scope(); this.handlers = {}; this.freed = 0;
    this.el = document.createElement('section'); this.el.className = 'stage' + (wide ? ' wide' : ''); this.el.setAttribute('aria-label', title);
    mount(this.el, html`<header><h2>${title}</h2><div class="stat"></div><button class="btn sm pausebtn" type="button">Tạm dừng</button></header><div class="bar"><i></i></div>
      <div class="body"><div class="alert" role="alert"></div><div class="main"></div></div>
      <footer><div class="say" aria-live="polite"></div><div class="keys"></div></footer>`);
    document.body.append(this.el); document.body.style.overflow = 'hidden';
    $('#main')?.setAttribute('inert', ''); // trang phía sau không nhận phím Tab và Enter khi bài đang mở
    this.main = $('.main', this.el); this.body = $('.body', this.el);
    this.listen(window, 'keydown', (e) => {
      // Giữ lì phím Space hoặc Enter không được tự bấm vào nút vừa hiện ra.
      if (e.repeat && NAV_KEYS.includes(e.key)) { e.preventDefault(); return; }
      if (this.panelEl || e.repeat) return;
      const k = NAV_KEYS.includes(e.key) ? 'ok' : e.key === 'Escape' ? 'esc' : e.key.length === 1 ? e.key.toLowerCase() : null;
      if (k && this.handlers[k]) { e.preventDefault(); this.handlers[k](); }
    }, true);
    // Đang làm bài mà bấm chuột ở bất cứ đâu thì tạm dừng, không có cú bấm nào rơi vào chỗ không phản ứng.
    // Chỉ bỏ qua cú thứ hai của người bấm đúp vào nút Bắt đầu hoặc Tiếp tục.
    this.listen(window, 'mousedown', (e) => { if (!this.panelEl && performance.now() - this.freed > (e.detail > 1 ? 600 : 150) && !e.target.closest?.('.pausebtn')) this.handlers.hold?.('Bạn vừa bấm chuột.'); });
    this.listen($('.pausebtn', this.el), 'click', () => this.handlers.hold?.('Bạn vừa bấm Tạm dừng.'));
    this.listen(motion, 'lost', () => this.handlers.lost?.());
    this.listen(document, 'visibilitychange', () => { if (document.hidden) this.handlers.hold?.('Bạn vừa chuyển sang cửa sổ hoặc thẻ khác.'); });
    this.listen(window, 'blur', () => this.handlers.hold?.('Bạn vừa chuyển sang cửa sổ khác.'));
    this.listen(document, 'fullscreenchange', () => { if (!document.fullscreenElement) this.handlers.hold?.('Bạn vừa rời chế độ toàn màn hình.'); });
    this.listen(window, 'resize', () => this.fit());
    this.set(ST.READY);
  }
  get closed() { return this.scope.ended; }
  /** Còn phần đang làm dở, hoặc đã làm xong nhưng chưa lưu được. Rời đi lúc này thì phải hỏi. */
  get busy() { return this.life.busy || !!this.handlers.unsaved?.(); }
  get state() { return this.life.state; }
  set(s) { this.life.to(s); this.el.dataset.state = this.life.state; }
  /** Gắn trình nghe sự kiện. Hàm xử lý có lỗi thì bài dừng ở trạng thái ERROR và có lối ra, thay vì đứng im. */
  listen(t, e, f, o) { this.scope.on(t, e, this.safe(f), o); }
  loop(f) { this.scope.loop(this.safe(f)); }
  safe(f) { return (...a) => { try { return f(...a); } catch (e) { this.crash(e); } }; }
  crash(e) {
    if (this.closed || this.state === ST.ERROR) return;
    console.error(e); const { leave } = this.handlers; this.handlers = {};
    try { leave?.()?.catch(() => {}); } catch { /* phần đã làm không cứu được thì vẫn phải nhả màn hình cho người dùng */ }
    this.set(ST.ERROR);
    this.panel(html`<h2>Bài đang làm gặp lỗi</h2><p>Bài đã dừng và chuột đã được nhả. Phần đã làm được lưu nếu đủ dữ liệu, những bài đã lưu trước đó vẫn còn nguyên. Bạn có thể đóng màn hình này rồi mở lại bài.</p><p class="muted small">Chi tiết: ${e.message}</p><div class="row"><button class="btn p" data-b="x">Đóng</button></div>`, { x: () => this.close() });
  }
  on(h) { this.handlers = h; }
  say(a, b = '') { const k = a + '|' + b; if (k !== this.said) { this.said = k; mount($('.say', this.el), html`${a}${b && html`<small>${b}</small>`}`); } }
  keys(list) { mount($('.keys', this.el), list.map(([k, l]) => html`<span><kbd>${k}</kbd>${l}</span>`).join('')); }
  stat(h) { const s = String(h); if (s !== this.lastStat) { this.lastStat = s; mount($('.stat', this.el), h); } }
  progress(p) { $('.bar i', this.el).style.width = Math.max(0, Math.min(1, p)) * 100 + '%'; }
  alert(s) { const a = $('.alert', this.el); if (a.textContent !== s) a.textContent = s; }
  /** Cột bên phải (camera tư thế, trạng thái). Trả về phần tử cột, hoặc gỡ cột khi el = null. */
  side(on) {
    if (this.closed) return null;
    this.body.classList.toggle('has-side', !!on);
    if (on && !this.sideEl) { this.sideEl = document.createElement('aside'); this.sideEl.className = 'stage-side'; this.body.append(this.sideEl); }
    if (!on && this.sideEl) { this.sideEl.remove(); this.sideEl = null; }
    return this.sideEl;
  }
  /** Bật/tắt toàn màn hình. Phải gọi từ một lần bấm (chuột chưa bị giữ). */
  async fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { toast('Trình duyệt không cho bật toàn màn hình. Có thể nhấn F11.'); }
  }
  /** Khi có bảng nút thì chuột đã được nhả: hạ màn hình bài xuống dưới thanh menu để người dùng bấm được sang chức năng khác. */
  fit() { const free = !!this.panelEl; document.body.classList.toggle('nav-on', free); this.el.style.top = free ? `${$('.top')?.offsetHeight || 0}px` : ''; }
  /** Bảng có nút bấm; luôn nhả chuột trước để bấm được. buttons: {id: fn} */
  panel(h, buttons = {}) {
    if (this.closed) return document.createElement('div'); // tác vụ cũ trả lời muộn: không được đụng tới bài khác đang chạy
    this.unpanel(); motion.disconnect(); const born = performance.now();
    const p = this.panelEl = document.createElement('div'); p.className = 'panel'; mount(p, html`<div>${h}</div>`); this.body.append(p); this.fit();
    for (const [id, fn] of Object.entries(buttons)) $(`[data-b=${id}]`, p)?.addEventListener('click', async (e) => {
      if (e.detail > 1 && performance.now() - born < 500) return; // cú bấm đúp rơi trúng nút của bảng vừa hiện ra
      const b = e.currentTarget; b.disabled = true;
      try { await fn(); } catch (x) { let n = $('.perr', p); if (!n) { n = document.createElement('div'); n.className = 'note bad perr'; n.setAttribute('role', 'alert'); p.firstElementChild.append(n); } n.textContent = x.message; }
      b.disabled = false;
    });
    $('.btn.p', p)?.focus({ preventScroll: true }); p.scrollTop = 0;
    return p;
  }
  unpanel() { this.panelEl?.remove(); this.panelEl = null; this.freed = performance.now(); this.fit(); }
  /** Bảng tạm dừng chung cho các bước hiệu chỉnh và kiểm tra: tiếp tục, làm lại từ đầu, kết thúc. */
  paused(why, note, { go, again }) {
    this.set(ST.PAUSED); this.alert(''); this.say('Đã tạm dừng'); this.keys([]);
    return this.panel(html`<h2>Đã tạm dừng</h2><p>${why} ${note}</p><div class="row"><button class="btn p" data-b="go">Tiếp tục</button><button class="btn" data-b="again">Làm lại từ đầu</button><button class="btn stop" data-b="x">Kết thúc</button></div>`, { go, again, x: () => { this.set(ST.CANCELLED); this.close(); } });
  }
  /** Người dùng muốn đi nơi khác khi bài còn dở: tạm dừng, nhả chuột, rồi hỏi. Chỉ có một hộp thoại dù bấm nhiều lần. */
  ask(next) {
    this.next = next; if (this.asking) return;
    this.handlers.hold?.('Bạn vừa chọn chức năng khác.'); motion.disconnect();
    const unsaved = this.handlers.unsaved?.();
    const d = this.asking = dialog(html`<div class="stack"><h2>${unsaved?'Kết quả chưa được lưu':'Bài tập chưa hoàn thành'}</h2><p>${unsaved?'Bạn muốn ở lại xem kết quả hay thử lưu lại trước khi rời bài?':'Bạn đang thực hiện một bài tập chưa hoàn thành. Bạn có muốn kết thúc bài tập hiện tại để chuyển sang chức năng khác không?'}</p>${this.handlers.keep?.() && html`<p class="muted small">${this.handlers.keep()}</p>`}<div class="err"></div><div class="row"><button class="btn p" data-a="stay" autofocus>${unsaved?'Ở lại':'Tiếp tục bài tập'}</button><button class="btn" data-a="leave">${unsaved?'Thử lưu và rời bài':'Kết thúc và chuyển trang'}</button></div></div>`);
    d.addEventListener('close', () => { this.asking = null; if (this.panelEl) $('.btn.p', this.panelEl)?.focus({ preventScroll: true }); });
    $('[data-a=stay]', d).onclick = () => d.close();
    // Chỉ bỏ lưu khi bấm lần hai trong chính hộp thoại đang báo lỗi.
    let discard = false;
    $('[data-a=leave]', d).onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { if (!discard) await this.handlers.leave?.(); }
      catch (x) { mount($('.err', d), html`<div class="note bad" role="alert">Chưa lưu được phần đã làm: ${x.message}</div>`); discard = true; b.textContent = 'Chuyển trang, không lưu'; b.disabled = false; return; }
      const go = this.next; this.set(ST.CANCELLED); this.close(); go?.();
    };
  }
  close() {
    if (this.closed) return; if (current === this) current = null;
    // Gỡ trình nghe trước khi nhả chuột, để sự kiện mất chuột không gọi lại màn hình vừa đóng.
    this.handlers = {}; this.scope.end(); motion.disconnect(); closeDialogs(); this.el.remove();
    document.body.style.overflow = ''; document.body.classList.remove('nav-on'); $('#main')?.removeAttribute('inert');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.life.to(ST.IDLE); this.onclose?.();
  }
}
export const SIM_KEYS = ['← → ↑ ↓', 'di chuyển tay cầm mô phỏng, Home về giữa'];
