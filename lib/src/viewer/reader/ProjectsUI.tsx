import { useViewer } from '../ViewerHook';
import { IconUI, StampUI } from '../IconUI';
import { IdentityUI, EmptyUI } from '../CommonUI';
export function ProjectsUI() {
  const {
    resume: { projects, featured, profile },
    link,
    route,
    detail,
  } = useViewer();
  const curated = !!profile?.selected?.length && route.params.sort !== 'source';
  const ordered = curated
    ? [...featured, ...projects.filter((r) => !featured.includes(r))]
    : projects;
  return (
    <main className="wrap interior">
      <IdentityUI />
      <div className="page-head">
        <h1>
          Projects <sup>{projects.length}</sup>
        </h1>
        {profile?.selected?.length ? (
          <div className="segment">
            <a href={link('projects')} className={curated ? 'chosen' : ''} aria-current={curated}>
              Selected first
            </a>
            <a
              href={link('projects', { sort: 'source' })}
              className={curated ? '' : 'chosen'}
              aria-current={!curated}
            >
              Source order
            </a>
          </div>
        ) : null}
      </div>
      {ordered.length ? (
        <div className="project-list">
          {ordered.map((r, i) => (
            <article
              className={'project' + (curated && featured.includes(r) ? ' key' : '')}
              key={r.key}
            >
              <a href={detail(r)}>
                <div className="project-no">{String(i + 1).padStart(2, '0')}</div>
                <div className="project-art">
                  <StampUI art={r.project?.art} />
                </div>
                <div className="project-summary">
                  <h2>{r.short}</h2>
                  {(r.project?.one || r.summary) && <p>{r.project?.one || r.summary}</p>}
                </div>
                <span className="when">{r.date}</span>
                <IconUI name="next" size={21} />
              </a>
            </article>
          ))}
        </div>
      ) : (
        <EmptyUI title="No projects listed" note="Projects are separate from employment.">
          <a className="text-link" href={link('reader')}>
            Read the resume
          </a>
        </EmptyUI>
      )}
    </main>
  );
}
