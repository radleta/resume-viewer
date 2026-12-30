import { useRef } from 'react';
import { useViewerLayoutEffect } from '../ViewerHook';
import { landingMs } from './MovieModel';

// The final camera move belongs to the actual interactive chart. Animate
// from the movie's last screen coordinates into the normal document layout.
// No delayed navigation, duplicate control set or second modal to dismiss.
export function useLanding(presenting: boolean) {
  const chart = useRef<HTMLElement>(null);
  const arrival = useRef<{ origin: DOMRect; rate: number } | undefined>(undefined);
  useViewerLayoutEffect(() => {
    const night = chart.current;
    const destination = night?.querySelector<HTMLElement>('.chart .plot');
    const sky = night?.querySelector<HTMLElement>('.landing-sky');
    if (!night || !destination || !sky || presenting || !arrival.current) return;
    const { origin, rate } = arrival.current;
    arrival.current = undefined;
    const page = night.closest<HTMLElement>('.rv-page')!;
    if (page.hasAttribute('data-bounded')) page.scrollTop = 0;
    else if (night.getBoundingClientRect().top < 0)
      page.scrollIntoView({ block: 'start', behavior: 'instant' });
    night.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !destination.animate) return;
    const rect = destination.getBoundingClientRect();
    const panel = night.getBoundingClientRect();
    if (!rect.width || !rect.height || !origin.width || !origin.height) return;
    const options = { duration: landingMs / rate, easing: 'cubic-bezier(.23,.76,.23,1)' };
    night.classList.add('arriving');
    const fly = destination.animate(
      [
        {
          transformOrigin: '0 0',
          transform: `translate(${origin.left - rect.left}px,${origin.top - rect.top}px) scale(${origin.width / rect.width},${origin.height / rect.height})`,
        },
        { transformOrigin: '0 0', transform: 'none' },
      ],
      options,
    );
    const reveal = sky.animate(
      [
        {
          transformOrigin: '0 0',
          transform: `translate(${-panel.left}px,${-panel.top}px) scale(${window.innerWidth / panel.width},${window.innerHeight / panel.height})`,
          opacity: 1,
        },
        { transformOrigin: '0 0', transform: 'none', opacity: 0.9, offset: 0.64 },
        { transformOrigin: '0 0', transform: 'none', opacity: 0 },
      ],
      options,
    );
    const done = () => night.classList.remove('arriving');
    fly.onfinish = done;
    return () => {
      fly.cancel();
      reveal.cancel();
      done();
    };
  }, [presenting]);
  return { chart, arrival };
}
