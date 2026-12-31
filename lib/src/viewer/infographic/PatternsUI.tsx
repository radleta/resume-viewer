import { useState } from 'react';
import { IconUI } from '../IconUI';
import { useViewer } from '../ViewerHook';
import { months } from '../CalendarModel';
import { duration, type Analysis } from './AnalysisModel';
import type { Insights, Pair } from './InsightsModel';

// Each side of the braid carries one strand per matched role, up to the
// density where lines touch. The exact count stays readable at any scale.
function BraidUI({ pair }: { pair: Pair }) {
  const count = Math.min(pair.roles.length, 36);
  return (
    <svg
      className="braid"
      aria-hidden="true"
      viewBox="0 -19 860 248"
      fill="none"
      preserveAspectRatio="none"
    >
      {[0, 1].map((side) => (
        <g
          key={side}
          transform={side ? 'rotate(180 430 105)' : undefined}
          stroke={side ? 'var(--strand-alt)' : 'var(--strand)'}
        >
          {Array.from({ length: count }, (_, n) => {
            const t = n / (count - 1);
            const y = 64 * t;
            return (
              <path
                key={n}
                className="strand"
                pathLength="1"
                style={{ animationDelay: t * 0.42 + 's' }}
                d={`M-10 ${135 + y}C132 ${50 + y * 1.4},222 ${365 - y * 3.3},395 ${76 + y * 0.75}S665 ${190 - y * 2.5},880 ${30 - y * 0.75}`}
                opacity={0.26 + 0.54 * t}
                strokeWidth={1.45 - t * 0.6}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
}

export function PairUI({ pairs }: { pairs: Pair[] }) {
  const { resume, detail, route, update, navigate } = useViewer();
  const [open, setOpen] = useState(false);
  const total = Math.min(pairs.length, 6);
  if (!total) return null;
  const raw = Number(route.params.pair);
  const index = Number.isInteger(raw) && raw > 0 && raw <= total ? raw - 1 : 0;
  const pair = pairs[index];
  const cycle = (step: number) => {
    setOpen(false);
    navigate(update({ pair: ((index + step + total) % total) + 1, section: 'together' }), true);
  };
  return (
    <section className="pairing" data-chapter="together" data-label="Skill combinations">
      <div className="inf-head">
        <h2>Skills used together</h2>
        {total > 1 && (
          <div className="pattern-controls">
            <button type="button" aria-label="Previous skill pairing" onClick={() => cycle(-1)}>
              <IconUI name="back" />
            </button>
            <span>
              {index + 1} / {total}
            </span>
            <button type="button" aria-label="Next skill pairing" onClick={() => cycle(1)}>
              <IconUI name="caret" />
            </button>
          </div>
        )}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div key={index} className="crossing">
          <BraidUI pair={pair} />
          <h3>{pair.left.name}</h3>
          <div className="paired-count">
            <strong>{pair.roles.length}</strong>
            <span>of {resume.work.length} roles</span>
          </div>
          <h3>{pair.right.name}</h3>
        </div>
        <p>
          Both categories appear in {pair.roles.length} roles
          {pair.employers > 0 && (
            <>
              {' '}
              at {pair.employers} {pair.employers === 1 ? 'organization' : 'organizations'}
            </>
          )}
          .
        </p>
      </div>
      <button
        className="roles-button"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide roles' : 'See the roles'} <IconUI name={open ? 'up' : 'down'} size={16} />
      </button>
      {open && (
        <div className="match-list">
          {pair.roles.map((r) => (
            <a href={detail(r)} key={r.key}>
              <span>
                <b>{r.name}</b> {r.position}
                <small>{pair.examples.get(r)?.join(' + ')}</small>
              </span>
              <span>
                {r.date} <IconUI name="next" size={16} />
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

export function ReachUI({ info }: { info: Insights }) {
  const { link } = useViewer();
  const { reach, totalEmployers } = info;
  if (!reach.length) return null;
  return (
    <section className="reach" data-chapter="breadth" data-label="Across employers">
      <div>
        <span className="kicker">Across employers</span>
        <h2>
          <em>{reach.length}</em> {reach.length === 1 ? 'skill appears' : 'skills appear'} at more
          than one organization.
        </h2>
        <p>
          {totalEmployers <= 18
            ? 'Each dot represents one employer. '
            : 'Bar length shows the share of employers. '}
          Multiple roles at the same organization count once.
        </p>
        <a href={link('connections')} className="text-link">
          Explore skills <IconUI name="next" size={16} />
        </a>
      </div>
      <div className="reach-plot">
        <div className="reach-key">
          <span>Most widely used</span>
          <span>Employers</span>
        </div>
        {reach.slice(0, 7).map(({ topic, count, months }, index) => (
          <a
            key={topic.key}
            aria-description={`${count} of ${totalEmployers} employers${months ? ', ' + duration(months) : ''}`}
            href={link('connections', { topic: topic.key })}
          >
            <span>{topic.name}</span>
            {totalEmployers <= 18 ? (
              <i aria-hidden="true">
                {Array.from({ length: totalEmployers }, (_, j) => (
                  <i
                    key={j}
                    className={j < count ? 'filled' : ''}
                    style={{ animationDelay: (index + j) * 0.055 + 's' }}
                  />
                ))}
              </i>
            ) : (
              <i className="breadth-bar" aria-hidden="true">
                <i className="filled" style={{ width: (count / totalEmployers) * 100 + '%' }} />
              </i>
            )}
            <b>{count}</b> <IconUI name="caret" size={15} />
          </a>
        ))}
      </div>
    </section>
  );
}

function PeriodUI({ items, label }: { items: Analysis['entries']; label: string }) {
  const { link } = useViewer();
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <div className="period">
      <h3>
        <strong>{items.length}</strong>
        {label}
      </h3>
      <div>
        {(all ? items : items.slice(0, 6)).map(({ topic }) => (
          <a key={topic.key} href={link('connections', { topic: topic.key })}>
            {topic.name}
          </a>
        ))}
        {items.length > 6 && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : '+' + (items.length - 6) + ' more'}
          </button>
        )}
      </div>
    </div>
  );
}

export function FocusUI({ focus }: { focus: Insights['focus'] }) {
  if (!focus) return null;
  const { through, since, earlier, introduced } = focus;
  const stamp = (date: Date) => months[date.getMonth()] + ' ' + date.getFullYear();
  const count = earlier.length + introduced.length;
  return (
    <section className="focus-period" data-chapter="focus" data-label="Recent skills">
      <div className="inf-head">
        <h2>The latest three years</h2>
        <span className="kicker">
          {stamp(since)} – {stamp(through)}
        </span>
      </div>
      <p>{count} skills appear in records for this period. Choose one to see the work behind it.</p>
      <div className="focus-bar" aria-hidden="true">
        <i style={{ width: (100 * earlier.length) / count + '%' }} />
        <i style={{ width: (100 * introduced.length) / count + '%' }} />
      </div>
      <div className="focus-grid">
        <PeriodUI items={earlier} label="Also listed earlier" />
        <PeriodUI items={introduced} label="First listed in this period" />
      </div>
    </section>
  );
}
