import type { Frame } from '../visualizer/MovieModel';
import { plane } from './CurveModel';
export { arc, round } from './CurveModel';
import { months } from '../CalendarModel';
import type { Entry, Topic, ResumeIndex } from '../ResumeModel';

export type EventPoint = Pick<Entry, 'key' | 'job' | 'short' | 'date'> & {
  start: number;
  stop: number;
  day?: string;
  open?: boolean;
  position?: string;
};
export type WindowRange = [number, number];
export function dateRange(items: EventPoint[], entry?: Entry, range = 'all'): WindowRange {
  if (!items.length) return [0, 1];
  let min = Infinity,
    max = -Infinity;
  for (const d of items) {
    min = Math.min(min, Math.floor(d.start));
    max = Math.max(max, Math.floor(d.stop) + 1);
  }
  // A cluster of short projects may span a few days. Use exact start dates
  // only when every source supplies the day. Keep coarse dates coarse.
  if (items.length > 1 && items.every((d) => !d.job && d.day && !d.open && d.start === d.stop)) {
    let first = Infinity,
      last = -Infinity;
    for (const r of items) {
      first = Math.min(r.start, first);
      last = Math.max(r.start, last);
    }
    if (last > first && last - first <= 0.25) {
      const pad = Math.max(3 / 365, (last - first) * 0.45);
      if (range === 'focus' && entry?.start != null) {
        const focus = Math.max(2 / 365, (last - first) * 0.67);
        return [
          Math.max(first - pad, entry.start - focus),
          Math.min(last + pad, entry.start + focus),
        ];
      }
      return [first - pad, last + pad];
    }
  }
  if (range === 'years') return [Math.max(min, max - 3), max];
  if (range === 'recent') return [Math.max(min, max - 10), max];
  if (range === 'focus' && entry?.start != null && entry.stop != null) {
    const pad = Math.max(0.65, (entry.stop - entry.start) * 0.13);
    return [Math.max(min, entry.start - pad), Math.min(max, entry.stop + pad)];
  }
  return [min, max];
}
export function visible(r: Entry, span: WindowRange) {
  return r.start !== null && r.stop !== null && r.stop >= span[0] && r.start <= span[1];
}

export function matching(t: Topic, kind?: string) {
  return t.matches.some((r) => r.kind === kind)
    ? t.matches.filter((r) => r.kind === kind)
    : t.matches;
}
export function timelineState(index: ResumeIndex, params: Record<string, string>) {
  const topic = index.topics.find((t) => t.key === params.topic);
  const group = topic ? matching(topic, params.kind) : undefined;
  const filter = group?.some((r) => r.start !== null) ? new Set(group) : null;
  const rows = filter ? index.records.filter((r) => filter.has(r)) : index.records;
  const items = filter ? index.all.filter((r) => filter.has(r)) : index.all;
  let entry =
    rows.find((r) => r.key === params.item) ||
    group?.find((r) => r.start !== null) ||
    rows.find((r) => r.open) ||
    items[items.length - 1] ||
    rows[0];
  const range =
    (params.range === 'recent' || params.range === 'years') && items.length
      ? params.range
      : params.range === 'focus' && entry?.start != null
        ? 'focus'
        : 'all';
  const span = dateRange(items, entry, range);
  const shown = items.filter((r) => visible(r, span));
  if ((range === 'recent' || range === 'years') && shown.length && !visible(entry, span))
    entry = shown[shown.length - 1];
  return { items, rows, entry, range, span, shown, trace: filter ? topic : null };
}

export type ChartVariant = 'full' | 'mini' | 'poster';
export function layout(
  span: WindowRange,
  width: number,
  variant: ChartVariant,
  onlyProjects: boolean,
  items: EventPoint[] = [],
  height?: number,
) {
  const [lo, end] = span;
  // Display Today on the last continuation. Never make an open interval
  // jump to the next January. Focus windows may end before the present.
  const last = items.reduce((v, r) => Math.max(v, r.stop), lo);
  const now = items.some((r) => r.open && r.stop === last) && last <= end && last > lo;
  const hi = now ? last : end;
  const full = variant === 'full',
    mini = variant === 'mini',
    narrow = width <= 640;
  const h = height || (mini ? 106 : full ? (narrow ? 269 : 380) : 205);
  const base = plane(
    lo,
    hi,
    width,
    h,
    !onlyProjects,
    onlyProjects || items.some((r) => !r.job),
    mini,
  );
  const { w, x } = base;
  const ticks: { year: number; label: string }[] = [];
  if (
    full &&
    onlyProjects &&
    hi - lo < 0.5 &&
    items.length &&
    items.every((r) => r.day && !r.open && r.start === r.stop)
  ) {
    const starts = items
      .filter((r) => r.start >= lo && r.start <= hi)
      .sort((a, b) => a.start - b.start);
    const step = ((narrow ? 48 : 75) * w) / Math.max(1, Math.min(width * 0.875, 1170));
    for (const r of starts) {
      if (ticks.length && x(r.start) - x(ticks[ticks.length - 1].year) < step) continue;
      ticks.push({ year: r.start, label: r.day! });
    }
  } else if (full && hi - lo <= 3) {
    const increment =
      [1, 2, 3, 4, 6, 12].find((n) => n >= ((hi - lo) * 12) / (narrow ? 3 : width > 960 ? 8 : 5)) ||
      12;
    const inset = ((narrow ? 24 : 34) * w) / Math.min(width * 0.875, 1170);
    for (let i = Math.ceil((lo * 12) / increment) * increment; i < hi * 12; i += increment) {
      const year = Math.floor(i / 12),
        label = months[i % 12] + ' ' + (narrow ? '’' + String(year).slice(-2) : year);
      if (x(i / 12) > inset && x(i / 12) < w - inset) ticks.push({ year: i / 12, label });
    }
  } else {
    const count = width > 1080 && !mini ? 9 : narrow ? 4 : 6;
    const step =
      [1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((n) => n >= (hi - lo) / count) ||
      5000;
    for (let year = Math.ceil(lo / step) * step; year < hi; year += step)
      ticks.push({ year, label: String(year) });
  }
  if (full && hi - lo > 1 && !ticks.some((t) => x(t.year) - x(lo) < (narrow ? 66 : 80))) {
    ticks.unshift({ year: lo, label: String(Math.floor(lo)) });
  }
  if (now && !mini) {
    while (ticks.length && x(hi) - x(ticks[ticks.length - 1].year) < (narrow ? 56 : 66))
      ticks.pop();
    ticks.push({ year: hi, label: 'Now' });
  }
  return { ...base, narrow, full, ticks, onlyProjects };
}
export type Chart = ReturnType<typeof layout>;

// The camera has one horizontal scale. A pullback must not make ongoing
// work appear to change direction by also scaling the vertical axis.
export function projection(chart: Chart, frame?: Frame) {
  const { x, w, lo, hi } = chart;
  const date = frame?.date ?? hi,
    zoom = frame?.zoom ?? 0;
  const head = x(date);
  const k = 1 + zoom * Math.min(w < 550 ? 4 : 1.85, Math.max(0, (hi - lo) / (w < 550 ? 3 : 5) - 1));
  const target = w * (0.23 + (0.55 * (date - lo)) / (hi - lo));
  const tx = k === 1 ? 0 : head * (1 - k) + (target - head) * zoom;
  const screen = (pos: number) => pos * k + tx;
  const cursor = screen(head);
  const tip = frame?.tip ?? 1;
  const clip = frame ? cursor + (w - cursor) * tip : w;
  return { k, tx, screen, cursor, head, date, tip, clip };
}
