import { bisector } from 'd3';
import { smooth } from '../timeline/CurveModel';
import { calendar, months } from '../CalendarModel';
import { nameOf, normalize, type Dated } from '../ResumeModel';
import { dateRange } from '../timeline/TimelineModel';

type Chapter = { entry: Dated; at: number; off: number };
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
  for (let i = 0; i < chapters.length;) {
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
  // Projects get their own cue below the axis. While a role is active,
  // keep the headline on that role. If a second role ends, return to the
  // continuing role rather than implying its work ended as well.
  const roles = groups.filter((g) => chapters[g.index].entry.job);
  const until = (g: (typeof groups)[number]) =>
    chapters.slice(g.index, g.index + g.size).reduce((last, c) => Math.max(last, c.off), g.at);
  const ends = new Map(roles.map((g) => [g, until(g)]));
  const activeAt = (at: number) => roles.find((g) => g.at <= at && ends.get(g)! > at);
  const primary = groups.filter((g) => chapters[g.index].entry.job || !activeAt(g.at));
  const titles: typeof groups = [];
  for (let i = 0; i < primary.length; i++) {
    const g = primary[i];
    const next = primary[i + 1];
    // The three-year window can open midway through several jobs.
    if (!g.at && next && !next.at && chapters[next.index].entry.job) continue;
    titles.push(g);
    const end = ends.get(g);
    if (!end || end >= (next?.at ?? duration) - 1690) continue;
    const ongoing = activeAt(end);
    if (ongoing && ends.get(ongoing)! > end + 1580) titles.push({ ...ongoing, at: end });
  }
  const beats: typeof groups = [];
  for (let i = 0; i < titles.length; i++) {
    const g = titles[i],
      last = beats[beats.length - 1];
    if (last && (g.at - last.at < 1690 || duration - g.at < 1580)) continue;
    // When starts cluster, give a sustained role precedence over a short
    // assignment. Its caption still waits for the true start date.
    const next = titles[i + 1];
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

// Keep one date for every stroke. Lend some time to very short intervals,
// easing into the slower rate before their starts and easing away after their ends.
type Slot = { on: number; off: number; start: number; stop: number; open: boolean };
function pace(base: { recent: boolean; pull: number; records: Slot[] }, pull: number) {
  const windows = new Map<string, { weight: number; progress: (ms: number) => number }>();
  for (const p of base.records) {
    if (p.open || p.start === p.stop || p.on < 0) continue;
    const d = p.off - p.on;
    const spare = (base.recent ? 1530 : 830) - d * 0.75;
    if (d <= 0 || spare <= 0) continue;
    const shoulder = Math.min(d * 0.55, 180, p.on, base.pull - p.off);
    if (shoulder <= 0) continue;
    const key = [p.on, p.off].join('/');
    const ramp = (t: number) => t * t * t * (1 - t / 2);
    const weight = spare * (1 + shoulder / d);
    function progress(ms: number) {
      if (ms <= p.on - shoulder) return 0;
      if (ms >= p.off + shoulder) return 1;
      if (ms < p.on) return (shoulder * ramp(1 + (ms - p.on) / shoulder)) / (d + shoulder);
      if (ms > p.off) return 1 - (shoulder * ramp(1 - (ms - p.off) / shoulder)) / (d + shoulder);
      return (ms - p.on + shoulder / 2) / (d + shoulder);
    }
    windows.set(key, { weight, progress });
  }
  const all = [...windows.values()];
  const demand = all.reduce((s, w) => s + w.weight, 0);
  const spare = Math.min(pull * 0.34, demand);
  const ratio = demand ? spare / demand : 0;
  const timeAt = (t: number) =>
    ((pull - spare) * t) / base.pull +
    all.reduce((s, w) => s + ratio * w.weight * w.progress(t), 0);
  function sourceTime(ms: number) {
    if (!all.length) return (ms * base.pull) / pull;
    if (ms <= 0) return 0;
    if (ms >= pull) return base.pull;
    let lo = 0,
      hi = base.pull;
    for (let i = 0; i < 36; i++) {
      const t = (lo + hi) * 0.5;
      if (timeAt(t) < ms) lo = t;
      else hi = t;
    }
    return (lo + hi) * 0.5;
  }
  return { timeAt, sourceTime };
}

// The closer view is a slice of the same calendar. Runs already in progress
// enter from the left, and seeking to a chapter uses the inverse mapping.
export function makeMovie(entries: Dated[], recent = false) {
  const all = [...entries].sort(
    (a, b) =>
      a.start - b.start || Number(b.job) - Number(a.job) || b.stop - a.stop || a.idx - b.idx,
  );
  const span = dateRange(all, undefined, recent ? 'years' : 'all');
  const first = all[0]?.start ?? 0;
  const start = recent ? Math.max(first, span[0]) : first;
  const list = recent ? all.filter((r) => r.stop >= start) : all;
  const end = all.reduce((last, r) => Math.max(last, r.stop), start);
  const starts = new Set(all.map((r) => Math.floor(r.start * 12 + 1e-8))).size;
  const full =
    Math.min(30, Math.max(8, Math.ceil(7 + 0.55 * (end - first) + Math.sqrt(starts)))) * 1000;
  const source = full - Math.min(2000, full * 0.16);
  const clock = calendarClock(first, end, source);
  const total = recent ? 16000 : full;
  const pullback = recent
    ? 14500
    : total - Math.min(list.some((r) => !r.job) ? 2200 : 2000, total * 0.16);
  const from = clock.timeAt(start),
    pull = recent ? 10600 : source;
  const local = (date: number) => clamp((clock.timeAt(date) - from) / (source - from || 1)) * pull;
  const records = list
    .filter((r) => !r.job && r.start >= start)
    .map((r) => ({
      start: r.start,
      stop: r.stop,
      open: r.open,
      on: local(r.start),
      off: local(r.stop),
    }));
  const timing = pace({ records, pull, recent }, pullback);
  const timeAt = (date: number) => timing.timeAt(local(date));
  const dateAt = (ms: number) =>
    ms <= 0
      ? start
      : ms >= pullback
        ? end
        : clock.dateAt(from + ((source - from) * timing.sourceTime(ms)) / pull);
  const chapters = list.map((entry) => ({
    entry,
    at: timeAt(entry.start),
    off: timeAt(entry.stop),
    skills: chapterSkills(entry),
  }));
  const beats = captions(chapters, pullback);
  const projects = chapters.filter((c) => !c.entry.job);
  const cues: { start: number; at: number; through: number; items: Dated[] }[] = [];
  for (const p of projects) {
    let group = cues[cues.length - 1];
    if (!group || p.at - group.start > 1080) {
      group = { start: p.at, at: p.at, through: 0, items: [] };
      cues.push(group);
    }
    group.items.push(p.entry);
    group.at = p.at;
    group.through = Math.max(group.through, p.at + 1960, p.entry.open ? 0 : p.off + 380);
  }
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
    recent,
    cues,
    projects,
    byKey: new Map(chapters.map((c) => [c.entry.key, c])),
    jobs: list.length - projects.length,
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
  const settle = smooth((ms - movie.pullback) / (movie.total - movie.pullback - landingMs));
  const tip = smooth(
    (ms - movie.pullback - 100) / Math.min(760, movie.total - movie.pullback - landingMs - 100),
  );
  const next = movie.beats[beat + 1]?.at ?? movie.pullback;
  const titleOpacity = outro
    ? clamp((ms - movie.pullback) / 440) * (1 - clamp((settle - 0.45) / 0.5))
    : Math.min(beat === 0 ? 1 : clamp((ms - selected.at) / 230), clamp((next - ms) / 210));
  return {
    ms,
    outro,
    index,
    // Returning to an earlier role caption must not rewind the chapter controls.
    chapterIndex: manual ?? Math.max(0, find(movie.chapters, ms) - 1),
    entry: chapter.entry,
    date,
    inner: movie.dateAt(ms - 155),
    tip,
    settle,
    titleOpacity,
    zoom: movie.recent ? 0 : 1 - settle,
    finished: ms >= movie.total,
    size: manual === undefined ? selected.size : 1,
  };
}
export type Frame = ReturnType<typeof movieFrame>;

// The cue names only projects whose starts have actually been crossed.
export function projectCue(movie: Movie, ms: number) {
  const i = find(movie.cues, ms) - 1;
  if (i < 0 || ms >= movie.pullback) return;
  const group = movie.cues[i];
  const next = movie.cues[i + 1]?.at ?? movie.pullback;
  const end = Math.min(group.through, next);
  if (ms < end)
    return {
      items: group.items,
      opacity: smooth((ms - group.at) / 285) * smooth((end - ms) / 275),
    };
  const items = movie.projects.filter((p) => p.at <= group.at && p.off >= ms).map((p) => p.entry);
  if (items.length) return { items, opacity: smooth((ms - end) / 340) * smooth((next - ms) / 295) };
}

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
