// Tính chỉ số từng bài từ chuỗi vị trí [[giây, vị trí, đoạn]] và mốc sự kiện.
import { mean, sd, maxOf, minOf, windowOf, kinematics, analyzeReach } from './signal.js';

const r = (v, d = 3) => v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
const avg = (a, k) => mean(a.map((x) => x?.[k]).filter((v) => v != null));
// Phản hồi dưới 0,1 s là đoán trước tín hiệu, không phải phản xạ → không tính.
const reaction = (a) => mean(a.map((x) => x?.reaction).filter((v) => v != null && v >= 0.1));

export function romMetrics(samples, reps) {
  const peaks = (side) => reps.filter((p) => p.side === side).map((p) => {
    const x = windowOf(samples, p.t0, p.t1).map((s) => s[1]);
    return x.length ? Math.max(0, side === 'L' ? -minOf(x) : maxOf(x)) : NaN;
  }).filter(Number.isFinite);
  const L = peaks('L'), R = peaks('R'), k = kinematics(samples);
  const left = L.length ? maxOf(L) : null, right = R.length ? maxOf(R) : null, both = left != null && right != null;
  return {
    left: r(left), right: r(right), rom: both ? r(left + right) : null, diff: both ? r(right - left) : null,
    leftMean: r(mean(L)), rightMean: r(mean(R)), leftSD: r(sd(L)), rightSD: r(sd(R)), reps: Math.min(L.length, R.length),
    path: r(k.path), avgSpeed: r(k.avg), peakSpeed: r(k.peak), repsLeft: L.map((v) => r(v)), repsRight: R.map((v) => r(v)),
  };
}

export function speedMetrics(samples, trials) {
  const a = trials.filter((t) => t.ok).map((t) => analyzeReach(samples, t.t0, t.t1, Math.sign(t.to - t.from))).filter(Boolean);
  return {
    trials: trials.length, done: trials.filter((t) => t.ok).length, distance: r(avg(a, 'path')), time: r(avg(a, 'time')), avgSpeed: r(avg(a, 'avg')),
    peakSpeed: a.length ? r(maxOf(a.map((x) => x.peak))) : null, reaction: r(reaction(a)), smoothness: r(avg(a, 'sparc')), velocityPeaks: r(avg(a, 'peaks'), 2),
    detail: a.map((x) => ({ path: r(x.path), time: r(x.time), avg: r(x.avg), peak: r(x.peak), reaction: r(x.reaction) })),
  };
}

export function controlMetrics(samples, trials) {
  const hit = trials.filter((t) => t.hit), k = kinematics(samples);
  const a = hit.map((t) => analyzeReach(samples, t.t0, t.tEnter, Math.sign(t.x - t.from))).filter(Boolean);
  // Chỉ lấy 0,4 s cuối để không lẫn pha tay còn đang dừng lại.
  const hold = hit.map((t) => sd(windowOf(samples, Math.max(t.tEnter, t.t1 - 0.4), t.t1).map((s) => s[1]))).filter((v) => v != null);
  return {
    targets: trials.length, hit: hit.length, miss: trials.length - hit.length, accuracy: trials.length ? r(100 * hit.length / trials.length, 1) : null,
    reaction: r(reaction(a)), time: r(avg(a, 'time')), holdSD: r(mean(hold), 4), smoothness: r(avg(a, 'sparc')), velocityPeaks: r(avg(a, 'peaks'), 2),
    path: r(k.path), avgSpeed: r(k.avg), peakSpeed: r(k.peak),
  };
}

export function gameMetrics(samples, items) {
  const hit = items.filter((i) => i.hit), k = kinematics(samples), x = samples.map((s) => s[1]);
  const a = items.map((i) => analyzeReach(samples, i.t0, i.t1, Math.sign(i.x - i.from))).filter(Boolean);
  return {
    targets: items.length, hit: hit.length, miss: items.length - hit.length, accuracy: items.length ? r(100 * hit.length / items.length, 1) : null,
    reaction: r(reaction(a)), left: x.length ? r(Math.max(0, -minOf(x))) : null, right: x.length ? r(Math.max(0, maxOf(x))) : null,
    path: r(k.path), moving: r(k.moving, 1), avgSpeed: r(k.avg), peakSpeed: r(k.peak),
  };
}

