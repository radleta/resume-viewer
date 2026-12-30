import { bisector, easeCubicInOut, easeQuadOut } from 'd3';
import { calendar, months } from '../CalendarModel';
import { nameOf, normalize, type Dated } from '../ResumeModel';
import { dateRange } from '../timeline/TimelineModel';

type Chapter = { entry: Dated; at: number };
function chapterSkills({ item, tags, start, stop }: Dated) {
  const bounds = new Map<string, { start: number; end: number }[]>();
  for (const value of [...(item.skills || []), ...(item.keywords || [])]) {
    if (typeof value === 'string') continue;
    const name = normalize(nameOf(value));
    const spans = bounds.get(name) || [];
    spans.push({
      start: value.startDate?.trim() ? (calendar(value.startDate)?.at ?? Infinity) : start,
      end: value.endDate?.trim() ? (calendar(value.endDate)?.at ?? -Infinity) : stop,
    });
    bounds.set(name, spans);
  }
  return tags.map((tag) => ({ tag, spans: bounds.get(normalize(tag)) }));
}
export const openingMs = 2300;
const pullbackMs = 3500;

// Time advances on one calendar for all roles, including concurrent jobs.
// Allow a minimum reading interval for each entry, even for same-day starts.
export function makeMovie(entries: Dated[]) {
  const list = [...entries].sort(
    (a, b) =>
      a.start - b.start || Number(b.job) - Number(a.job) || b.stop - a.stop || a.idx - b.idx,
  );
  const span = dateRange(list);
  const start = list[0]?.start ?? 0;
  const end = list.reduce((last, r) => Math.max(last, r.stop), start);
  let clock = openingMs;
  const chapters = list.map((entry, i) => {
    const at = clock;
    const next = list[i + 1]?.start ?? end;
    const words = entry.short.length + entry.position.length;
    const reading = (entry.job ? 3300 : 2400) + Math.min(1200, Math.max(0, words - 32) * 26);
    const length = reading + Math.round(Math.min(2200, (next - entry.start) * 420));
    clock += length;
    return { entry, at, length, next, skills: chapterSkills(entry) };
  });
  return {
    list,
    chapters,
    start,
    end,
    span,
    pullback: clock,
    total: clock + pullbackMs,
    jobs: list.filter((r) => r.job).length,
  };
}
export type Movie = ReturnType<typeof makeMovie>;
const find = bisector((c: Chapter) => c.at).right;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
export function movieFrame(movie: Movie, elapsed: number) {
  const ms = Math.max(0, Math.min(elapsed, movie.total));
  const intro = ms < openingMs;
  const outro = ms >= movie.pullback;
  const index = Math.max(0, find(movie.chapters, ms) - 1);
  const chapter = movie.chapters[index];
  const { entry, at, length, next } = chapter;
  const t = clamp((ms - at) / length);
  const reveal = easeCubicInOut(clamp((t - 0.08) / 0.87));
  const date = entry.start + (next - entry.start) * reveal;
  const draw = easeQuadOut(clamp((ms - at) / 620));
  const approach = easeCubicInOut(clamp((ms - 190) / (openingMs + 310)));
  const settle = easeCubicInOut(clamp((ms - movie.pullback) / pullbackMs));
  const titleOpacity = intro
    ? clamp(ms / 560) * clamp((openingMs - ms) / 430)
    : outro
      ? clamp((ms - movie.pullback) / 680)
      : Math.min(draw, clamp((1 - t) * 8));
  return {
    ms,
    intro,
    outro,
    index,
    entry,
    date,
    draw,
    approach,
    settle,
    titleOpacity,
    zoom: approach * (1 - settle),
    finished: ms >= movie.total,
  };
}
export type Frame = ReturnType<typeof movieFrame>;

// Caption the date actually on screen, including gaps and concurrent roles.
// Skills with their own dates must not appear before their first use.
export function movieContext(movie: Movie, frame: Frame) {
  const { entry, intro, outro, index, date } = frame;
  if (intro || outro)
    return [
      movie.jobs ? 'Arcs show roles' : '',
      movie.jobs < movie.list.length ? 'Diamonds mark projects' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const active = movie.list.slice(0, index).filter((r) => r.job && r.stop >= date);
  if (active.length) {
    return (
      (date > entry.stop ? 'Active · ' : 'Also active · ') +
      [...new Set(active.map((r) => r.short))].join(' · ')
    );
  }
  if (date > entry.stop) {
    const next = movie.list[index + 1];
    return next ? 'Next · ' + next.short : '';
  }
  return movie.chapters[index].skills
    .filter(({ spans }) => !spans || spans.some((s) => date >= s.start && date <= s.end))
    .slice(0, 3)
    .map((s) => s.tag)
    .join(' · ');
}

export function monthLabel(at: number) {
  const year = Math.floor(at);
  return months[Math.min(11, Math.floor((at - year) * 12 + 1e-8))] + ' ' + year;
}
export function movieTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
