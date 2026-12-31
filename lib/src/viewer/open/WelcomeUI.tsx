import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ModalUI, ProductUI, ExternalUI } from '../CommonUI';
import { IconUI } from '../IconUI';
import { LandscapeUI } from '../timeline/LandscapeUI';
import { address, exampleDestination } from '../RouteModel';
import { dates } from '../CalendarModel';
import {
  parseDocument,
  readFile,
  requestText,
  safeUrl,
  type SourceDocument,
} from '../DocumentModel';
import type { Example, Publisher } from '../ProfileModel';
import type { EventPoint } from '../timeline/TimelineModel';
import { sampleText } from './sample';

const modes = { file: 'Choose file', paste: 'Paste JSON', url: 'Open URL' };
type Choice = keyof typeof modes;
interface WelcomeProps {
  example?: Example;
  publisher?: Publisher;
  onOpen: (source: SourceDocument) => void;
  canReturn: boolean;
  onForget: () => void;
  reopen: boolean;
}
function exampleEvents(example?: Example) {
  const sample = example ? null : parseDocument(sampleText).data;
  const spans = example
    ? example.work.map(([startDate, endDate]) => ({ startDate, endDate }))
    : sample?.work || [];
  const projects = example
    ? example.projects.map((p) =>
        Array.isArray(p) ? { startDate: p[0], endDate: p[1] } : { startDate: p, endDate: p },
      )
    : sample?.projects || [];
  const events: EventPoint[] = [];
  function add(item: { startDate?: string | null; endDate?: string | null }, job: boolean) {
    const { start, stop, date, open } = dates(item, job);
    if (start !== null && stop !== null)
      events.push({ start, stop, date, open, job, key: String(events.length), short: '' });
  }
  spans.forEach((item) => add(item, true));
  projects.forEach((item) => add(item, false));
  return {
    events,
    name: example?.name || sample?.basics.name,
    title: example?.title || sample?.basics.label,
    roles: spans.length,
  };
}