export const TYPE = {
  rom: 'Phạm vi vận động (ROM)', speed: 'Tốc độ vận động', control: 'Kiểm soát vận động', game: 'Trò chơi Thu hoạch trái cây',
  circle: 'Chuyển động theo đường tròn', circleGame: 'Trò chơi Chinh phục vòng tròn', sweep: 'Đo góc quét bằng chuột',
  zigzag: 'Chuyển động theo đường ziczac', zigzagGame: 'Trò chơi Hành trình ziczac', wipeGame: 'Trò chơi WAITER SIMULATOR', elbow: 'Góc khuỷu tay ước lượng bằng webcam',
};
/** Bài thuộc nhóm nào: trái – phải, đường tròn, ziczac hay góc khuỷu tay. zigzagGame là trò chơi cũ, giữ lại để xem kết quả đã lưu. */
export const GROUP = { rom: 'lr', speed: 'lr', control: 'lr', game: 'lr', circle: 'circle', circleGame: 'circle', sweep: 'circle', zigzag: 'zigzag', zigzagGame: 'zigzag', wipeGame: 'zigzag', elbow: 'elbow' };
// u: dist = đơn vị độ dài, spd = đơn vị độ dài/giây. good: chiều thường được xem là cải thiện (0 = không gán chiều).
export const METRIC = {
  rom: { l: 'Tổng phạm vi vận động', u: 'dist', good: 1 }, left: { l: 'Xa nhất sang trái', u: 'dist', good: 1 }, right: { l: 'Xa nhất sang phải', u: 'dist', good: 1 },
  diff: { l: 'Chênh lệch phải − trái', u: 'dist', good: 0 }, leftSD: { l: 'Độ lệch chuẩn bên trái', u: 'dist', good: 0 }, rightSD: { l: 'Độ lệch chuẩn bên phải', u: 'dist', good: 0 },
  reps: { l: 'Số lần lặp', u: 'lần', d: 0, good: 0 }, distance: { l: 'Quãng đường mỗi lượt', u: 'dist', good: 0 }, time: { l: 'Thời gian hoàn thành', u: 's', d: 2, good: -1 },
  avgSpeed: { l: 'Tốc độ trung bình', u: 'spd', good: 1 }, peakSpeed: { l: 'Tốc độ lớn nhất', u: 'spd', good: 1 },
  done: { l: 'Số lượt hoàn thành', u: 'lượt', d: 0, good: 0 }, hit: { l: 'Mục tiêu hoàn thành', u: 'lần', d: 0, good: 0 }, miss: { l: 'Mục tiêu bỏ lỡ', u: 'lần', d: 0, good: 0 },
  accuracy: { l: 'Độ chính xác', u: '%', d: 0, good: 1 }, reaction: { l: 'Thời gian phản hồi', u: 's', d: 2, good: -1 },
  holdSD: { l: 'Dao động khi giữ đích', u: 'dist', d: 3, good: -1, hint: 'Độ lệch chuẩn vị trí trong 0,4 giây cuối khi giữ ở đích. Càng nhỏ càng ổn định.' },
  smoothness: { l: 'Độ mượt (SPARC)', u: '', d: 2, good: 1, hint: 'Luôn âm. Càng gần 0, chuyển động càng mượt.' },
  path: { l: 'Tổng quãng đường', u: 'dist', good: 0 }, moving: { l: 'Thời gian tay chuyển động', u: 's', d: 0, good: 0 },
  // Đường tròn
  targetRadius: { l: 'Bán kính mục tiêu', u: 'dist', good: 0 }, meanRadius: { l: 'Bán kính thực hiện trung bình', u: 'dist', good: 0 },
  circumference: { l: 'Chu vi đường tròn mẫu', u: 'dist', good: 0 }, sweep: { l: 'Góc quét', u: '°', d: 0, good: 1, hint: 'Tổng góc đã quét quanh tâm theo đúng chiều yêu cầu. Đi qua lại trên một đoạn nhỏ không được cộng.' },
  angularSpeed: { l: 'Tốc độ góc trung bình', u: '°/s', d: 0, good: 1 }, radialError: { l: 'Sai lệch quỹ đạo trung bình', u: 'dist', d: 2, good: -1, hint: 'Trung bình của |R − R mục tiêu|, R là khoảng cách từ con trỏ tới tâm.' },
  maxRadialError: { l: 'Sai lệch quỹ đạo lớn nhất', u: 'dist', d: 2, good: -1 }, laps: { l: 'Số vòng hoàn thành', u: 'vòng', d: 0, good: 1 }, lapsTarget: { l: 'Số vòng yêu cầu', u: 'vòng', d: 0, good: 0 },
  adherence: { l: 'Tỷ lệ bám đúng quỹ đạo', u: '%', d: 0, good: 1, hint: 'Phần trăm thời gian con trỏ nằm trong vùng dung sai quanh đường mẫu.' },
  // Ziczac
  templateLength: { l: 'Tổng quãng đường mẫu', u: 'dist', good: 0 }, turns: { l: 'Số lần thay đổi hướng', u: 'lần', d: 0, good: 0 },
  turnAngle: { l: 'Góc thay đổi hướng trung bình', u: '°', d: 0, good: 0, hint: 'Góc đổi hướng đo được tại các đỉnh. 0° là đi thẳng, 180° là quay ngược lại.' }, templateTurn: { l: 'Góc đổi hướng của đường mẫu', u: '°', d: 0, good: 0 },
  deviation: { l: 'Sai lệch quỹ đạo trung bình', u: 'dist', d: 2, good: -1, hint: 'Khoảng cách trung bình từ con trỏ tới đoạn đường mẫu đang đi.' }, maxDeviation: { l: 'Sai lệch quỹ đạo lớn nhất', u: 'dist', d: 2, good: -1 },
  points: { l: 'Số điểm đi qua đúng thứ tự', u: 'điểm', d: 0, good: 1 }, pointsTotal: { l: 'Tổng số điểm', u: 'điểm', d: 0, good: 0 },
  // Trò chơi lau bàn
  clean: { l: 'Mức độ làm sạch mặt bàn', u: '%', d: 1, good: 1, hint: 'Diện tích vết bẩn đã lau sạch chia cho diện tích vết bẩn ban đầu. Đây là kết quả lau, không phải độ chính xác khi bám đường.' },
  dirtyArea: { l: 'Diện tích vết bẩn ban đầu', u: 'ô', d: 0, good: 0, hint: 'Đếm theo ô của mặt nạ trò chơi, không phải cm².' }, cleanedArea: { l: 'Diện tích đã làm sạch', u: 'ô', d: 0, good: 0, hint: 'Đếm theo ô của mặt nạ trò chơi, không phải cm².' },
  stainsDone: { l: 'Số vết bẩn đã sạch', u: 'vết', d: 0, good: 0 }, pauses: { l: 'Số lần tạm dừng', u: 'lần', d: 0, good: 0 },
  // Góc quét bằng chuột
  radius: { l: 'Bán kính quay', u: 'dist', good: 0 }, startAngle: { l: 'Góc ban đầu so với phương ngang', u: '°', d: 0, good: 0 }, endAngle: { l: 'Góc lúc kết thúc', u: '°', d: 0, good: 0 },
  maxAngle: { l: 'Góc quay lớn nhất', u: '°', d: 0, good: 1 }, minAngle: { l: 'Góc quay nhỏ nhất', u: '°', d: 0, good: -1 }, totalSweep: { l: 'Tổng góc quét', u: '°', d: 0, good: 1 },
  peakAngular: { l: 'Tốc độ góc lớn nhất', u: '°/s', d: 0, good: 1 }, targetAngle: { l: 'Góc mục tiêu', u: '°', d: 0, good: 0 }, targetError: { l: 'Sai lệch so với góc mục tiêu', u: '°', d: 0, good: 0, hint: 'Góc đạt được trừ góc mục tiêu. Dương là vượt mục tiêu, âm là chưa tới.' },
  // Góc khuỷu tay
  elbowMax: { l: 'Góc khuỷu lớn nhất', u: '°', d: 0, good: 0 }, elbowMin: { l: 'Góc khuỷu nhỏ nhất', u: '°', d: 0, good: 0 }, elbowRange: { l: 'Biên độ thay đổi góc khuỷu', u: '°', d: 0, good: 1 },
  elbowMean: { l: 'Góc khuỷu trung bình', u: '°', d: 0, good: 0 }, validRatio: { l: 'Thời gian nhận diện đủ ba điểm', u: '%', d: 0, good: 0 },
};
export const SHOW = {
  rom: ['rom', 'left', 'right', 'diff', 'reps', 'leftSD', 'rightSD'],
  speed: ['avgSpeed', 'peakSpeed', 'distance', 'time', 'reaction', 'smoothness', 'done'],
  control: ['accuracy', 'hit', 'miss', 'reaction', 'holdSD', 'smoothness'],
  game: ['hit', 'miss', 'accuracy', 'reaction', 'path', 'avgSpeed', 'peakSpeed', 'moving', 'time', 'pauses'],
  circle: ['laps', 'adherence', 'radialError', 'maxRadialError', 'targetRadius', 'meanRadius', 'circumference', 'path', 'avgSpeed', 'peakSpeed', 'sweep', 'angularSpeed', 'time'],
  circleGame: ['hit', 'accuracy', 'laps', 'adherence', 'radialError', 'targetRadius', 'path', 'avgSpeed', 'peakSpeed', 'sweep', 'angularSpeed', 'time', 'pauses'],
  sweep: ['totalSweep', 'maxAngle', 'minAngle', 'targetAngle', 'targetError', 'startAngle', 'endAngle', 'radius', 'angularSpeed', 'peakAngular', 'path', 'time'],
  zigzag: ['points', 'adherence', 'deviation', 'maxDeviation', 'templateLength', 'path', 'avgSpeed', 'peakSpeed', 'turns', 'turnAngle', 'templateTurn', 'time'],
  zigzagGame: ['hit', 'points', 'accuracy', 'adherence', 'deviation', 'templateLength', 'path', 'avgSpeed', 'peakSpeed', 'turns', 'time'],
  wipeGame: ['clean', 'adherence', 'points', 'pointsTotal', 'deviation', 'maxDeviation', 'turns', 'turnAngle', 'templateLength', 'path', 'avgSpeed', 'peakSpeed', 'time', 'pauses', 'stainsDone', 'dirtyArea', 'cleanedArea'],
  elbow: ['elbowMax', 'elbowMin', 'elbowRange', 'elbowMean', 'validRatio', 'time'],
};
/** Phần bệnh nhân thấy ngay sau bài: ít số, dễ hiểu. Đủ chi tiết nằm trong báo cáo. */
export const BRIEF = {
  circle: ['laps', 'adherence', 'time'], circleGame: ['hit', 'laps', 'accuracy'], sweep: ['totalSweep', 'maxAngle', 'targetError'],
  zigzag: ['points', 'adherence', 'time'], zigzagGame: ['hit', 'points', 'accuracy'], wipeGame: ['clean', 'points', 'adherence', 'time'], elbow: ['elbowMax', 'elbowMin', 'elbowRange'],
};
/** Chỉ số dùng để so sánh tiến triển giữa các buổi cho từng bài mới. */
const armLabels={
  upperInitial:'Bắp tay ban đầu so với hướng trước',upperMin:'Góc bắp tay nhỏ nhất',upperMax:'Góc bắp tay lớn nhất',
  upperLeft:'Mở sang trái',upperRight:'Mở sang phải',upperRange:'Biên độ bắp tay',
  armMean:'Tốc độ góc bắp tay trung bình',armPeak:'Tốc độ góc bắp tay lớn nhất',
  armValid:'Thời gian nhận diện tay hợp lệ',reachMin:'Vai – cổ tay ngắn nhất',reachMax:'Vai – cổ tay dài nhất'
};
for(const [k,l] of Object.entries(armLabels)){
  const u=k.startsWith('upper')?'°':k.startsWith('reach')?'× bắp tay ban đầu':k==='armValid'?'%':'°/s';
  METRIC[k]={l,u,d:k.startsWith('reach')?2:1,good:0};
}
METRIC.rounds={l:'Số lượt hoàn thành',u:'lượt',d:0,good:0};
for(const t of ['game','circleGame','wipeGame']){
  SHOW[t].push('rounds',...Object.keys(armLabels),'elbowMin','elbowMax','elbowRange');
}
export const TREND = { circle: ['radialError', 'adherence', 'avgSpeed'], zigzag: ['deviation', 'adherence', 'avgSpeed'], sweep: ['totalSweep'], elbow: ['elbowRange'] };
export const unitOf = (key, unit) => { const u = METRIC[key].u, b = unit === 'cm' ? 'cm' : 'count'; return u === 'dist' ? b : u === 'spd' ? b + '/s' : u; };
export const fmt = (v, d = 1) => v == null ? '—' : Number(v).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
export const digits = (key, unit) => { const m = METRIC[key]; return (m.u === 'dist' || m.u === 'spd') && unit !== 'cm' ? 0 : m.d ?? 1; };
export const fmtMetric = (key, v, unit) => fmt(v, digits(key, unit));
