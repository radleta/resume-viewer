import { useId, useMemo, useRef, useState } from 'react';
import { useViewerLayoutEffect } from '../ViewerHook';
import { arc, layout, projectLayout, type Chart } from '../timeline/TimelineModel';
import { hitTest, type Target } from '../timeline/TargetModel';
import { type Frame, type Movie } from './MovieModel';

// Keep the path geometry static. Only the camera, ink mask and date marker
// move. All intersecting curves grow through the same point in calendar time.
function drawTrack(movie: Movie, width: number) {
  const chart = layout(movie.span, width, 'full', !movie.jobs, movie.list);
  const { y, lo, hi, narrow } = chart;
  const project = projectLayout(chart);
  const tracks = [...movie.chapters].sort(
    (a, b) => b.entry.stop - b.entry.start - (a.entry.stop - a.entry.start),
  );
  const marks = tracks.map((cut, i) => {
    const entry = cut.entry;
    if (!entry.job) return { cut, point: project(entry.start) };
    const curve = arc(chart, entry, i);
    const layers = curve.length < 75 ? 5 : 16;
    const paths = (
      <>
        <path
          d={curve.path(1) + ` L${curve.b} ${y}H${curve.a}Z`}
          fill="currentColor"
          opacity=".08"
        />
        {Array.from({ length: layers }, (_, j) => (
          <path
            key={j}
            d={curve.path(1 - j / layers)}
            fill="none"
            stroke="currentColor"
            strokeWidth={j ? 0.92 : 2.25}
            vectorEffect="non-scaling-stroke"
            opacity={j ? 0.12 + 0.39 * (1 - j / layers) : 1}
          />
        ))}
      </>
    );
    return { cut, curve, paths };
  });
  const amount = hi - lo;
  const magnification = Math.max(1, Math.min(narrow ? 10 : 6, amount / (narrow ? 3.8 : 7.3)));
  const tickStep = Math.max(1, Math.ceil(amount / 100));
  const dates = Array.from(
    { length: Math.ceil(amount / tickStep) },
    (_, i) => Math.ceil(lo) + tickStep * i,
  );
  return { chart, marks, magnification, dates };
}

function camera({ w, x, lo, hi, narrow }: Chart, scale: number, frame: Frame) {
  const { date, zoom } = frame;
  const k = 1 + (scale - 1) * zoom;
  const head = x(date);
  const shift = head - w * (0.32 + (0.36 * (date - lo)) / (hi - lo));
  const tx = -(k - 1) * head - shift * zoom;
  const screen = (value: number) => k * value + tx;
  const cursor = screen(head);
  const ky = 1 + (narrow ? 0.34 : 0.24) * zoom;
  return { k, ky, tx, screen, cursor, head };
}

