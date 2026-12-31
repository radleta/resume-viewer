import { ProjectSpanUI } from './timeline/ProjectInspectUI';
import { useViewer } from './ViewerHook';
import { normalize, type Entry } from './ResumeModel';
import { BulletsUI, ExternalUI, ModalUI } from './CommonUI';
import { IconUI } from './IconUI';

export function BadgeUI({ entry }: { entry: Entry }) {
  return (
    <span className={'kind ' + entry.kind}>
      <i />
      {entry.job ? 'Role' : 'Project'}
    </span>
  );
}
export function TagsUI({
  entry,
  limit = 6,
  offset = 0,
}: {
  entry: Entry;
  limit?: number;
  offset?: number;
}) {
  const { resume, link } = useViewer();
  return (
    <>
      {entry.tags.slice(offset, limit).map((t) => (
        <a
          key={t}
          className="chip"
          href={link('connections', { topic: resume.skills.get(normalize(t))?.key })}
        >
          {t}
        </a>
      ))}
    </>
  );
}

export function DetailsUI({ entry: r, short = false }: { entry: Entry; short?: boolean }) {
  const { item, project } = r;
  const count = short ? 4 : 10;
  const extra = [
    item.client || item.entity,
    item.roles?.join(', '),
    typeof item.location === 'string' ? item.location : item.location?.city,
  ].filter((t) => t && t !== r.short && t !== r.name);
  const source = (
    <>
      {r.summary && <p>{r.summary}</p>}
      <BulletsUI items={item.highlights} />
    </>
  );
  return (
    <div className="body-copy">
      {extra.length > 0 && <p className="muted">{extra.join(' · ')}</p>}
      {project?.notes?.length ? (
        <>
          {project.notes.map(([heading, note]) => (
            <section key={heading}>
              <h3>{heading}</h3>
              <p>{note}</p>
            </section>
          ))}
          <details>
            <summary>Original project description</summary>
            {source}
          </details>
        </>
      ) : (
        source
      )}
      {(project?.link || r.link) && (
        <div className="link-row">
          <ExternalUI href={project?.link}>
            {project?.label || 'Project details'} <IconUI name="go" size={15} />
          </ExternalUI>
          {r.link !== project?.link && (
            <ExternalUI href={r.link}>
              {r.job ? 'Organization website' : 'Project website'} <IconUI name="go" size={15} />
            </ExternalUI>
          )}
        </div>
      )}
      {r.tags.length > 0 && (
        <section>
          <h3>
            Skills listed here <span className="count">{r.tags.length}</span>
          </h3>
          <div className="tags">
            <TagsUI entry={r} limit={count} />
          </div>
          {r.tags.length > count && (
            <details>
              <summary>See {r.tags.length - count} more</summary>
              <div className="tags">
                <TagsUI entry={r} offset={count} limit={Infinity} />
              </div>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
export function EntryUI({ entry: r, notice }: { entry: Entry; notice: string }) {
  const { resume, route, link, closeEntry } = useViewer();
  const part = resume.local ? Object.keys(resume.source.raw).indexOf(r.field) + 1 : r.field;
  const tag =
    !resume.local && route.params.tag ? resume.skills.get(normalize(route.params.tag))?.key : null;
  const trace =
    route.view === 'connections'
      ? { topic: route.params.topic || tag || resume.topics[0]?.key, kind: route.params.kind }
      : {};
  return (
    <ModalUI
      title={r.short}
      onClose={closeEntry}
      toolbar={
        <span>
          <BadgeUI entry={r} />
          <span className="when">{r.date}</span>
        </span>
      }
    >
      {(r.position || r.project?.title) && <p className="role">{r.position || r.project?.title}</p>}
      <div className="jump-row">
        {r.start !== null && (
          <a className="plain" href={link('timeline', { item: r.key, range: 'focus', ...trace })}>
            <IconUI name="line" /> See on timeline
          </a>
        )}
        <a className="plain" href={link('source', { part, entry: r.idx })}>
          <IconUI name="json" size={16} /> Source record
        </a>
      </div>
      <ProjectSpanUI entry={r} />
      <DetailsUI entry={r} />
      <div className="rv-notice" role="status" aria-live="polite">
        {notice}
      </div>
    </ModalUI>
  );
}
