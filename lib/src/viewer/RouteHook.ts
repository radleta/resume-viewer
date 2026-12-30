import { useCallback, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { useViewerLayoutEffect } from './ViewerHook';
import { parseRoute } from './RouteModel';

interface Position {
  scroll?: number;
  section?: string;
  expanded?: string[];
  focus?: string;
  occurrence?: number;
  top?: number;
  left?: number;
}
// The same role may appear in the profile, a job heading and a skill chip.
// Remember which link opened the drawer so the return key lands there too.
function linksFor(root: HTMLElement, href: string) {
  return Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href="' + CSS.escape(href) + '"]'));
}

// Preserve existing share links when a chart moves further down the page.
function anchor(route: ReturnType<typeof parseRoute>) {
  const { section, org, year, group, line } = route.params;
  if (section || route.view !== 'infographic') return section;
  if (route.params.pair !== undefined) return 'together';
  if (org !== undefined) return 'organizations';
  if (year !== undefined || line !== undefined) return 'growth';
  if (group !== undefined) return 'skills';
}

function showChapter(root: HTMLElement, section: string, smooth: boolean) {
  const destination = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter]')).find(
    (el) => el.dataset.chapter === section,
  );
  if (!destination) return false;
  if (destination instanceof HTMLDetailsElement) destination.open = true;
  requestAnimationFrame(() => {
    if (!destination.isConnected) return;
    const target = destination.querySelector<HTMLElement>(':scope > summary') || destination;
    if (target === destination) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    const animate = smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    destination.scrollIntoView({ block: 'start', behavior: animate ? 'smooth' : 'instant' });
  });
  return true;
}

export function useRoute(personal: boolean) {
  const onPush = useRef<(() => void) | undefined>(undefined);
  const page = useRef<HTMLDivElement>(null);
  const restore = useRef<Position | undefined>(undefined);
  const first = useRef(true);

  // A host opting into a constrained height owns its scroll surface. On the
  // standalone pages let the browser scroll the document, including the footer.
  useViewerLayoutEffect(() => {
    const root = page.current;
    if (!root) return;
    const bar = root.querySelector<HTMLElement>('.header');
    const resize = () => {
      const height = getComputedStyle(root).getPropertyValue('--resume-viewer-height').trim();
      root.toggleAttribute('data-bounded', Boolean(height && height !== 'auto'));
      if (bar?.offsetHeight) root.style.setProperty('--header-size', bar.offsetHeight + 'px');
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    // Applying the optional height after mount resizes the host first. The
    // inner page can retain its document height until data-bounded is set.
    const host = root.closest('.rv');
    if (host) observer.observe(host);
    if (bar) observer.observe(bar);
    return () => observer.disconnect();
  });
  useViewerLayoutEffect(() => {
    if (!page.current || page.current.hasAttribute('data-bounded')) return;
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);
  const subscribe = useCallback(
    (changed: () => void) => {
      // pushState and replaceState don't send a hashchange event.
      onPush.current = changed;
      const sync = () => {
        const target = parseRoute(window.location.hash, personal);
        restore.current = window.history.state?.viewer?.position || {
          scroll: 0,
          section: anchor(target),
        };
        changed();
      };
      window.addEventListener('popstate', sync);
      window.addEventListener('hashchange', sync);
      return () => {
        onPush.current = undefined;
        window.removeEventListener('popstate', sync);
        window.removeEventListener('hashchange', sync);
      };
    },
    [personal],
  );
  // The URL fragment is client-only. Hydrate the server's initial view
  // before opening a deep link, without delaying client-only mounts.
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  const route = parseRoute(hash, personal);
  const navigate = useCallback(
    (next: string, replace = false, source?: HTMLAnchorElement) => {
      if (!next.startsWith('#')) return;
      const old = window.location.hash;
      const target = parseRoute(next, personal);
      if (old === next) {
        // A reader can scroll away from a bookmarked section and use the
        // same link again. No new history entry is necessary.
        if (!replace && target.params.section && page.current)
          showChapter(page.current, target.params.section, true);
        return;
      }
      const current = parseRoute(old, personal);
      const same =
        target.mode === current.mode &&
        target.view === current.view &&
        !target.welcome &&
        !current.welcome;
      const root = page.current;
      const topics = root?.querySelector('.skills-list');
      const active = source ?? document.activeElement?.closest<HTMLAnchorElement>('a[href^="#"]');
      const focus = active?.getAttribute('href') || undefined;
      const position: Position = {
        scroll: root?.hasAttribute('data-bounded') ? root.scrollTop : window.scrollY,
        expanded: Array.from(
          root?.querySelectorAll<HTMLDetailsElement>('details[open][data-chapter]') ?? [],
          (d) => d.dataset.chapter!,
        ),
        top: topics?.scrollTop,
        left: topics?.scrollLeft,
        focus,
        occurrence:
          !replace && root && active && focus ? linksFor(root, focus).indexOf(active) : undefined,
      };
      const state = window.history.state || {};
      const viewer = { drawer: !!target.params.detail && same && !current.params.detail };
      // Changing a chart selection updates the share URL in place. Only
      // a deliberate jump to another section should move the page.
      if (!same || (!replace && current.params.section !== target.params.section))
        restore.current = { scroll: 0, section: anchor(target) };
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
    navigate(href, false, anchor ?? undefined);
  };
  const positionPage = useCallback(() => {
    const root = page.current;
    if (!root) return;
    const state =
      restore.current ||
      (first.current ? { section: anchor(parseRoute(window.location.hash, personal)) } : undefined);
    first.current = false;
    if (!state) return;
    restore.current = undefined;
    if (state.expanded) {
      for (const detail of root.querySelectorAll<HTMLDetailsElement>('details[data-chapter]'))
        detail.open = state.expanded.includes(detail.dataset.chapter!);
    }
    if (state.section && showChapter(root, state.section, state.scroll !== undefined)) return;
    if (state.scroll === undefined) return;
    const topics = root.querySelector('.skills-list');
    if (topics) {
      topics.scrollTop = state.top || 0;
      topics.scrollLeft = state.left || 0;
    }
    if (root.hasAttribute('data-bounded')) root.scrollTop = state.scroll;
    else window.scrollTo({ top: state.scroll, behavior: 'instant' });
    const links = state.focus ? linksFor(root, state.focus) : [];
    const focus = links[state.occurrence ?? 0] || links[0];
    if (!root.closest('.rv')?.querySelector('dialog[open]'))
      (focus || root).focus({ preventScroll: true });
  }, [personal]);
  return { hash, route, page, navigate, onLink, positionPage };
}
