import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { useRemoteDocument } from './DocumentHook';
import { buildResume } from './ResumeModel';
import { address, exampleDestination, views, type View } from './RouteModel';
import { useRoute } from './RouteHook';
import { ViewerContext, useViewerLayoutEffect, type Session } from './ViewerHook';
import { parseDocument, download, type SourceDocument } from './DocumentModel';
import type { ViewerProfile, Example, Publisher } from './ProfileModel';
import { ModalUI, HeaderUI, FooterUI } from './CommonUI';
import { EntryUI } from './EntryUI';
import { ReaderUI } from './reader/ReaderUI';
import { ProjectsUI } from './reader/ProjectsUI';
import { PrintUI, PrintOptionsUI } from './reader/PrintUI';
import { WelcomeUI } from './open/WelcomeUI';
import { sampleText } from './open/sample';

const InfographicUI = lazy(() => import('./infographic/InfographicUI'));
const TimelineUI = lazy(() => import('./timeline/TimelineUI'));
const ConnectionsUI = lazy(() => import('./connections/ConnectionsUI'));
const SourceUI = lazy(() => import('./source/SourceUI'));

export interface ResumeViewerProps {
  jsonResumeUrl?: string | null;
  profile?: ViewerProfile;
  example?: Example;
  publisher?: Publisher;
  onReady?: () => void;
  onError?: (message: string) => void;
}
type Dialog = 'print' | 'local' | { label: string; value: string } | null;

function CurrentViewUI({ view }: { view: View }) {
  switch (view) {
    case 'infographic':
      return <InfographicUI />;
    case 'timeline':
      return <TimelineUI />;
    case 'connections':
      return <ConnectionsUI />;
    case 'projects':
      return <ProjectsUI />;
    case 'source':
      return <SourceUI />;
    default:
      return <ReaderUI />;
  }
}

class Boundary extends Component<
  {
    children: ReactNode;
    onError?: ResumeViewerProps['onError'];
    palette?: ViewerProfile['palette'];
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.('Part of the viewer could not be loaded.');
  }
  render() {
    return this.state.failed ? (
      <div className="rv" data-palette={this.props.palette}>
        <div className="rv-failure" role="alert">
          <h2>Unable to load this view</h2>
          <p>Try reloading the page to get the latest version.</p>
          <button type="button" className="primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    ) : (
      this.props.children
    );
  }
}

function ReadyUI({ onRender }: { onRender: () => void }) {
  // The page ref belongs to the parent. On first mount, a child layout effect
  // runs before React attaches that ref, even when the content is ready.
  useViewerLayoutEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) onRender();
    });
    return () => {
      active = false;
    };
  });
  return null;
}

