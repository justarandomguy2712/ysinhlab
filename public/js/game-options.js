import { html, $ } from './ui.js';
import { circles, tables } from './routes.js';
import { LEVELS2 } from './activities2d.js';
import { armControls } from './arm-camera.js';

const option = (k, title, selected) => html`<option value="${k}" ${selected && 'selected'}>${title}</option>`;
export function gameOptions(def, ctx, ses) {
  const circle = def.group === 'circle',
    two = !!ctx.cfg,
    plan = ctx.plan,
    cfg = ctx.cfg;
  const times = [...new Set([30, 60, 120, 180, 300, 600, 900, plan.gameSeconds])].sort((a, b) => a - b);
  const size = (name, label, max) =>
    html`<label class="f">${label} · ${ctx.unit}<input type="number" id="${name}" min="${Math.min(max, ctx.unit === 'cm' ? (name === 'width' ? 2 : 1) : { width: 50, height: 30, R: 20 }[name])}" max="${max}" step="any" value="${max}" required></label>`;
  return html`<div id="options" class="formgrid">
    ${two && html`<label class="f">Dạng bài<select id="variant">${Object.entries(circle ? circles : tables).map(([k, v]) => option(k, v, !circle && cfg.dir < 0 && k === 'reverse'))}</select></label>`}
    <label class="f">Thời lượng<select id="duration">
      ${two && option('round', 'Theo số lượt', true)}
      ${times.map((t) => option(t, t % 60 ? t + ' giây' : t / 60 + ' phút', !two && t === plan.gameSeconds))}
      ${option('custom', 'Tùy chỉnh')}${option('free', 'Tự do đến khi kết thúc')}
    </select></label>
    <label class="f" hidden>Thời gian tùy chỉnh · giây<input type="number" min="1" step="1" required id="seconds" value="${plan.gameSeconds}"></label>
    <label class="f">Tay đã hiệu chỉnh<select id="hand">${option('L', 'Tay trái', ses.arm === 'L')}${option('R', 'Tay phải', ses.arm === 'R')}</select></label>
    <label class="f">Mức độ<select id="difficulty">${[1, 2, 3].filter((i) => i <= plan.maxLevel).map((i) => option(i, 'Mức ' + i, i === def.level))}</select></label>
    ${
      two &&
      html`<label class="f">Số lượt<input id="rounds" type="number" required min="1" step="1" value="${circle ? LEVELS2.circle[def.level].laps : 1}"></label>
    ${
      circle
        ? html`${size('R', 'Bán kính', cfg.R)}
    <label class="f" hidden>Góc mục tiêu<select id="arc">${[30, 45, 60, 90, 120, 180].map((i) => option(i, i + '°', i === 90))}</select></label>
    ${['slow', 'fast'].map((k, i) => html`<label class="f" hidden>${i ? 'Tốc độ tối đa' : 'Tốc độ tối thiểu'} · ${ctx.unit}/s<input id="${k}" type="number" required min="0" step="any"></label>`)}
    `
        : html`${size('width', 'Chiều rộng', cfg.width)}${size('height', 'Chiều cao', cfg.height)}`
    }`
    }
  </div><p id="hint" class="small muted"></p>
  ${ctx.unit !== 'cm' && html`<div class="note warn">Vui lòng hiệu chuẩn thiết bị để đo khoảng cách thực tế bằng cm. <a href="#/p/device">Hiệu chuẩn bằng thước</a></div>`}
  ${armControls}`;
}

export function bindOptions(st, ctx, ses, changeHand) {
  const p = st.panelEl;
  const el = (k) => $('#' + k, p),
    val = (k) => el(k)?.value,
    num = (k) => Number(val(k));
  const show = (k, on) => {
    if (el(k)) el(k).parentElement.hidden = !on;
  };
  function update(e) {
    const v = val('variant'),
      d = el('duration');
    if (v === 'continuous' && d.value === 'round') d.value = 'free';
    if (d.options[0].value === 'round') d.options[0].disabled = v === 'continuous';
    show('seconds', d.value === 'custom');
    show('rounds', d.value === 'round');
    show('arc', v === 'arc');
    show('slow', v === 'pace');
    show('fast', v === 'pace');
    if (e && (e.target === el('variant') || e.target === el('difficulty'))) {
      if (el('R')) {
        el('rounds').min = ['alternate', 'radius'].includes(v) ? 2 : 1;
        el('rounds').value = Math.max(v === 'alternate' ? 2 : v === 'radius' ? 3 : 1, LEVELS2.circle[num('difficulty')].laps);
      }
    }
    const hints = {
      whole: 'Tới điểm bắt đầu rồi lau tự do.',
      zones: 'Chà sạch từng vùng theo thứ tự.',
      radius: 'Lần lượt dùng 100%, 75%, 50% bán kính đã chọn.',
      stars: 'Thu sao theo thứ tự.',
      alternate: 'Bắt đầu theo chiều kim đồng hồ. Đổi chiều sau mỗi vòng.',
      pace: 'Người hướng dẫn chọn khoảng tốc độ phù hợp trước khi tập.',
      half: 'Theo cung đến đích rồi trở lại trên cùng đường đi.',
    };
    const instruction = el('R')
      ? 'Đi theo chiều mũi tên từ đỉnh vòng tròn.'
      : v
        ? 'Lau theo đường dẫn, qua từng điểm theo thứ tự.'
        : 'Di chuyển giỏ để hứng trái cây.';
    el('hint').textContent =
      val('hand') !== ses.arm ? 'Đổi tay cần hiệu chỉnh lại phạm vi. Bấm Bắt đầu để chuyển sang hiệu chỉnh.' : hints[v] || instruction;
  }
  st.listen(el('options'), 'change', update);
  update();
  return () => {
    if (val('hand') !== ses.arm) {
      changeHand(val('hand'));
      return null;
    }
    for (const input of el('options').querySelectorAll('input')) if (!input.parentElement.hidden && !input.reportValidity()) return null;
    const variant = val('variant') || 'fruit',
      d = val('duration');
    const seconds = d === 'round' ? null : d === 'free' ? 0 : d === 'custom' ? num('seconds') : Number(d);
    if (seconds && !Number.isSafeInteger(seconds)) throw Error('Hãy nhập số giây nguyên hợp lệ.');
    const settings = { variant, seconds, roundCount: d === 'round' ? num('rounds') : null, arm: ses.arm };
    if (variant === 'arc') settings.arc = num('arc');
    if (variant === 'pace') {
      if (num('fast') <= num('slow')) throw Error('Tốc độ tối đa cần lớn hơn tốc độ tối thiểu.');
      Object.assign(settings, { slow: num('slow'), fast: num('fast') });
    }
    const cfg = { ...ctx.cfg, ...settings };
    for (const k of ['R', 'width', 'height']) if (el(k)) cfg[k] = num(k);
    if (
      cfg.width &&
      Math.max(cfg.width / cfg.height, cfg.height / cfg.width) > Math.max(20, ctx.cfg.width / ctx.cfg.height, ctx.cfg.height / ctx.cfg.width)
    )
      throw Error('Mặt bàn quá hẹp để vẽ đường dẫn rõ ràng. Hãy giảm cạnh dài.');
    return { settings, cfg, level: num('difficulty') };
  };
}
