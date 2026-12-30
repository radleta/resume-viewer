import { useEffect, useId, useMemo, useState } from 'react';
import { area, line, scaleLinear } from 'd3';
import { IconUI } from '../IconUI';
import { useViewer } from '../ViewerHook';
import { duration, monthsThrough, type Analysis, type Series } from './AnalysisModel';

const inks = [
  '#1559ba',
  '#03766f',
  '#8462ad',
  '#b25a25',
  '#43788f',
  '#b04464',
  '#617235',
  '#5062bb',
];
const ink = (i: number) => inks[i % inks.length];

function graph(series: Series[], from: number, to: number) {
  const first = from - 1;
  const years = Array.from({ length: to - first + 1 }, (_, i) => first + i);
  const scale = scaleLinear().domain([first, to]).range([0, 1000]);
  const highest = Math.max(1, ...series.map((d) => d.months));
  const units = highest >= 24 ? 12 : 1;
  const y = scaleLinear()
    .domain([0, highest / units])
    .nice(5)
    .range([292, 12]);
  const x = (d: number) => scale(d);
  const draw = line<[number, number]>()
    .x((d) => d[0])
    .y((d) => d[1]);
  const shade = area<[number, number]>()
    .x((d) => d[0])
    .y0(292)
    .y1((d) => d[1]);
  const paths = series.map((s, i) => {
    const points = years.map((year): [number, number] => [
      x(year),
      y(monthsThrough(s.periods, year) / units),
    ]);
    const start = points.findIndex((p) => p[1] < 292);
    const segment = points.slice(Math.max(0, start - 1));
    return { name: s.name, i, points, d: draw(segment)!, area: shade(segment)! };
  });
  return { paths, x, y, units, first };
}

type HistoryProps = {
  analysis: Analysis;
  series: Series[];
  selected: number;
  year: number;
  choose: (i: number) => void;
  seek: (year: number) => void;
};

