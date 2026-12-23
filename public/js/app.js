// Điều hướng, khung trang, trang giới thiệu và đăng nhập.
import { html, mount, $, $$, onSubmit, Rail, runLeave, redirect, stage, guard } from './ui.js';
import { db } from './store.js';
import { DEMO_PASSWORD } from './seed.js';
import { S, setUser, saveSession } from './state.js';
import { loadScale } from './device.js';
import * as P from './patient.js';
import * as D from './doctor.js';

const app = $('#app');
const NAV = {
  patient: [['#/p', 'Trang chủ'], ['#/p/device', 'Thiết bị'], ['#/p/posture', 'Tư thế'], ['#/p/assess', 'Kiểm tra'], ['#/p/game', 'Trò chơi'], ['#/p/history', 'Lịch sử'], ['#/p/profile', 'Cá nhân']],
  doctor: [['#/d', 'Tổng quan'], ['#/d/patients', 'Bệnh nhân'], ['#/d/device', 'Thiết bị'], ['#/d/data', 'Dữ liệu'], ['#/d/account', 'Tài khoản']],
};
const ROUTES = [
  [/^#\/p$/, 'patient', P.home], [/^#\/p\/device$/, 'patient', P.device], [/^#\/p\/posture$/, 'patient', P.posture], [/^#\/p\/calib$/, 'patient', P.calib], [/^#\/p\/assess$/, 'patient', P.assess], [/^#\/p\/game$/, 'patient', P.gamePage],
  [/^#\/p\/finish$/, 'patient', P.finish], [/^#\/p\/history$/, 'patient', P.history], [/^#\/p\/profile$/, 'patient', P.profile], [/^#\/p\/result\/(\d+)$/, 'patient', D.report],
  [/^#\/d$/, 'doctor', D.overview], [/^#\/d\/patients$/, 'doctor', D.patients], [/^#\/d\/patient\/(\d+)$/, 'doctor', D.patientDetail], [/^#\/d\/session\/(\d+)$/, 'doctor', D.report], [/^#\/d\/device$/, 'doctor', P.device], [/^#\/d\/data$/, 'doctor', D.data], [/^#\/d\/account$/, 'doctor', D.account],
];
const homeOf = () => S.user.role === 'doctor' ? '#/d' : '#/p';
const brand = html`<a class="brand" href="#/"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0b5fa8"/><path d="M5 21h22" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><rect x="12" y="8" width="8" height="13" rx="3" fill="#fff"/></svg>ARMOTION</a>`;

function shell(inner) {
  const u = S.user, here = location.hash.replace(/^(#\/[pd](?:\/[a-z]+)?).*/, '$1');
  mount(app, html`<div class="top"><div class="in">${brand}${u && html`<nav aria-label="Chính">${NAV[u.role].map(([h, l]) => html`<a href="${h}" ${(here === h || (h !== homeOf() && here.startsWith(h))) && 'aria-current=page'}>${l}</a>`)}</nav>`}<div class="me">${u ? html`<span>${u.name}</span><button class="btn plain sm" id="out">Đăng xuất</button>` : location.hash !== '#/login' && html`<a class="btn p sm" href="#/login">Đăng nhập</a>`}</div></div><div class="ruler"></div></div><main id="main">${inner}</main>`);
  if ($('#out')) $('#out').onclick = () => guard(async () => { runLeave(); await db.logout(); setUser({ user: null }); if (location.hash === '#/') route(); else location.hash = '#/'; });
  return $('#main');
}

function landing() {
  const el = shell(html`<div class="stack l"><section class="hero"><h1>Đo từng chuyển động của tay, tập qua trò chơi</h1><p>ARMOTION đọc chuyển động của một tay cầm trượt, kiểm tra tư thế đầu và vai bằng webcam, giúp bệnh nhân luyện tập và giúp bác sĩ theo dõi phạm vi, tốc độ, độ chính xác qua từng buổi.</p><div id="r" style="width:100%"></div><div class="row"><a class="btn p xl" href="${S.user ? homeOf() : '#/login'}">${S.user ? 'Vào trang của tôi' : 'Đăng nhập'}</a></div></section>
    <section class="card stack l"><h2>Một buổi tập diễn ra thế nào</h2><ol class="flow"><li><h3>Tư thế</h3><p>Webcam nhận diện đầu và hai vai, so với tư thế tham chiếu của chính bệnh nhân.</p></li><li><h3>Hiệu chỉnh</h3><p>Lấy mốc giữa, đo độ rung, ghi giới hạn trái và phải.</p></li><li><h3>Kiểm tra</h3><p>Bài trái – phải, đường tròn và ziczac: phạm vi, tốc độ, độ chính xác và góc chuyển động.</p></li><li><h3>Trò chơi</h3><p>Thu hoạch trái cây trong phạm vi thoải mái, có theo dõi tư thế nếu được phép.</p></li><li><h3>Theo dõi</h3><p>Bác sĩ xem biểu đồ, phân tích tư thế, so sánh các buổi và ghi nhận xét.</p></li></ol></section>
    <p class="muted small">ARMOTION hỗ trợ theo dõi vận động. Hệ thống không chẩn đoán bệnh và không thay thế chỉ định của bác sĩ. Webcam xử lý ngay trên máy, không ghi hình.</p></div>`);
  const r = new Rail($('#r', el)); r.set({ span: 10 });
  $('#r', el).onpointermove = (e) => { const b = e.currentTarget.getBoundingClientRect(); r.set({ pos: ((e.clientX - b.left) / b.width * 1000 - 500) / 43 }); };
}
async function login() {
  const demo = await db.demoAccounts();
  const el = shell(html`<div class="stack" style="max-width:480px;margin:24px auto"><form class="card stack"><h1>Đăng nhập</h1><p class="muted">Dùng tài khoản bệnh nhân hoặc bác sĩ của bạn.</p><label class="f">Tên đăng nhập<input name="username" required autocomplete="username" autofocus></label><label class="f">Mật khẩu<input name="password" type="password" required autocomplete="current-password"></label><div class="err"></div><button class="btn p" type="submit">Đăng nhập</button><p class="muted small">Chưa có tài khoản? Bác sĩ phụ trách sẽ tạo hồ sơ cho bạn.</p></form>${demo.length > 0 && html`<section class="card stack"><h2>Vào thử ngay</h2><p class="muted small">Tài khoản trình diễn với dữ liệu hư cấu, không cần mật khẩu.</p>${demo.map((u) => html`<button class="btn" data-u="${u.username}">${u.name}</button>`)}</section>`}</div>`);
  onSubmit($('form', el), async (f) => { setUser(await db.login(f)); location.hash = homeOf(); });
  $$('[data-u]', el).forEach((b) => { b.onclick = async () => { setUser(await db.login({ username: b.dataset.u, password: DEMO_PASSWORD })); location.hash = homeOf(); }; });
}

let seq = 0;
async function route() {
  runLeave();
  const h = location.hash || '#/', my = ++seq; scrollTo(0, 0);
  if (h === '#/') return landing();
  if (!S.user) { if (h !== '#/login') return redirect('#/login'); return login(); }
  // Buổi tập đã được kết thúc hoặc xóa ở một thẻ khác: bỏ nó đi, để người dùng mở buổi mới thay vì làm bài mà không lưu được.
  if (S.session && !db.isOpen(S.session.id)) { S.session = null; saveSession(); }
  const r = ROUTES.find(([re, role]) => role === S.user.role && re.test(h)); if (!r) return redirect(homeOf());
  const el = shell(html`<p class="muted">Đang tải…</p>`), page = document.createElement('div');
  try {
    if (S.user.role === 'patient' && !S.patient.consent_at) P.consent(page);
    else { if (S.user.role === 'patient' && h === '#/p') setUser(await db.me()); el.replaceChildren(page); await r[2](page, ...(r[0].exec(h).slice(1))); }
    if (my === seq) el.replaceChildren(page);
  } catch (e) {
    if (my !== seq) return;
    mount(el, html`<div class="card stack"><h2>Không tải được trang</h2><p>${e.message}</p><div><button class="btn" id="again">Thử lại</button></div></div>`); $('#again', el).onclick = route;
  }
}

// Rời trang khi bài còn dở. Mỗi mục lịch sử mang một số thứ tự n, để biết người dùng bấm Quay lại hay Tiến tới
// và đưa địa chỉ về đúng trang của bài trong lúc hỏi. Mục mới do bấm liên kết hoặc sửa địa chỉ thì chưa có số.
let here = history.state?.n ?? 0;
const mark = () => { if (history.state?.n == null) history.replaceState({ n: here + 1 }, ''); here = history.state.n; };
addEventListener('hashchange', () => {
  const st = stage(), n = history.state?.n;
  if (st?.busy) {
    if (n === here) return; // vừa được đưa trở lại trang của bài, không có gì để làm
    const to = location.hash, step = n == null ? null : n - here;
    history.go(step == null ? -1 : -step);
    return st.ask(() => { if (step == null) location.hash = to; else history.go(step); });
  }
  st?.close(); mark(); route();
});
// Bấm một mục trên menu khi màn hình bài tập đang mở. Bấm đúng trang đang đứng cũng phải đóng được bài.
document.addEventListener('click', (e) => {
  const h = e.target.closest?.('a[href^="#/"]')?.getAttribute('href'); if (!h || !stage() || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); guard(() => { if (h === location.hash) route(); else location.hash = h; });
}, true);
// Tải lại hoặc đóng thẻ khi bài còn dở: lưu phần đã làm, ghi là chưa hoàn thành, rồi dọn.
addEventListener('pagehide', () => { const st = stage(); if (!st) return; if (st.busy) st.handlers.leave?.()?.catch(() => {}); st.close(); });

await db.init();
history.replaceState({ n: here }, '');
setUser(await db.me()); await loadScale();
route();
