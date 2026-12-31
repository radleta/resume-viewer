import { memo, useId, useMemo, useRef, useState, type MouseEvent } from 'react';
import { hitTest, type Target } from './TargetModel';
import { useViewerLayoutEffect } from '../ViewerHook';
import {
  dateRange,
  layout,
  projection,
  type ChartVariant,
  type EventPoint,
  type WindowRange,
} from './TimelineModel';
import { arrow, diamond, drawTracks, smooth, type Track } from './CurveModel';
import { ChartLabelsUI } from './ChartLabelsUI';
import { MovieTrackUI, type Playback } from '../visualizer/MovieTrackUI';

type PlotProps = {
  records: EventPoint[];
  variant: ChartVariant;
  selected?: EventPoint;
  span?: WindowRange;
  onPick?: (key: string) => void;
  onProjects?: (keys: string[]) => void;
  playback?: Playback;
};
type Strand = Track<EventPoint>;
const InkUI = memo(function InkUI({
  track,
  active,
  near,
  wake,
}: {
  track: Strand;
  active: boolean;
  near: boolean;
  wake: string;
}) {
  const { item, fill, fibers, outline } = track;
  return (
    <g
      data-id={item.key}
      data-open={!!item.open}
      data-near={near || undefined}
      className={(item.job ? 'role-arc' : 'project-arc') + (active ? ' active' : '')}
    >
      <path className="arc-fill" d={fill} fill="currentColor" opacity={active ? 0.085 : 0.045} />
      <path
        className="arc-thread"
        d={fibers}
        stroke="currentColor"
        strokeWidth=".8"
        opacity={item.job ? 0.38 : 0.46}
        clipPath={item.job || !wake ? undefined : `url(#${wake})`}
      />
      <path
        className="arc-target"
        d={outline}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={near ? 3 : active ? 2.65 : item.open ? 2.25 : item.job ? 1.65 : 1.7}
      />
    </g>
  );
});

