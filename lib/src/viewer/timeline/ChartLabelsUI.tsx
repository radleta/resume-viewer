import { clamp, groups, smooth, type Track } from './CurveModel';
import { projection, type Chart, type EventPoint } from './TimelineModel';
import type { Frame } from '../visualizer/MovieModel';

interface LabelProps {
  chart: Chart;
  tracks: Track<EventPoint>[];
  selected?: EventPoint;
  frame?: Frame;
  onSelect?: (items: EventPoint[]) => void;
  highlight: (item?: string, label?: string) => void;
}
export function ChartLabelsUI({ chart, tracks, selected, frame, onSelect, highlight }: LabelProps) {
  const { w, h, x, y, hi, lo, narrow, full } = chart;
  const { k, screen, cursor } = projection(chart, frame);
  if (chart.mini) return null;
  const ticks = chart.ticks;
  const grid = ticks.map(({ label, year }) => {
    const xx = screen(x(year));
    const edge = year === hi || year === lo;
    // Never pin an off-screen year to the viewport during the camera sweep.
    if (xx < 0 || xx > w || (!edge && (xx < 20 || xx > w - 20))) return null;
    const inset = Math.min(w * 0.24, label.length * (narrow ? 3.6 : 4.35));
    return (
      <span
        key={year}
        aria-hidden="true"
        className="tick"
        style={{
          left: Math.max(inset, Math.min(w - inset, xx)),
          top: h - (full ? 14 : 10),
          opacity:
            edge && frame?.zoom
              ? clamp(Math.min(xx, w - xx) / 18)
              : edge
                ? 1
                : clamp((Math.min(xx, w - xx) - 18) / 18),
        }}
      >
        {label}
      </span>
    );
  });
  if (!full) return <>{grid}</>;
  const placed: { x: number; y: number; w: number; label: string }[] = [];
  const labels = [];
  const roles = tracks
    .filter((t) => t.item.job)
    .sort(
      (a, b) =>
        Number(b.item === selected) - Number(a.item === selected) ||
        Number(b.item.open) - Number(a.item.open) ||
        b.edge.length - a.edge.length,
    );
  for (const { item, edge } of roles) {
    const active = item === selected;
    const pos = item.open ? edge.b : edge.cx;
    const center = screen(pos);
    const size = Math.min(w * 0.47, item.short.length * (narrow ? 7 : 8) + 16);
    if (!active && !item.open && (narrow || edge.length * k < size * 0.75 || placed.length >= 4))
      continue;
    const origin = item.open ? center - size / 2 : center;
    const xx = Math.max(size / 2, Math.min(w - size / 2, origin));
    const yy = Math.max(13, (item.open ? edge.endY : edge.cy) - 18);
    if (
      !active &&
      placed.some(
        (t) =>
          t.label === item.short ||
          (Math.abs(t.x - xx) < (size + t.w) / 2 + 10 && Math.abs(t.y - yy) < 31),
      )
    )
      continue;
    const opacity = !frame
      ? 1
      : item.open
        ? smooth(frame.settle)
        : smooth((cursor - center) / 35) *
          Math.max(frame.settle, smooth((Math.min(center, w - center) - size / 2) / 18));
    if (opacity <= 0) continue;
    placed.push({ x: xx, y: yy, w: size, label: item.short });
    labels.push(
      <span
        aria-hidden="true"
        className={'peak' + (active || item.open ? ' featured' : '')}
        key={item.key}
        data-id={item.key}
        style={{ left: xx, top: yy, maxWidth: size, opacity }}
      >
        {item.short}
      </span>,
    );
  }
  if (!onSelect || frame)
    return (
      <>
        {grid}
        {labels}
      </>
    );
  function button(items: EventPoint[], left: number, top: number, tip = false) {
    const first = items[0],
      many = items.length > 1;
    const text = tip
      ? first.short + (many ? ' + ' + (items.length - 1) : '')
      : many
        ? String(items.length)
        : '';
    const active = selected && items.includes(selected);
    const name = many
      ? (tip ? text + ' · ' : '') +
        items.length +
        ' projects · ' +
        items
          .slice(0, 3)
          .map((p) => p.short)
          .join(', ') +
        (items.length > 3 ? ' and more' : '')
      : first.short + ' · ' + first.date;
    return (
      <button
        type="button"
        key={(tip ? 'tip-' : 'start-') + first.key}
        className={
          (tip ? 'project-end' : 'project-start') +
          (many ? ' grouped' : '') +
          (active ? ' chosen' : '')
        }
        aria-label={name}
        aria-haspopup={many ? 'dialog' : undefined}
        style={{ left, top, maxWidth: tip ? left : undefined }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(items);
        }}
        onFocus={() => highlight(first.key, many ? name : undefined)}
        onBlur={() => highlight()}
        onPointerEnter={() => highlight(first.key, many ? name : undefined)}
        onPointerLeave={() => highlight()}
      >
        {text}
      </button>
    );
  }
  const projects = tracks.filter((t) => !t.item.job);
  const starts = groups(
    chart,
    projects.flatMap((t) => t.items),
  ).map((g) => button(g.items, g.x, y));
  const open = projects.filter((t) => t.item.open && !t.edge.right);
  const ends = [];
  let previousTop = Infinity;
  const outer = open.length > 2 ? [open[0], open[open.length - 1]] : open;
  const earliest = open.reduce((v, a) => Math.min(v, a.edge.a), w);
  const under = hi - lo <= 3.1 || earliest < w * 0.48;
  for (const t of outer) {
    const left = under ? t.edge.b + 9 : earliest - 7;
    const top = t.edge.endY + (under ? 15 : 0);
    if (left < 75 || top - y < 40 || h - top < 30 || Math.abs(previousTop - top) < 42) continue;
    previousTop = top;
    ends.push(button(t.items, left, top, true));
  }
  return (
    <>
      {grid}
      {labels}
      {starts}
      {ends}
    </>
  );
}
