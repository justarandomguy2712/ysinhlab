// Trạng thái phiên: người dùng, buổi tập đang mở và lần kiểm tra tư thế của buổi đó
// (giữ qua lần tải lại trang, riêng từng tài khoản, mất khi đóng thẻ trình duyệt).
export const S = { user: null, patient: null, session: null, posture: null };
const KEY = () => `armotion.open.${S.user?.id}`, PKEY = () => `armotion.posture.${S.user?.id}`;
const keep = (k, v) => { if (v) sessionStorage.setItem(k, JSON.stringify(v)); else sessionStorage.removeItem(k); };
const load = (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } };
export function saveSession() { keep(KEY(), S.session); keep(PKEY(), S.posture); }
export function setUser({ user, patient }) {
  S.user = user; S.patient = patient ?? null;
  S.session = user ? load(KEY()) : null; S.posture = user ? load(PKEY()) : null;
}
