// Nhận chuyển động tương đối của chuột và tích lũy thành vị trí tay cầm (count).
//   – KHÔNG dùng clientX/screenX: vị trí con trỏ trên màn hình không liên quan tới tay cầm.
//   – Mọi vị trí chỉ có nghĩa so với mốc 0 do người dùng xác nhận bằng zero().
//   – Một chiều: raw/pos theo trục trái – phải đã xác định ở bước kiểm tra thiết bị.
//   – Hai chiều: dùng đồng thời movementX và movementY. Trục dọc quy ước dương là đi lên,
//     tức là đẩy tay cầm ra xa người. Chỉ dùng khi bước kiểm tra xác nhận thiết bị đi được hai chiều.
import { DeadZone, PathMeter } from './signal.js';

const KEY = 'armotion.input';
export const SIM_COUNTS_PER_CM = 40;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Motion extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { source: 'device', axis: 'x', sign: 1, vsign: -1, dims: null, tested: false, connected: false, rawInput: null, scale: null, raw: 0, pos: 0, lastSignal: 0, dxy: [0, 0] });
    try { Object.assign(this, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* cấu hình hỏng thì dùng mặc định */ }
    this.dz = new DeadZone(); this.horizontal = new DeadZone(); this.pathX=0;
    this.meter = new PathMeter(); this.rx = this.ry = 0;
    this.sim = { x: 0, y: 0, v: 0, vy: 0, keys: new Set(), frac: 0, fracY: 0, slow: false };
    // wanted: đang có bài cần giữ chuột. req: số thứ tự của lần xin giữ chuột, để lần xin cũ trả lời muộn thì bị bỏ.
    this.wanted = false; this.req = 0; this.raf = 0;
    document.addEventListener('mousemove', (e) => { if (this.connected && this.source === 'device' && document.pointerLockElement) this.feed(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', () => {
      // Trình duyệt giữ chuột muộn, khi bài đã đóng: nhả ngay, nếu không người dùng sẽ không bấm được gì trên trang.
      if (document.pointerLockElement) { if (!this.wanted) document.exitPointerLock(); }
      else if (this.source === 'device' && this.connected) this.lost();
    });
    addEventListener('keydown', (e) => {
      if (this.connected && this.source === 'simulated' && /^(Arrow(Left|Right|Up|Down)|Home)$/.test(e.key)) { this.sim.keys.add(e.key); this.sim.slow = e.shiftKey; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.sim.keys.delete(e.key));
    addEventListener('blur', () => this.sim.keys.clear());
  }
  /** Vòng đọc theo khung hình. Chỉ chạy khi đang có bài, rời bài là dừng hẳn. */
  start() {
    cancelAnimationFrame(this.raf); let last = performance.now();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const now = performance.now(), dt = (now - last) / 1000; last = now;
      if (this.source === 'simulated') this.stepSim(Math.min(0.1, dt));
      this.pos = this.dz.update(this.raw, now);
      this.dispatchEvent(new CustomEvent('frame', { detail: { now, dt } }));
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.sim.keys.clear(); this.sim.v = this.sim.vy = 0; }
  save() { localStorage.setItem(KEY, JSON.stringify({ source: this.source, axis: this.axis, sign: this.sign, vsign: this.vsign, dims: this.dims, tested: this.tested })); }
  setSource(s) { if (s !== this.source) { this.disconnect(); Object.assign(this, { source: s, axis: 'x', sign: 1, vsign: -1, dims: s === 'simulated' ? 2 : null, tested: false, rawInput: null }); this.save(); } }

  /** Phải gọi từ thao tác bấm của người dùng (yêu cầu của Pointer Lock).
   *  Nếu trong lúc chờ mà bài đã đóng hoặc có lần gọi mới hơn thì lần gọi này báo lỗi và không giữ chuột nữa. */
  async connect() {
    if (this.connected) return;
    const my = ++this.req, stale = () => my !== this.req; this.wanted = true;
    try { if (this.source === 'simulated') this.rawInput = true; else await this.hold(stale); }
    catch (e) { if (!stale()) this.wanted = false; throw e; }
    if (stale()) throw new Error('Đã hủy yêu cầu giữ chuột.');
    this.connected = true; this.lastSignal = 0; this.zero(); this.start();
  }
  /** Xin trình duyệt giữ chuột. Ưu tiên chuyển động thô, không có thì dùng chuyển động thường và không tính cm. */
  async hold(stale) {
    const el = document.body, t0 = performance.now(); let raw = true;
    if (!el.requestPointerLock) throw new Error('Trình duyệt không hỗ trợ Pointer Lock. Hãy dùng Chrome hoặc Edge trên máy tính.');
    const ask = async () => {
      const late = wait(3000).then(() => { if (!document.pointerLockElement) throw new Error('lock'); });
      await Promise.race([el.requestPointerLock(raw ? { unadjustedMovement: true } : undefined), late]);
      for (let i = 0; i < 30 && !document.pointerLockElement && !stale(); i++) await wait(50);
      if (!document.pointerLockElement) throw new Error('lock');
    };
    for (;;) {
      try { await ask(); this.rawInput = raw; return; }
      catch (e) {
        if (stale()) throw e;
        if (e.name === 'WrongDocumentError') throw new Error('Cửa sổ này không cho phép giữ chuột. Hãy mở ' + location.origin + ' trong cửa sổ Chrome hoặc Edge, bấm vào trang rồi thử lại. Nếu chưa có tay cầm, chọn “Mô phỏng bằng bàn phím” ở trang Thiết bị.');
        if (e.name === 'NotSupportedError' && raw) { raw = false; continue; }
        // Vừa nhấn Esc thì trình duyệt từ chối giữ chuột trong hơn một giây. Đợi rồi xin lại thay người dùng.
        if (performance.now() - t0 < 2000) { await wait(700); if (stale()) throw e; continue; }
        throw new Error('Chưa giữ được chuột. Hãy bấm vào trang rồi thử lại.');
      }
    }
  }
  /** Nhả chuột và ngừng đọc. Gọi bao nhiêu lần cũng an toàn, kể cả khi yêu cầu giữ chuột còn đang chờ. */
  disconnect() {
    this.req++; this.wanted = this.connected = false; this.stop();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  lost() { this.req++; this.wanted = this.connected = false; this.stop(); this.dispatchEvent(new Event('lost')); }

  /** Xử lý từng sự kiện chuột ngay khi nhận, không chờ khung hình, nên quãng đường không phụ thuộc tốc độ vẽ. */
  feed(dx, dy) {
    if (!dx && !dy) return;
    const now = performance.now(); this.lastSignal = now;
    this.dxy[0] += dx; this.dxy[1] += dy;
    const h = (this.axis === 'x' ? dx : dy) * this.sign, v = (this.axis === 'x' ? dy : dx) * this.vsign;
    this.raw += h; this.rx += h; this.ry += v;
    const before=this.horizontal.out;
    this.pathX+=Math.abs(this.horizontal.update(this.raw,now)-before);
    this.meter.feed(this.rx, this.ry, now);
  }
  /** Center Reset – chỉ được gọi ở bước lấy mốc, không bao giờ trong lúc đang đo. */
  zero() { const t = performance.now(); this.raw = this.pos = 0; this.dxy = [0, 0]; this.rx = this.ry = 0; this.horizontal.reset(0,t); this.pathX=0; this.dz.reset(0, t); this.meter.zero(t); }
  setDeadZone(v) { this.horizontal.dz = this.dz.dz = v; this.meter.dz.dz = v; }
  /** Quãng đường cộng dồn theo từng sự kiện, đơn vị theo hệ số đang đặt. Chỉ đọc hiệu số giữa hai thời điểm. */
  get evPath() { return this.meter.path; }
  /** Hệ số quy đổi dùng để cộng quãng đường theo từng sự kiện. Chưa hiệu chuẩn thì để 1, tức là tính bằng count. */
  setScale2(kx, ky) { this.meter.k = [kx || 1, ky || 1]; }
  /** Vị trí hai chiều sau vùng chết, đã chia hệ số: { x: phải dương, y: lên dương }. */
  vec() { return this.meter.vec(); }
  /** Vị trí hai chiều thô, chưa qua vùng chết, tính bằng count. */
  rawVec() { return { x: this.rx, y: this.ry }; }

  // Tay cầm mô phỏng: ← → ↑ ↓ di chuyển, Shift đi chậm, Home trượt về giữa. Có quán tính và điểm chặn ±14 cm ngang, ±10 cm dọc.
  stepSim(dt) {
    const s = this.sim, k = s.keys, top = s.slow ? 4 : 18;
    let want = (k.has('ArrowRight') ? top : 0) - (k.has('ArrowLeft') ? top : 0), wantY = (k.has('ArrowUp') ? top : 0) - (k.has('ArrowDown') ? top : 0);
    if (k.has('Home')) { want = Math.max(-18, Math.min(18, -s.x * 6)); wantY = Math.max(-18, Math.min(18, -s.y * 6)); }
    s.v += (want - s.v) * Math.min(1, dt * 9); if (Math.abs(s.v) < 0.05) s.v = 0;
    s.vy += (wantY - s.vy) * Math.min(1, dt * 9); if (Math.abs(s.vy) < 0.05) s.vy = 0;
    const x = Math.max(-14, Math.min(14, s.x + s.v * dt)), d = (x - s.x) * SIM_COUNTS_PER_CM + s.frac; s.x = x;
    const y = Math.max(-10, Math.min(10, s.y + s.vy * dt)), e = (y - s.y) * SIM_COUNTS_PER_CM + s.fracY; s.y = y;
    const c = Math.round(d), cy = Math.round(e); s.frac = d - c; s.fracY = e - cy;
    // Tạo đúng tín hiệu mà một con chuột thật lắp theo trục và chiều đã chọn sẽ gửi về.
    if (c || cy) this.feed(this.axis === 'x' ? c * this.sign : cy * this.vsign, this.axis === 'x' ? cy * this.vsign : c * this.sign);
  }

  /** Hệ số count/cm đang có hiệu lực, hoặc null kèm lý do. Không bao giờ dùng hệ số mặc định. */
  scaleStatus() {
    if (this.source === 'simulated') return { k: SIM_COUNTS_PER_CM, reason: 'Tay cầm mô phỏng dùng thước quy ước, không phải số đo thật.' };
    if (!this.scale) return { k: null, reason: 'Chưa hiệu chuẩn bằng thước đo.' };
    if (!Number.isFinite(this.scale.countsPerCm) || this.scale.countsPerCm<=1 || this.scale.countsPerCm>=1e5 || !Number.isFinite(this.scale.dpr) || !Number.isFinite(this.scale.cv) || this.scale.cv<0 || this.scale.cv>5 || this.scale.raw!==true)
      return {k:null,reason:'Hiệu chuẩn trục X không hợp lệ. Vui lòng đo lại bằng thước.'};
    if (this.scale.sensorAxis && this.scale.sensorAxis !== this.axis) return { k: null, reason: 'Trục cảm biến đã đổi. Hãy hiệu chuẩn lại thước.' };
    if (this.rawInput === false) return { k: null, reason: 'Trình duyệt không cho đọc chuyển động thô; gia tốc con trỏ làm sai lệch cm.' };
    if (Math.abs(this.scale.dpr - devicePixelRatio) > 0.01) return { k: null, reason: 'Mức thu phóng trình duyệt khác lúc hiệu chuẩn thước. Đặt lại mức cũ hoặc hiệu chuẩn lại.' };
    return { k: this.scale.countsPerCm, reason: `Đã hiệu chuẩn bằng thước, sai số lặp lại ${this.scale.cv.toFixed(1).replace('.', ',')}%.` };
  }
  /** Hệ số cho chuyển động hai chiều: chỉ dùng cm khi cả trục X và trục Y đều đã hiệu chuẩn bằng thước. */
  get two() { return this.source === 'simulated' || this.dims === 2; }
  get ready() {
    return this.tested && !!(this.two ? this.scale2Status().ky : this.scaleStatus().k);
  }
  requireScale(kx, ky = null) {
    if (!this.ready || this.scaleStatus().k !== kx || (ky != null && this.scale2Status().ky !== ky)) {
      this.disconnect();
      throw Error('Điều kiện đo đã thay đổi. Hãy kiểm tra lại thước đo cm trong mục Thiết bị.');
    }
  }
  scale2Status() {
    if (!this.two) return { kx: null, ky: null, two: false, reason: 'Thiết bị chưa được xác nhận là di chuyển được hai chiều.' };
    if (this.source === 'simulated') return { kx: SIM_COUNTS_PER_CM, ky: SIM_COUNTS_PER_CM, two: true, reason: 'Tay cầm mô phỏng dùng thước quy ước, không phải số đo thật.' };
    const x = this.scaleStatus();
    if (!x.k) return { kx: null, ky: null, two: true, reason: x.reason };
    if (!Number.isFinite(this.scale.ky) || this.scale.ky<=1 || this.scale.ky>=1e5 || !Number.isFinite(this.scale.cvY) || this.scale.cvY<0 || this.scale.cvY>5) return { kx: null, ky: null, two: true, reason: 'Trục X đã hiệu chuẩn nhưng trục Y chưa hiệu chuẩn bằng thước.' };
    return { kx: x.k, ky: this.scale.ky, two: true, reason: `Đã hiệu chuẩn hai trục, sai số lặp lại X ${this.scale.cv.toFixed(1).replace('.', ',')}%, Y ${this.scale.cvY.toFixed(1).replace('.', ',')}%.` };
  }
}
export const motion = new Motion();
