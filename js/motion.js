// Nhận chuyển động tương đối của chuột và tích lũy thành vị trí tay cầm (count).
//   – KHÔNG dùng clientX/screenX: vị trí con trỏ trên màn hình không liên quan tới tay cầm.
//   – Mọi vị trí chỉ có nghĩa so với mốc 0 do người dùng xác nhận bằng zero().
import { DeadZone } from './signal.js';

const KEY = 'armotion.input';
export const SIM_COUNTS_PER_CM = 40;

class Motion extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { source: 'device', axis: 'x', sign: 1, tested: false, connected: false, rawInput: null, scale: null, raw: 0, pos: 0, lastSignal: 0, dxy: [0, 0] });
    try { Object.assign(this, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* cấu hình hỏng thì dùng mặc định */ }
    this.dz = new DeadZone();
    this.sim = { x: 0, v: 0, keys: new Set(), frac: 0, slow: false };
    document.addEventListener('mousemove', (e) => { if (this.connected && this.source === 'device' && document.pointerLockElement) this.feed(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', () => { if (this.source === 'device' && this.connected && !document.pointerLockElement) this.lost(); });
    addEventListener('keydown', (e) => {
      if (this.connected && this.source === 'simulated' && /^Arrow(Left|Right|Down)$/.test(e.key)) { this.sim.keys.add(e.key); this.sim.slow = e.shiftKey; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.sim.keys.delete(e.key));
    addEventListener('blur', () => this.sim.keys.clear());
    let last = performance.now();
    const loop = () => {
      const now = performance.now(), dt = (now - last) / 1000; last = now;
      if (this.connected) {
        if (this.source === 'simulated') this.stepSim(Math.min(0.1, dt));
        this.pos = this.dz.update(this.raw, now);
        this.dispatchEvent(new CustomEvent('frame', { detail: { now, dt } }));
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  save() { localStorage.setItem(KEY, JSON.stringify({ source: this.source, axis: this.axis, sign: this.sign, tested: this.tested })); }
  setSource(s) { if (s !== this.source) { this.disconnect(); Object.assign(this, { source: s, axis: 'x', sign: 1, tested: false, rawInput: null }); this.save(); } }

  /** Phải gọi từ thao tác bấm của người dùng (yêu cầu của Pointer Lock). */
  async connect() {
    if (this.connected) return;
    if (this.source === 'simulated') this.rawInput = true;
    else {
      const el = document.body;
      if (!el.requestPointerLock) throw new Error('Trình duyệt không hỗ trợ Pointer Lock. Hãy dùng Chrome hoặc Edge trên máy tính.');
      const ask = async (opt) => {
        await el.requestPointerLock(opt);
        for (let i = 0; i < 40 && !document.pointerLockElement; i++) await new Promise((r) => setTimeout(r, 50));
        if (!document.pointerLockElement) throw new Error('lock');
      };
      const retry = new Error('Chưa giữ được chuột. Nếu vừa nhấn Esc, hãy đợi 2 giây rồi bấm lại.');
      try { await ask({ unadjustedMovement: true }); this.rawInput = true; }
      catch (e) {
        if (e.name === 'WrongDocumentError') throw new Error('Cửa sổ này không cho phép giữ chuột. Hãy mở ' + location.origin + ' trong cửa sổ Chrome hoặc Edge, bấm vào trang rồi thử lại. Nếu chưa có tay cầm, chọn “Mô phỏng bằng bàn phím” ở trang Thiết bị.');
        if (e.name !== 'NotSupportedError') throw retry;
        try { await ask(); this.rawInput = false; } catch { throw retry; }
      }
    }
    this.connected = true; this.lastSignal = 0; this.zero();
    this.dispatchEvent(new Event('change'));
  }
  disconnect() {
    if (!this.connected) return;
    this.connected = false; this.sim.keys.clear(); this.sim.v = 0;
    if (document.pointerLockElement) document.exitPointerLock();
    this.dispatchEvent(new Event('change'));
  }
  lost() { this.connected = false; this.dispatchEvent(new Event('lost')); this.dispatchEvent(new Event('change')); }

  feed(dx, dy) {
    if (!dx && !dy) return;
    this.lastSignal = performance.now();
    this.dxy[0] += dx; this.dxy[1] += dy;
    this.raw += (this.axis === 'x' ? dx : dy) * this.sign;
  }
  /** Center Reset – chỉ được gọi ở bước lấy mốc, không bao giờ trong lúc đang đo. */
  zero() { this.raw = this.pos = 0; this.dxy = [0, 0]; this.dz.reset(0, performance.now()); }
  setDeadZone(v) { this.dz.dz = v; }

  // Tay cầm mô phỏng: ← → di chuyển, Shift đi chậm, ↓ trượt về giữa. Có quán tính và hai điểm chặn ±14 cm.
  stepSim(dt) {
    const s = this.sim, k = s.keys, top = s.slow ? 4 : 18;
    let want = (k.has('ArrowRight') ? top : 0) - (k.has('ArrowLeft') ? top : 0);
    if (k.has('ArrowDown')) want = Math.max(-18, Math.min(18, -s.x * 6));
    s.v += (want - s.v) * Math.min(1, dt * 9); if (Math.abs(s.v) < 0.05) s.v = 0;
    const x = Math.max(-14, Math.min(14, s.x + s.v * dt)), d = (x - s.x) * SIM_COUNTS_PER_CM + s.frac; s.x = x;
    const c = Math.round(d); s.frac = d - c;
    if (c) this.feed(c, 0);
  }

  /** Hệ số count/cm đang có hiệu lực, hoặc null kèm lý do. Không bao giờ dùng hệ số mặc định. */
  scaleStatus() {
    if (this.source === 'simulated') return { k: SIM_COUNTS_PER_CM, reason: 'Tay cầm mô phỏng dùng thước quy ước, không phải số đo thật.' };
    if (!this.scale) return { k: null, reason: 'Chưa hiệu chuẩn bằng thước đo.' };
    if (this.rawInput === false) return { k: null, reason: 'Trình duyệt không cho đọc chuyển động thô; gia tốc con trỏ làm sai lệch cm.' };
    if (Math.abs(this.scale.dpr - devicePixelRatio) > 0.01) return { k: null, reason: 'Mức thu phóng trình duyệt khác lúc hiệu chuẩn thước. Đặt lại mức cũ hoặc hiệu chuẩn lại.' };
    return { k: this.scale.countsPerCm, reason: `Đã hiệu chuẩn bằng thước, sai số lặp lại ${this.scale.cv.toFixed(1).replace('.', ',')}%.` };
  }
}
export const motion = new Motion();
