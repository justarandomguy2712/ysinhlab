// Trạng thái phiên: người dùng và buổi tập đang mở (giữ qua lần tải lại trang, riêng từng tài khoản).
export const S = { user: null, patient: null, session: null };
const KEY = () => `armotion.open.${S.user?.id}`;
export function saveSession() { if (S.session) sessionStorage.setItem(KEY(), JSON.stringify(S.session)); else sessionStorage.removeItem(KEY()); }
export function setUser({ user, patient }) {
  S.user = user; S.patient = patient ?? null; S.session = null;
  try { S.session = user ? JSON.parse(sessionStorage.getItem(KEY())) : null; } catch { /* bỏ qua dữ liệu hỏng */ }
}
