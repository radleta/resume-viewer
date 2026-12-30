import { scaleLinear } from 'd3';
import { months } from '../CalendarModel';
import type { Entry, Topic, ResumeIndex } from '../ResumeModel';

export type EventPoint = Pick<Entry, 'key' | 'job' | 'short' | 'date'> & {
  start: number;
  stop: number;
  day?: string;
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
  if (items.length > 1 && items.every((d) => !d.job && d.day)) {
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
  if (range === 'recent') return [Math.max(min, max - 10), max];
  if (range === 'focus' && entry?.start != null && entry.stop != null) {
    const pad = Math.max(0.65, (entry.stop - entry.start) * 0.13);
    return [Math.max(min, entry.start - pad), Math.min(max, entry.stop + pad)];
  }
  return [min, max];
}
export function visible(r: Entry, span: WindowRange) {
  return (
    r.start !== null &&
    r.stop !== null &&
    (r.job ? r.stop : r.start) >= span[0] &&
    r.start <= span[1]
  );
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
    params.range === 'recent' && items.length
      ? 'recent'
      : params.range === 'focus' && entry?.start != null
        ? 'focus'
        : 'all';
  const span = dateRange(items, entry, range);
  const shown = items.filter((r) => visible(r, span));
  if (range === 'recent' && shown.length && !visible(entry, span)) entry = shown[shown.length - 1];
  return { items, rows, entry, range, span, shown, trace: filter ? topic : null };
}

export type ChartVariant = 'full' | 'mini' | 'poster';
export function layout(
  span: WindowRange,
  width: number,
  variant: ChartVariant,
  onlyProjects: boolean,
  items: EventPoint[] = [],
) {
  const [lo, hi] = span;
  const full = variant === 'full',
    mini = variant === 'mini',
    narrow = full && width <= 640;
  const w = narrow ? 460 : 1120;
  const h = mini ? 106 : full ? (narrow ? 335 : 282) : 272;
  const y = mini ? 85 : full ? (narrow ? 208 : 188) : 213;
  const gap = full ? (narrow ? 25 : 39) : 15;
  const projectY = onlyProjects ? y : y + Math.round((h - y) * 0.68);
  const x = scaleLinear()
    .domain([lo, hi])
    .range([gap, w - gap]);
  const ticks: { year: number; label: string }[] = [];
  if (full && onlyProjects && hi - lo < 0.5 && items.length && items.every((r) => r.day)) {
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
  return { w, h, y, x, gap, narrow, full, mini, lo, hi, ticks, projectY, onlyProjects };
}
export type Chart = ReturnType<typeof layout>;
export const round = (n: number) => Math.round(n * 10) / 10;

// Draw the visible section of a clipped arc. A curve meets the baseline only
// when that end of the role is actually within the displayed range.
export function arc(chart: Chart, r: EventPoint, i: number, active: boolean) {
  const { lo, hi, y, w, x, mini } = chart;
  const left = r.start < lo,
    right = r.stop > hi;
  const a = round(x(Math.max(lo, r.start))),
    b = round(x(Math.min(hi, r.stop))),
    length = Math.max(b - a, 2);
  const rise = Math.min(1, Math.sqrt(length / w) * 1.48);
  const peak = Math.max(
    9,
    round((y - (mini ? 7 : 30)) * rise * (active ? 1.09 : 0.9 + ((i * 3) % 7) / 52)),
  );
  const f0 = left ? (lo - r.start) / (r.stop - r.start) : 0;
  const f1 = right ? (hi - r.start) / (r.stop - r.start) : 1;
  const height = (f: number) => 4 * f * (1 - f) * peak;
  const h0 = height(f0),
    h1 = height(f1),
    mid = height((f0 + f1) / 2);
  const control = 2 * mid - (h0 + h1) / 2;
  const path = (t: number) =>
    left || right
      ? `M${a} ${round(y - h0 * t)}Q${round((a + b) / 2)} ${round(y - control * t)} ${b} ${round(y - h1 * t)}`
      : `M${a} ${y}C${round(a + length * (0.15 + 0.15 * (1 - t)))} ${round(y - 1.31 * peak * t)} ${round(a + length * (0.78 + 0.12 * (1 - t)))} ${round(y - 1.36 * peak * t)} ${b} ${y}`;
  return {
    a,
    b,
    length,
    left,
    right,
    h0,
    h1,
    path,
    cx: a + length * (left || right ? 0.5 : 0.48),
    cy: y - mid,
  };
}
