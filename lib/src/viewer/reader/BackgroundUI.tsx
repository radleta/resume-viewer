import { useViewer } from '../ViewerHook';
import { calendar, dates } from '../CalendarModel';
import { sections, type Background } from '../DocumentModel';
import { BulletsUI, ExternalUI } from '../CommonUI';
import { IconUI } from '../IconUI';

function CredentialUI({ entry: r, label }: { entry: Background; label: string }) {
  const title = r.institution || r.name || r.organization || r.title || r.language || label;
  const meta = [
    r.studyType,
    r.area,
    r.position,
    r.work,
    r.issuer,
    r.awarder,
    r.publisher,
    r.fluency,
    r.score,
    r.gpa && 'GPA ' + r.gpa,
  ]
    .filter(Boolean)
    .join(' · ');
  const date =
    calendar(r.date || r.releaseDate)?.label ||
    (r.startDate || r.endDate ? dates(r, 'background').date : '');
  return (
    <article className="credential">
      {date && <span>{date}</span>}
      <h3>{title}</h3>
      {meta && <p>{meta}</p>}
      {[r.reference, r.summary, r.description].map((s, i) => s && <p key={i}>{s}</p>)}
      <BulletsUI items={r.highlights} />
      {r.keywords?.length ? <p>{r.keywords.join(', ')}</p> : null}
      <BulletsUI items={r.courses} />
      <ExternalUI href={r.url}>
        Open link <IconUI name="go" size={14} />
      </ExternalUI>
    </article>
  );
}
export function BackgroundUI({ print = false }: { print?: boolean }) {
  const {
    resume: { data },
  } = useViewer();
  return (
    <>
      {(Object.keys(sections) as (keyof typeof sections)[]).map((key) => {
        const rows = data[key];
        if (!rows?.length) return null;
        const label = sections[key];
        const list = rows.map((r, i) => <CredentialUI key={i} entry={r} label={label} />);
        return print ? (
          <section key={key}>
            <h2>{label}</h2>
            {list}
          </section>
        ) : (
          <details className="support" key={key} data-chapter={key} data-label={label}>
            <summary>
              {label} <span className="count">{rows.length}</span>
            </summary>
            {list}
          </details>
        );
      })}
    </>
  );
}