export function WelcomeUI({
  example,
  publisher,
  onOpen,
  canReturn,
  onForget,
  reopen,
}: WelcomeProps) {
  const [mode, setMode] = useState<Choice>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const current = useRef<AbortController | null>(null);
  const { events, name, title, roles } = exampleEvents(example);
  const hosted = exampleDestination(example, 'timeline');
  const exampleLink = {
    href: hosted || address(example ? 'example' : 'sample', 'timeline'),
    // Leaving this tab would discard a locally opened file.
    target: hosted && canReturn ? '_blank' : undefined,
    rel: hosted ? 'noopener noreferrer' : undefined,
  };
  function choose(mode?: Choice) {
    current.current?.abort();
    current.current = null;
    setMode(mode);
    setPending(false);
    setError('');
  }
  async function open(load: (signal: AbortSignal) => Promise<SourceDocument>) {
    current.current?.abort();
    const request = new AbortController();
    current.current = request;
    const timeout = window.setTimeout(() => request.abort(), 12000);
    setPending(true);
    setError('');
    try {
      const data = await load(request.signal);
      if (current.current !== request) return;
      if (request.signal.aborted) throw Error();
      onOpen(data);
    } catch (err) {
      if (current.current !== request) return;
      setError(
        request.signal.aborted
          ? 'The request took too long. Try again, or open a file.'
          : err instanceof Error
            ? err.message
            : 'Unable to open this resume.',
      );
    } finally {
      window.clearTimeout(timeout);
      if (current.current === request) {
        current.current = null;
        setPending(false);
      }
    }
  }
  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get('source');
    void open(async (signal) => {
      if (value instanceof File) return readFile(value);
      if (mode === 'url') {
        const url = safeUrl(value);
        if (!url?.startsWith('https://'))
          throw Error('Enter a public address beginning with https://');
        return parseDocument(await requestText(url, signal));
      }
      return parseDocument(value || '');
    });
  }
  return (
    <main
      className="demo wrap"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file) {
          choose('file');
          void open(() => readFile(file));
        }
      }}
    >
      <div className="demo-header">
        <ProductUI />
        <ExternalUI href={publisher?.repository}>
          View project <IconUI name="go" size={15} />
        </ExternalUI>
      </div>
      {reopen && (
        <p role="status" className="return-file">
          Files are kept only in memory. Please reopen the resume.
        </p>
      )}
      <section className="demo-hero">
        <div>
          <h1>
            See the work
            <br />
            behind a <em>resume.</em>
          </h1>
          <p>
            Read a resume, trace a career and see where each skill shows up. Start with an example
            or open a JSON Resume of your own.
          </p>
          <div className="link-row">
            <a className="primary" {...exampleLink}>
              Explore the example <IconUI name="next" />
            </a>
            <button type="button" className="secondary" onClick={() => choose('file')}>
              <IconUI name="open" />
              Open a resume
            </button>
          </div>
          <p className="privacy">Local files stay in this tab. No account required.</p>
        </div>
        <a className="demo-poster" data-palette={example?.palette || 'graphite'} {...exampleLink}>
          <div className="demo-caption">
            <span>Example timeline</span>
            <IconUI name="go" size={21} />
          </div>
          <h2>{name}</h2>
          <p>{title}</p>
          <LandscapeUI records={events} variant="poster" selected={events[0]} />
          <div className="peek-bottom">
            <span>
              {events.length > 0 &&
                Math.floor(Math.min(...events.map((r) => r.start))) +
                  ' — ' +
                  Math.floor(Math.max(...events.map((r) => r.stop)))}
            </span>
            <span>
              Explore {roles} roles <IconUI name="next" size={16} />
            </span>
          </div>
        </a>
      </section>
      <section className="try-out">
        <h2>Try another resume</h2>
        <div className="demo-actions">
          <a href={address('sample', 'reader')}>
            <IconUI name="read" size={23} />
            <div>
              <b>Maya Ellis</b>
              <span>Short fictional sample</span>
            </div>
            <IconUI name="next" />
          </a>
          <button className="drop" type="button" onClick={() => choose('file')}>
            <IconUI name="upload" size={23} />
            <div>
              <b>Choose a file</b>
              <span>Or drop a .json file here</span>
            </div>
            <IconUI name="next" />
          </button>
          <button type="button" onClick={() => choose('paste')}>
            <IconUI name="json" size={23} />
            <div>
              <b>Paste JSON</b>
              <span>Preview your own data</span>
            </div>
            <IconUI name="next" />
          </button>
          <button type="button" onClick={() => choose('url')}>
            <IconUI name="link" size={23} />
            <div>
              <b>Open a URL</b>
              <span>Load public JSON over HTTPS</span>
            </div>
            <IconUI name="next" />
          </button>
        </div>
        {canReturn && (
          <div className="return-file">
            <a className="text-link" href={address('local', 'reader')}>
              Return to the last file in this tab <IconUI name="next" />
            </a>
            <button className="text-link" type="button" onClick={onForget}>
              Forget file
            </button>
          </div>
        )}
      </section>
      <footer className="demo-footer">
        <span>
          {publisher && (
            <>
              A project by <ExternalUI href={publisher.website}>{publisher.name}</ExternalUI>
            </>
          )}
        </span>
        <ExternalUI href="https://jsonresume.org/schema">
          JSON Resume format <IconUI name="go" size={14} />
        </ExternalUI>
      </footer>
      {mode && (
        <ModalUI compact onClose={() => choose()} title="Open a resume">
          <div className="segment">
            {(Object.keys(modes) as Choice[]).map((key) => (
              <button
                key={key}
                type="button"
                className={key === mode ? 'chosen' : ''}
                aria-pressed={key === mode}
                onClick={() => choose(key)}
              >
                {modes[key]}
              </button>
            ))}
          </div>
          <form className="rv-open-form" key={mode} onSubmit={submit}>
            {mode === 'file' ? (
              <>
                <label className="file-target drop">
                  <IconUI name="upload" size={27} />
                  <b>Drop a JSON Resume here</b>
                  <input
                    className="rv-input-data"
                    required
                    type="file"
                    accept=".json,application/json"
                    name="source"
                  />
                </label>
                <p>Your file stays in this tab. Up to 2 MB.</p>
              </>
            ) : mode === 'paste' ? (
              <>
                <label>
                  Resume JSON
                  <textarea
                    className="rv-input-data"
                    rows={8}
                    name="source"
                    required
                    spellCheck={false}
                    placeholder={'{ "basics": { "name": "Your name" } }'}
                  />
                </label>
                <p>Only this tab reads your pasted data.</p>
              </>
            ) : (
              <>
                <label>
                  Public JSON address
                  <input
                    className="rv-input-data"
                    type="url"
                    autoComplete="off"
                    name="source"
                    required
                    placeholder="https://example.com/resume.json"
                  />
                </label>
                <p>
                  Your browser contacts the address you enter. It must allow cross-origin reads. The
                  address is never added to the link.
                </p>
              </>
            )}
            <div role="alert" className="rv-import-message">
              {error}
            </div>
            <div className="link-row">
              <button className="primary" type="submit" disabled={pending}>
                {pending ? 'Opening…' : 'Open resume'} <IconUI name="next" />
              </button>
              <button className="text-link" type="button" onClick={() => choose()}>
                Cancel
              </button>
            </div>
          </form>
        </ModalUI>
      )}
    </main>
  );
}
