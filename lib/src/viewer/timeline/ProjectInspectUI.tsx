import { useRef, useState } from 'react';
import { useViewerLayoutEffect } from '../ViewerHook';
import { ModalUI } from '../CommonUI';
import type { Dated, Entry } from '../ResumeModel';
import { arrow, curve, diamond } from './CurveModel';

export function ProjectSpanUI({ entry }: { entry: Entry }) {
  if (entry.job) return null;
  const { start, stop, open, milestones } = entry;
  const length = start != null && stop != null ? stop - start : 0;
  const edge = curve(8, 296, 7, false, 42, open);
  return (
    <>
      {length > 0 && (
        <svg
          key={entry.key}
          className="project-span"
          viewBox="0 0 304 56"
          aria-hidden="true"
          stroke="currentColor"
          fill="none"
        >
          <path opacity=".34" d="M0 7H304" />
          <g className="project-sweep">
            <path
              opacity=".48"
              d={[0.18, 0.34, 0.5, 0.66, 0.83].map((t) => edge.path(t)).join('')}
            />
            <path strokeWidth="2" d={edge.path()} />
            <path d={diamond(8, 7)} fill="currentColor" />
            {open ? (
              <path
                className="continuation"
                transform="translate(296 49)"
                d={arrow(9, 5)}
                strokeWidth="2"
              />
            ) : (
              <circle cx="296" cy="7" r="3" fill="currentColor" />
            )}
            {milestones.map((event, i) => {
              const at = (event.at - start!) / length;
              if (at <= 0.02 || at >= 0.98) return null;
              const x = 8 + 288 * at;
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={edge.height(x)}
                  r="3.8"
                  strokeWidth="1.7"
                  fill="var(--project-paper,var(--cutout))"
                />
              );
            })}
          </g>
        </svg>
      )}
      {milestones.length > 0 && (
        <ol className="milestones">
          {milestones.map((m, i) => (
            <li key={i}>
              <time dateTime={m.date}>{m.text}</time>
              {m.label}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

interface Props {
  entries: Dated[];
  close: () => void;
  choose: (item: Dated) => void;
  play?: () => void;
}
export function ProjectInspectUI({ entries, close, choose, play }: Props) {
  const [selected, setSelected] = useState<Dated | undefined>(
    entries.length === 1 ? entries[0] : undefined,
  );
  // A selected project's button leaves the DOM. Give the new view a
  // focused title and return to the same choice when going back.
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef<Dated | undefined>(undefined);
  useViewerLayoutEffect(() => {
    const content = panel.current;
    if (!content) return;
    if (selected) {
      content.closest('dialog')?.querySelector('h2')?.focus({ preventScroll: true });
      content.parentElement?.scrollTo(0, 0);
    } else if (previous.current) {
      const index = entries.indexOf(previous.current);
      content.querySelectorAll<HTMLButtonElement>('.project-choices button')[index]?.focus();
    }
    previous.current = selected;
  }, [selected, entries]);
  const title = selected?.short || entries.length + ' projects';
  return (
    <ModalUI title={title} onClose={close} compact>
      <div ref={panel} className="project-inspect">
        {selected ? (
          <div key={selected.key} aria-live="polite">
            <p>{selected.date}</p>
            <ProjectSpanUI entry={selected} />
            {entries.length > 1 && (
              <button type="button" className="text-link" onClick={() => setSelected(undefined)}>
                Back to {entries.length} projects
              </button>
            )}
          </div>
        ) : (
          <div className="project-choices">
            {entries.map((r) => (
              <button type="button" key={r.key} onClick={() => (play ? setSelected(r) : choose(r))}>
                <strong>{r.short}</strong>
                <span>{r.date}</span>
              </button>
            ))}
          </div>
        )}
        <div className="project-inspect-actions">
          {play && (
            <button type="button" className="primary" onClick={play}>
              Resume playback
            </button>
          )}
          {selected && (
            <button type="button" className="text-link" onClick={() => choose(selected)}>
              Project details
            </button>
          )}
        </div>
      </div>
    </ModalUI>
  );
}
