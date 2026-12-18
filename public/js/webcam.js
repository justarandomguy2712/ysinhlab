// Webcam tùy chọn: chỉ xem trực tiếp để tự chỉnh tư thế. Không ghi hình, không gửi hình đi đâu.
import { html, mount, $, dialog, toast } from './ui.js';

let stream = null, box = null;
export const camOn = () => !!stream;
export function stopCam() { stream?.getTracks().forEach((t) => t.stop()); stream = null; box?.remove(); box = null; dispatchEvent(new Event('cam')); }
export function toggleCam() {
  if (stream) return stopCam();
  const d = dialog(html`<div class="stack"><h2>Bật webcam?</h2><p>Hình ảnh chỉ hiện trên màn hình này để bạn và người hướng dẫn quan sát tư thế ngồi, đầu và vai. ARMOTION không ghi hình, không lưu và không gửi hình ảnh đi.</p><p class="muted">Webcam không tham gia tính chỉ số vận động và không dùng để chẩn đoán.</p>
    <div class="row"><button class="btn p" id="ok">Đồng ý và bật</button><button class="btn plain" data-close>Không bật</button></div></div>`);
  $('#ok', d).onclick = async () => {
    d.close();
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false }); }
    catch (e) { toast(e.name === 'NotAllowedError' ? 'Trình duyệt chưa cho phép dùng webcam.' : 'Không tìm thấy webcam hoặc webcam đang được dùng ở nơi khác.'); return; }
    box = document.createElement('div'); box.className = 'cam';
    mount(box, html`<div class="v"><video autoplay muted playsinline></video><svg viewBox="0 0 400 300" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="7 6" aria-hidden="true"><ellipse cx="200" cy="105" rx="42" ry="54"/><path d="M85 235c8-42 50-58 92-64h46c42 6 84 22 92 64"/><path d="M200 20v270" stroke-opacity=".5"/></svg></div><div class="b"><span>Căn đầu và vai theo khung</span><button class="btn stop sm">Tắt</button></div>`);
    $('video', box).srcObject = stream; $('button', box).onclick = stopCam; stream.getVideoTracks()[0].onended = stopCam; document.body.append(box); dispatchEvent(new Event('cam'));
  };
}
