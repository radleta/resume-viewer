import { useCallback, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { parseRoute } from './RouteModel';

interface Position {
  scroll: number;
  focus?: string;
  list?: number;
  top?: number;
  left?: number;
}
export function useRoute(personal: boolean) {
  const onPush = useRef<(() => void) | undefined>(undefined);
  const page = useRef<HTMLDivElement>(null);
  const restore = useRef<Position | undefined>(undefined);
  const subscribe = useCallback((changed: () => void) => {
    // pushState and replaceState don't send a hashchange event.
    onPush.current = changed;
    const sync = () => {
      restore.current = window.history.state?.viewer?.position || { scroll: 0 };
      changed();
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      onPush.current = undefined;
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);
  // The URL fragment is client-only. Hydrate the server's initial view
  // before opening a deep link, without delaying client-only mounts.
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  const route = parseRoute(hash, personal);
  const navigate = useCallback(
    (next: string, replace = false) => {
      if (!next.startsWith('#')) return;
      const old = window.location.hash;
      if (old === next) return;
      const current = parseRoute(old, personal),
        target = parseRoute(next, personal);
      const same =
        target.mode === current.mode &&
        target.view === current.view &&
        !target.welcome &&
        !current.welcome;
      const root = page.current;
      const list = root?.querySelector('.event-list');
      const topics = root?.querySelector('.skills-list');
      const position: Position = {
        scroll: root?.scrollTop || 0,
        list: list?.scrollTop,
        top: topics?.scrollTop,
        left: topics?.scrollLeft,
        focus: document.activeElement?.closest('a[href^="#"]')?.getAttribute('href') || undefined,
      };
      const state = window.history.state || {};
      const viewer = { drawer: !!target.params.detail && same && !current.params.detail };
      if (!same) restore.current = { scroll: 0 };
      try {
        if (!replace)
          window.history.replaceState({ ...state, viewer: { ...state.viewer, position } }, '');
        window.history[replace ? 'replaceState' : 'pushState']({ ...state, viewer }, '', next);
        onPush.current?.();
      } catch {
        window.location.hash = next;
      }
    },
    [personal],
  );

  const onLink = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.shiftKey || e.metaKey || e.ctrlKey)
      return;
    const anchor = (e.target as Element).closest('a');
    const href = anchor?.getAttribute('href');
    if (!href?.startsWith('#') || anchor?.target) return;
    e.preventDefault();
    navigate(href);
  };
  const positionPage = useCallback(() => {
    const root = page.current;
    const state = restore.current;
    if (!root || !state) return;
    restore.current = undefined;
    const list = root.querySelector('.event-list');
    if (list && state.list !== undefined) list.scrollTop = state.list;
    const topics = root.querySelector('.skills-list');
    if (topics) {
      topics.scrollTop = state.top || 0;
      topics.scrollLeft = state.left || 0;
    }
    root.scrollTop = state.scroll;
    const focus =
      state.focus &&
      Array.from(root.querySelectorAll('a')).find((a) => a.getAttribute('href') === state.focus);
    if (!root.closest('.rv')?.querySelector('dialog[open]'))
      (focus || root).focus({ preventScroll: true });
  }, []);
  return { hash, route, page, navigate, onLink, positionPage };
}
