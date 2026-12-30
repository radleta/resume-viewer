import { useMemo, useState, useRef, type ReactNode } from 'react';
import { OverviewUI, WorkSamplesUI } from './OverviewUI';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { EmptyUI } from '../CommonUI';
import { IconUI } from '../IconUI';
import { months } from '../CalendarModel';
import { analyzeResume, duration } from './AnalysisModel';
import { HistoryUI } from './HistoryUI';
import { ScopeUI } from './ScopeUI';
import { HighlightsUI } from './HighlightsUI';

export default function InfographicUI() {
  const { resume, link, detail, navigate, update, route } = useViewer();
  const page = useRef<HTMLElement>(null);
  useViewerLayoutEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (items) => {
        for (const item of items)
          if (item.isIntersecting) {
            item.target.classList.add('in-view');
            observer.unobserve(item.target);
          }
      },
      { threshold: 0.12 },
    );
    page.current
      ?.querySelectorAll('.skill-history,.scope,.recent-output,.work-highlights')
      .forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [resume]);
  const analysis = useMemo(() => analyzeResume(resume), [resume]);
  const {
    stats,
    first,
    last,
    from,
    to,
    current,
    entries,
    series,
    categories,
    asOf,
    datedRoles,
    grouped,
  } = analysis;
  const [guide, setGuide] = useState(false);
  const period = Number(route.params.year);
  const year = Number.isInteger(period) && period >= from && period <= to ? period : to;
  const { work, name, data } = resume;
  const group = Math.max(
    0,
    Math.min(Number.parseInt(route.params.group, 10) || 0, categories.length - 1),
  );
  const line = Math.max(
    0,
    Math.min(Number.parseInt(route.params.line, 10) || 0, series.length - 1),
  );
  const active = grouped
    ? Math.max(
        0,
        series.findIndex((s) => s.key === categories[group]?.key),
      )
    : line;
  const plotted = useMemo(
    () =>
      series.length <= 8
        ? series
        : active > 7
          ? [...series.slice(0, 7), series[active]]
          : series.slice(0, 8),
    [series, active],
  );
  const choose = (index: number) => navigate(update({ group: index || null }), true);
  const selectLine = (i: number) => {
    const s = plotted[i];
    if (grouped) choose(categories.findIndex((c) => c.key === s.key));
    else navigate(update({ line: i || null }), true);
  };
  const longest = stats.longestTenure;
  const longRole = work.find(
    (r) =>
      r.name === longest.company &&
      r.start != null &&
      r.stop != null &&
      Math.floor(Math.min(resume.now, r.stop) * 12 + 1e-6) - Math.floor(r.start * 12 + 1e-6) ===
        longest.months,
  );
  const highlights: [ReactNode, string][] = [];
  if (datedRoles) highlights.push([duration(stats.careerDuration), 'Work experience']);
  if (work.length) highlights.push([work.length, work.length === 1 ? 'Role' : 'Roles']);
  if (stats.uniqueCompanies)
    highlights.push([
      stats.uniqueCompanies,
      stats.uniqueCompanies === 1 ? 'Organization' : 'Organizations',
    ]);
  if (entries.length)
    highlights.push([
      <a href={link('connections')}>{entries.length}</a>,
      entries.length === 1 ? 'Skill' : 'Skills',
    ]);
  if (stats.totalProjects)
    highlights.push([
      <a href={link('projects')}>{stats.totalProjects}</a>,
      stats.totalProjects === 1 ? 'Project' : 'Projects',
    ]);
  if (stats.totalCertifications)
    highlights.push([
      stats.totalCertifications,
      stats.totalCertifications === 1 ? 'Certificate' : 'Certificates',
    ]);
  if (stats.totalPublications) highlights.push([stats.totalPublications, 'Publications']);
  if (stats.languages) highlights.push([stats.languages, 'Languages']);
  if (data.education?.length && highlights.length < 6)
    highlights.push([data.education.length, 'Education']);
  const at = months[asOf.getMonth()] + ' ' + asOf.getFullYear();
  const firstYear = Number.isFinite(first) ? first : null;
  return (
    <main className="wrap infographic" ref={page}>
      <header className="inf-top">
        <div>
          <span className="kicker">
            {name}
            {firstYear && (
              <>
                {' '}
                &nbsp; / &nbsp; {firstYear} – {current.length ? 'Present' : last}
              </>
            )}
          </span>
          <h1>Career at a glance</h1>
        </div>
        {!!highlights.length && (
          <button
            type="button"
            className="text-link"
            onClick={() => setGuide(!guide)}
            aria-expanded={guide}
          >
            How it’s calculated <IconUI name={guide ? 'up' : 'down'} size={16} />
          </button>
        )}
      </header>
      {guide && (
        <aside className="method">
          <p>
            <b>Work.</b> Elapsed calendar months across dated roles, through {at}. Gaps are excluded
            and concurrent jobs count once. A year without a month starts in January. The longest
            role is a single position. A change means a different title at the same organization.
          </p>
          <p>
            <b>Map.</b> Each bar represents a dated role. The width reflects elapsed time. Select an
            organization to see its titles and the time spent there, excluding gaps. A dot marks an
            open role.
          </p>
          <p>
            <b>Work in numbers.</b> These are original highlights that include a quantity, such as a
            percentage or a figure with a plus sign. One per organization, ordered by the most
            recent role with a matching highlight.
          </p>
          <p>
            <b>Skills.</b> Individual skill dates take precedence. Otherwise a skill inherits the
            role’s dates. Categories use the keywords in the resume and merge overlapping periods.
            Project keywords count as matches only. These totals measure time and imply no
            proficiency rating.
          </p>
          <a className="text-link" href={link('source')}>
            Inspect the JSON <IconUI name="next" size={16} />
          </a>
        </aside>
      )}
      {highlights.length ? (
        <dl className="inf-totals">
          {highlights.map(([v, key]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <EmptyUI
          title="No career details to chart"
          note="Add work, skills, projects or background to the resume to explore the data."
        >
          <a className="primary" href={link('reader')}>
            Return to Resume
          </a>
        </EmptyUI>
      )}
      <OverviewUI />
      <HighlightsUI />
      {series.length > 0 && (
        <HistoryUI
          year={year}
          seek={(n) => navigate(update({ year: n === to ? null : n }), true)}
          analysis={analysis}
          series={plotted}
          selected={Math.min(7, active)}
          choose={selectLine}
        />
      )}
      {series.length > 8 && (
        <p className="inf-note">
          Eight categories shown. Choose a category below to bring it into the chart.
        </p>
      )}
      {entries.length > 0 && <ScopeUI analysis={analysis} group={group} select={choose} />}
      <WorkSamplesUI />
      {work.length > 0 && (
        <section className="milestones">
          <div className="inf-head">
            <h2>Career details</h2>
            <a className="text-link" href={link('timeline')}>
              Open Visualizer <IconUI name="next" size={16} />
            </a>
          </div>
          <div className="career-facts">
            {current.map((r) => (
              <a key={r.key} href={detail(r)}>
                <span className="kicker">
                  {longRole === r ? 'Current · Longest role' : 'Current role'}
                </span>
                <strong>{r.name}</strong>
                <span>{r.position}</span>
                <span>
                  {r.date}
                  {longRole === r && ' · ' + duration(longest.months)}
                </span>
              </a>
            ))}
            {longRole && !current.includes(longRole) && (
              <a href={detail(longRole)}>
                <span className="kicker">Longest role</span>
                <strong>{longRole.name}</strong>
                <span>{longRole.position}</span>
                <span>
                  {longRole.date} · {duration(longest.months)}
                </span>
              </a>
            )}
            {stats.careerProgressions > 0 && (
              <div>
                <span className="kicker">Within organizations</span>
                <strong>
                  {stats.careerProgressions} title{' '}
                  {stats.careerProgressions === 1 ? 'change' : 'changes'}
                </strong>
                <span>Different job titles held at the same organization.</span>
              </div>
            )}
            <div>
              <span className="kicker">Source</span>
              <strong>
                {datedRoles} of {work.length} {work.length === 1 ? 'role' : 'roles'} dated
              </strong>
              <span>Calculated through {at}.</span>
              <a
                className="text-link"
                href={link('source', {
                  part: resume.local ? Object.keys(resume.source.raw).indexOf('work') + 1 : 'work',
                })}
              >
                See work records <IconUI name="next" size={16} />
              </a>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
