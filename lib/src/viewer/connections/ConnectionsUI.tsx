import { useMemo, useRef, useState } from 'react';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { type Topic, normalize } from '../ResumeModel';
import { IconUI } from '../IconUI';
import { IdentityUI, SkipUI, EmptyUI } from '../CommonUI';
import { BadgeUI } from '../EntryUI';
import { analyzeResume, duration, orderTopics } from '../infographic/AnalysisModel';
import { matching, round } from '../timeline/TimelineModel';

const wireColors = [
  'var(--accent)',
  'var(--comparison)',
  'var(--mark)',
  'var(--line-art)',
  'var(--deep)',
];

function WiresUI({ topic }: { topic: Topic }) {
  const holder = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{
    width: number;
    height: number;
    start: number;
    anchors: number[];
  }>();
  useViewerLayoutEffect(() => {
    const parent = holder.current!.parentElement!;
    const list = parent.querySelector<HTMLElement>('.skills-list')!;
    const current = list.querySelector<HTMLElement>('.on');
    if (current) {
      if (list.scrollWidth > list.clientWidth) {
        const item = current.getBoundingClientRect();
        const box = list.getBoundingClientRect();
        if (item.left < box.left || item.right > box.right)
          list.scrollLeft += item.left - box.left - 10;
      } else if (
        current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight ||
        current.offsetTop < list.scrollTop
      )
        list.scrollTop = Math.max(0, current.offsetTop - 48);
    }
    let frame = 0;
    function measure() {
      const track = holder.current?.getBoundingClientRect();
      if (!track?.width) return;
      const box = list.getBoundingClientRect();
      const active = list.querySelector('.on')?.getBoundingClientRect();
      const cy =
        active && active.top >= box.top - 5 && active.bottom <= box.bottom + 5
          ? active.top + active.height / 2
          : box.top - 28;
      const anchors = Array.from(parent.querySelectorAll('.result'), (node) => {
        const rect = node.getBoundingClientRect();
        return round(rect.top + rect.height / 2 - track.top);
      });
      setLayout({
        width: Math.round(track.width),
        height: Math.round(track.height),
        start: round(cy - track.top),
        anchors,
      });
    }
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(holder.current!);
    observer.observe(list);
    observer.observe(parent.querySelector('.facts')!);
    list.addEventListener('scroll', schedule, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      list.removeEventListener('scroll', schedule);
    };
  }, [topic]);
  return (
    <div className="wires" ref={holder} aria-hidden="true">
      {layout && layout.anchors.length > 0 && (
        <svg
          className="draw"
          width="100%"
          height="100%"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          fill="none"
        >
          {layout.anchors.map((d, k) => {
            const color = wireColors[k % wireColors.length];
            const { start, width } = layout;
            return (
              <g key={k}>
                {Array.from({ length: 9 }, (_, j) => {
                  const i = j - 4;
                  return (
                    <path
                      key={j}
                      pathLength="1"
                      stroke={color}
                      opacity={i === 0 ? 0.85 : 0.15}
                      strokeWidth={i === 0 ? 1.8 : 0.94}
                      d={`M6 ${start}C${round(width * (0.43 + i * 0.025))} ${start} ${round(width * (0.44 - i * 0.03))} ${d} ${width - 6} ${d}`}
                    />
                  );
                })}
                <circle cx={width - 6} cy={d} r="4" fill={color} />
              </g>
            );
          })}
          <circle cx="6" cy={layout.start} r="5" fill="var(--accent)" />
        </svg>
      )}
    </div>
  );
}

