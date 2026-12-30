import { useId, useRef, useState, type ReactNode } from 'react';
import { useViewer, useViewerLayoutEffect } from './ViewerHook';
import { IconUI } from './IconUI';

interface Chapter {
  id: string;
  title: string;
  node: HTMLElement;
  parent?: string;
}

// Read the sections that actually rendered, including optional resume fields.
// Only explicit jumps change the URL. Reading down the page creates no history.
export function ReadingUI({ children }: { children: ReactNode }) {
  const { resume, route, update } = useViewer();
  const root = useRef<HTMLDivElement>(null);
  const contents = useRef<HTMLElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [current, setCurrent] = useState('');
  const [open, setOpen] = useState(false);
  const selected = chapters.find((c) => c.id === current) || chapters[0];

  useViewerLayoutEffect(() => {
    const holder = root.current!;
    const page = holder.closest<HTMLElement>('.rv-page')!;
    const bar = page.querySelector<HTMLElement>('.header');
    const nodes = Array.from(holder.querySelectorAll<HTMLElement>('[data-chapter]'));
    const sections = nodes.map((node) => ({
      node,
      id: node.dataset.chapter!,
      title: node.dataset.label!,
      parent: node.parentElement?.closest<HTMLElement>('[data-chapter]')?.dataset.chapter,
    }));
    setChapters(sections);
    if (sections.length < 3) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const bounded = page.hasAttribute('data-bounded');
      const fixed = (bar?.offsetHeight || 0) + (control.current?.offsetHeight || 0);
      const top = (bounded ? page.getBoundingClientRect().top : 0) + fixed;
      const height = bounded ? page.clientHeight : window.innerHeight;
      const threshold = top + Math.min(100, height * 0.14);
      const rect = holder.getBoundingClientRect();
      const scroll = bounded ? page.scrollTop : window.scrollY;
      const end = (bounded ? page.scrollHeight : document.documentElement.scrollHeight) - height;
      // The chapters follow document order. Check just a few positions per
      // frame even for a resume with hundreds of jobs.
      let low = 0,
        high = sections.length;
      while (low + 1 < high) {
        const mid = (low + high) >>> 1;
        if (sections[mid].node.getBoundingClientRect().top <= threshold) low = mid;
        else high = mid;
      }
      if (end > 1 && scroll >= end - 2) {
        const last = sections[sections.length - 1].node;
        const focused = sections.findIndex(
          (s) =>
            s.node === document.activeElement ||
            s.node.querySelector(':scope > summary') === document.activeElement,
        );
        if (focused >= low && sections[focused].node.getBoundingClientRect().top >= top - 2)
          low = focused;
        else if (!(last instanceof HTMLDetailsElement) || last.open) low = sections.length - 1;
        else low = Math.max(low, sections.length - 2);
      }
      setCurrent(sections[low].id);
      const progress = Math.min(
        1,
        Math.max(0, (top - rect.top) / Math.max(1, rect.height - height + fixed)),
      );
      holder.style.setProperty('--read-progress', String(progress));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(holder);
    observer.observe(page);
    if (bar) observer.observe(bar);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    page.addEventListener('scroll', schedule, { passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
      page.removeEventListener('scroll', schedule);
    };
  }, [resume, route.view]);

  useViewerLayoutEffect(() => {
    const box = list.current;
    const chosen = box?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!chosen || !box) return;
    function align() {
      if (!box || !chosen?.offsetHeight) return;
      const middle = chosen.offsetTop + chosen.offsetHeight / 2;
      box.style.setProperty('--read-dot', middle + 'px');
      if (middle < box.scrollTop + 16 || middle > box.scrollTop + box.clientHeight - 16)
        box.scrollTop = middle - box.clientHeight / 2;
    }
    align();
    const observer = new ResizeObserver(align);
    observer.observe(box);
    observer.observe(chosen);
    return () => observer.disconnect();
  }, [selected, open]);

  useViewerLayoutEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!contents.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      control.current?.focus();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const show = chapters.length >= 3;
  return (
    <div ref={root} className={'reading' + (show ? ' guided' : '')}>
      {show && (
        <nav
          ref={contents}
          className={'contents' + (open ? ' expanded' : '')}
          aria-label="On this page"
        >
          <span className="index-title">On this page</span>
          <button
            type="button"
            className="current-section"
            ref={control}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={id}
          >
            <span>On this page</span>
            <strong>{selected?.title}</strong>
            <IconUI name={open ? 'up' : 'down'} size={16} />
          </button>
          <div className="contents-list" id={id} ref={list}>
            {chapters.map((ch) => {
              const here = selected?.id === ch.id;
              const branch = selected?.parent === ch.id;
              if (ch.parent && ch.parent !== selected?.parent && ch.parent !== selected?.id)
                return null;
              return (
                <a
                  key={ch.id}
                  className={ch.parent ? 'sub' : branch ? 'branch' : ''}
                  aria-current={here ? 'location' : undefined}
                  href={update({ section: ch.id })}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    setOpen(false);
                  }}
                >
                  {ch.title}
                </a>
              );
            })}
          </div>
        </nav>
      )}
      <div className="story-body">{children}</div>
    </div>
  );
}
