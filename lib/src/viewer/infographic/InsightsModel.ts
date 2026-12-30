import { normalize, type Entry, type ResumeIndex } from '../ResumeModel';
import { alphabetical, type Analysis } from './AnalysisModel';
import { organizations } from './OrganizationModel';

type SkillTime = Analysis['entries'][number];
type Field = Analysis['categories'][number];
export type Pair = {
  left: Field;
  right: Field;
  roles: Entry[];
  employers: number;
  examples: Map<Entry, [string, string]>;
};

const employer = (entry: Entry) =>
  normalize(entry.item.name?.trim() || entry.item.company?.trim() || '');
const companies = (roles: Entry[]) => new Set(roles.map(employer).filter(Boolean)).size;

// Count a category at most once per role. A single term shared by two
// categories cannot provide both sides of a pairing.
function combinations(categories: Field[]) {
  const evidence = categories
    .map((field) => {
      const roles = new Map<Entry, Map<string, string>>();
      for (const { topic } of field.members) {
        for (const entry of topic.matches) {
          if (!entry.job) continue;
          let terms = roles.get(entry);
          if (!terms) roles.set(entry, (terms = new Map()));
          // Only two examples per category are needed to prove a distinct pair.
          if (terms.size < 2) terms.set(topic.key, topic.name);
        }
      }
      return { field, roles };
    })
    .filter((group) => group.roles.size > 1)
    .sort((a, b) => b.roles.size - a.roles.size || a.field.name.localeCompare(b.field.name, 'en'))
    .slice(0, 12);
  // Limit pairwise comparisons on large imported taxonomies.
  const pairs: Pair[] = [];
  for (let i = 0; i < evidence.length; i++) {
    const left = evidence[i];
    for (const right of evidence.slice(i + 1)) {
      const examples = new Map<Entry, [string, string]>();
      for (const [entry, tags] of left.roles) {
        const matches = right.roles.get(entry);
        if (!matches) continue;
        for (const [key, name] of tags) {
          const other = [...matches].find(([rightKey]) => rightKey !== key);
          if (other) {
            examples.set(entry, [name, other[1]]);
            break;
          }
        }
      }
      const roles = [...examples.keys()];
      if (roles.length < 2) continue;
      roles.sort(
        (a, b) =>
          Number(b.open) - Number(a.open) ||
          (b.stop ?? 0) - (a.stop ?? 0) ||
          (b.start ?? 0) - (a.start ?? 0) ||
          a.idx - b.idx,
      );
      pairs.push({
        left: left.field,
        right: right.field,
        roles,
        examples,
        employers: companies(roles),
      });
    }
  }
  return pairs.sort((a, b) => b.roles.length - a.roles.length || b.employers - a.employers);
}

const month = (d: Date) => d.getFullYear() * 12 + d.getMonth();

// Use the latest recorded skill period as the reference point. An older
// resume should never be described as evidence about the reader's present.
function focus(entries: SkillTime[]) {
  const dated = entries.filter((s) => s.periods.length);
  if (!dated.length) return;
  const latest = (s: SkillTime) => s.periods[s.periods.length - 1].endDate;
  const through = dated.reduce(
    (last, s) => (latest(s) > last ? latest(s) : last),
    latest(dated[0]),
  );
  const since = new Date(through.getFullYear() - 3, through.getMonth(), 1);
  const earlier: SkillTime[] = [],
    introduced: SkillTime[] = [];
  let prior = 0;
  for (const skill of dated) {
    const first = skill.periods[0].startDate;
    if (first < since) prior++;
    if (latest(skill) < since || (first < since && +latest(skill) === +since)) continue;
    (first < since ? earlier : introduced).push(skill);
  }
  // For a short resume this would restate its entire skill list.
  if (!prior || earlier.length + introduced.length < 2) return;
  introduced.sort(
    (a, b) =>
      month(b.periods[0].startDate) - month(a.periods[0].startDate) ||
      b.topic.matches.length - a.topic.matches.length ||
      alphabetical(a.topic, b.topic),
  );
  return { since, through, earlier, introduced };
}

export function insights(index: ResumeIndex, analysis: Analysis) {
  const reach = analysis.entries
    .map(({ topic, months }) => {
      const roles = topic.matches.filter((r) => r.job && employer(r));
      return { topic, months, roles, count: companies(roles) };
    })
    .filter((s) => s.count > 1)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.roles.length - a.roles.length ||
        b.months - a.months ||
        alphabetical(a.topic, b.topic),
    );
  const employers = organizations(index).map((org) => ({
    ...org,
    titles: new Set(org.roles.map((r) => normalize(r.position)).filter(Boolean)).size,
  }));
  return {
    reach,
    employers,
    totalEmployers: companies(index.work),
    multiple: employers
      .filter((org) => org.titles > 1)
      .sort((a, b) => b.titles - a.titles || b.end - a.end),
    pairs: combinations(analysis.categories),
    focus: focus(analysis.entries),
  };
}
export type Insights = ReturnType<typeof insights>;
