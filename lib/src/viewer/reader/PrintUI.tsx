import { useViewer } from '../ViewerHook';
import { IconUI } from '../IconUI';
import { BulletsUI, ExternalUI, ModalUI } from '../CommonUI';
import { download, showHost, safeUrl } from '../DocumentModel';
import { calendar } from '../CalendarModel';
import { BackgroundUI } from './BackgroundUI';
import type { Entry } from '../ResumeModel';

export function PrintOptionsUI({
  onPrint,
  onClose,
}: {
  onPrint: (full: boolean) => void;
  onClose: () => void;
}) {
  const {
    resume: { profile, source },
  } = useViewer();
  const files = profile?.downloads;
  return (
    <ModalUI
      compact
      title={files?.length ? 'Print and downloads' : 'Print or save a PDF'}
      onClose={onClose}
    >
      <div className="print-dialog">
        {files?.map(({ label, files }) => (
          <section key={label} className="download-group">
            <h3>{label}</h3>
            <div>
              {Object.entries(files).map(([name, href]) => (
                <ExternalUI key={name} className="format-link" href={href}>
                  {name}
                </ExternalUI>
              ))}
            </div>
          </section>
        ))}
        {files?.length ? <h3 className="print-heading">Print or save a PDF</h3> : null}
        <p>Choose a layout, then select your printer or Save as PDF in the print window.</p>
        <button type="button" className="print-option" onClick={() => onPrint(false)}>
          <span>Highlights</span>
          <small>Summary, up to three roles and selected projects.</small>
          <IconUI name="print" />
        </button>
        <button type="button" className="print-option" onClick={() => onPrint(true)}>
          <span>Detailed resume</span>
          <small>All supplied roles and projects, skills and additional background.</small>
          <IconUI name="print" />
        </button>
        {!files?.length && (
          <ExternalUI href={profile?.pdf}>
            Open the website PDF <IconUI name="go" size={15} />
          </ExternalUI>
        )}
        <button
          className="text-link original-json"
          type="button"
          onClick={() => download(source.text)}
        >
          Download original JSON
        </button>
      </div>
    </ModalUI>
  );
}
function PaperEntryUI({ entry: r, full }: { entry: Entry; full: boolean }) {
  const text = full ? r.summary : r.role?.proof || r.role?.one || r.project?.one || r.summary;
  return (
    <article>
      <div className="paper-date">{r.date}</div>
      <h3>
        {r.short}{' '}
        <ExternalUI href={r.project?.link} className="print-link">
          {r.project?.label || 'View project'}
        </ExternalUI>
      </h3>
      {r.position && <b>{r.position}</b>}
      {text && <p>{text}</p>}
      {full && (
        <>
          <BulletsUI items={r.item.highlights} />
          {r.tags.length > 0 && <div className="paper-tags">{r.tags.join(' · ')}</div>}
        </>
      )}
    </article>
  );
}
export function PrintUI({ full }: { full: boolean }) {
  const {
    resume: { profile, basics, work, featured, projects, title, name, location, allTags, data },
  } = useViewer();
  const website = safeUrl(profile?.url || basics.url);
  const jobs = full ? work : work.slice(0, 3);
  const examples = full ? projects : featured;
  const degree =
    !full && profile?.education
      ? data.education?.find((r) => r.institution === profile.education)
      : undefined;
  const intro = profile?.intro || basics.summary;
  return (
    <div className={'sheet' + (full ? ' long' : '')}>
      <div className="letterhead">
        <div>
          <h1>{name}</h1>
          {title && <p>{title}</p>}
        </div>
        {profile?.signature && <img src={profile.signature} width="100" height="41" alt="" />}
      </div>
      <div className="paper-meta">
        {location && <span>{location}</span>}
        {!profile && basics.email && <span>{basics.email}</span>}
        {!profile && basics.phone && <span>{basics.phone}</span>}
        {website && <ExternalUI href={website}>{showHost(website)}</ExternalUI>}
      </div>
      {intro && <p className="paper-summary">{intro}</p>}
      {jobs.length > 0 && (
        <section>
          <h2>{full ? 'Experience' : 'Selected experience'}</h2>
          {jobs.map((r) => (
            <PaperEntryUI key={r.key} entry={r} full={full} />
          ))}
        </section>
      )}
      {examples.length > 0 && (
        <section>
          <h2>{full ? 'Projects' : 'Selected projects'}</h2>
          {examples.map((r) => (
            <PaperEntryUI key={r.key} entry={r} full={full} />
          ))}
        </section>
      )}
      {full && (
        <>
          {allTags.length > 0 && (
            <section>
              <h2>Skills</h2>
              <p>{allTags.map((t) => t.name).join(', ')}</p>
            </section>
          )}
          <BackgroundUI print />
        </>
      )}
      {degree && (
        <section>
          <h2>Education</h2>
          <article>
            <h3>{degree.institution}</h3>
            <p>
              {[degree.studyType, degree.area].filter(Boolean).join(' in ')}
              {degree.endDate && ' · ' + calendar(degree.endDate)?.year}
            </p>
          </article>
        </section>
      )}
      {profile?.full && (
        <div className="paper-foot">
          {full ? 'Detailed resume' : 'Selected highlights'}
          <ExternalUI href={profile.full}>Read the full resume online</ExternalUI>
        </div>
      )}
    </div>
  );
}