export function LandscapeUI({
  records,
  variant,
  selected,
  span,
  onPick,
  onProjects,
  playback,
}: PlotProps) {
  const plot = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1000, height: 0 });
  const [near, setNear] = useState<string>();
  const [groupLabel, setGroupLabel] = useState<string>();
  const [choices, setChoices] = useState<string[]>([]);
  const hover = useRef<string | undefined>(undefined);
  const press = useRef<string[] | undefined>(undefined);
  const id = useId().replace(/[^a-z0-9_-]/gi, '');
  const frame = playback?.frame;
  const wake = frame ? id + '-lag' : '';
  const light = id + '-light';
  useViewerLayoutEffect(() => {
    const box = plot.current!;
    function measure() {
      const width = box.clientWidth,
        height = box.clientHeight;
      if (width && height)
        setSize((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height },
        );
    }
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, []);
  const { chart, tracks } = useMemo(() => {
    const domain = span || dateRange(records);
    const inView = records.filter((r) => r.stop >= domain[0] && r.start <= domain[1]);
    const onlyProjects = inView.length > 0 && inView.every((r) => !r.job);
    const chart = layout(domain, size.width, variant, onlyProjects, inView, size.height);
    return { chart, tracks: drawTracks(chart, inView) };
  }, [records, size, span, variant]);
  const { w, h, y, x, lo, hi, gap, mini, onlyProjects } = chart;
  const { k, tx, tip, clip, screen, date } = projection(chart, frame);
  const pickable = !!onPick && !frame;
  const tickLines = chart.ticks.map((t) => t.year);
  const ink = [],
    caps = [];
  for (const [i, t] of tracks.entries()) {
    const { edge, item, point, items } = t;
    const active = !!selected && items.includes(selected);
    const close = !!near && items.some((r) => r.key === near);
    const color = close
      ? 'var(--curve-hover)'
      : active
        ? 'var(--curve-selected)'
        : !item.job
          ? 'var(--project-ink)'
          : item.open
            ? 'var(--foam)'
            : `var(--career-${i % 3})`;
    if (!point)
      ink.push(
        <g key={item.key} color={color}>
          <InkUI track={t} active={active} near={close} wake={wake} />
        </g>,
      );
    if (item.start > date + 1e-8) continue;
    const a = screen(edge.a),
      b = screen(edge.b);
    const chapter = playback?.movie.byKey.get(item.key);
    const appear = frame && chapter && !item.job ? smooth((frame.ms - chapter.at) / 265) : 1;
    const size = mini ? 2.2 : variant === 'poster' ? 3.6 : 5;
    const end = item.open ? tip : 1;
    const angle = edge.right ? 0 : (Math.atan2(edge.slope, k) * 180) / Math.PI;
    caps.push(
      <g
        key={item.key}
        data-id={item.key}
        color={color}
        className={item.job ? 'arc-ends' : 'project-point'}
        data-near={close || undefined}
      >
        {edge.left ? (
          <path
            transform={`translate(${a} ${edge.startY}) scale(-1 1)`}
            d={arrow(6, 8)}
            stroke="currentColor"
            strokeWidth={1.5}
          />
        ) : item.job ? (
          <circle cx={a} cy={y} r={mini ? 1.8 : 3} fill="currentColor" />
        ) : (
          <path
            d={diamond(0, 0, size)}
            transform={`translate(${a} ${y}) scale(${appear})`}
            className="diamond"
            fill="currentColor"
          />
        )}
        {!point &&
          date >= Math.min(hi, item.stop) - 1e-8 &&
          (edge.right || item.open ? (
            end > 0 && (
              <path
                className={item.open && !edge.right ? 'continuation' : 'beyond'}
                data-for={item.key}
                transform={`translate(${b} ${edge.endY}) rotate(${angle}) scale(${end})`}
                d={arrow(mini ? 5 : item.job ? 10 : 8, mini ? 7 : 13)}
                stroke="currentColor"
                strokeWidth={mini ? 1.65 : 2.1}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )
          ) : (
            <circle cx={b} cy={y} r={mini ? 1.6 : item.job ? 3 : 2.35} fill="currentColor" />
          ))}
      </g>,
    );
  }
  // Use the identical Bézier for drawing and hit testing. Save the candidate
  // at press time so an advancing line cannot get away before release.
  function candidates(e: MouseEvent<HTMLDivElement>, touch = false) {
    const label = (e.target as Element).closest<HTMLElement>('.peak');
    if (label?.dataset.id) return [label.dataset.id];
    const rect = e.currentTarget.getBoundingClientRect();
    const targets: Target[] = [];
    for (const { item, items, edge, point } of tracks) {
      if (item.start > date + 1e-8 || screen(edge.a) > w + 24 || screen(edge.b) < -24) continue;
      const path: Target['path'] = [];
      if (point) path.push([screen(edge.a), y]);
      else {
        for (let j = 0; j <= 48; j++) {
          const [px, py] = edge.point(j / 48);
          if (screen(px) > clip + 0.1) break;
          path.push([screen(px), py]);
        }
        if (date < item.stop) path.push([screen(x(date)), edge.height(x(date))]);
      }
      if (path.length) for (const r of items) targets.push({ key: r.key, path });
    }
    return hitTest(
      targets,
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width / w,
      rect.height / h,
      hover.current,
      touch,
    );
  }
  function highlight(key?: string, label?: string) {
    if (label !== groupLabel) setGroupLabel(label);
    if (key !== hover.current) {
      hover.current = key;
      setNear(key);
    }
  }
  function select(items: EventPoint[]) {
    if (!items.length) return;
    highlight();
    if (onProjects && !items[0].job && (items.length > 1 || frame))
      onProjects(items.map((r) => r.key));
    else onPick?.(items[0].key);
  }
  const hint = near && records.find((r) => r.key === near);
  const adjacent =
    selected && choices.includes(selected.key)
      ? records.filter((r) => r !== selected && choices.includes(r.key))
      : [];
  const className = `plot ${variant}${onlyProjects ? ' project-dates' : ''}${frame ? ' cinema-track' : ''}`;
  return (
    <>
      <div
        ref={plot}
        className={className}
        aria-hidden={onPick ? undefined : true}
        data-targeted={hint ? true : undefined}
        onPointerMove={
          pickable
            ? (e) => {
                if (
                  e.pointerType === 'touch' ||
                  e.buttons ||
                  (e.target as Element).closest('button')
                )
                  return;
                highlight(candidates(e)[0]);
              }
            : undefined
        }
        onPointerLeave={() => highlight()}
        onPointerDown={
          onPick
            ? (e) => {
                press.current = (e.target as Element).closest('button')
                  ? undefined
                  : candidates(e, e.pointerType !== 'mouse');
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
                const entry = records.find((p) => p.key === hits[0]);
                if (!entry) return;
                setChoices(hits);
                const cohort = tracks.find((t) => t.items.includes(entry))!;
                select(cohort.items);
              }
            : undefined
        }
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          fill="none"
          data-domain={lo + ' ' + hi}
          data-range={gap + ' ' + (w - gap)}
        >
          {frame && (
            <defs>
              <clipPath id={id + '-date'}>
                <rect width={Math.max(0, clip)} height={h} />
              </clipPath>
              <clipPath id={wake}>
                <rect width={Math.max(0, x(frame.inner) + tip * 5)} height={h} />
              </clipPath>
              <radialGradient id={light}>
                <stop stopColor="var(--project-ink)" stopOpacity=".62" />
                <stop offset="1" stopColor="var(--foam)" stopOpacity="0" />
              </radialGradient>
            </defs>
          )}
          <g className="graduations" stroke="var(--curve-guide)">
            {!mini &&
              tickLines.map((t) => (
                <line
                  key={t}
                  x1={screen(x(t))}
                  x2={screen(x(t))}
                  y1={24}
                  y2={h - (chart.full ? 35 : 18)}
                  strokeDasharray="2 5"
                  opacity=".21"
                />
              ))}
            <line className="baseline" x1="0" y1={y} x2={w} y2={y} opacity=".55" />
          </g>
          <g clipPath={frame ? `url(#${id}-date)` : undefined}>
            <g transform={`translate(${tx} 0) scale(${k} 1)`}>{ink}</g>
          </g>
          {caps}
          {playback && (
            <MovieTrackUI chart={chart} tracks={tracks} playback={playback} light={light} />
          )}
        </svg>
        <ChartLabelsUI
          chart={chart}
          tracks={tracks}
          selected={selected}
          frame={frame}
          onSelect={pickable ? select : undefined}
          highlight={highlight}
        />
        {hint && (
          <span className="plot-hint" aria-hidden="true">
            {groupLabel || [hint.short, hint.position, hint.date].filter(Boolean).join(' · ')}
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
            {adjacent.map((r) => (
              <option key={r.key} value={r.key}>
                {r.short} · {r.position || r.date}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
