import { useEffect, useState } from 'react';
import { parseDocument, requestText, type SourceDocument } from './DocumentModel';

export function useRemoteDocument(url?: string) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    url: string;
    attempt: number;
    source?: SourceDocument;
    error?: string;
  }>();
  useEffect(() => {
    if (!url) return;
    let live = true;
    const endpoint = url;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    async function read() {
      try {
        const text = await requestText(endpoint, controller.signal);
        if (live) setLoaded({ url: endpoint, attempt, source: parseDocument(text) });
      } catch (err) {
        if (live)
          setLoaded({
            url: endpoint,
            attempt,
            error: controller.signal.aborted
              ? 'The request took too long.'
              : err instanceof Error
                ? err.message
                : 'Unable to open the resume.',
          });
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void Promise.resolve().then(() => {
      if (live) void read();
    });
    return () => {
      live = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [url, attempt]);
  const result = loaded?.url === url && loaded?.attempt === attempt ? loaded : undefined;
  return { source: result?.source, error: result?.error, retry: () => setAttempt((n) => n + 1) };
}
