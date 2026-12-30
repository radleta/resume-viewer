import { useMemo, useState } from 'react';
import { useViewer } from '../ViewerHook';
import { IconUI } from '../IconUI';
import { type Entry, isDated } from '../ResumeModel';
import { duration } from './AnalysisModel';
import { workHighlights } from './HighlightsModel';
import type { Insights } from './InsightsModel';

function sentence(s: string) {
  const first = s.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/)[0];
  return first.length > 200 ? first.slice(0, 194).replace(/\s+\S*$/, '') + '…' : first;
}

function EmployerUI({ org }: { org: Insights['employers'][number] }) {
  const { detail, link } = useViewer();
  const last = org.roles.find((r) => r.open) || org.roles[org.roles.length - 1];
  const highlight = workHighlights(org.roles)[0];
  const lead = last.role?.proof || last.item.highlights?.find((s) => s.trim()) || last.summary;
  return (
    <div className="employer" aria-live="polite">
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
      {highlight ? (
        <a className="proof-line" href={detail(highlight.entry)}>
          {highlight.line}
        </a>
      ) : (
        lead && <p className="proof-line">{sentence(lead)}</p>
      )}
      <a className="text-link" href={link('timeline', { item: last.key, range: 'focus' })}>
        Focus in Visualizer <IconUI name="next" size={16} />
      </a>
    </div>
  );
}

export function OverviewUI({ info }: { info: Insights }) {
  const { resume, link, route, update, navigate, detail } = useViewer();
  const [byTime, setByTime] = useState(false);
  const { employers, multiple } = info;
  const single = !multiple.length;
  const showTime = single || byTime;
  const sorted = useMemo(
    () =>
      [...employers].sort(
        (a, b) =>
          (showTime ? b.months - a.months : b.titles - a.titles) ||
          b.end - a.end ||
          a.name.localeCompare(b.name, 'en'),
      ),
    [employers, showTime],
  );
  if (!resume.work.length) return null;
  const choice = employers[Number(route.params.org)] || multiple[0] || sorted[0];
  const select = (i: number) => navigate(update({ org: i, section: 'organizations' }), true);
  return (
    <section className="career-places" data-chapter="organizations" data-label="Roles &amp; titles">
      <div className="inf-head">
        <h2>{single ? 'Roles & organizations' : 'Different titles, same employer'}</h2>
        {resume.all.some((r) => r.job) && (
          <a href={link('timeline')} className="text-link">
            Open Visualizer <IconUI name="next" size={16} />
          </a>
        )}
      </div>
      {choice ? (
        <div className="org-columns">
          <div>
            {multiple.length > 0 && (
              <p>
                At {multiple.length} {multiple.length === 1 ? 'organization' : 'organizations'}, the
                resume lists more than one job title.
              </p>
            )}
            {!single && (
              <div className="segment">
                <button
                  type="button"
                  aria-pressed={!byTime}
                  className={!byTime ? 'chosen' : ''}
                  onClick={() => setByTime(false)}
                >
                  Titles
                </button>
                <button
                  type="button"
                  aria-pressed={byTime}
                  className={byTime ? 'chosen' : ''}
                  onClick={() => setByTime(true)}
                >
                  Time
                </button>
              </div>
            )}
            {sorted.slice(0, 5).map((org) => (
              <button
                className="org-choice"
                type="button"
                key={org.key}
                aria-pressed={choice === org}
                onClick={() => select(employers.indexOf(org))}
              >
                <span>{org.name}</span>
                <b>
                  {showTime
                    ? duration(org.months)
                    : org.titles + ' ' + (org.titles === 1 ? 'title' : 'titles')}
                </b>
                <IconUI name="caret" size={16} />
              </button>
            ))}
            {sorted.length > 5 && (
              <label>
                Choose any organization
                <select
                  value={employers.indexOf(choice)}
                  onChange={(e) => select(Number(e.target.value))}
                >
                  {employers.map((org, i) => (
                    <option key={org.key} value={i}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <EmployerUI key={choice.key} org={choice} />
        </div>
      ) : (
        <div className="role-path">
          {resume.work.slice(0, 4).map((r) => (
            <a key={r.key} href={detail(r)}>
              {r.name}
              <b>{r.position}</b>
              <IconUI name="caret" />
            </a>
          ))}
        </div>
      )}
      {employers.reduce((n, org) => n + org.roles.length, 0) < resume.work.length && (
        <a className="text-link" href={link('reader', { section: 'experience' })}>
          See all roles, including incomplete records <IconUI name="next" size={16} />
        </a>
      )}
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
  const { projects } = resume;
  if (!projects.length) return null;
  const dated = projects.filter(isDated).sort((a, b) => b.start - a.start);
  const years = new Set(dated.map((p) => Math.floor(p.start))).size;
  const samples = [...dated, ...projects.filter((p) => !isDated(p))].slice(0, 3);
  return (
    <section className="recent-output" data-chapter="projects" data-label="Projects">
      <div className="inf-head">
        <h2>{dated.length >= samples.length ? 'Recent projects' : 'Projects'}</h2>
        <a className="text-link" href={link('projects')}>
          All projects <IconUI name="next" size={16} />
        </a>
      </div>
      {years > 1 && (
        <p>
          {dated.length} projects have start dates across {years} different years.
          {projects.length > dated.length && (
            <>
              {' '}
              Another {projects.length - dated.length}{' '}
              {projects.length - dated.length === 1 ? 'has' : 'have'} no start date.
            </>
          )}
        </p>
      )}
      <div className="sample-grid">
        {samples.map((r) => (
          <RecentUI key={r.key} entry={r} />
        ))}
      </div>
    </section>
  );
}
