import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { scaleLinear } from 'd3';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { IconUI } from '../IconUI';
import { type Entry } from '../ResumeModel';
import { duration } from './AnalysisModel';
import { organizations } from './OrganizationModel';

function sentence(s: string) {
  const first = s.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/)[0];
  return first.length > 200 ? first.slice(0, 194).replace(/\s+\S*$/, '') + '…' : first;
}

type Company = ReturnType<typeof organizations>[number];
function EmployerUI({ org }: { org: Company }) {
  const { detail, link } = useViewer();
  const last = org.roles.find((r) => r.open) || org.roles[org.roles.length - 1];
  const lead = last.role?.proof || last.item.highlights?.find((s) => s.trim()) || last.summary;
  return (
    <div key={org.key} className="employer" aria-live="polite">
      <span className="kicker">
        {org.current ? 'Current organization' : 'Time at the organization'}
      </span>
      <h3>{org.name}</h3>
      <p className="tenure">
        {duration(org.months)}{' '}
        {org.roles.length > 1 ? 'across ' + org.roles.length + ' roles' : 'in this role'}
      </p>
      <div className="role-path">
        {org.roles.map((r) => (
          <a href={detail(r)} key={r.key}>
            <span>{r.date}</span>
            <b>{r.position || r.name}</b>
            <IconUI name="caret" size={16} />
          </a>
        ))}
      </div>
      {lead && <p className="proof-line">{sentence(lead)}</p>}
      <a className="source-action" href={link('timeline', { item: last.key, range: 'focus' })}>
        Focus in Visualizer <IconUI name="next" size={16} />
      </a>
    </div>
  );
}