export function MovieTrackUI({
  movie,
  frame,
  onPick,
}: {
  movie: Movie;
  frame: Frame;
  onPick: (key: string) => void;
}) {
  const pressed = useRef<string | null | undefined>(undefined);
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => window.innerWidth);
  const [height, setHeight] = useState(300);
  useViewerLayoutEffect(() => {
    const box = plot.current!;
    function measure() {
      if (box.clientWidth) {
        setWidth(box.clientWidth);
        setHeight(box.clientHeight);
      }
    }
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, []);
  const { chart, marks, magnification, dates } = useMemo(
    () => drawTrack(movie, width),
    [movie, width],
  );
  const { w, h, x, y, narrow, projectY, onlyProjects, gap } = chart;
  const { k, ky, tx, screen, cursor, head } = camera(chart, magnification, frame);
  const { ms, date, draw, approach, outro, settle } = frame;
  const featured = new Set(movie.list.slice(frame.index, frame.index + frame.size));
  const uid = useId().replace(/:/g, '');
  const ink = ['#80b5ff', '#b5cffa', '#629fff', '#86caff'];
  const fade = Math.max(0, 1 - 1.32 * settle);
  const unitX = w / Math.max(1, width);
  const unitY = h / Math.max(1, height);
  const ticks = dates.map((d) => ({ d, xx: screen(x(d)) })).filter((t) => t.xx >= 0 && t.xx <= w);
  const spacing = Math.max(1, ((x(1) - x(0)) * k) / unitX);
  const step =
    [1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000].find((n) => n * spacing > (narrow ? 60 : 80)) ||
    2000;
  const from = screen(gap * 0.52),
    to = screen(w - gap * 0.52);
  const grid =
    frame.settle > 0.95
      ? chart.ticks.map((t) => ({ d: t.label, xx: x(t.year) }))
      : ticks.filter((t) => t.d % step === 0 && t.xx > 20 * unitX && t.xx < w - 20 * unitX);
  // Attach a name to a crest only after the drawing has reached it.
  // Work in screen pixels so names keep their size through the camera move.
  const labels: {
    name: string;
    key: string;
    left: number;
    top: number;
    size: number;
    opacity: number;
    current: boolean;
  }[] = [];
  for (const { cut, curve } of marks) {
    if (!curve || cut.at > ms || curve.cx >= head || labels.length >= (narrow ? 1 : 3)) continue;
    const name = cut.entry.short;
    const left = screen(curve.cx) / unitX;
    const top = Math.max(17, (y + (curve.cy - y) * ky) / unitY - 22);
    const size = Math.min(width * 0.47, name.length * 7.6 + 22);
    const space = Math.min(left, width - left) - size / 2;
    if (
      space < 3 ||
      Math.abs(cursor / unitX - left) < 14 ||
      labels.some(
        (l) =>
          l.name === name ||
          (Math.abs(l.left - left) < (size + l.size) / 2 + 17 && Math.abs(l.top - top) < 32),
      )
    )
      continue;
    const opacity = fade * Math.min(1, space / 32, Math.max(0, (cursor / unitX - left - 14) / 32));
    labels.push({
      name,
      key: cut.entry.key,
      left,
      top,
      size,
      opacity,
      current: featured.has(cut.entry),
    });
  }
  // Resolve at press time so a moving arc cannot get away before release.
  // Hit test the visible parts in screen pixels, including stacked projects.
  const targetAt = (clientX: number, clientY: number, touch: boolean) => {
    const box = plot.current!.getBoundingClientRect();
    const targets: Target[] = [];
    for (const { cut, point, curve } of marks) {
      if (cut.at > ms) continue;
      const path: Target['path'] = [];
      if (point) path.push([screen(point.stamp) + point.cx - point.stamp, point.cy]);
      else if (curve) {
        for (let j = 0; j <= 64; j++) {
          const [px, py] = curve.point(j / 64);
          if (px > head + 0.5) break;
          path.push([screen(px), y + (py - y) * ky]);
        }
      }
      if (path.length) targets.push({ key: cut.entry.key, path });
    }
    return hitTest(
      targets,
      clientX - box.left,
      clientY - box.top,
      box.width / w,
      box.height / h,
      undefined,
      touch,
    )[0];
  };
  return (
    <div
      className="plot full cinema-track"
      onPointerDown={(e) => {
        pressed.current = targetAt(e.clientX, e.clientY, e.pointerType !== 'mouse') ?? null;
      }}
      onPointerCancel={() => {
        pressed.current = undefined;
      }}
      onClick={(e) => {
        const key =
          pressed.current === undefined ? targetAt(e.clientX, e.clientY, false) : pressed.current;
        pressed.current = undefined;
        if (key) onPick(key);
      }}
      ref={plot}
      aria-hidden="true"
      data-date={date.toFixed(4)}
    >
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <defs>
          <clipPath id={uid + 'ink'}>
            <rect x="0" width={Math.max(0, head + 0.5)} height={h} />
          </clipPath>
          <radialGradient id={uid + 'halo'}>
            <stop offset="0%" stopColor="#8bf9ef" stopOpacity=".8" />
            <stop offset="100%" stopColor="#7cf9d9" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g opacity={0.5 + 0.5 * approach}>
          {grid.map((t) => (
            <line
              key={t.d}
              x1={t.xx}
              x2={t.xx}
              y1={16}
              y2={h - 9}
              stroke="#abcfff"
              strokeDasharray="2 6"
              opacity=".2"
            />
          ))}
          {ticks.map((t) => (
            <line
              key={t.d}
              x1={t.xx}
              x2={t.xx}
              y1={y - 5}
              y2={y + 5}
              stroke="#bbd8ff"
              opacity={t.xx <= cursor ? 0.75 : 0.25}
            />
          ))}
          <line x1={from} x2={to} y1={y} y2={y} stroke="#bad8ff" opacity=".3" />
          <line
            x1={from}
            x2={cursor}
            y1={y}
            y2={y}
            stroke="#bae6ff"
            strokeWidth="1.5"
            opacity=".88"
          />
          {!onlyProjects && movie.list.length > movie.jobs && (
            <line
              x1={from}
              x2={to}
              y1={projectY}
              y2={projectY}
              stroke="#e7c285"
              opacity=".44"
              strokeDasharray="3 5"
            />
          )}
        </g>
        <g
          transform={`translate(${tx} ${y * (1 - ky)}) scale(${k} ${ky})`}
          clipPath={'url(#' + uid + 'ink)'}
        >
          {marks.map(({ cut, paths }, i) => {
            if (!paths || ms < cut.at) return null;
            const active = featured.has(cut.entry);
            return (
              <g
                key={cut.entry.key}
                data-growing={cut.entry.key}
                color={active ? '#7cf3db' : ink[i % 4]}
                opacity={active ? 1 : 0.83}
              >
                {paths}
              </g>
            );
          })}
        </g>
        {marks.map(({ cut, curve, point }) => {
          if (ms < cut.at) return null;
          const active = featured.has(cut.entry);
          const opacity = active && !outro ? draw : 1;
          if (point) {
            const cx = screen(point.stamp) + (point.cx - point.stamp),
              cy = point.cy;
            return (
              <g key={cut.entry.key} data-point={cut.entry.key} opacity={opacity}>
                <line x1={screen(point.stamp)} y1={projectY} x2={cx} y2={cy} stroke="#e9c387" />
                <g transform={`translate(${cx} ${cy}) scale(${unitX} ${unitY})`}>
                  <rect
                    x="-4.5"
                    y="-4.5"
                    width="9"
                    height="9"
                    rx="1.3"
                    transform="rotate(45)"
                    fill={active ? '#ffe4b4' : '#dfba79'}
                  />
                </g>
              </g>
            );
          }
          const ax = screen(curve.a),
            bx = screen(curve.b);
          let tipY: number | undefined;
          if (active && head > curve.a && head < curve.b && curve.length > 3) {
            let low = 0,
              high = 1;
            for (let j = 0; j < 10; j++) {
              const t = (low + high) / 2;
              if (curve.point(t)[0] < head) low = t;
              else high = t;
            }
            tipY = y + (curve.point((low + high) / 2)[1] - y) * ky;
          }
          return (
            <g key={cut.entry.key} opacity={opacity} fill={active ? '#89fae7' : '#bcd9fc'}>
              {tipY !== undefined && (
                <g transform={`translate(${cursor} ${tipY}) scale(${unitX} ${unitY})`}>
                  <circle r="17" fill={'url(#' + uid + 'halo)'} />
                  <circle r="3.25" fill="#e4fff9" />
                </g>
              )}
              <ellipse cx={ax} cy={y} rx={unitX * 4.2} ry={unitY * 4.2} />
              {date >= cut.entry.stop && <ellipse cx={bx} cy={y} rx={unitX * 3} ry={unitY * 3} />}
            </g>
          );
        })}
        <g transform={`translate(${cursor} ${y})`} opacity={fade * (0.3 + 0.7 * approach)}>
          <line y1={-y + 4} y2={h - y - 20} stroke="#95f6e4" opacity=".5" strokeDasharray="3 5" />
          <g transform={`scale(${unitX} ${unitY})`}>
            <circle r="26" fill={'url(#' + uid + 'halo)'} />
            <circle r="10" fill="none" stroke="#a4f9f1" strokeWidth="1" opacity=".8" />
            <circle r="4.6" fill="#f1fffc" />
          </g>
        </g>
      </svg>
      {labels.map(({ key, name, left, top, opacity, current }) => (
        <span
          key={key}
          className={'peak' + (current ? ' featured' : '')}
          style={{ left, top, opacity }}
        >
          {name}
        </span>
      ))}
      {grid.map((t) => (
        <span
          key={t.d}
          className="tick"
          style={{ left: (t.xx / w) * 100 + '%', top: ((y + 18) / h) * 100 + '%' }}
        >
          {t.d}
        </span>
      ))}
    </div>
  );
}
