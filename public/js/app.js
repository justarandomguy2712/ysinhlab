// Điều hướng, khung trang (đầu trang, thanh bên, chân trang), trang giới thiệu và đăng nhập.
import { html, mount, $, $$, onSubmit, Rail, logo, runLeave, UNI, UNI_EN, ACADEMIC } from './ui.js';
import { db } from './store.js';
import { DEMO_PASSWORD } from './seed.js';
import { S, setUser } from './state.js';
import * as P from './patient.js';
import * as D from './doctor.js';

const app = $('#app');
const NAV = {
  patient: [['#/p', 'Trang chủ'], ['#/p/device', 'Thiết bị'], ['#/p/posture', 'Tư thế'], ['#/p/assess', 'Đánh giá'], ['#/p/game', 'Trò chơi'], ['#/p/history', 'Lịch sử'], ['#/p/profile', 'Cá nhân']],
  doctor: [['#/d', 'Tổng quan'], ['#/d/patients', 'Bệnh nhân'], ['#/d/device', 'Thiết bị'], ['#/d/data', 'Dữ liệu'], ['#/d/account', 'Tài khoản']],
};
const ROUTES = [
  [/^#\/p$/, 'patient', P.home], [/^#\/p\/device$/, 'patient', P.device], [/^#\/p\/posture$/, 'patient', P.posture], [/^#\/p\/calib$/, 'patient', P.calib], [/^#\/p\/assess$/, 'patient', P.assess], [/^#\/p\/game$/, 'patient', P.gamePage],
  [/^#\/p\/finish$/, 'patient', P.finish], [/^#\/p\/history$/, 'patient', P.history], [/^#\/p\/profile$/, 'patient', P.profile], [/^#\/p\/result\/(\d+)$/, 'patient', D.report],
  [/^#\/d$/, 'doctor', D.overview], [/^#\/d\/patients$/, 'doctor', D.patients], [/^#\/d\/patient\/(\d+)$/, 'doctor', D.patientDetail], [/^#\/d\/session\/(\d+)$/, 'doctor', D.report], [/^#\/d\/device$/, 'doctor', P.device], [/^#\/d\/data$/, 'doctor', D.data], [/^#\/d\/account$/, 'doctor', D.account],
];
const homeOf = () => S.user.role === 'doctor' ? '#/d' : '#/p';
const ROLE = { patient: 'Bệnh nhân', doctor: 'Bác sĩ' };
const brand = () => html`<a class="brand" href="#/">${logo(48)}<span><b>ARMOTION</b><small>Arm Movement Assessment &amp; Rehabilitation</small></span></a><div class="uni"><b>${UNI}</b><small>${UNI_EN}</small></div>`;

function shell(inner) {
  const u = S.user, here = location.hash.replace(/^(#\/[pd](?:\/[a-z]+)?).*/, '$1');
  mount(app, html`<header class="top"><div class="in">${brand()}<div class="me">${u ? html`<span class="who"><b>${u.name}</b><small>${ROLE[u.role]}</small></span><button class="btn plain sm" id="out">Đăng xuất</button>` : location.hash !== '#/login' && html`<a class="btn p sm" href="#/login">Đăng nhập</a>`}</div></div></header>
    <div class="shell ${u && 'has-side'}">${u && html`<aside class="side no-print"><div class="in"><nav aria-label="Chính">${NAV[u.role].map(([h, l]) => html`<a href="${h}" ${(here === h || (h !== homeOf() && here.startsWith(h))) && 'aria-current=page'}>${l}</a>`)}</nav>
      <div class="unit">${logo(54)}<span><b>ARMOTION V2.0</b>Dự án học tập Kỹ thuật Y sinh<br>${UNI}</span></div></div></aside>`}<main id="main">${inner}</main></div>
    <footer class="foot"><div class="in">${logo(52)}<div><b class="red">ARMOTION</b> · Arm Movement Assessment &amp; Rehabilitation<br>Hệ thống hỗ trợ đánh giá và phục hồi chức năng vận động tay.<br><b>${UNI}</b> – ${UNI_EN}.<br>${ACADEMIC} Kết quả chỉ hỗ trợ theo dõi, không thay thế chẩn đoán của bác sĩ.</div></div></footer>`);
  if ($('#out')) $('#out').onclick = async () => { runLeave(); await db.logout(); setUser({ user: null }); location.hash = '#/'; };
  return $('#main');
}

function landing() {
  const el = shell(html`<div class="stack l"><section class="hero">${logo(150)}<div class="stack"><span class="kicker">ARMOTION V2.0 · ${UNI}</span><h1>Đánh giá và hỗ trợ phục hồi chức năng vận động tay</h1><p>ARMOTION đọc chuyển động của một tay cầm trượt tự chế, kiểm tra tư thế đầu và vai bằng webcam, giúp bệnh nhân luyện tập qua trò chơi và giúp bác sĩ theo dõi phạm vi, tốc độ, độ chính xác qua từng buổi.</p>
      <div class="row"><a class="btn p xl" href="${S.user ? homeOf() : '#/login'}">${S.user ? 'Vào trang của tôi' : 'Đăng nhập'}</a></div></div></section>
    <section class="card"><div id="r"></div><p class="muted small" style="text-align:center;margin:auto">Di chuột qua thanh trượt để xem tay cầm di chuyển.</p></section>
    <section class="card stack l"><h2>Một buổi tập gồm 8 bước</h2><ol class="flow"><li><h3>Thiết bị chuột</h3><p>Xác định trục, chiều và kiểm tra tín hiệu của tay cầm.</p></li><li><h3>Tư thế</h3><p>Webcam nhận diện đầu và hai vai, so với tư thế tham chiếu của chính bệnh nhân.</p></li><li><h3>Tâm và phạm vi</h3><p>Đặt mốc 0 ở giữa, đo độ rung, ghi giới hạn trái và phải thoải mái.</p></li><li><h3>Đánh giá</h3><p>Ba bài ngắn: phạm vi vận động, tốc độ và kiểm soát.</p></li><li><h3>Trò chơi</h3><p>Hứng quả trong phạm vi thoải mái, có theo dõi tư thế nếu được phép.</p></li><li><h3>Kết quả và báo cáo</h3><p>Lưu buổi tập. Bác sĩ xem biểu đồ, phân tích tư thế và so sánh các buổi.</p></li></ol></section>
    <section class="note">${ACADEMIC} ARMOTION hỗ trợ theo dõi vận động, không chẩn đoán bệnh và không thay thế chỉ định của bác sĩ. Webcam xử lý ngay trên máy, không ghi hình.</section></div>`);
  const r = new Rail($('#r', el)); r.set({ span: 10 });
  $('#r', el).onpointermove = (e) => { const b = e.currentTarget.getBoundingClientRect(); r.set({ pos: ((e.clientX - b.left) / b.width * 1000 - 500) / 43 }); };
}
async function login() {
  const demo = await db.demoAccounts();
  const el = shell(html`<div class="login"><section class="intro">${logo(120)}<h1>ARMOTION</h1><p><b>Arm Movement Assessment &amp; Rehabilitation</b><br>Hệ thống hỗ trợ đánh giá và phục hồi chức năng vận động tay.</p><p class="muted">${UNI} – ${UNI_EN}</p><p class="muted small">${ACADEMIC}</p></section>
    <div class="stack"><form class="card stack"><h2>Đăng nhập</h2><p class="muted">Dùng tài khoản bệnh nhân hoặc bác sĩ của bạn.</p><label class="f">Tên đăng nhập<input name="username" required autocomplete="username" autofocus></label><label class="f">Mật khẩu<input name="password" type="password" required autocomplete="current-password"></label><div class="err"></div><button class="btn p" type="submit">Đăng nhập</button><p class="muted small">Chưa có tài khoản? Bác sĩ phụ trách sẽ tạo hồ sơ cho bạn.</p></form>${demo.length > 0 && html`<section class="card stack"><h2>Vào thử ngay</h2><p class="muted small">Tài khoản trình diễn với dữ liệu hư cấu, không cần mật khẩu.</p>${demo.map((u) => html`<button class="btn" data-u="${u.username}">${u.name}</button>`)}</section>`}</div></div>`);
  onSubmit($('form', el), async (f) => { setUser(await db.login(f)); location.hash = homeOf(); });
  $$('[data-u]', el).forEach((b) => { b.onclick = async () => { setUser(await db.login({ username: b.dataset.u, password: DEMO_PASSWORD })); location.hash = homeOf(); }; });
}

let seq = 0;
async function route() {
  runLeave();
  const h = location.hash || '#/', my = ++seq; scrollTo(0, 0);
  if (h === '#/') return landing();
  if (!S.user) { if (h !== '#/login') { location.hash = '#/login'; return; } return login(); }
  const r = ROUTES.find(([re, role]) => role === S.user.role && re.test(h)); if (!r) { location.hash = homeOf(); return; }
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
addEventListener('hashchange', route);
await db.init();
setUser(await db.me());
route();