export function OverviewUI() {
  const { resume, link, route, update, navigate } = useViewer();
  const all = useMemo(() => organizations(resume), [resume]);
  const [expanded, setExpanded] = useState(false);
  const [order, setOrder] = useState(false);
  const [run, setRun] = useState(0);
  const detail = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, number>>(new Map());
  const sort = () => {
    const nodes = rows.current?.querySelectorAll<HTMLElement>('.org-line') || [];
    before.current = new Map([...nodes].map((n) => [n.dataset.org!, n.offsetTop]));
    setOrder((v) => !v);
  };
  useViewerLayoutEffect(() => {
    if (!before.current.size || !rows.current) return;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const node of rows.current.querySelectorAll<HTMLElement>('.org-line')) {
        const diff = (before.current.get(node.dataset.org!) ?? node.offsetTop) - node.offsetTop;
        if (diff)
          node.animate?.(
            [{ transform: 'translateY(' + diff + 'px)' }, { transform: 'translateY(0)' }],
            { duration: 520, easing: 'cubic-bezier(.24,.78,.32,1)' },
          );
      }
    }
    before.current.clear();
  }, [order]);
  if (!all.length) return null;
  const chosen =
    all[Number.parseInt(route.params.org, 10)] ||
    [...all].reverse().find((o) => o.current) ||
    all[all.length - 1];
  const ordered = order ? [...all].sort((a, b) => b.months - a.months || a.start - b.start) : all;
  const showing = expanded || ordered.length <= 16 ? ordered : ordered.slice(0, 16);
  if (!showing.includes(chosen)) showing[showing.length - 1] = chosen;
  const start = Math.floor(all[0].start);
  const last = all.reduce((v, o) => Math.max(v, o.end), start);
  const end = Math.floor(last) + 1;
  const x = scaleLinear().domain([start, end]).range([0, 100]);
  const years = Array.from(
    new Set([
      start,
      ...x.ticks(6).filter((n) => Number.isInteger(n) && x(n) > 11 && x(n) < 85),
      Math.floor(last),
    ]),
  );
  const compact = years.filter(
    (_, i) => i === 0 || i === years.length - 1 || i === Math.floor(years.length / 2),
  );
  const pick = (o: Company) => {
    navigate(update({ org: all.indexOf(o) }), true);
    const info = detail.current;
    if (info && (info.closest('.rv')?.clientWidth || 0) < 960) {
      requestAnimationFrame(() => {
        info.scrollIntoView({ block: 'nearest' });
        info.focus({ preventScroll: true });
      });
    }
  };
  const ticks = (axis: number[]) =>
    axis.map((y) => (
      <span key={y} style={{ left: x(y) + '%' }}>
        {y}
      </span>
    ));
  return (
    <section className="career-map">
      <div className="inf-head">
        <h2>Career map</h2>
        <div>
          <button
            type="button"
            className="replay-map"
            aria-label="Replay career map"
            title="Replay career map"
            onClick={() => setRun((n) => n + 1)}
          >
            <IconUI name="replay" size={19} />
          </button>
          <a className="watch-roles" href={link('timeline')}>
            <IconUI name="play" size={16} /> Watch timeline
          </a>
        </div>
      </div>
      <div className="map-grid">
        <div>
          <div className="map-ruler">
            <button
              type="button"
              onClick={sort}
              aria-label={
                order ? 'By tenure, change to first role' : 'By first role, change to tenure'
              }
            >
              {order ? 'By tenure' : 'By first role'}
              <svg
                aria-hidden="true"
                width="15"
                height="16"
                viewBox="0 0 16 16"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.4"
              >
                <path d="M4.5 14V2m-3 3 3-3 3 3m4-3v12m-3-3 3 3 3-3" />
              </svg>
            </button>
            <div className="wide-years">{ticks(years)}</div>
            <div className="small-years">{ticks(compact)}</div>
          </div>
          <div className="map-lines" ref={rows} key={run}>
            <div className="map-sweep" aria-hidden="true">
              <span />
            </div>
            {showing.map((org) => (
              <button
                key={org.key}
                type="button"
                className="org-line"
                data-org={all.indexOf(org)}
                aria-pressed={org === chosen}
                onClick={() => pick(org)}
                aria-label={
                  org.name +
                  ', ' +
                  duration(org.months) +
                  ', ' +
                  org.roles.length +
                  (org.roles.length === 1 ? ' role' : ' roles')
                }
              >
                <span className="org-name">{org.name}</span>
                <span
                  className="org-scale"
                  aria-hidden="true"
                  style={{ height: org.lanes * 10 + 6 }}
                >
                  {years.map((y) => (
                    <i
                      className={'guide-line' + (compact.includes(y) ? ' major' : '')}
                      key={y}
                      style={{ left: x(y) + '%' }}
                    />
                  ))}
                  {org.bars.map(({ entry, lane, end }) => {
                    const width = Math.max(0.2, x(end) - x(entry.start));
                    return (
                      <i
                        key={entry.key}
                        className={'org-bar' + (entry.open ? ' current' : '')}
                        style={
                          {
                            '--delay': x(entry.start) * 34 + 'ms',
                            '--draw': Math.max(90, width * 34) + 'ms',
                            top: lane * 10 + 3,
                            left: Math.min(99.5, x(entry.start)) + '%',
                            width: width + '%',
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                </span>
              </button>
            ))}
          </div>
          {all.length > 16 && (
            <button type="button" className="all-companies" onClick={() => setExpanded((v) => !v)}>
              {expanded ? 'Show fewer' : 'Show all ' + all.length + ' organizations'}
            </button>
          )}
        </div>
        <div className="org-inspect" ref={detail} tabIndex={-1}>
          <EmployerUI org={chosen} />
          <button
            className="back-org"
            type="button"
            onClick={() =>
              rows.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
            }
          >
            Back to map
          </button>
        </div>
      </div>
    </section>
  );
}

function RecentUI({ entry }: { entry: Entry }) {
  const { detail } = useViewer();
  const summary = entry.project?.one || entry.summary || entry.item.highlights?.[0];
  return (
    <a className="recent-item" href={detail(entry)}>
      <span>
        {entry.date}
        <IconUI name="next" size={17} />
      </span>
      <h3>{entry.short}</h3>
      {summary && <p>{sentence(summary)}</p>}
    </a>
  );
}

export function WorkSamplesUI() {
  const { resume, link } = useViewer();
  const projects = resume.all
    .filter((r) => !r.job)
    .reverse()
    .slice(0, 3);
  if (!resume.projects.length) return null;
  return (
    <section className="recent-output">
      <div className="inf-head">
        <h2>{projects.length ? 'Recent projects' : 'Projects'}</h2>
        <a className="text-link" href={link('projects')}>
          All projects <IconUI name="next" size={16} />
        </a>
      </div>
      <div className="sample-grid">
        {(projects.length ? projects : resume.projects.slice(0, 3)).map((r) => (
          <RecentUI key={r.key} entry={r} />
        ))}
      </div>
    </section>
  );
}
