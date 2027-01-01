import { useState, useRef } from 'react';
import { arc, lineRadial, curveLinearClosed, pie } from 'd3';
import { useViewer } from '../ViewerHook';
import { months } from '../CalendarModel';
import { IconUI } from '../IconUI';
import { duration, type Analysis, type Series } from './AnalysisModel';

type Display = 'Time' | 'Share' | 'Count';
function RadarUI({
  fields,
  chosen,
  mode,
  select,
}: {
  fields: Series[];
  chosen: number;
  mode: Display;
  select: (index: number) => void;
}) {
  const count = fields.length;
  const distribution = mode !== 'Time';
  const total = fields.reduce((n, s) => n + s.months, 0);
  const slices = pie<Series>()
    .sort(null)
    .value((s) => (mode === 'Share' ? s.months : s.members.length))(fields);
  const shape = arc<(typeof slices)[number]>()
    .innerRadius(83)
    .outerRadius(123)
    .padAngle(0.032)
    .cornerRadius(3);
  const max = Math.max(1, ...fields.map((f) => f.months));
  const angle = (_: Series, i: number) => (i * Math.PI * 2) / count;
  const polygon = lineRadial<Series>().angle(angle).curve(curveLinearClosed);
  const here = fields[chosen];
  const sector = arc<{ startAngle: number; endAngle: number }>()
    .innerRadius(distribution ? 78 : 18)
    .outerRadius(160);
  const half = Math.PI / count;
  return (
    <svg key={mode} className="radar" viewBox="-161 -161 322 322" aria-hidden="true">
      {distribution ? (
        <>
          {slices.map((s, i) => (
            <path
              key={i}
              fill={i === chosen ? 'var(--accent)' : i % 2 ? 'var(--light)' : 'var(--shade)'}
              d={shape(s)!}
            />
          ))}
          <text textAnchor="middle" className="radar-number" y="5">
            {mode === 'Share' ? Math.round((100 * here.months) / total) + '%' : here.members.length}
          </text>
          <text textAnchor="middle" y="27">
            {mode === 'Share' ? 'of category time' : here.members.length === 1 ? 'skill' : 'skills'}
          </text>
        </>
      ) : (
        <>
          {[1, 0.75, 0.5, 0.25].map((mult) => (
            <path
              key={mult}
              d={polygon.radius(121 * mult)(fields)!}
              stroke="var(--rule)"
              fill={mult === 1 ? 'var(--soft)' : 'none'}
            />
          ))}
          {fields.map((d, i) => (
            <line
              key={i}
              x1="0"
              y1="0"
              x2={121 * Math.sin(angle(d, i))}
              y2={-121 * Math.cos(angle(d, i))}
              stroke="var(--rule)"
            />
          ))}
          <path
            d={polygon.radius((d) => (121 * d.months) / max)(fields)!}
            stroke="var(--accent)"
            strokeWidth="2"
            fill="var(--shade)"
            fillOpacity=".22"
          />
          {fields.map((d, i) => (
            <circle
              key={i}
              cx={((121 * d.months) / max) * Math.sin(angle(d, i))}
              cy={((-121 * d.months) / max) * Math.cos(angle(d, i))}
              r={chosen === i ? 7 : 4.2}
              fill={chosen === i ? 'var(--deep)' : 'var(--mark)'}
              stroke="var(--cutout)"
              strokeWidth="1.6"
            />
          ))}
        </>
      )}
      {fields.map((d, i) => {
        if (distribution && slices[i].endAngle - slices[i].startAngle < 0.2) return null;
        const theta = distribution ? (slices[i].startAngle + slices[i].endAngle) / 2 : angle(d, i);
        return (
          <g
            key={d.key}
            transform={`translate(${143 * Math.sin(theta)} ${-143 * Math.cos(theta)})`}
          >
            {i === chosen && <circle r={13} fill="var(--deep)" />}
            <text y="4.5" fill={i === chosen ? 'var(--on-accent)' : 'var(--ink2)'} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        );
      })}
      {fields.map((d, i) => (
        <path
          key={d.key}
          className="sector"
          data-sector={i}
          d={sector(
            distribution
              ? slices[i]
              : { startAngle: angle(d, i) - half, endAngle: angle(d, i) + half },
          )!}
          onClick={() => select(i)}
        >
          <title>{d.name}</title>
        </path>
      ))}
    </svg>
  );
}

