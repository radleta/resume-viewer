import { timer } from 'd3';
import { useEffect, useRef, useState } from 'react';
import { movieFrame, type Movie } from './MovieModel';

export function useMovieClock(movie: Movie, play: boolean) {
  const [ms, setMs] = useState(play ? 0 : movie.total);
  const [manual, setManual] = useState<number>();
  const [running, setRunning] = useState(play);
  const [rate, setRate] = useState(1);
  const [revision, restart] = useState(0);
  const [visible, setVisible] = useState(!document.hidden);
  const position = useRef(ms);
  const seek = (value: number, resume = false, chapter?: number) => {
    setManual(chapter);
    position.current = value;
    setMs(value);
    setRunning(resume && value < movie.total);
    restart((n) => n + 1);
  };
  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      if (reduce.matches) setRunning(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    reduce.addEventListener('change', onMotion);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      reduce.removeEventListener('change', onMotion);
    };
  }, []);
  useEffect(() => {
    if (!running || !visible) return;
    const start = position.current;
    const clock = timer((elapsed) => {
      const value = Math.min(movie.total, start + elapsed * rate);
      position.current = value;
      setMs(value);
      if (value >= movie.total) {
        clock.stop();
        setRunning(false);
      }
    });
    return () => clock.stop();
  }, [movie, rate, running, visible, revision]);
  return {
    frame: movieFrame(movie, ms, manual),
    seek,
    running,
    rate,
    setRate,
    toggle: () => {
      if (ms >= movie.total) seek(0, true);
      else if (running) setRunning(false);
      else seek(ms, true);
    },
  };
}
