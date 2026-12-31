// Shared by the scrolling chart, film, small previews and the website poster.
// Positions are calendar dates. Height is visual spacing, not a job rating.
export type Interval = { start: number; stop: number; job: boolean; open?: boolean };
export type Point = [number, number];
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const smooth = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
export const round = (n: number) => Math.round(n * 1000) / 1000;

export function plane(
  lo: number,
  hi: number,
  width: number,
  height: number,
  jobs: boolean,
  projects: boolean,
  mini = false,
) {
  const w = Math.max(1, width),
    h = Math.max(1, height);
  const gap = Math.min(w * 0.11, mini ? 10 : w < 600 ? 19 : 23);
  const space = h - (mini ? 4 : Math.min(37, h * 0.16));
  // Keep the same axis through the last frame and the inline chart,
  // even if a side margin moves the diagram across a width breakpoint.
  const y = Math.round(space * (!jobs ? 0.18 : !projects ? 0.91 : mini ? 0.64 : 0.57));
  const x = (date: number) => gap + ((date - lo) / Math.max(1e-8, hi - lo)) * (w - gap * 2);
  return { w, h, gap, lo, hi, y, mini, space, x };
}
type Plane = ReturnType<typeof plane>;

const cubic = (a: number, b: number, c: number, d: number, u: number) => {
  const v = 1 - u;
  return v * v * v * a + 3 * u * v * v * b + 3 * u * u * v * c + u * u * u * d;
};

// All strokes of an open interval move away from the axis. The lower
// tangent levels out gracefully even on a phone with decades in view.
export function curve(
  a: number,
  b: number,
  axis: number,
  job: boolean,
  depth: number,
  open: boolean,
  cut = 0,
  until = 1,
) {
  const length = b - a;
  const side = job ? -1 : 1;
  let x1 = a + length * (open ? 0.145 : job ? 0.15 : 0.275),
    x2 = a + length * (open ? 0.53 : job ? 0.78 : 0.735);
  let p0 = 0,
    p1 = 1.31,
    p2 = 1.36,
    p3 = 0;
  if (open) {
    p0 = 0.74 * cut;
    p1 = p0 + (1 - p0) * (job ? 0.62 : 0.54);
    p2 = job ? p0 + (1 - p0) * 0.785 : 1;
    p3 = 1;
  } else if (cut || until < 1) {
    // Preserve the phase of an interval crossing either edge of the window.
    // The visible portion of 4t(1-t), expressed as a cubic.
    const span = until - cut;
    x1 = a + length / 3;
    x2 = b - length / 3;
    p0 = 4 * cut * (1 - cut);
    p3 = 4 * until * (1 - until);
    p1 = p0 + (4 * (1 - 2 * cut) * span) / 3;
    p2 = p3 - (4 * (1 - 2 * until) * span) / 3;
  }
  const y = (v: number, t = 1) => axis + side * depth * v * t;
  const path = (t = 1) =>
    `M${round(a)} ${round(y(p0, t))}C${round(x1)} ${round(y(p1, t))} ${round(x2)} ${round(y(p2, t))} ${round(b)} ${round(y(p3, t))}`;
  const point = (t: number): Point => [cubic(a, x1, x2, b, t), y(cubic(p0, p1, p2, p3, t))];
  function height(x: number) {
    if (x <= a) return y(p0);
    if (x >= b) return y(p3);
    let low = 0,
      high = 1;
    for (let i = 0; i < 19; i++) {
      const u = (low + high) / 2;
      if (cubic(a, x1, x2, b, u) < x) low = u;
      else high = u;
    }
    return y(cubic(p0, p1, p2, p3, (low + high) * 0.5));
  }
  const [cx, cy] = point(0.5);
  const slope = (y(p3) - y(p2)) / Math.max(0.001, b - x2);
  return {
    a,
    b,
    length,
    cx,
    cy,
    point,
    height,
    path,
    slope,
    axis,
    startY: y(p0),
    endY: y(p3),
    h0: axis - y(p0),
    h1: axis - y(p3),
    left: cut > 0,
    right: until < 1,
  };
}