function ApplicationUI({
  jsonResumeUrl,
  profile,
  example,
  publisher,
  onReady,
  onError,
}: ResumeViewerProps) {
  const { hash, route, page, navigate, onLink, positionPage } = useRoute(!!jsonResumeUrl);
  const { mode, view, params } = route;
  // Keep auto-play local to this mounted Viewer. A freshly opened file is
  // a different document, even when it has the same name as the last one.
  const [visits] = useState(() => ({
    remotes: new Set<string>(),
    files: new WeakSet<SourceDocument>(),
  }));
  const [file, setFile] = useState<SourceDocument>();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState('');
  const [paper, setPaper] = useState<boolean | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const activeSource = useRef<SourceDocument | 'welcome' | undefined>(undefined);
  const sample = useMemo(() => (mode === 'sample' ? parseDocument(sampleText) : undefined), [mode]);
  // Preserve existing #example bookmarks, including selections and filters,
  // without fetching the same resume on the public Viewer first.
  const destination = mode === 'example' ? exampleDestination(example, view, params) : undefined;
  useEffect(() => {
    if (destination) window.location.replace(destination);
  }, [destination]);
  const remote = useRemoteDocument(
    jsonResumeUrl || (mode === 'example' && !destination ? example?.url : undefined),
  );
  const source = mode === 'local' ? file : sample || remote.source;
  const welcome = route.welcome || (mode === 'local' && !file) || (mode === 'example' && !example);
  const selectedProfile = useMemo(() => {
    if (mode === 'host' && jsonResumeUrl) return profile;
    if (mode === 'example' && example?.palette) return { palette: example.palette };
  }, [mode, jsonResumeUrl, profile, example?.palette]);
  const resume = useMemo(
    () => (source ? buildResume(source, selectedProfile, mode === 'local') : undefined),
    [source, selectedProfile, mode],
  );
  const entry = resume?.byKey.get(params.detail);
  const title =
    resume && !welcome
      ? resume.local
        ? views[view]
        : (entry?.short || views[view]) + ' · ' + resume.name
      : 'Open a resume';
  useEffect(() => {
    if (remote.error && !welcome) onError?.(remote.error);
  }, [remote.error, onError, welcome]);
  useEffect(() => {
    const previous = document.title;
    document.title = title + ' · Resume Viewer';
    return () => {
      document.title = previous;
    };
  }, [title]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const notify = useCallback((message: string) => {
    window.clearTimeout(timer.current);
    setNotice(message);
    timer.current = window.setTimeout(() => setNotice(''), 2700);
  }, []);
  useEffect(() => {
    setDialog(null);
    setPaper(null);
  }, [mode, view, params.detail]);
  useEffect(() => {
    if (!resume || welcome) return;
    function keyboard(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        !e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector('dialog[open]')
      )
        return;
      const target = e.target as Element;
      if (
        target.closest('textarea,input,select,[contenteditable]') ||
        (target !== document.body && !page.current?.contains(target))
      )
        return;
      const shortcuts: Record<string, View> = {
        '1': 'infographic',
        '2': 'reader',
        '3': 'source',
        '4': 'timeline',
        '5': 'projects',
        '6': 'connections',
      };
      if (shortcuts[e.key]) {
        e.preventDefault();
        navigate(address(mode, shortcuts[e.key]));
      }
    }
    const before = () => flushSync(() => setPaper((old) => old ?? false));
    const after = () => setPaper(null);
    window.addEventListener('keydown', keyboard);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, [mode, resume, navigate, page, welcome]);
  const print = (full: boolean) => {
    flushSync(() => {
      setDialog(null);
      setPaper(full);
    });
    void document.fonts.ready.then(() => window.print());
  };
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify(label + ' copied');
    } catch {
      setDialog({ value, label });
    }
  }
  const link: Session['link'] = (view, params) => address(mode, view, params);
  const update: Session['update'] = (changes) => link(view, { ...params, ...changes });
  const closeEntry = () => {
    if (history.state?.viewer?.drawer && history.length > 1) history.back();
    else navigate(update({ detail: null }), true);
  };
  const renderReady = () => {
    // The server emits the welcome page without a URL fragment. Wait for
    // hydration to open the actual deep link before notifying the host.
    if (hash !== window.location.hash) return;
    positionPage();
    const next = welcome ? 'welcome' : source;
    if (activeSource.current !== next) {
      activeSource.current = next;
      onReady?.();
    }
  };
  const rootProps = { ref: page, tabIndex: -1, className: 'rv-page', onClick: onLink };
  // Dialogs, notices and the print sheet are siblings of .rv-page.
  // Give the whole document one inherited palette, including its first paint.
  const palette = welcome ? 'graphite' : resume?.palette || selectedProfile?.palette || 'graphite';
  const surface = (children: ReactNode) => (
    <div className="rv" data-palette={palette}>
      {children}
    </div>
  );
  if (welcome)
    return surface(
      <div {...rootProps}>
        <WelcomeUI
          example={example}
          publisher={publisher}
          reopen={mode === 'local'}
          canReturn={!!file}
          onForget={() => setFile(undefined)}
          onOpen={(doc) => {
            setFile(doc);
            navigate(address('local', 'reader'));
          }}
        />
        <ReadyUI onRender={renderReady} />
      </div>,
    );
  if (!resume)
    return surface(
      <div {...rootProps}>
        <main className="wrap rv-failure">
          {destination ? (
            <a className="text-link" href={destination}>
              Continue to {example?.name}’s resume
            </a>
          ) : remote.error ? (
            <>
              <h1>Unable to open this resume</h1>
              <p role="alert">{remote.error}</p>
              <div className="link-row">
                <button className="primary" onClick={remote.retry}>
                  Try again
                </button>
                {!jsonResumeUrl && (
                  <a className="text-link" href="#open">
                    Open another resume
                  </a>
                )}
              </div>
            </>
          ) : (
            <p role="status">Opening resume…</p>
          )}
        </main>
      </div>,
    );
  const identity =
    mode === 'sample' ? 'sample' : mode + '/' + (jsonResumeUrl || example?.url || '');
  const session: Session = {
    resume,
    opening:
      mode === 'local'
        ? {
            played: visits.files.has(resume.source),
            mark: () => {
              visits.files.add(resume.source);
            },
          }
        : {
            played: visits.remotes.has(identity),
            mark: () => {
              visits.remotes.add(identity);
            },
          },
    route,
    link,
    update,
    navigate,
    closeEntry,
    copy,
    notify,
    publisher,
    detail: (r) => update({ detail: r.key }),
    share: () => (resume.local ? setDialog('local') : void copy(window.location.href, 'Link')),
    print: () => setDialog('print'),
  };
  const dismiss = () => setDialog(null);
  return surface(
    <ViewerContext.Provider value={session}>
      <div {...rootProps} data-view={view}>
        <HeaderUI />
        <Suspense
          fallback={
            <main className="wrap rv-failure">
              <p role="status">Loading view…</p>
            </main>
          }
        >
          <CurrentViewUI key={identity} view={view} />
          <ReadyUI onRender={renderReady} />
        </Suspense>
        <FooterUI />
      </div>
      <div onClick={onLink}>
        {entry && <EntryUI key={entry.key} entry={entry} notice={notice} />}
        {dialog === 'print' && <PrintOptionsUI onClose={dismiss} onPrint={print} />}
        {dialog === 'local' && (
          <ModalUI compact title="This file stays in this tab" onClose={dismiss}>
            <p>
              A link cannot include a local file. You can print a copy or save the original JSON.
            </p>
            <div className="link-row">
              <button type="button" className="primary" onClick={session.print}>
                Print / PDF
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => download(resume.source.text)}
              >
                Save JSON
              </button>
            </div>
          </ModalUI>
        )}
        {dialog && typeof dialog === 'object' && (
          <ModalUI compact title={'Copy ' + dialog.label.toLowerCase()} onClose={dismiss}>
            <p>Use your device’s copy command.</p>
            <textarea aria-label={dialog.label} rows={8} readOnly value={dialog.value} />
          </ModalUI>
        )}
      </div>
      {!entry && (
        <div className="rv-notice" role="status" aria-live="polite">
          {notice}
        </div>
      )}
      <div className="rv-paper">{paper !== null && <PrintUI full={paper} />}</div>
    </ViewerContext.Provider>,
  );
}

export function ResumeViewerUI(props: ResumeViewerProps) {
  return (
    <Boundary onError={props.onError} palette={props.profile?.palette}>
      <ApplicationUI {...props} />
    </Boundary>
  );
}
