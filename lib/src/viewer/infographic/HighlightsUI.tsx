import { useMemo, useState } from 'react';
import { useViewer } from '../ViewerHook';
import { IconUI } from '../IconUI';
import { workHighlights } from './HighlightsModel';

export function HighlightsUI() {
  const { resume, detail } = useViewer();
  const items = useMemo(() => workHighlights(resume.work), [resume]);
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;
  return (
    <section className="work-highlights">
      <div className="inf-head">
        <h2>Work in numbers</h2>
        {items.length > 3 && (
          <button
            type="button"
            className="text-link"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer' : 'Show all ' + items.length}{' '}
            <IconUI name={expanded ? 'up' : 'down'} size={16} />
          </button>
        )}
      </div>
      <div className="figures">
        {(expanded ? items : items.slice(0, 3)).map(({ entry, line, figure }, i) => (
          <a
            key={entry.key}
            className="figure"
            href={detail(entry)}
            style={{ animationDelay: (i % 3) * 115 + 'ms' }}
          >
            <strong aria-hidden="true">{figure}</strong>
            <p>{line}</p>
            <span>
              {entry.name} <IconUI name="next" size={15} />
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
