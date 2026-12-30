import { useRef, useState, type ReactNode, type MouseEvent } from 'react';
import { hitTest, type Target } from './TargetModel';
import { useViewerLayoutEffect } from '../ViewerHook';
import {
  arc,
  dateRange,
  projectLayout,
  layout,
  round,
  type ChartVariant,
  type EventPoint,
  type WindowRange,
} from './TimelineModel';

type PlotProps = {
  records: EventPoint[];
  variant: ChartVariant;
  selected?: EventPoint;
  span?: WindowRange;
  onPick?: (key: string) => void;
};
interface Peak {
  x: number;
  y: number;
  r: EventPoint;
}

export function LandscapeUI({ records, variant, selected, span, onPick }: PlotProps) {
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [near, setNear] = useState<string>();
  const [choices, setChoices] = useState<string[]>([]);
  const hover = useRef<string | undefined>(undefined);
  const press = useRef<string[] | undefined>(undefined);
  const targets: Target[] = [];
  useViewerLayoutEffect(() => {
    const frame = plot.current?.closest('.cinema-scene') || plot.current?.closest('.rv');
    if (!frame) return;
    // A personal host can hide the mount until onReady. A zero-width
    // mount is pending layout, not a phone. Use the viewport until visible.
    const resize = () =>
      setWidth(frame.clientWidth || frame.ownerDocument.documentElement.clientWidth);
    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  const chart = layout(
    span || dateRange(records),
    width,
    variant,
    records.length > 0 && records.every((r) => !r.job),
    records,
  );
  const { w, h, y, gap, narrow, mini, full, lo, hi, x, ticks, projectY, onlyProjects } = chart;
  const roles = records
    .filter((r) => (r.job ? r.stop : r.start) >= lo && r.start <= hi)
    .sort((a, b) => b.stop - b.start - (a.stop - a.start));
  const projects = roles.some((r) => !r.job);
  const blue = mini ? '#386fc4' : '#70a9ff',
    accent = mini ? '#104fab' : '#74ecda';
  const under = mini ? '#91b0cf' : '#a8c6f3';
  const paths: ReactNode[] = [],
    markers: ReactNode[] = [],
    points: Peak[] = [];
  const placeProject = projectLayout(chart);
  const colors = [
    blue,
    mini ? '#3666a5' : '#b3cafa',
    mini ? '#698ed0' : '#4d8bff',
    mini ? '#234aaa' : '#84c9ff',
  ];
  roles.forEach((r, i) => {
    const active = selected === r;
    const id = full ? r.key : undefined;
    const color = active ? accent : colors[i % 4];
    const hovered = !!onPick && r.key === near;
    if (!r.job) {
      if (mini && !onlyProjects) return;
      const { stamp, cx, cy } = placeProject(Math.max(lo, r.start));
      const ink = mini ? '#355d9b' : active ? accent : '#e0bb7c';
      if (onPick) targets.push({ key: r.key, path: [[cx, cy]] });
      markers.push(
        <g key={r.key} data-id={id} data-near={hovered || undefined} className="project-point">
          <line x1={stamp} y1={projectY} x2={cx} y2={cy} opacity=".65" stroke={ink} />
          <rect
            x={cx - (onlyProjects ? 5.5 : 3.8)}
            y={cy - (onlyProjects ? 5.5 : 3.8)}
            width={onlyProjects ? 11 : 7.6}
            height={onlyProjects ? 11 : 7.6}
            rx="1.3"
            transform={`rotate(45 ${cx} ${cy})`}
            fill={ink}
          />
          <circle cx={cx} cy={cy} r={onlyProjects ? 17 : 7} fill="transparent" />
        </g>,
      );
      if (active || onlyProjects) points.push({ x: cx, y: cy, r });
      return;
    }
    const { a, b, length, left, right, h0, h1, path, cx, cy, point } = arc(chart, r, i);
    if (onPick)
      targets.push({ key: r.key, path: Array.from({ length: 41 }, (_, j) => point(j / 40)) });
    const layers = mini ? 5 : length < 75 ? 5 : 16;
    paths.push(
      <g
        key={r.key}
        data-id={id}
        data-near={hovered || undefined}
        className={'role-arc' + (active ? ' active' : '')}
      >
        <path
          className="arc-fill"
          pointerEvents="none"
          d={path(1) + `L${b} ${y}H${a}Z`}
          fill={color}
          opacity={active ? 0.085 : 0.045}
        />
        {Array.from({ length: layers }, (_, j) => {
          const f = 1 - j / layers;
          return (
            <path
              className="arc-thread"
              key={j}
              d={path(f)}
              fill="none"
              stroke={color}
              strokeWidth={j === 0 ? (active ? 2.4 : mini ? 2.3 : 1.5) : 0.8}
              opacity={j === 0 ? (active ? 1 : 0.94) : round(0.1 + 0.45 * f)}
            />
          );
        })}
        <path
          className="arc-target"
          d={path(1)}
          stroke={hovered ? '#eef9ff' : active ? accent : 'none'}
          vectorEffect="non-scaling-stroke"
          strokeWidth={hovered ? 3 : 1.8}
          fill="none"
        />
      </g>,
    );
    const cap = (xx: number, v: number, sign: number) => (
      <path
        d={`M${xx - sign * 8} ${round(y - v - 5)}l${sign * 8} 5 ${-sign * 8} 5`}
        fill="none"
        stroke={color}
        strokeWidth="2"
      />
    );
    if (active || length > 26 || mini || left || right)
      markers.push(
        <g key={r.key} data-id={id} className="arc-ends">
          {left ? cap(a, h0, -1) : <circle cx={a} cy={y} r={active ? 5 : 3.1} fill={color} />}
          {right ? cap(b, h1, 1) : <circle cx={b} cy={y} r={active ? 4 : 2.3} fill={color} />}
        </g>,
      );
    points.push({ x: cx, y: cy, r });
  });
  const labels: ReactNode[] = [],
    placed: { x: number; y: number; w: number; label: string }[] = [];
  const pxWidth = Math.max(1, Math.min(width * 0.875, 1170));
  if (full)
    for (const point of points.sort(
      (a, b) => Number(b.r === selected) - Number(a.r === selected),
    )) {
      const active = point.r === selected;
      if (!active && !onlyProjects && (narrow || !point.r.job)) continue;
      const limit = onlyProjects && narrow ? 16 : narrow ? 23 : 21;
      const title = point.r.short.split('/')[0];
      const label = title.slice(0, limit) + (title.length > limit ? '…' : '');
      const size = Math.min(0.58 * w, ((label.length * 7.6 + 22) * w) / pxWidth);
      const cx = Math.min(w - size / 2, Math.max(size / 2, point.x)),
        cy = Math.max(
          narrow && !onlyProjects ? 16 : 18,
          narrow && !onlyProjects
            ? 16
            : (point.r.job || onlyProjects ? point.y : y - 20) - (onlyProjects && narrow ? 32 : 21),
        );
      if (
        !active &&
        (placed.length >= 6 ||
          placed.some(
            (t) =>
              t.label === label ||
              (Math.abs(t.x - cx) < (size + t.w) / 2 + 18 && Math.abs(t.y - cy) < 45),
          ))
      )
        continue;
      placed.push({ x: cx, y: cy, w: size, label });
      labels.push(
        <span
          className={'peak' + (active ? ' featured' : '')}
          key={point.r.key}
          data-id={point.r.key}
          style={{ left: (cx / w) * 100 + '%', top: (cy / h) * 100 + '%' }}
        >
          {label}
        </span>,
      );
      if (active)
        markers.push(
          <g className="focus-point" key="focus" pointerEvents="none">
            <path
              d={`M${round(point.x)} ${round(cy + 12)}L${round(point.x)} ${round(point.y)}`}
              stroke={accent}
              strokeDasharray="3 3"
            />
            <circle
              cx={point.x}
              cy={point.y}
              r="10"
              stroke={accent}
              strokeWidth=".9"
              fill={accent}
              fillOpacity=".16"
            />
            <circle cx={point.x} cy={point.y} fill={accent} r="4" />
          </g>,
        );
    }
  const smallTicks = [];
  if (full && hi - lo < 160) for (let i = Math.ceil(lo); i < hi; i++) smallTicks.push(i);
  function candidates(e: MouseEvent<HTMLDivElement>, touch = false) {
    const label = (e.target as Element).closest<HTMLElement>('.peak');
    if (label?.dataset.id && !touch) return [label.dataset.id];
    const rect = e.currentTarget.getBoundingClientRect();
    const marks = hitTest(
      targets,
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width / w,
      rect.height / h,
      hover.current,
      touch,
    );
    if (touch && label?.dataset.id) {
      // Native touch adjustment can target a label even outside its box.
      const box = label.getBoundingClientRect();
      if (
        e.clientX >= box.left &&
        e.clientX <= box.right &&
        e.clientY >= box.top &&
        e.clientY <= box.bottom
      )
        return [label.dataset.id, ...marks.filter((m) => m !== label.dataset.id)];
    }
    return marks;
  }
  const hint = near && roles.find((r) => r.key === near);
  const adjacent =
    selected && choices.includes(selected.key)
      ? roles.filter((r) => r !== selected && choices.includes(r.key))
      : [];
  // The searchable entry list is the equivalent keyboard and screen-reader UI.
  return (
    <>
      <div
        ref={plot}
        className={'plot ' + variant + (onlyProjects ? ' project-dates' : '')}
        aria-hidden="true"
        data-targeted={hint ? true : undefined}
        onPointerMove={
          onPick
            ? (e) => {
                if (e.pointerType === 'touch' || e.buttons) return;
                const key = candidates(e)[0];
                if (key !== hover.current) {
                  hover.current = key;
                  setNear(key);
                }
              }
            : undefined
        }
        onPointerLeave={() => {
          hover.current = undefined;
          setNear(undefined);
        }}
        onPointerDown={
          onPick
            ? (e) => {
                press.current = candidates(e, e.pointerType !== 'mouse');
              }
            : undefined
        }
        onPointerCancel={() => {
          press.current = undefined;
        }}
        onClick={
          onPick
            ? (e) => {
                const direct = (e.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id;
                const hits = direct && !e.detail ? [direct] : press.current || candidates(e);
                press.current = undefined;
                if (hits.length) {
                  setChoices(hits);
                  onPick(hits[0]);
                }
              }
            : undefined
        }
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          data-domain={x.domain().join(' ')}
          data-range={x.range().join(' ')}
        >
          <g className="graduations" stroke={under}>
            {ticks.map(({ year }) => (
              <line
                key={year}
                x1={x(year)}
                y1="25"
                x2={x(year)}
                y2={h - 12}
                strokeWidth=".85"
                opacity=".16"
              />
            ))}
            {smallTicks.map((i) => (
              <line key={'tick-' + i} x1={x(i)} x2={x(i)} y1={y - 3} y2={y + 4} opacity=".46" />
            ))}
            <line
              className="baseline"
              x1={gap * 0.52}
              x2={w - gap * 0.52}
              y1={y}
              y2={y}
              strokeWidth="1.1"
              opacity=".65"
            />
            {full && projects && !onlyProjects && (
              <line
                x1={gap * 0.52}
                x2={w - gap * 0.52}
                y1={projectY}
                y2={projectY}
                strokeWidth=".9"
                opacity=".4"
                strokeDasharray="2 5"
              />
            )}
          </g>
          {paths}
          {markers}
        </svg>
        {!mini &&
          ticks.map(({ year, label }) => (
            <span
              key={year}
              className="tick"
              style={{ left: (x(year) / w) * 100 + '%', top: ((y + 18) / h) * 100 + '%' }}
            >
              {label}
            </span>
          ))}
        {labels}
        {hint && (
          <span className="plot-hint">
            {hint.short}
            {hint.position ? ' · ' + hint.position : ''} · {hint.date}
          </span>
        )}
      </div>
      {!!adjacent.length && (
        <label className="nearby">
          <span aria-hidden="true">
            {adjacent.length} more {adjacent.length === 1 ? 'entry' : 'entries'} here
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3 6 5 5 5-5" stroke="currentColor" fill="none" strokeWidth="1.5" />
          </svg>
          <select
            value=""
            aria-label="Other entries at this point"
            onChange={(e) => onPick?.(e.currentTarget.value)}
          >
            <option value="" disabled>
              Choose a nearby entry
            </option>
            {adjacent.map((s) => (
              <option key={s.key} value={s.key}>
                {s.short} · {s.position || s.date}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
