// Trạng thái và việc dọn dẹp của bài đang mở: hiệu chỉnh, bài kiểm tra, trò chơi, đo góc bằng webcam.
// Thuần logic, không đụng tới trang web nên kiểm thử được bằng Node. Lớp Stage trong ui.js dùng hai lớp dưới đây.

export const ST = Object.freeze({
  IDLE: 'IDLE',               // không có bài nào đang mở
  READY: 'READY',             // đã mở màn hình bài, chưa bắt đầu
  CALIBRATING: 'CALIBRATING', // đang hiệu chỉnh hoặc đang đặt tâm trước khi đo
  RUNNING: 'RUNNING',         // đang đo
  PAUSED: 'PAUSED',           // đang tạm dừng, dữ liệu và tiến trình còn nguyên
  COMPLETED: 'COMPLETED',     // đã làm xong
  CANCELLED: 'CANCELLED',     // kết thúc khi chưa xong
  ERROR: 'ERROR',             // có lỗi, bài đã dừng
});

// Từ mỗi trạng thái được đi tới đâu. Trạng thái nào cũng về được IDLE nên không có chỗ nào bị kẹt.
export const NEXT = Object.freeze({
  IDLE: ['READY'],
  READY: ['CALIBRATING', 'RUNNING', 'COMPLETED', 'ERROR', 'IDLE'],
  CALIBRATING: ['READY', 'RUNNING', 'PAUSED', 'COMPLETED', 'CANCELLED', 'ERROR', 'IDLE'],
  RUNNING: ['READY', 'PAUSED', 'COMPLETED', 'CANCELLED', 'ERROR', 'IDLE'],
  PAUSED: ['READY', 'CALIBRATING', 'RUNNING', 'COMPLETED', 'CANCELLED', 'ERROR', 'IDLE'],
  COMPLETED: ['READY', 'IDLE'],
  CANCELLED: ['READY', 'IDLE'],
  ERROR: ['READY', 'IDLE'],
});

export class Life {
  constructor() { this.state = ST.IDLE; }
  /** Có phần đang làm dở không. Rời đi lúc này thì phải hỏi người dùng. */
  get busy() { return this.state === ST.CALIBRATING || this.state === ST.RUNNING || this.state === ST.PAUSED; }
  /** Chuyển trạng thái. Bước chuyển không hợp lệ bị bỏ qua và ghi cảnh báo, không làm hỏng trang. */
  to(s) {
    if (s === this.state) return false;
    if (!NEXT[this.state].includes(s)) { console.warn(`Bỏ qua bước chuyển trạng thái ${this.state} → ${s}`); return false; }
    this.state = s; return true;
  }
}

/** Gom mọi thứ phải dọn khi rời một bài: trình nghe sự kiện, vòng vẽ, bộ hẹn giờ và các việc khác.
 *  end() gọi bao nhiêu lần cũng an toàn; sau khi đã end() thì không nhận thêm việc mới. */
export class Scope {
  constructor() { this.ac = new AbortController(); this.rafs = new Set(); this.timers = new Set(); this.jobs = []; }
  get ended() { return this.ac.signal.aborted; }
  on(target, type, fn, opt) {
    if (this.ended) return;
    target.addEventListener(type, fn, { ...(typeof opt === 'boolean' ? { capture: opt } : opt), signal: this.ac.signal });
  }
  /** Vòng vẽ theo khung hình, tự dừng khi end(). */
  loop(fn) {
    if (this.ended) return;
    const h = { id: 0 }; this.rafs.add(h);
    // Xin khung hình kế tiếp trước khi chạy fn, nên fn có lỗi thì vòng vẽ vẫn không chết.
    const step = (t) => { if (this.ended) return; h.id = requestAnimationFrame(step); fn(t); };
    h.id = requestAnimationFrame(step);
  }
  after(ms, fn) {
    if (this.ended) return;
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id);
  }
  /** Việc dọn riêng. Đăng ký sau khi đã end() thì chạy ngay, để tài nguyên đến muộn không bị bỏ quên. */
  add(fn) { if (this.ended) fn(); else this.jobs.push(fn); }
  end() {
    if (this.ended) return;
    this.ac.abort();
    this.rafs.forEach((h) => cancelAnimationFrame(h.id)); this.rafs.clear();
    this.timers.forEach(clearTimeout); this.timers.clear();
    const jobs = this.jobs; this.jobs = [];
    for (const f of jobs) try { f(); } catch (e) { console.warn(e); }
  }
}
