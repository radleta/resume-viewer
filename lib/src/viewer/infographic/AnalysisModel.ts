import { KeyStatsAnalyzer } from '../../analyzer/KeyStatsAnalyzer';
import {
  SkillAnalyzer,
  SkillStatsIndex,
  mergeSkillPeriods,
  type SkillOccurrence,
} from '../../analyzer/SkillAnalyzer';
import type { Resume, ResumeSkill } from '../../schema/ResumeSchema';
import { differenceInMonths } from '../../Time';
import { calendar, dates } from '../CalendarModel';
import { nameOf, normalize, type ResumeIndex, type Topic } from '../ResumeModel';

// The legacy analyzers read local calendar fields. Construct dates from those
// fields directly so ISO midnight never moves a skill into a different month.
export function monthAt(at: number) {
  const year = Math.floor(at);
  return new Date(year, Math.floor((at - year) * 12 + 1e-8), 1);
}
type Period = { startDate?: string | null; endDate?: string | null };
type Intervals = ReturnType<typeof mergeSkillPeriods>;

export function monthsThrough(periods: Intervals, year: number) {
  const until = new Date(year + 1, 0, 1);
  let months = 0;
  for (const { startDate, endDate } of periods) {
    if (startDate >= until) break;
    months += differenceInMonths(startDate, endDate > until ? until : endDate);
  }
  return months;
}

export function duration(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && years + ' yr', rest && rest + ' mo'].filter(Boolean).join(' ') || '< 1 mo';
}

// Sort new arrays only. The original JSON, profile order, and Resume shortcuts
// are independent of the current order of the Skills browser.
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export const alphabetical = (a: Topic, b: Topic) =>
  collator.compare(a.name, b.name) || a.name.localeCompare(b.name, 'en');
export function orderTopics(topics: Topic[], most = false) {
  return [...topics].sort(
    (a, b) => (most ? b.matches.length - a.matches.length : 0) || alphabetical(a, b),
  );
}

function periodsOf(occurrences: Iterable<SkillOccurrence>) {
  const periods = mergeSkillPeriods(occurrences);
  return {
    periods,
    months: periods.reduce((n, d) => n + differenceInMonths(d.startDate, d.endDate), 0),
  };
}