export default function ConnectionsUI() {
  const { resume, route, link, detail, navigate } = useViewer();
  const { topics } = resume;
  const [search, setSearch] = useState('');
  const results = useRef<HTMLElement>(null);
  const query = normalize(search);
  const { skillsByTime } = useMemo(() => analyzeResume(resume), [resume]);
  const most = route.params.order === 'matches';
  const ordered = useMemo(() => orderTopics(topics, most), [topics, most]);
  const picks = ordered.filter((t) => normalize(t.name).includes(query));
  const exact = picks.find((t) => normalize(t.name) === query);
  const selected =
    topics.find((t) => t.key === route.params.topic) ||
    (!resume.local && route.params.tag ? resume.skills.get(normalize(route.params.tag)) : null) ||
    ordered[0];
  if (!selected)
    return (
      <main className="wrap interior">
        <IdentityUI />
        <div className="page-head">
          <h1>Skills</h1>
        </div>
        <EmptyUI
          title="No skills listed"
          note="The viewer only connects skills supplied in the resume."
        >
          <a className="primary" href={link('reader')}>
            Return to Resume
          </a>
        </EmptyUI>
      </main>
    );
  const list = selected.matches;
  const kind = list.some((r) => r.kind === route.params.kind) ? route.params.kind : 'all';
  const filtered = [...matching(selected, kind)].sort(
    (a, b) =>
      (b.stop ?? -1) - (a.stop ?? -1) ||
      (b.start ?? -1) - (a.start ?? -1) ||
      a.short.localeCompare(b.short, 'en'),
  );
  const usage = skillsByTime.get(selected);
  const order = most ? 'matches' : null;
  const count = list.filter((r) => r.job).length;
  const tabs = [
    ['all', 'All', list.length],
    ['role', 'Roles', count],
    ['project', 'Projects', list.length - count],
  ] as const;
  const focus = filtered.find((r) => r.start !== null);
  const topicLink = (t: Topic) => link('connections', { topic: t.key, order });
  const part = resume.local ? Object.keys(resume.source.raw).indexOf('skills') + 1 : 'skills';
  const select = () => {
    setSearch('');
    requestAnimationFrame(() => {
      const block = results.current;
      if (block && (block.closest('.rv')?.clientWidth || 0) < 760) {
        block.parentElement?.scrollIntoView({ block: 'start' });
        block.focus({ preventScroll: true });
      }
    });
  };
  return (
    <main className="connections">
      <div className="wrap">
        <div className="map-head">
          <div>
            <span className="kicker">
              {resume.name} &nbsp; / &nbsp; {resume.companies}{' '}
              {resume.companies === 1 ? 'organization' : 'organizations'}
            </span>
            <h1>Skills</h1>
          </div>
          <p>Choose a skill to see where it was used.</p>
        </div>
        <div className="map">
          <section className="topic-pane">
            <h2>
              Browse{' '}
              <span className="rv-topic-count">
                {picks.length} of {topics.length}
              </span>
            </h2>
            <label className="topic-order">
              Sort by
              <select
                aria-label="Sort skills"
                value={most ? 'matches' : 'name'}
                onChange={(e) => {
                  const value = e.target.value === 'matches' ? 'matches' : null;
                  navigate(link('connections', { order: value }));
                }}
              >
                <option value="name">Name · A–Z</option>
                <option value="matches">Most matches</option>
              </select>
            </label>
            <label className="finder">
              <IconUI name="search" />
              <input
                type="search"
                aria-label="Find a topic or skill"
                placeholder="Find a topic or skill"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && picks[0]) {
                    navigate(topicLink(exact || picks[0]));
                    select();
                    results.current?.focus({ preventScroll: true });
                  }
                }}
              />
            </label>
            <SkipUI selector=".facts">Skip to matches</SkipUI>
            <nav className="skills-list" aria-label="Skills and topics">
              {picks.length ? (
                picks.map((t) => (
                  <a
                    href={topicLink(t)}
                    key={t.key}
                    data-topic={t.key}
                    onClick={select}
                    className={selected === t ? 'on' : ''}
                    aria-current={selected === t}
                  >
                    <span>
                      {t.name}
                      {t.notes && <small>Selected examples</small>}
                    </span>
                    <span aria-label={t.matches.length + ' entries'}>{t.matches.length}</span>
                  </a>
                ))
              ) : (
                <p role="status" className="empty-tip">
                  No skill matches that search.
                </p>
              )}
            </nav>
          </section>
          <WiresUI key={selected.key + '-' + kind} topic={selected} />
          <section className="facts" tabIndex={-1} ref={results} aria-live="polite">
            <div className="fact-lead">
              <span className="kicker">
                {selected.notes
                  ? 'Selected examples'
                  : list.length
                    ? 'Listed in the source'
                    : 'Listed in Skills'}
              </span>
              <h2>{selected.name}</h2>
              {usage?.periods.length ? (
                <div className="skill-duration">{duration(usage.months)} of dated experience</div>
              ) : null}
              <p>
                {selected.intro ||
                  (list.length
                    ? 'Each connection comes from a skill or keyword listed on that entry.'
                    : 'The resume lists this skill without associating it with a specific role or project.')}
              </p>
            </div>
            {list.length > 0 && (
              <div className="kinds">
                {tabs
                  .filter((t) => t[2])
                  .map(([id, label, n]) => (
                    <a
                      key={id}
                      href={link('connections', {
                        topic: selected.key,
                        order,
                        kind: id === 'all' ? null : id,
                      })}
                      className={id === kind ? 'on' : ''}
                      aria-current={kind === id}
                    >
                      {label} <b>{n}</b>
                    </a>
                  ))}
                {focus && (
                  <a
                    className="trace-link"
                    aria-label="Visualizer for matching entries"
                    href={link('timeline', {
                      topic: selected.key,
                      kind: kind === 'all' ? null : kind,
                      item: focus.key,
                    })}
                  >
                    <IconUI name="line" size={19} />
                    <span>Visualizer</span>
                  </a>
                )}
              </div>
            )}
            {filtered.length > 1 && <p className="latest-first">Most recent first</p>}
            <div className="results">
              {filtered.map((r) => {
                const note = selected.notes?.get(r) || r.position || r.summary;
                return (
                  <a key={r.key} className="result" href={detail(r)}>
                    <div>
                      <div className="result-meta">
                        <BadgeUI entry={r} />
                        <span>{r.date}</span>
                      </div>
                      <h3>{r.short}</h3>
                      {note && <p>{note}</p>}
                    </div>
                    <IconUI name="next" size={20} />
                  </a>
                );
              })}
            </div>
            {!list.length && (
              <div className="no-match">
                {selected.categories.length > 0 && <p>{selected.categories.join(' · ')}</p>}
                <a href={link('source', { part })} className="text-link">
                  Inspect the skill list <IconUI name="next" />
                </a>
              </div>
            )}
            <div className="explain">
              <details>
                <summary>How these connections work</summary>
                <p>
                  {resume.profile?.curated?.length
                    ? 'Topics labeled “Selected examples” are handpicked. '
                    : ''}
                  Skill matches use names listed on work or project entries, ignoring case. Each
                  entry counts once. A skill with zero matches appears in the general skills list.
                  Duration uses skill dates when supplied and otherwise the dates of the role.
                  Overlapping months count once. Project keywords alone do not establish duration.
                </p>
              </details>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