export function arc(chart: Plane, r: Interval, i: number, rank = 0, count = 1) {
  const { y, w, x, lo, hi, mini, space } = chart;
  const { start, stop, job, open = false } = r;
  const a = x(Math.max(start, lo)),
    b = x(Math.min(stop, hi));
  const length = Math.max(0, b - a);
  const max = Math.max(
    4,
    job
      ? y - (mini ? 5 : Math.min(y * 0.28, 34))
      : space - y - (mini ? 3 : Math.min(16, (space - y) * 0.15)),
  );
  const spread = Math.max(
    0,
    Math.min(max - Math.min(44, max * 0.5), (count - 1) * (job ? 42 : 46)),
  );
  const depth = !length
    ? 0
    : open
      ? max - (count > 1 ? (rank / (count - 1)) * spread : 0)
      : job
        ? Math.min(
            max,
            Math.max(8, max * (0.95 + ((i * 3) % 7) / 52) * 1.48 * Math.sqrt(length / w)),
          )
        : Math.min(max * 0.76, 6 + max * 1.6 * Math.sqrt(length / w), 6 + Math.sqrt(length) * 6);
  const cut = start < lo ? clamp((lo - start) / (stop - start || 1)) : 0;
  const until = stop > hi ? clamp((hi - start) / (stop - start || 1)) : 1;
  return curve(a, b, y, job, depth, open, cut, until);
}

// Coalesce coincident project intervals without losing an entry or its dates.
export function drawTracks<T extends Interval>(chart: Plane, items: T[]) {
  const cohorts = new Map<string, T[]>();
  for (const item of items) {
    if (item.stop < chart.lo || item.start > chart.hi) continue;
    const key = item.job ? 'j' + cohorts.size : [item.start, item.stop, !!item.open].join('/');
    const prior = cohorts.get(key);
    if (prior) prior.push(item);
    else cohorts.set(key, [item]);
  }
  const all = [...cohorts.values()].sort(
    ([a], [b]) => Number(b.job) - Number(a.job) || a.start - b.start || b.stop - a.stop,
  );
  const count = [0, 0],
    rank = [0, 0];
  for (const [item] of all) if (item.open) count[Number(item.job)]++;
  return all.map((items, i) => {
    const item = items[0],
      kind = Number(item.job);
    const edge = arc(chart, item, i, item.open ? rank[kind]++ : 0, count[kind]);
    const point = item.start === item.stop && !item.open;
    const countLayers = chart.mini
      ? 5
      : item.job
        ? Math.max(3, Math.min(16, Math.round(edge.length / 11)))
        : item.open
          ? 10
          : Math.max(2, Math.min(9, Math.round(Math.abs(edge.cy - chart.y) / 5)));
    const fibers = point
      ? ''
      : Array.from({ length: countLayers - 1 }, (_, j) =>
          edge.path(1 - (j + 1) / countLayers),
        ).join('');
    const outline = edge.path();
    const base = (v: number) => round(chart.y + (v - chart.y) * 0.08);
    const fill =
      outline + `L${round(edge.b)} ${base(edge.endY)}L${round(edge.a)} ${base(edge.startY)}Z`;
    return { item, items, edge, outline, fibers, fill, point };
  });
}
export type Track<T extends Interval> = ReturnType<typeof drawTracks<T>>[number];

// Count nearby starts in CSS pixels. Group targets can move, the diamond
// on each recorded date and the curve itself never move to make space.
export function groups<T extends Interval>(chart: Plane, records: T[]) {
  const result: { x: number; first: number; items: T[] }[] = [];
  const starts = records
    .filter((r) => !r.job && r.start >= chart.lo && r.start <= chart.hi)
    .sort((a, b) => a.start - b.start);
  const bounds = (x: number) => Math.max(21, Math.min(chart.w - 21, x));
  for (const item of starts) {
    const x = bounds(chart.x(item.start)),
      last = result[result.length - 1];
    if (last && (x - last.first < 58 || x - last.x < 44)) {
      last.items.push(item);
      last.x = bounds((chart.x(last.items[0].start) + chart.x(item.start)) * 0.5);
    } else result.push({ x, first: x, items: [item] });
  }
  return result;
}
export function diamond(x: number, y: number, r = 5) {
  return `M${round(x)} ${round(y - r)}l${r} ${r} ${-r} ${r} ${-r} ${-r}Z`;
}
export function arrow(size: number, length: number) {
  return `M0 0H${length}M${length - size} ${-0.52 * size}L${length} 0 ${length - size} ${0.52 * size}`;
}
