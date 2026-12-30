import { useViewer } from '../ViewerHook';
import { download } from '../DocumentModel';
import { IconUI } from '../IconUI';
export default function SourceUI() {
  const {
    resume,
    route: { params },
    link,
    detail,
    copy,
  } = useViewer();
  const { raw, text } = resume.source;
  const sections = Object.keys(raw);
  const part = resume.local ? sections[Number(params.part) - 1] : params.part;
  const key = part && sections.includes(part) ? part : '';
  const items = raw[key],
    i = Number(params.entry);
  const one = Array.isArray(items) && Number.isInteger(i) && i >= 0 && i < items.length;
  const selected = one ? items[i] : items;
  let json = text;
  if (key) {
    try {
      json = JSON.stringify(selected, null, 2);
    } catch {
      json = 'This section is too deeply nested to format. Open Full file to see the original.';
    }
  }
  const entry = one && resume.records.find((r) => r.field === key && r.idx === i);
  return (
    <main className="wrap interior data-view">
      <div className="page-head">
        <div>
          <span className="kicker">{resume.name}</span>
          <h1>Source JSON</h1>
        </div>
        <div className="link-row">
          <button
            className="secondary small"
            type="button"
            onClick={() => copy(text, 'Original JSON')}
          >
            <IconUI name="copy" size={16} />
            Copy original
          </button>
          <button className="primary small" type="button" onClick={() => download(text)}>
            <IconUI name="save" size={16} />
            Download JSON
          </button>
        </div>
      </div>
      <p className="data-hint">
        Copy original and Download JSON use the complete source file. Section previews are formatted
        for reading.
      </p>
      <div className="code-grid">
        <nav aria-label="JSON sections">
          <a href={link('source')} className={!key ? 'on' : ''} aria-current={!key}>
            Full file
          </a>
          {sections.map((s, n) => (
            <a
              key={s}
              href={link('source', { part: resume.local ? n + 1 : s })}
              aria-current={s === key}
              className={key === s ? 'on' : ''}
            >
              {s}
              <span>{Array.isArray(raw[s]) ? raw[s].length : '{ }'}</span>
            </a>
          ))}
        </nav>
        <section className="code">
          <div>
            <h2>{key ? key + (one ? '[' + i + ']' : '') : 'resume.json'}</h2>
            {entry ? (
              <a href={detail(entry)} className="text-link">
                Open details <IconUI name="go" size={14} />
              </a>
            ) : key ? (
              <button type="button" className="text-link" onClick={() => copy(json, 'Section')}>
                Copy section
              </button>
            ) : (
              <span>{new Blob([text]).size.toLocaleString('en-US')} bytes</span>
            )}
          </div>
          <pre key={key + i} tabIndex={0} aria-label="Scrollable JSON">
            <code>{json}</code>
          </pre>
        </section>
      </div>
    </main>
  );
}
