import { useState } from 'react';
import { sections, type Background } from '../DocumentModel';
import { useViewer } from '../ViewerHook';
import { IconUI } from '../IconUI';
import { calendar } from '../CalendarModel';

const fields = (Object.keys(sections) as (keyof typeof sections)[]).filter(
  (k) => k !== 'references',
);

function credential(record: Background) {
  const meta = [
    record.studyType,
    record.area,
    record.position,
    record.issuer,
    record.awarder,
    record.publisher,
    record.fluency,
    calendar(record.date || record.endDate || record.releaseDate)?.year,
  ].filter(Boolean);
  const title =
    record.institution ||
    record.name ||
    record.organization ||
    record.title ||
    record.language ||
    record.summary;
  if (!title && !meta.length) return null;
  return (
    <>
      <b>{title}</b>
      {!!meta.length && <span>{meta.join(' · ')}</span>}
    </>
  );
}

export function BackgroundUI() {
  const {
    resume: { data },
    link,
  } = useViewer();
  const available = fields.filter((k) => data[k]?.length);
  if (!available.length) return null;
  return (
    <section className="study" data-chapter="background" data-label="Background">
      <h2>Background</h2>
      <div>
        {available.map((field) => {
          const records = data[field]!;
          return (
            <article key={field}>
              <h3>
                <a href={link('reader', { section: field })}>
                  {sections[field]} <small>{records.length}</small>
                  <IconUI name="next" />
                </a>
              </h3>
              {records.slice(0, 4).map((record, i) => (
                <p key={i}>{credential(record)}</p>
              ))}
              {records.length > 4 && (
                <a className="text-link" href={link('reader', { section: field })}>
                  See all {records.length} <IconUI name="next" size={16} />
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function VoicesUI() {
  const {
    resume: { data },
    link,
  } = useViewer();
  const quotes = data.references?.filter((r) => r.reference?.trim());
  const [index, setIndex] = useState(0);
  if (!quotes?.length) return null;
  const current = quotes[index] || quotes[0];
  const quote = current.reference!.trim();
  const beginning = quote.slice(0, 350);
  const fullSentence = beginning.match(/^.+[.!?](?=\s)/s)?.[0];
  const excerpt =
    quote.length <= 370 ? quote : fullSentence || beginning.replace(/\s+\S*$/, '') + '…';
  const meta = [current.position || current.work, calendar(current.date)?.year].filter(Boolean);
  return (
    <section className="voices" data-chapter="references" data-label="References">
      <div className="inf-head">
        <h2>References</h2>
        {quotes.length > 1 && (
          <div className="pattern-controls">
            <button
              type="button"
              aria-label="Previous reference"
              onClick={() => setIndex((index + quotes.length - 1) % quotes.length)}
            >
              <IconUI name="back" />
            </button>
            <span>
              {index + 1} / {quotes.length}
            </span>
            <button
              type="button"
              aria-label="Next reference"
              onClick={() => setIndex((index + 1) % quotes.length)}
            >
              <IconUI name="caret" />
            </button>
          </div>
        )}
      </div>
      <figure key={index} aria-live="polite">
        <blockquote>“{excerpt}”</blockquote>
        <figcaption>
          <b>{current.name}</b>
          {!!meta.length && <span>{meta.join(' · ')}</span>}
        </figcaption>
      </figure>
      <a href={link('reader', { section: 'references' })} className="text-link">
        Read {quotes.length > 1 ? 'all references' : 'the reference'}{' '}
        <IconUI name="next" size={16} />
      </a>
    </section>
  );
}