export function analyzeResume(index: ResumeIndex) {
  const { data, now, skills, work } = index;
  // Host stories and tags on projects have no bearing on time in a job.
  // Keep these separate even when a category and a skill have the same name.
  const term = (name: string) => 'term/' + normalize(name);
  const group = (name: string) => 'group/' + normalize(name);
  const groupNames = new Map<string, string>();
  const named = new Set<string>();
  let serial = 0;
  const id = () => String(++serial);
  const asOf = monthAt(now);
  function period(raw: Period, from?: number | null, until?: number | null) {
    const start = raw.startDate?.trim() ? calendar(raw.startDate)?.at : from;
    const end = raw.endDate?.trim() ? calendar(raw.endDate)?.at : (until ?? now);
    if (start == null || end == null || start > end || start > now) return;
    return { startDate: monthAt(start), endDate: monthAt(Math.min(end, now)) };
  }
  const profile: ResumeSkill[] = [];
  for (const item of data.skills || []) {
    const title = item.name?.trim();
    const tags = (item.keywords || []).map(nameOf).filter(Boolean);
    if (!title) continue;
    for (const t of tags) named.add(term(t));
    const category = tags.length > 0;
    const name = category ? group(title) : term(title);
    if (category) groupNames.set(name, title);
    profile.push({
      id: id(),
      name,
      keywords: category ? tags.map(term) : undefined,
      ...period(item),
    });
  }
  const input: Resume = {
    id: 'resume',
    basics: { id: 'basics', name: data.basics.name },
    skills: profile,
    work: work.map((row) => {
      const { item } = row;
      const times = dates(item, true, now);
      const skills: ResumeSkill[] = [];
      // A dated skill overrides the job dates. A plain keyword inherits
      // them. A duplicate keyword must not inflate a narrower skill period.
      const explicit = new Set((item.skills || []).map((s) => normalize(nameOf(s))));
      const tags = [
        ...(item.skills || []),
        ...(item.keywords || []).filter((t) => !explicit.has(normalize(nameOf(t)))),
      ];
      for (const tag of tags) {
        const label = nameOf(tag);
        if (!label) continue;
        if (times.start == null && (typeof tag === 'string' || !tag.startDate || !tag.endDate))
          continue;
        const span = period(typeof tag === 'string' ? {} : tag, times.start, times.stop);
        if (!span) continue;
        skills.push({ id: id(), name: term(label), ...span });
      }
      return {
        id: row.key,
        name: item.name?.trim() || item.company?.trim() || '',
        position: row.position || undefined,
        skills,
        ...period(item),
      };
    }),
    projects: index.projects.map((row) => ({ id: row.key, name: row.name })),
    certificates: data.certificates?.map((c) => ({ id: id(), name: c.name || '' })),
    publications: data.publications?.map((c) => ({ id: id(), name: c.name || '' })),
    languages: data.languages?.map((c) => ({ id: id(), language: c.language || '' })),
  };
  const { stats } = KeyStatsAnalyzer.analyze(input);
  const { skills: occurrences, career } = SkillAnalyzer.summarize(input, asOf);
  const skillsByTime = new Map(
    [...skills.values()].map((topic) => {
      const result = periodsOf(occurrences.get(term(topic.name)) || []);
      return [topic, { topic, ...result }];
    }),
  );
  const entries = [...skillsByTime.values()].sort(
    (a, b) =>
      b.months - a.months ||
      b.topic.matches.length - a.topic.matches.length ||
      alphabetical(a.topic, b.topic),
  );
  const bySkill = new Map(entries.map((item, order) => [term(item.topic.name), { item, order }]));
  const categories = [...career.root.children]
    .map((child) => {
      const key = child.skill.name;
      const members = [...child.skill.children]
        .flatMap((name) => bySkill.get(name) ?? [])
        .sort((a, b) => a.order - b.order)
        .map((row) => row.item);
      return {
        key,
        name: groupNames.get(key)!,
        members,
        months: child.months,
        periods: mergeSkillPeriods(SkillStatsIndex.depthFirstOccurances(child)),
      };
    })
    .sort(
      (a, b) =>
        b.months - a.months ||
        b.members.length - a.members.length ||
        collator.compare(a.name, b.name),
    );
  const other = entries.filter(({ topic }) => !named.has(term(topic.name)));
  const spans = (input.work || []).flatMap((r) =>
    r.startDate && r.endDate ? [{ startDate: r.startDate, endDate: r.endDate }] : [],
  );
  const first = spans.reduce((lo, r) => Math.min(lo, r.startDate.getFullYear()), Infinity);
  const last = spans.reduce((hi, r) => Math.max(hi, r.endDate.getFullYear()), -Infinity);

  // Flat skill lists are valid JSON Resume too. Give them individual traces
  // instead of inventing categories, dates or a synthetic proficiency score.
  const grouped = categories.some((c) => c.periods.length);
  const series = grouped
    ? categories.filter((c) => c.periods.length)
    : entries
        .filter((s) => s.periods.length)
        .slice(0, 8)
        .map((s) => ({
          key: term(s.topic.name),
          name: s.topic.name,
          members: [s],
          months: s.months,
          periods: s.periods,
        }));
  if (!series.length && spans.length) {
    series.push({
      key: 'work',
      name: 'Employment',
      months: stats.careerDuration,
      periods: mergeSkillPeriods(spans),
      members: [],
    });
  }
  let from = first,
    to = last;
  for (const { periods } of [...series, ...entries]) {
    if (!periods.length) continue;
    from = Math.min(from, periods[0].startDate.getFullYear());
    to = Math.max(to, periods[periods.length - 1].endDate.getFullYear());
  }
  const current = work.filter((w) => w.open);
  return {
    stats,
    skillsByTime,
    entries,
    categories,
    other,
    series,
    first,
    last,
    current,
    from,
    to,
    datedRoles: spans.length,
    grouped,
    asOf,
  };
}
export type Analysis = ReturnType<typeof analyzeResume>;
export type Series = Analysis['series'][number];
