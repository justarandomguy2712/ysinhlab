import { circlePlan } from './routes.js';

const sum = (rows, k) => rows.reduce((s, r) => s + (r[k] ?? 0), 0);
const round = (v) => +v.toFixed(3);
export function totals(rows, circle) {
  if (!rows.length) return {};
  const m = { ...rows[0] },
    keys = circle ? ['hit', 'sweep'] : ['dirtyArea', 'cleanedArea', 'points', 'pointsTotal', 'turns', 'stainsDone', 'templateLength'];
  for (const k of keys) m[k] = sum(rows, k);
  for (const k of ['deviation', 'adherence', 'turnAngle', 'radialError', 'meanRadius']) {
    const valid = rows.filter((r) => r[k] != null && r.trackTime > 0);
    if (valid.length) m[k] = round(valid.reduce((s, r) => s + r[k] * r.trackTime, 0) / sum(valid, 'trackTime'));
  }
  if (circle) {
    if (rows.some(r => r.targetRadius !== m.targetRadius)) {
      delete m.targetRadius;
      delete m.circumference;
    }
    const targets = sum(rows, 'targets');
    m.accuracy = targets ? round((100 * sum(rows, 'goodHits')) / targets) : null;
    m.maxRadialError = rows.reduce((n, r) => (r.maxRadialError == null ? n : Math.max(n ?? 0, r.maxRadialError)), null);
    m.laps = rows.filter((r) => r.done && r.goal === 360).length;
    m.angularSpeed = sum(rows, 'trackTime') ? round(m.sweep / sum(rows, 'trackTime')) : null;
  } else {
    m.clean = m.dirtyArea ? round((100 * m.cleanedArea) / m.dirtyArea) : null;
    const ds = rows.map((r) => r.maxDeviation).filter((v) => v != null);
    m.maxDeviation = ds.length ? ds.reduce((a, b) => Math.max(a, b)) : null;
  }
  for (const k of ['goodHits', 'targets', 'done', 'duration', 'score', 'goal', 'trackTime', 'direction', 'index']) delete m[k];
  return m;
}

// Dùng chung đồng hồ, tách các sự kiện và mẫu đo của từng lượt.
export function rounds(def, ctx, options, samples) {
  const { settings, cfg } = options,
    circle = def.group === 'circle',
    rows = [];
  let child,
    game,
    start = 0,
    offset = 0,
    path = 0,
    prior = 0,
    ended = false,
    peak = 0;
  function create() {
    const i = rows.length;
    child = {
      ...ctx,
      prior,
      previous: circle || !i ? null : {
        dirty: sum(rows,'dirtyArea'), cleaned: sum(rows,'cleanedArea'),
        points: sum(rows,'points'), total: sum(rows,'pointsTotal')
      },
      events: [],
      cfg: circle
        ? circlePlan(cfg, i)
        : { ...cfg, dir: cfg.variant === 'reverse' || (cfg.variant === 'continuous' && i % 2) ? -1 : 1, round: i },
      finish: () => {
        ended = true;
      },
    };
    game = def.create(child);
    ended = false;
    peak = 0;
    if (!i) ctx.config = { ...child.config, ...settings, laps: settings.roundCount };
  }
  function result(t, done) {
    const duration = t - start;
    const m = def.metrics(samples().slice(offset), child.events, child);
    if (circle && child.cfg.goal < 360) {
      m.sweep = game.arcSweep();
      m.sweep = round(m.sweep);
    }
    if (circle) {
      m.targets = child.events.some((e) => e.kind === 'track') ? child.config.items : 0;
      m.goodHits = child.events.filter((e) => e.kind === 'item' && e.good).length;
      m.accuracy = m.targets ? round((100 * m.goodHits) / m.targets) : null;
      m.laps = done && child.cfg.goal === 360 ? 1 : 0;
      m.angularSpeed = m.time ? round(m.sweep / m.time) : null;
    }
    if (!circle && rows.length && !child.events.length) {
      // Bàn kế tiếp chưa hạ khăn. Không cộng ô bẩn mới vào mẫu số lúc hết giờ.
      m.dirtyArea = m.cleanedArea = m.pointsTotal = m.templateLength = 0;
      m.clean = null;
    }
    if (cfg.variant === 'whole')
      for (const k of ['points', 'pointsTotal', 'adherence', 'deviation', 'maxDeviation', 'templateLength', 'turnAngle', 'templateTurn'])
        m[k] = null;
    return {
      ...m,
      pauses: ctx.pauses - child.pauses,
      trackTime: m.time,
      index: rows.length + 1,
      done,
      score: game.score,
      duration: round(duration),
      goal: child.cfg.goal,
      direction: child.cfg.dir,
      path: round(ctx.kin.path - path),
      avgSpeed: duration ? round((ctx.kin.path - path) / duration) : null,
      peakSpeed: round(peak),
    };
  }
  create();
  return {
    compact() {
      offset = Math.ceil(offset / 2);
    },
    get score() {
      return prior + game.score;
    },
    get count() {
      return rows.length;
    },
    get meaningful() {
      return rows.length || child.events.length;
    },
    draw(...a) {
      game.draw(...a);
    },
    view(...a) {
      return game.view(...a);
    },
    resume(t) {
      game.resume(t);
    },
    halt(t) {
      game.halt(t);
    },
    progress: (t) => (settings.roundCount ? (rows.length + game.progress(t)) / settings.roundCount : game.progress(t)),
    stat: (t) => game.stat(t),
    frame(t, dt, p) {
      peak = Math.max(peak, ctx.kin.speed);
      game.frame(t, dt, p);
      if (!ended) return;
      rows.push(result(t, true));
      if (rows.length === settings.roundCount || (settings.seconds && t >= settings.seconds)) return ctx.finish();
      prior += game.score;
      start = t;
      offset = samples().length;
      path = ctx.kin.path;
      create();
      game.resume(t);
    },
    results(t) {
      const all = ended || t <= start ? rows : [...rows, result(t, false)];
      const m = totals(all, circle);
      if (circle) m.lapsTarget = child.cfg.goal === 360 ? settings.roundCount : null;
      if (cfg.variant === 'whole') m.points = m.pointsTotal = m.templateLength = null;
      return { rows: all, m };
    },
  };
}
