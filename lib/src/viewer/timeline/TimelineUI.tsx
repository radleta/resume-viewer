import { useEffect, useRef, useState } from 'react';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { type Entry, normalize } from '../ResumeModel';
import { IconUI } from '../IconUI';
import { ToolUI, EmptyUI, IdentityUI } from '../CommonUI';
import { BadgeUI, TagsUI } from '../EntryUI';
import { dateRange, timelineState, visible } from './TimelineModel';
import MovieUI from '../visualizer/MovieUI';
import { LandscapeUI } from './LandscapeUI';

export default function TimelineUI() {
  const { resume, route, link, update, detail, navigate } = useViewer();
  const { items, rows, entry: r, range, span, shown, trace } = timelineState(resume, route.params);
  const [query, setQuery] = useState('');
  const [cinema, setCinema] = useState<'play' | 'explore' | null>(() =>
    items.length &&
    Object.keys(route.params).length === 0 &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'play'
      : null,
  );
  const results = rows.filter((row) =>
    normalize([row.name, row.short, row.position, row.date].join(' ')).includes(normalize(query)),
  );
  const panel = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);
  const pick = (row: Entry) =>
    update({
      item: row.key,
      range: row.start === null || (range === 'recent' && !visible(row, span)) ? 'all' : range,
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
    const box = panel.current;
    const choice = box?.querySelector<HTMLElement>('.chosen');
    if (!box || !choice) return;
    const top = choice.offsetTop;
    if (top < box.scrollTop || top + choice.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = Math.max(0, top - 35);
  }, [r, query]);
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
  const when = (row: Entry) =>
    closeDates && row.day && row.start !== null ? row.day + ', ' + Math.floor(row.start) : row.date;
  const controls = [
    ['all', closeDates ? 'All dates' : 'All years'],
    ['recent', 'Last 10 years'],
    ['focus', 'Focus'],
  ].filter(([key]) => key === 'all' || (key === 'recent' ? to - from > 10 : r.start != null));
  const years = Array.from(new Set([Math.floor(span[0]), Math.floor(span[1] - 0.00001)])).join(
    ' – ',
  );
  const sub = r.job ? r.position : r.project?.title || r.item.client || 'Project';
  const body = r.project?.one || r.role?.one || r.summary;
  const projects = items.some((i) => !i.job);
  function reveal() {
    if ((chart.current?.clientWidth || 0) < 900) {
      chart.current?.scrollIntoView({ block: 'start' });
      card.current?.focus({ preventScroll: true });
    }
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
              <span className="event-date">{when(e)}</span>
            </a>
          ))}
        </>
      )
    );
  }
  return (
    <main className="line-view">
      {cinema && !!items.length && (
        <MovieUI
          entries={items}
          selected={items.find((item) => item === r)}
          play={cinema === 'play'}
          close={(item, show) => {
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
        <div className="wrap">
          <div className="chart-heading">
            <div>
              <span className="kicker">
                {resume.name}
                {!!items.length && <> &nbsp; / &nbsp; {years}</>}
              </span>
              <h1>Visualizer</h1>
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
                  <button type="button" onClick={() => setCinema('play')}>
                    <IconUI name="play" size={16} /> Play timeline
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
                  onPick={(key) => {
                    const entry = resume.byKey.get(key);
                    if (entry) {
                      setQuery('');
                      navigate(pick(entry));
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
                  {projects && (
                    <span className="legend-item project">
                      <i /> Projects
                    </span>
                  )}
                  <small>
                    {shown.length} dated {shown.length === 1 ? 'entry' : 'entries'} in view
                  </small>
                </div>
                <span>
                  {projects ? 'Diamonds mark project starts. ' : ''}
                  {shown.some((e) => e.job && (e.start < span[0] || e.stop > span[1]))
                    ? 'Arrows show roles continuing beyond this view.'
                    : 'Select an entry or use the arrows.'}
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
              <span className="when">{when(r)}</span>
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
          {body && <p className="copy">{body}</p>}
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
          <div className="event-list" ref={panel}>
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
