import { useMemo, useRef } from 'react';
import { OverviewUI, WorkSamplesUI } from './OverviewUI';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { EmptyUI } from '../CommonUI';
import { IconUI } from '../IconUI';
import { months } from '../CalendarModel';
import { analyzeResume } from './AnalysisModel';
import { HistoryUI } from './HistoryUI';
import { ScopeUI } from './ScopeUI';
import { ReadingUI } from '../ReadingUI';
import { insights } from './InsightsModel';
import { PortraitUI } from './PortraitUI';
import { PairUI, ReachUI, FocusUI } from './PatternsUI';
import { BackgroundUI, VoicesUI } from './BackgroundUI';
import { sections } from '../DocumentModel';

export default function InfographicUI() {
  const { resume, link, navigate, update, route } = useViewer();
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
      { threshold: 0.01 },
    );
    page.current?.querySelectorAll('[data-chapter]').forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [resume]);
  const analysis = useMemo(() => analyzeResume(resume), [resume]);
  const info = useMemo(() => insights(resume, analysis), [resume, analysis]);
  const { from, to, entries, series, categories, asOf, grouped, datedRoles } = analysis;
  const any =
    resume.records.length ||
    entries.length ||
    Object.keys(sections).some((k) => resume.data[k as keyof typeof sections]?.length);
  const at = months[asOf.getMonth()] + ' ' + asOf.getFullYear();
  const period = Number(route.params.year);
  const year = Number.isInteger(period) && period >= from && period <= to ? period : to;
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
  const choose = (index: number, section = 'skills') =>
    navigate(update({ group: index || null, section }), true);
  const selectLine = (i: number) => {
    const s = plotted[i];
    if (grouped)
      choose(
        categories.findIndex((c) => c.key === s.key),
        'growth',
      );
    else navigate(update({ line: i || null, section: 'growth' }), true);
  };
  return (
    <main className="wrap infographic" ref={page}>
      <ReadingUI>
        <PortraitUI analysis={analysis} info={info} />
        {!any && (
          <EmptyUI
            title="No career details to chart"
            note="Add work, skills, projects or background to the resume to explore the data."
          >
            <a className="primary" href={link('reader')}>
              Return to Resume
            </a>
          </EmptyUI>
        )}
        <PairUI key={resume.name} pairs={info.pairs} />
        <ReachUI info={info} />
        <FocusUI focus={info.focus} />
        <OverviewUI info={info} />
        <WorkSamplesUI />
        {series.length > 0 && (
          <HistoryUI
            year={year}
            seek={(n) => navigate(update({ year: n === to ? null : n, section: 'growth' }), true)}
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
        <BackgroundUI />
        <VoicesUI />
        {!!any && (
          <details className="method" data-chapter="method" data-label="Method">
            <summary>
              How it’s calculated <IconUI name="down" size={16} />
            </summary>
            {resume.work.length > 0 && (
              <p>
                <b>Work.</b> {datedRoles} of {resume.work.length} roles have usable dates through{' '}
                {at}. Gaps add no time and overlapping months count once. A year without a month
                starts in January. The title comparison uses distinct titles at the same named
                employer, without assuming a promotion.
              </p>
            )}
            {entries.length > 0 && (
              <p>
                <b>Skills.</b> Time comes from individual skill dates, or the job’s dates when a
                skill has none. Overlapping periods count once per skill or category. Project tags
                can provide examples but add no job time. Duration measures recorded time, without
                rating proficiency.
              </p>
            )}
            {!!info.pairs.length && (
              <p>
                <b>Combinations.</b> Each pair needs two different keywords in the same role. The
                chart shows up to six frequent combinations from the twelve categories that occur in
                the most roles. It counts roles, regardless of how many keywords they contain.
              </p>
            )}
            {info.focus && (
              <p>
                <b>Recent skills.</b> The comparison ends at the latest dated skill in the resume.
                First appearances refer to the dates in this file. Someone may have learned a skill
                earlier.
              </p>
            )}
            <a className="text-link" href={link('source')}>
              Inspect the JSON <IconUI name="next" size={16} />
            </a>
          </details>
        )}
      </ReadingUI>
    </main>
  );
}