export function ScopeUI({
  analysis,
  group,
  select,
}: {
  analysis: Analysis;
  group: number;
  select: (n: number) => void;
}) {
  const { link } = useViewer();
  const { categories, other, entries } = analysis;
  const [display, setDisplay] = useState<Display>('Time');
  const [expanded, setExpanded] = useState(false);
  const [history, setHistory] = useState(false);
  const rank = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const choose = (index: number) => {
    select(index);
    setExpanded(false);
    const panel = rank.current;
    if (panel && (panel.closest('.rv')?.clientWidth || 0) <= 830) {
      requestAnimationFrame(() => {
        panel.scrollIntoView({ block: 'start' });
        panel.focus({ preventScroll: true });
      });
    }
  };
  const chosen = categories[group];
  const mode = categories.some((c) => c.months) ? display : 'Count';
  const total = categories.reduce((n, s) => n + s.months, 0);
  const skills = chosen?.members || entries;
  const hasDates = skills.some((s) => s.periods.length);
  const showHistory = history && hasDates;
  const fields = showHistory
    ? [...skills].sort(
        (a, b) =>
          (b.periods[0]?.startDate.getTime() ?? -Infinity) -
            (a.periods[0]?.startDate.getTime() ?? -Infinity) ||
          a.topic.name.localeCompare(b.topic.name, 'en'),
      )
    : skills;
  const max = skills[0]?.months || 1;
  const place = (date: Date) =>
    (100 * (date.getFullYear() - analysis.from + date.getMonth() / 12)) /
    (analysis.to + 1 - analysis.from);
  const label = (date: Date) => months[date.getMonth()] + ' ' + date.getFullYear();
  const draw = categories.length >= 3 && categories.length <= 12;
  return (
    <section
      className="scope"
      data-chapter="skills"
      data-label={categories.length ? 'Skill categories' : 'Skills'}
    >
      {!!categories.length && (
        <div className="by-category" ref={list}>
          <div className="inf-head">
            <h2>Skill categories</h2>
            {categories.some((c) => c.months) && (
              <div className="segment">
                {(['Time', 'Share', 'Count'] as const).map((label) => (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={mode === label}
                    className={mode === label ? 'chosen' : ''}
                    onClick={() => setDisplay(label)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {draw && <RadarUI fields={categories} chosen={group} mode={mode} select={choose} />}
          <div className="category-index">
            {categories.map((s, i) => (
              <button
                key={s.key}
                className="category-choice"
                type="button"
                aria-pressed={group === i}
                onClick={() => choose(i)}
              >
                {draw && <i>{i + 1}</i>}
                <span>{s.name}</span>
                <b>
                  {mode === 'Count'
                    ? s.members.length
                    : mode === 'Share'
                      ? ((s.months * 100) / total).toFixed(1) + '%'
                      : s.periods.length
                        ? duration(s.months)
                        : '—'}
                </b>
              </button>
            ))}
          </div>
          <p className="inf-note">
            {mode === 'Share'
              ? 'Share divides each category’s months by the sum of all category months. Several categories can grow in the same month.'
              : mode === 'Count'
                ? 'Counts include the keywords in each category. A skill can appear in several categories.'
                : 'Each category counts overlapping months once. Categories can cover the same time.'}
          </p>
        </div>
      )}
      <div className="field-rank" ref={rank} tabIndex={-1}>
        <span className="kicker">{chosen ? 'Inside the category' : 'Listed skills'}</span>
        <h2>{chosen?.name || 'Skills'}</h2>
        <div className="rank-controls">
          {hasDates && (
            <div className="segment">
              <button
                type="button"
                className={!history ? 'chosen' : ''}
                aria-pressed={!history}
                onClick={() => setHistory(false)}
              >
                Duration
              </button>
              <button
                type="button"
                className={history ? 'chosen' : ''}
                aria-pressed={history}
                onClick={() => setHistory(true)}
              >
                History
              </button>
            </div>
          )}
          {!!categories.length && (
            <button
              type="button"
              className="text-link back-category"
              onClick={() => {
                list.current
                  ?.querySelector<HTMLButtonElement>('[aria-pressed="true"].category-choice')
                  ?.focus();
              }}
            >
              Categories <IconUI name="up" size={15} />
            </button>
          )}
        </div>
        <p className="inf-note">
          {showHistory
            ? 'Newest first. Each segment shows when the skill appears in the resume.'
            : 'Choose a skill to see the roles and projects that mention it.'}
        </p>
        {showHistory && (
          <div className="date-scale">
            <span>{analysis.from}</span>
            <span>First listed</span>
            <span>{analysis.to}</span>
          </div>
        )}
        <ol key={String(showHistory) + chosen?.key}>
          {(expanded ? fields : fields.slice(0, 8)).map((s) => (
            <li key={s.topic.key}>
              <a href={link('connections', { topic: s.topic.key })}>
                <span>{s.topic.name}</span>
                <b>
                  {s.periods.length
                    ? showHistory
                      ? label(s.periods[0].startDate)
                      : duration(s.months)
                    : 'Undated'}
                </b>
                <IconUI name="caret" size={16} />
                {showHistory ? (
                  <i className="periods">
                    {s.periods.map(({ startDate, endDate }) => (
                      <span
                        key={startDate.getTime()}
                        title={label(startDate) + ' – ' + label(endDate)}
                        style={{
                          left: place(startDate) + '%',
                          width: Math.max(0.5, place(endDate) - place(startDate)) + '%',
                        }}
                      />
                    ))}
                  </i>
                ) : (
                  <i>
                    <span style={{ width: (100 * s.months) / max + '%' }} />
                  </i>
                )}
              </a>
            </li>
          ))}
        </ol>
        {fields.length > 8 && (
          <button
            className="text-link"
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer' : 'Show all ' + fields.length}
            <IconUI name={expanded ? 'up' : 'down'} size={16} />
          </button>
        )}
        {!!categories.length && !!other.length && (
          <p className="inf-note">
            {other.length} {other.length === 1 ? 'skill is' : 'skills are'} listed outside these
            categories. <a href={link('connections')}>See all skills</a>
          </p>
        )}
      </div>
    </section>
  );
}
