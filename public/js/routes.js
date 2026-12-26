import { zigzagPoints } from './geometry.js';

export const circles = {
  stars: 'Thu thập ngôi sao',
  cw: 'Thuận chiều kim đồng hồ',
  ccw: 'Ngược chiều kim đồng hồ',
  alternate: 'Luân phiên hai chiều',
  half: 'Nửa vòng rồi quay lại',
  arc: 'Cung góc',
  radius: 'Thay đổi bán kính',
  pace: 'Giữ tốc độ ổn định',
};
export const tables = {
  basic: 'Ziczac trái sang phải',
  reverse: 'Ziczac phải sang trái',
  vertical: 'Ziczac từ trên xuống',
  rows: 'Theo hàng ngang',
  columns: 'Theo cột dọc',
  diagonal: 'Theo đường chéo',
  zones: 'Theo vùng mục tiêu',
  whole: 'Toàn mặt bàn',
  continuous: 'Lau liên tục',
};

export function tablePoints(cfg) {
  const { width: w, height: h, variant: v, peaks: n, round = 0 } = cfg;
  const point = ([x, y]) => ({ x: (x * w) / 2, y: (y * h) / 2 });
  if (v === 'vertical') return zigzagPoints({ ...cfg, width: h, height: w, dir: 1 }).map((p) => ({ x: p.y, y: -p.x }));
  if (v === 'diagonal')
    return [
      [-1, 0],
      [0, 1],
      [1, 1],
      [-1, -1],
      [0, -1],
      [1, 0],
    ].map(point);
  if (v === 'zones')
    return [
      [0, 0],
      [-0.7, 0.65],
      [0.7, 0.55],
      [-0.6, -0.65],
      [0.7, -0.6],
    ].map(point);
  if (v === 'rows' || v === 'columns' || v === 'whole') {
    const pts = [],
      count = (n + 3) / 2;
    for (let i = 0; i < count; i++) {
      const a = i % 2 ? 1 : -1,
        b = 1 - (2 * i) / (count - 1);
      for (const x of [a, -a]) pts.push(point(v === 'columns' ? [-b, -x] : [x, b]));
    }
    return pts;
  }
  return zigzagPoints({ ...cfg, dir: v === 'reverse' || (v === 'continuous' && round % 2) ? -1 : 1 });
}

export function circlePlan(cfg, i) {
  const { variant: v, dir, R, arc } = cfg;
  return {
    ...cfg,
    round: i,
    dir: v === 'cw' || (v === 'alternate' && !(i % 2)) ? -1 : v === 'ccw' || v === 'alternate' ? 1 : dir,
    R: v === 'radius' ? R * [1, 0.75, 0.5][i % 3] : R,
    goal: v === 'half' ? 180 : v === 'arc' ? arc : 360,
  };
}