export function HistoryUI({ analysis, series, selected, year, choose, seek }: HistoryProps) {
  const { resume, detail } = useViewer();
  const { from, to, grouped } = analysis;
  const [playing, setPlaying] = useState(false);
  const step = (value: number) => {
    setPlaying(false);
    seek(value);
  };
  const play = () => {
    if (!playing && year === to) seek(from);
    setPlaying(!playing);
  };
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (year >= to - 1) setPlaying(false);
      if (year < to) seek(year + 1);
    }, 900);
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [playing, year, to, seek]);
  const selectedSeries = series[selected];
  const workOnly = selectedSeries.key === 'work';
  const { paths, x, y, units, first } = useMemo(() => graph(series, from, to), [series, from, to]);
  const uid = useId().replace(/:/g, '');
  const trace = paths[selected];
  const point = year - first;
  const here = x(year);
  const axis = Array.from(
    new Set([
      from,
      ...scaleLinear()
        .domain([from, to])
        .ticks(4)
        .filter(
          (t) => Number.isInteger(t) && t - from >= (to - from) / 5 && to - t >= (to - from) / 5,
        ),
      to,
    ]),
  );
  const roles = resume.all.filter((r) => r.job && r.start < year + 1 && r.stop >= year);
  const now = (s: Series) =>
    year < s.periods[0].startDate.getFullYear() ? '—' : duration(monthsThrough(s.periods, year));
  return (
    <section
      className="skill-history"
      data-chapter="growth"
      data-label={workOnly ? 'Time at work' : 'Skills over time'}
    >
      <div className="inf-head">
        <h2>{workOnly ? 'Time at work' : 'Skills over time'}</h2>
        {to > from && (
          <div className="year-controls">
            <button
              type="button"
              className="play-years"
              onClick={play}
              aria-label={playing ? 'Pause years' : 'Play years'}
            >
              <IconUI name={playing ? 'pause' : 'play'} size={15} />
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              disabled={year === from}
              aria-label="Previous year"
              onClick={() => step(year - 1)}
            >
              <IconUI name="back" />
            </button>
            <b>{year}</b>
            <button
              type="button"
              disabled={year === to}
              aria-label="Next year"
              onClick={() => step(year + 1)}
            >
              <IconUI name="caret" />
            </button>
          </div>
        )}
      </div>
      <div className="history-grid">
        <div className="history-figure">
          <div className="series-label" aria-live={playing ? 'off' : 'polite'}>
            <strong>{selectedSeries.name}</strong>
            <span>
              {now(selectedSeries)} through {year}
            </span>
          </div>
          <div className={playing ? 'year-plot playing-years' : 'year-plot'}>
            <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={uid + 'wash'} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor={ink(selected)} stopOpacity=".2" />
                  <stop offset="1" stopColor={ink(selected)} stopOpacity=".012" />
                </linearGradient>
                <clipPath id={uid + 'past'}>
                  <rect className="growth-window" width={here} height="300" />
                </clipPath>
              </defs>
              {y.ticks(5).map((n) => (
                <line
                  key={n}
                  x1="0"
                  x2="1000"
                  y1={y(n)}
                  y2={y(n)}
                  stroke={n ? '#cbd6e2' : '#8e9fb0'}
                  strokeDasharray={n ? '3 5' : undefined}
                />
              ))}
              <g className="growth-ink">
                {year < to &&
                  paths.map((p) => (
                    <path
                      key={p.i}
                      d={p.d}
                      vectorEffect="non-scaling-stroke"
                      fill="none"
                      stroke={ink(p.i)}
                      opacity=".22"
                      strokeWidth="1.5"
                    />
                  ))}
                <g clipPath={'url(#' + uid + 'past)'}>
                  <path d={trace.area} fill={'url(#' + uid + 'wash)'} />
                  {[...paths.filter((d) => d !== trace), trace].map((p) => (
                    <path
                      key={p.i}
                      d={p.d}
                      vectorEffect="non-scaling-stroke"
                      fill="none"
                      stroke={ink(p.i)}
                      opacity={p === trace ? 1 : 0.59}
                      strokeWidth={p === trace ? 3 : 1.65}
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              </g>
            </svg>
            <span className="year-cursor" aria-hidden="true" style={{ left: here / 10 + '%' }} />
            {y.ticks(5).map((n) => (
              <span className="year-value" style={{ top: y(n) / 3 + '%' }} key={n}>
                {n}
                {n ? (units === 12 ? 'y' : 'm') : ''}
              </span>
            ))}
            {axis.map((n) => (
              <span key={n} className="year-date" style={{ left: x(n) / 10 + '%' }}>
                {n}
              </span>
            ))}
            {paths.map((p, i) => (
              <i
                key={i}
                className={'year-dot' + (i === selected ? ' picked' : '')}
                style={{
                  background: ink(i),
                  top: p.points[point][1] / 3 + '%',
                  left: here / 10 + '%',
                }}
              />
            ))}
            {to > from && (
              <input
                type="range"
                min={from}
                max={to}
                step="1"
                value={year}
                aria-label="Experience through year"
                aria-valuetext={String(year)}
                onChange={(e) => step(Number(e.currentTarget.value))}
                style={{ left: x(from) / 10 + '%', width: 100 - x(from) / 10 + '%' }}
              />
            )}
          </div>
          <div className="history-roles">
            <span>{year}</span>
            {roles.length ? (
              roles.map((r) => (
                <a
                  key={r.key}
                  href={detail(r)}
                  onClick={() => setPlaying(false)}
                  title={r.position}
                >
                  {r.name}
                  <IconUI name="caret" size={14} />
                </a>
              ))
            ) : (
              <span>No matching role with dates</span>
            )}
          </div>
        </div>
        {!workOnly && (
          <div className="history-legend">
            <div>
              <span>{grouped ? 'Category' : 'Skill'}</span>
              <span>Through {year}</span>
            </div>
            {series.map((s, i) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={selected === i}
                onClick={() => choose(i)}
              >
                <i style={{ background: ink(i) }} />
                <span>{s.name}</span>
                <b>{now(s)}</b>
              </button>
            ))}
          </div>
        )}
      </div>
      {to > from && (
        <p className="inf-note">
          Play the years, drag across the chart or step with the arrows.
          {!workOnly && ' Select a line by name to follow it.'}
        </p>
      )}
    </section>
  );
}
