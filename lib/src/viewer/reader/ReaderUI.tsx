import { useState, type ReactNode } from 'react';
import { ReadingUI } from '../ReadingUI';
import { useViewer } from '../ViewerHook';
import { sections, safeUrl, showHost } from '../DocumentModel';
import { IconUI, StampUI } from '../IconUI';
import { EmptyUI, ExternalUI } from '../CommonUI';
import { DetailsUI, TagsUI } from '../EntryUI';
import { LandscapeUI } from '../timeline/LandscapeUI';
import { BackgroundUI } from './BackgroundUI';

export function IntroUI() {
  const {
    resume: { profile, basics, byKey },
    detail,
  } = useViewer();
  if (!profile?.intro) return <>{basics.summary}</>;
  const intro = profile.intro;
  const links = (profile.introLinks || [])
    .map(({ label, entry }) => ({ at: intro.indexOf(label), label, entry: byKey.get(entry) }))
    .sort((a, b) => a.at - b.at);
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const { at, label, entry } of links) {
    if (!entry || !label || at < offset) continue;
    parts.push(
      intro.slice(offset, at),
      <a key={at} href={detail(entry)}>
        {label}
      </a>,
    );
    offset = at + label.length;
  }
  return (
    <>
      {parts}
      {intro.slice(offset)}
    </>
  );
}
function IntroductionUI() {
  const { resume, link } = useViewer();
  const { name, title, profile, basics, location, all, work, projects } = resume;
  const [broken, setBroken] = useState<string>();
  const illustration = profile?.illustration === broken ? undefined : profile?.illustration;
  const url = safeUrl(profile?.url || basics.url);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join('');
  return (
    <>
      <div
        data-chapter="profile"
        data-label="Profile"
        className={'reader-intro' + (illustration ? '' : ' neutral')}
      >
        <div className="introduction">
          {!illustration && (
            <span className="initials" aria-hidden="true">
              {initials}
            </span>
          )}
          <div>
            <h1>{name}</h1>
            {title && <p className="role">{title}</p>}
          </div>
          {(profile?.intro || basics.summary) && (
            <p className="summary">
              <IntroUI />
            </p>
          )}
          <div className="byline">
            {location && (
              <span>
                <IconUI name="pin" size={16} />
                {location}
              </span>
            )}
            {url && (
              <ExternalUI href={url}>
                {showHost(url)}
                <IconUI name="go" size={14} />
              </ExternalUI>
            )}
            {!profile && basics.email && <span>{basics.email}</span>}
            {!profile && basics.phone && <span>{basics.phone}</span>}
            {basics.profiles?.map((p, i) => (
              <ExternalUI key={i} href={p.url}>
                {p.network || p.username || 'Profile'} <IconUI name="go" size={14} />
              </ExternalUI>
            ))}
          </div>
        </div>
        {illustration && (
          <img
            className="city"
            width="720"
            height="314"
            alt=""
            src={illustration}
            onError={() => setBroken(illustration)}
          />
        )}
      </div>
      {!!all.length && (
        <a className="mini-chart" href={link('timeline')}>
          <div className="mini-label">
            <span>Open Visualizer</span>
            <span>
              {[
                work.length && work.length + (work.length === 1 ? ' role' : ' roles'),
                projects.length &&
                  projects.length + (projects.length === 1 ? ' project' : ' projects'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <LandscapeUI records={all} variant="mini" />
          <span className="mini-arrow">
            <IconUI name="next" size={21} />
          </span>
        </a>
      )}
    </>
  );
}
function ExperienceUI() {
  const {
    resume: { work },
    detail,
    update,
    navigate,
    route,
  } = useViewer();
  const full = route.params.expanded === '1';
  if (!work.length) return null;
  const names = new Set<string>(),
    repeated = new Set<string>();
  for (const [i, r] of work.entries()) {
    if (work[i - 1]?.name === r.name) continue;
    if (names.has(r.name)) repeated.add(r.name);
    names.add(r.name);
  }
  return (
    <section className="history" data-chapter="experience" data-label="Experience">
      <div className="section-head">
        <h2>
          Experience <sup>{work.length}</sup>
        </h2>
        <button
          type="button"
          className="text-link"
          aria-expanded={full}
          onClick={() => navigate(update({ expanded: full ? null : 1 }))}
        >
          {full ? 'Condense roles' : 'Expand roles'}
        </button>
      </div>
      {work.map((r, i) => (
        <article
          className="job"
          key={r.key}
          data-chapter={
            work.length >= 5 && work[i - 1]?.name !== r.name ? 'job-' + (r.idx + 1) : undefined
          }
          data-label={
            repeated.has(r.name) && r.start !== null
              ? r.short + ' · ' + Math.floor(r.start)
              : r.short
          }
        >
          <div className="jdate">{r.date}</div>
          <a className="row-link" href={detail(r)}>
            <div>
              <h3>{r.short}</h3>
              {r.position && <p>{r.position}</p>}
            </div>
            <IconUI name="next" size={21} />
          </a>
          {full ? (
            <DetailsUI entry={r} />
          ) : (
            <div className="job-summary">
              {r.role && <p>{r.role.one}</p>}
              {r.tags.length > 0 && (
                <div className="tags">
                  <TagsUI entry={r} limit={3} />
                  {r.tags.length > 3 && (
                    <a
                      href={detail(r)}
                      className="rest"
                      aria-label={`+${r.tags.length - 3} more skills at ${r.name}`}
                    >
                      +{r.tags.length - 3}
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
export function ReaderUI() {
  const {
    resume: { work, data, records, topics, projects, profile, featured },
    link,
    detail,
  } = useViewer();
  const sparse =
    !records.length &&
    !topics.length &&
    !Object.keys(sections).some((k) => data[k as keyof typeof sections]?.length);
  return (
    <main className="wrap reader">
      <ReadingUI>
        <IntroductionUI />
        <div className={'columns' + (work.length ? '' : ' compact')}>
          <ExperienceUI />
          <aside aria-label="Additional background">
            {projects.length > 0 && (
              <section
                className="selected-work"
                data-chapter="projects"
                data-label={profile?.selected ? 'Selected work' : 'Projects'}
              >
                <div className="section-head">
                  <h2>{profile?.selected ? 'Selected work' : 'Projects'}</h2>
                  <a href={link('projects')} className="text-link">
                    All {projects.length}
                    <IconUI name="next" size={15} />
                  </a>
                </div>
                {featured.map((r) => (
                  <a className="small-project" key={r.key} href={detail(r)}>
                    <StampUI art={r.project?.art} />
                    <div>
                      <h3>{r.short}</h3>
                      {(r.project?.one || r.summary) && <p>{r.project?.one || r.summary}</p>}
                    </div>
                    <IconUI name="caret" size={17} />
                  </a>
                ))}
              </section>
            )}
            {topics.length > 0 && (
              <section className="related" data-chapter="skills" data-label="Explore by skill">
                <div className="section-head">
                  <h2>Explore by skill</h2>
                </div>
                <div className="tags">
                  {topics.slice(0, 6).map((t) => (
                    <a key={t.key} href={link('connections', { topic: t.key })} className="chip">
                      {t.name}
                    </a>
                  ))}
                </div>
              </section>
            )}
            <BackgroundUI />
            {sparse && (
              <EmptyUI
                title="A short profile"
                note="This resume contains a profile with no additional sections."
              >
                <a className="text-link" href={link('source')}>
                  View source JSON
                </a>
              </EmptyUI>
            )}
          </aside>
        </div>
      </ReadingUI>
    </main>
  );
}
