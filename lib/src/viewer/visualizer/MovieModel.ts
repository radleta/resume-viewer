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
// Map one continuously moving playhead onto calendar dates. For long careers
// the last six years get the largest share of the running time. Shorter spans
// blend toward an even pace. Hermite interpolation keeps velocity continuous
// at the boundaries, even where several jobs start on the same day.
function calendarClock(start: number, end: number, duration: number) {
  const years = end - start;
  if (!years) return { dateAt: () => start, timeAt: () => 0 };
  const strength = clamp((years - 6) / 16);
  const yearsAt = [start, end - 16, end - 6, end].filter((y, i) => i === 0 || y > start);
  const weights = [0];
  for (let i = 1; i < yearsAt.length; i++) {
    const age = end - yearsAt[i];
    const pace = age >= 16 ? 0.5 : age >= 6 ? 0.6 : 13 / 6;
    weights.push(weights[i - 1] + (yearsAt[i] - yearsAt[i - 1]) * (1 + strength * (pace - 1)));
  }
  const times = weights.map((w) => (duration * w) / weights[weights.length - 1]);
  const rates = times.slice(1).map((t, i) => (yearsAt[i + 1] - yearsAt[i]) / (t - times[i]));
  const derivative = times.map((_, i) => {
    if (!i) return rates[0] * (rates.length === 1 ? 1.18 : 1);
    if (i === rates.length) return rates[i - 1] * (rates.length === 1 ? 0.82 : 0.92);
    return 2 / (1 / rates[i - 1] + 1 / rates[i]);
  });
  const dateAt = (ms: number) => {
    if (ms <= 0) return start;
    if (ms >= duration) return end;
    const i = times.findIndex((t) => ms < t) - 1;
    const dt = times[i + 1] - times[i],
      t = (ms - times[i]) / dt;
    return (
      yearsAt[i] +
      (yearsAt[i + 1] - yearsAt[i]) * t * t * (3 - 2 * t) +
      dt * t * (1 - t) * ((1 - t) * derivative[i] - t * derivative[i + 1])
    );
  };
  function timeAt(date: number) {
    if (date <= start) return 0;
    if (date >= end) return duration;
    let a = 0,
      b = duration;
    for (let i = 0; i < 36; i++) {
      const m = (a + b) / 2;
      if (dateAt(m) < date) a = m;
      else b = m;
    }
    return b;
  }
  return { dateAt, timeAt };
}

export const landingMs = 560;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

// Keep an addressable chapter for every record. Caption changes run on a
// separate clock so closely spaced or simultaneous starts never flash by.
function captions(chapters: Chapter[], duration: number) {
  const groups: { at: number; index: number; size: number }[] = [];
  for (let i = 0; i < chapters.length; ) {
    const { entry, at } = chapters[i];
    let j = i + 1;
    while (j < chapters.length) {
      const a = chapters[j - 1].entry,
        b = chapters[j].entry;
      const sameCompany =
        a.job && b.job && normalize(a.name) === normalize(b.name) && b.start <= a.stop + 0.15;
      const closeProjects = !a.job && !b.job && b.start - entry.start <= 0.55;
      if (!sameCompany && !closeProjects) break;
      j++;
    }
    groups.push({ at, index: i, size: j - i });
    i = j;
  }
  const beats: typeof groups = [];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i],
      last = beats[beats.length - 1];
    if (last && (g.at - last.at < 1690 || duration - g.at < 1580)) continue;
    // When starts cluster, give a sustained role precedence over a short
    // assignment. Its caption still waits for the true start date.
    const next = groups[i + 1];
    if (last && next && next.at - g.at < 660 && duration - next.at >= 1580) {
      const a = chapters[g.index].entry,
        b = chapters[next.index].entry;
      if (b.job && (!a.job || next.size > g.size || b.stop - b.start > a.stop - a.start + 0.5))
        continue;
    }
    beats.push(g);
  }
  return beats;
}

export function makeMovie(entries: Dated[]) {
  const list = [...entries].sort(
    (a, b) =>
      a.start - b.start || Number(b.job) - Number(a.job) || b.stop - a.stop || a.idx - b.idx,
  );
  const span = dateRange(list);
  const start = list[0]?.start ?? 0;
  const end = list.reduce((last, r) => Math.max(last, r.stop), start);
  const starts = new Set(list.map((r) => Math.floor(r.start * 12 + 1e-8))).size;
  const total =
    Math.min(30, Math.max(8, Math.ceil(7 + 0.55 * (end - start) + Math.sqrt(starts)))) * 1000;
  const pullback = total - Math.min(2000, total * 0.16);
  const { dateAt, timeAt } = calendarClock(start, end, pullback);
  const chapters = list.map((entry) => ({
    entry,
    at: timeAt(entry.start),
    skills: chapterSkills(entry),
  }));
  const beats = captions(chapters, pullback);
  return {
    list,
    chapters,
    beats,
    start,
    end,
    span,
    pullback,
    total,
    dateAt,
    timeAt,
    jobs: list.filter((r) => r.job).length,
  };
}
export type Movie = ReturnType<typeof makeMovie>;
const find = bisector((c: { at: number }) => c.at).right;
export function movieFrame(movie: Movie, elapsed: number, manual?: number) {
  const ms = Math.max(0, Math.min(elapsed, movie.total));
  const beat = Math.max(0, find(movie.beats, ms) - 1);
  const selected = movie.beats[beat];
  const index = manual ?? selected.index;
  const chapter = movie.chapters[index];
  const date = movie.dateAt(ms);
  const outro = ms >= movie.pullback && manual === undefined;
  const approach = easeQuadOut(clamp(ms / 800));
  const settle = easeCubicInOut(
    clamp((ms - movie.pullback) / (movie.total - movie.pullback - landingMs)),
  );
  const next = movie.beats[beat + 1]?.at ?? movie.pullback;
  const titleOpacity = outro
    ? clamp((ms - movie.pullback) / 440) * (1 - clamp((settle - 0.45) / 0.5))
    : Math.min(beat === 0 ? 1 : clamp((ms - selected.at) / 230), clamp((next - ms) / 210));
  return {
    ms,
    outro,
    index,
    entry: chapter.entry,
    date,
    approach,
    settle,
    titleOpacity,
    draw: manual !== undefined ? 1 : easeQuadOut(clamp((ms - chapter.at) / 340)),
    zoom: (0.88 + 0.12 * approach) * (1 - settle),
    finished: ms >= movie.total,
    size: manual === undefined ? selected.size : 1,
  };
}
export type Frame = ReturnType<typeof movieFrame>;

// Captions refer to the named role or group. The secondary line describes
// what else was underway at the actual playhead date, including overlaps.
export function movieContext(movie: Movie, frame: Frame) {
  const { entry, outro, index, date } = frame;
  if (outro)
    return [
      movie.jobs ? 'Arcs show roles' : '',
      movie.jobs < movie.list.length ? 'Diamonds mark projects' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const active = movie.list.filter(
    (r) =>
      r !== entry &&
      r.job &&
      r.start <= date &&
      r.stop >= date &&
      (!entry.job || normalize(r.name) !== normalize(entry.name)),
  );
  if (active.length)
    return (
      (date > entry.stop ? 'Active · ' : 'Also active · ') +
      [...new Set(active.map((r) => r.short))].slice(0, 3).join(' · ')
    );
  if (date > entry.stop) {
    const next = movie.list.find((r) => r.start > date);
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
