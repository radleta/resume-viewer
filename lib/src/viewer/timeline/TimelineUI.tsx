import { useEffect, useRef, useState } from 'react';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { type Dated, type Entry, normalize } from '../ResumeModel';
import { IconUI } from '../IconUI';
import { ToolUI, EmptyUI, IdentityUI } from '../CommonUI';
import { BadgeUI, TagsUI } from '../EntryUI';
import { dateRange, timelineState, visible } from './TimelineModel';
import { useLanding } from '../visualizer/LandingHook';
import MovieUI from '../visualizer/MovieUI';
import { LandscapeUI } from './LandscapeUI';
import { ProjectSpanUI, ProjectInspectUI } from './ProjectInspectUI';

export default function TimelineUI() {
  const { resume, route, link, update, detail, navigate, opening } = useViewer();
  const { items, rows, entry: r, range, span, shown, trace } = timelineState(resume, route.params);
  const [projectGroup, setProjectGroup] = useState<Dated[]>();
  const [query, setQuery] = useState('');
  const [cinema, setCinema] = useState<'play' | 'explore' | null>(() =>
    items.length &&
    !opening.played &&
    Object.keys(route.params).every((key) => key === 'range' && route.params.range === 'years') &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'play'
      : null,
  );
  const results = rows.filter((row) =>
    normalize([row.name, row.short, row.position, row.date].join(' ')).includes(normalize(query)),
  );
  const { chart, arrival } = useLanding(!!cinema);
  const [played, setPlayed] = useState(opening.played);
  useViewerLayoutEffect(() => {
    if (cinema === 'play') opening.mark();
  }, [cinema, opening]);
  const card = useRef<HTMLElement>(null);
  const pick = (row: Entry) =>
    update({
      item: row.key,
      range:
        row.start === null || ((range === 'recent' || range === 'years') && !visible(row, span))
          ? 'all'
          : range,
      detail: null,
    });
  function step(direction: number) {
    if (!items.length) return;
    const start = items.findIndex((item) => item === r);
    const pos =
      start === -1
        ? direction > 0
          ? 0
          : items.length - 1
        : (start + direction + items.length) % items.length;
    setQuery('');
    navigate(pick(items[pos]));
  }
  useViewerLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const page = element.closest<HTMLElement>('.rv-page')!;
    // Keep the selection in view while browsing a long list. An unusually
    // long description must remain fully reachable on a short screen.
    const fit = () => {
      const height = page.hasAttribute('data-bounded') ? page.clientHeight : window.innerHeight;
      const head = page.querySelector<HTMLElement>('.header')?.offsetHeight || 0;
      element.toggleAttribute('data-fits', element.offsetHeight + head + 54 <= height);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    observer.observe(page);
    window.addEventListener('resize', fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [resume]);
  useEffect(() => {
    const root = chart.current?.closest('.rv');
    if (!root || !items.length || route.params.detail || cinema) return;
    function arrows(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        document.querySelector('dialog[open]')
      )
        return;
      const target = e.target as Element;
      if (
        target.closest('input,textarea,select,[contenteditable]') ||
        (target !== document.body && !root?.contains(target))
      )
        return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    }
    window.addEventListener('keydown', arrows);
    return () => window.removeEventListener('keydown', arrows);
  });
  if (!rows.length)
    return (
      <main className="wrap interior">
        <IdentityUI />
        <div className="page-head">
          <h1>Visualizer</h1>
        </div>
        <EmptyUI
          title="No roles or projects"
          note="This profile has no experience or projects to plot."
        >
          <a className="primary" href={link('reader')}>
            Read the resume
          </a>
        </EmptyUI>
      </main>
    );
  const [from, to] = dateRange(items);
  const closeDates = span[1] - span[0] < 0.5 && items.every((e) => !e.job && e.day);
  const controls = [
    ['all', closeDates ? 'All dates' : 'All years'],
    ['recent', '10 years'],
    ['years', 'Recent years'],
    ['focus', 'Focus'],
  ].filter(
    ([key]) =>
      key === 'all' ||
      (key === 'recent' ? to - from > 10 : key === 'years' ? to - from > 3 : r.start != null),
  );
  const years = Array.from(new Set([Math.floor(span[0]), Math.floor(span[1] - 0.00001)])).join(
    ' – ',
  );
  const sub = r.job ? r.position : r.project?.title || r.item.client || 'Project';
  const body = r.project?.one || r.role?.one || r.summary;
  const examples = (r.item.highlights || [])
    .filter((line) => line.trim() && line !== body)
    .slice(0, 2);
  const projects = shown.filter((i) => !i.job);
  function reveal() {
    const current = card.current;
    if (!current) return;
    if ((chart.current?.clientWidth || 0) <= 900 || !current.hasAttribute('data-fits')) {
      current.scrollIntoView({ block: 'start' });
      current.focus({ preventScroll: true });
    }
  }
  function toChart() {
    chart.current?.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
    chart.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }
  function group(ok: boolean, title: string) {
    const list = results.filter((e) => e.job === ok);
    return (
      list.length > 0 && (
        <>
          <h3>
            {title} <span>{list.length}</span>
          </h3>
          {list.map((e) => (
            <a
              key={e.key}
              data-event={e.key}
              className={'event' + (r === e ? ' chosen' : '')}
              href={pick(e)}
              aria-current={r === e}
              onClick={(event) => {
                if (!event.metaKey && !event.ctrlKey) requestAnimationFrame(reveal);
              }}
            >
              <span className={'dot ' + e.kind} />
              <span>
                <b>{e.short}</b>
                {e.position && <span>{e.position}</span>}
              </span>
              <span className="event-date">{e.date}</span>
            </a>
          ))}
        </>
      )
    );
  }
  return (
    <main className="line-view">
      {projectGroup && (
        <ProjectInspectUI
          entries={projectGroup}
          close={() => setProjectGroup(undefined)}
          choose={(item) => {
            setProjectGroup(undefined);
            setQuery('');
            navigate(pick(item));
            requestAnimationFrame(reveal);
          }}
        />
      )}
      {cinema && !!items.length && (
        <MovieUI
          entries={items}
          recent={range === 'years'}
          selected={items.find((item) => item === r)}
          play={cinema === 'play'}
          close={(item, show, origin, rate = 1) => {
            if (origin) arrival.current = { origin, rate };
            if (cinema === 'play') setPlayed(true);
            setCinema(null);
            if (item) {
              setQuery('');
              if (show) navigate(update({ item: item.key, detail: item.key, range: 'all' }));
              else navigate(pick(item), true);
            }
          }}
        />
      )}
      <section className="night" ref={chart}>
        <div className="landing-sky" aria-hidden="true" />
        <div className="wrap">
          <div className="chart-heading">
            <div>
              <span className="kicker">
                {resume.name}
                {!!items.length && <> &nbsp; / &nbsp; {years}</>}
              </span>
              <h1 tabIndex={-1}>Visualizer</h1>
              {trace && (
                <div className="trace-heading">
                  <a href={link('connections', { topic: trace.key, kind: route.params.kind })}>
                    <IconUI name="left" />
                    {trace.name}
                    {route.params.kind === 'role'
                      ? ' · Roles'
                      : route.params.kind === 'project'
                        ? ' · Projects'
                        : ''}
                  </a>
                  <a href={link('timeline', { item: r.key })} onClick={() => setQuery('')}>
                    Clear filter <IconUI name="cross" size={14} />
                  </a>
                </div>
              )}
            </div>
            {!!items.length && (
              <div className="timeline-controls">
                <div className="film-launch">
                  <button
                    type="button"
                    aria-label={played ? 'Replay timeline' : 'Play timeline'}
                    onClick={() => {
                      if (range !== 'all' && range !== 'years')
                        navigate(update({ range: 'all' }), true);
                      setCinema('play');
                    }}
                  >
                    <IconUI name={played ? 'replay' : 'play'} size={16} />{' '}
                    {played ? 'Replay' : 'Play timeline'}
                  </button>
                  <ToolUI
                    icon="expand"
                    label="Explore full screen"
                    onClick={() => setCinema('explore')}
                  />
                </div>
                <div className="segment">
                  {controls.map(([key, label]) => (
                    <a
                      key={key}
                      href={update({ range: key, item: r.key })}
                      title={key === 'years' ? 'Last three calendar years' : undefined}
                      className={range === key ? 'chosen' : ''}
                      aria-current={range === key}
                      onClick={() => setQuery('')}
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
          {items.length ? (
            <>
              <div className="chart">
                <LandscapeUI
                  records={items}
                  selected={r.start === null ? undefined : items.find((e) => e === r)}
                  span={span}
                  variant="full"
                  onProjects={(keys) => setProjectGroup(items.filter((r) => keys.includes(r.key)))}
                  onPick={(key) => {
                    const entry = resume.byKey.get(key);
                    if (entry) {
                      setQuery('');
                      navigate(pick(entry));
                      if (!entry.job) requestAnimationFrame(reveal);
                    }
                  }}
                />
              </div>
              <div className="legend">
                <div>
                  {items.some((e) => e.job) && (
                    <span className="legend-item">
                      <i /> Roles
                    </span>
                  )}
                  {projects.length > 0 && (
                    <span className="legend-item project">
                      <i /> Projects
                    </span>
                  )}
                  <small>
                    {shown.length} dated {shown.length === 1 ? 'entry' : 'entries'} in view
                  </small>
                </div>
                {projects.length > 1 && (
                  <button
                    className="show-projects"
                    aria-haspopup="dialog"
                    type="button"
                    onClick={() => setProjectGroup(projects)}
                  >
                    Explore {projects.length} projects
                  </button>
                )}
                <span>
                  {projects.length ? 'Diamonds mark projects. ' : ''}
                  {shown.some((e) => e.start < span[0] || e.stop > span[1])
                    ? 'Arrows show work continuing beyond this view.'
                    : shown.some((e) => e.open)
                      ? 'Arrows show ongoing work.'
                      : 'Select an entry or use the arrow keys.'}
                </span>
              </div>
            </>
          ) : (
            <p>
              The entries below have no usable start dates. You can still search them and open their
              details.
            </p>
          )}
        </div>
      </section>
      <div className="wrap below-chart">
        <article ref={card} className="spotlight" aria-live="polite" tabIndex={-1}>
          <div className="spot-top">
            <div>
              <BadgeUI entry={r} />
              <span className="when">{r.date}</span>
            </div>
            {!!items.length && (
              <div className="step">
                <ToolUI
                  disabled={items.length === 1 && items[0] === r}
                  icon="back"
                  label="Previous dated entry"
                  onClick={() => step(-1)}
                />
                <ToolUI
                  disabled={items.length === 1 && items[0] === r}
                  icon="caret"
                  label="Next dated entry"
                  onClick={() => step(1)}
                />
              </div>
            )}
          </div>
          <h2>{r.short}</h2>
          {sub && <p className="role">{sub}</p>}
          <ProjectSpanUI entry={r} />
          {body && <p className="copy">{body}</p>}
          {examples.length > 0 && (
            <ul className="entry-examples">
              {examples.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
          {r.tags.length > 0 && (
            <div className="tags">
              <TagsUI entry={r} limit={4} />
            </div>
          )}
          <div className="link-row">
            <a className="primary" href={detail(r)}>
              {r.job ? 'Role details' : 'Project details'} <IconUI name="next" />
            </a>
            {r.start !== null && (
              <a
                href={update({ range: range === 'focus' ? 'all' : 'focus', item: r.key })}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey) requestAnimationFrame(toChart);
                }}
                className="text-link"
              >
                {range === 'focus'
                  ? closeDates
                    ? 'Show all dates'
                    : 'Show all years'
                  : 'Focus on this entry'}
              </a>
            )}
          </div>
          {!!items.length && (
            <button type="button" className="text-link to-chart" onClick={toChart}>
              Back to chart <IconUI name="up" size={15} />
            </button>
          )}
        </article>
        <aside className="events">
          <div className="event-header">
            <h2>
              {trace ? rows.length + ' matching' : 'Browse all ' + rows.length}{' '}
              {rows.length === 1 ? 'entry' : 'entries'}
            </h2>
            <label className="finder">
              <IconUI name="search" size={17} />
              <input
                type="search"
                aria-label="Find a role or project"
                placeholder="Find a role or project"
                value={query}
                autoComplete="off"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && results.length) {
                    navigate(pick(results[0]));
                    requestAnimationFrame(reveal);
                  }
                }}
              />
            </label>
          </div>
          <div className="event-list">
            {group(true, 'Experience')}
            {group(false, 'Projects')}
            {!results.length && (
              <p className="no-events" role="status">
                No matching entries.
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
