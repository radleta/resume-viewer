import { calendar, dateLabel, dates, today } from './CalendarModel';
import { safeUrl, type SourceDocument, type SourceRecord } from './DocumentModel';
import type { ProjectFeature, RoleFeature, ViewerProfile } from './ProfileModel';

export const normalize = (s: string) => s.trim().toLowerCase().normalize('NFKC');
const slug = (s: string) =>
  normalize(s)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/#/g, '-sharp')
    .replace(/\+/g, '-plus')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);
export const nameOf = (x: string | { name: string }) => (typeof x === 'string' ? x : x.name).trim();
const distinct = (a: string[]) =>
  Array.from(new Map(a.filter(Boolean).map((n) => [normalize(n), n])).values());

export interface Milestone {
  at: number;
  date: string;
  label: string;
  text: string;
}

function options(custom: unknown) {
  if (!custom || typeof custom !== 'object' || !('resumeViewer' in custom)) return;
  const value = custom.resumeViewer;
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
}

function milestones(custom: unknown): Milestone[] {
  const rows = options(custom)?.milestones;
  if (!Array.isArray(rows)) return [];
  const marks: Milestone[] = [];
  for (const row of rows) {
    if (typeof row?.date !== 'string' || typeof row.label !== 'string' || !row.label.trim())
      continue;
    const date = calendar(row.date);
    if (date)
      marks.push({ at: date.at, date: row.date, label: row.label.trim(), text: dateLabel(date) });
  }
  return marks.sort((a, b) => a.at - b.at);
}

export interface Entry extends ReturnType<typeof dates> {
  milestones: Milestone[];
  key: string;
  field: 'work' | 'projects';
  idx: number;
  kind: 'role' | 'project';
  job: boolean;
  item: SourceRecord;
  name: string;
  short: string;
  tags: string[];
  summary: string;
  position: string;
  link?: string;
  project?: ProjectFeature;
  role?: RoleFeature;
}
export type Dated = Entry & { start: number; stop: number };
export const isDated = (r: Entry): r is Dated => r.start !== null && r.stop !== null;

export interface Topic {
  key: string;
  name: string;
  matches: Entry[];
  categories: string[];
  intro?: string;
  notes?: Map<Entry, string>;
}

export function buildResume(
  source: SourceDocument,
  profile?: ViewerProfile,
  local = false,
  now = today(),
) {
  const { data } = source;
  const choice = options(data.custom)?.palette;
  const palette =
    choice === 'ink' || choice === 'graphite' ? choice : profile?.palette || 'graphite';
  const used = new Set<string>();
  const skills = new Map<string, Topic>();
  function attach(name: string, r?: Entry, category?: string) {
    if (!name) return;
    const normalized = normalize(name);
    let topic = skills.get(normalized);
    if (!topic) {
      topic = {
        name,
        key: local ? 'skill-' + (skills.size + 1) : normalized,
        categories: [],
        matches: [],
      };
      skills.set(normalized, topic);
    }
    if (r) topic.matches.push(r);
    if (category && !topic.categories.includes(category)) topic.categories.push(category);
  }
  function make(field: Entry['field'], item: SourceRecord, idx: number): Entry {
    const job = field === 'work';
    const kind = job ? 'role' : 'project';
    const name =
      item.name?.trim() ||
      item.company?.trim() ||
      (job ? 'Unlisted organization' : 'Untitled project');
    const role = job
      ? profile?.roles?.find((p) => p.name === name && item.startDate?.startsWith(p.start))
      : undefined;
    const project = job
      ? undefined
      : (profile?.selected?.find((p) => p.match === name) ??
        profile?.projects?.find((p) => p.match === name));
    const short = project?.short || name;
    const id = slug(item.id == null ? short : String(item.id)) || String(idx + 1);
    const base = local
      ? kind + '-' + (idx + 1)
      : [kind, id, job && calendar(item.startDate)?.year].filter(Boolean).join('-');
    let key = base,
      n = 1;
    while (used.has(key)) key = base + '-' + ++n;
    used.add(key);
    const tags = distinct([...(item.skills || []), ...(item.keywords || [])].map(nameOf));
    const priority = role?.prioritySkills || profile?.prioritySkills || [];
    const record: Entry = {
      key,
      field,
      idx,
      item,
      kind,
      job,
      name,
      short,
      role,
      project,
      ...dates(item, job, now),
      milestones: !job && 'custom' in item ? milestones(item.custom) : [],
      summary: item.summary?.trim() || item.description?.trim() || '',
      position: item.position?.trim() || '',
      link: safeUrl(item.url),
      tags: distinct([...priority.filter((s) => tags.includes(s)), ...tags]),
    };
    for (const tag of tags) attach(tag, record);
    return record;
  }
  const work = (data.work || []).map((item, i) => make('work', item, i));
  const projects = (data.projects || []).map((item, i) => make('projects', item, i));
  const records = [...work, ...projects];
  const byKey = new Map(records.map((r) => [r.key, r]));
  for (const category of data.skills || []) {
    const names = (category.keywords || []).map(nameOf).filter(Boolean);
    const label = category.name?.trim() || '';
    for (const name of names.length ? names : [label]) attach(name, undefined, label);
  }
  const topics: Topic[] = [];
  for (const selection of profile?.curated || []) {
    const notes = new Map<Entry, string>();
    for (const { entry, note } of selection.items) {
      const r = byKey.get(entry);
      if (r) notes.set(r, note);
    }
    if (notes.size)
      topics.push({
        key: 'story-' + selection.key,
        name: selection.name,
        intro: selection.intro,
        notes,
        matches: [...notes.keys()],
        categories: [],
      });
  }
  const allTags = [...skills.values()].sort(
    (a, b) => b.matches.length - a.matches.length || a.name.localeCompare(b.name, 'en'),
  );
  const first = (profile?.prioritySkills || []).flatMap((name) => {
    const tag = skills.get(normalize(name));
    return tag?.matches.length ? [tag] : [];
  });
  topics.push(...new Set([...first, ...allTags]));
  const featured = (profile?.selected || []).flatMap((p) =>
    projects.filter((r) => r.project === p).slice(0, 1),
  );
  const all = records
    .filter(isDated)
    .sort((a, b) => a.start - b.start || b.stop - a.stop || a.idx - b.idx);
  const { basics } = data;
  const loc = basics.location;
  return {
    source,
    now,
    data,
    basics,
    profile,
    palette,
    local,
    work,
    projects,
    records,
    byKey,
    all,
    skills,
    allTags,
    topics,
    featured: featured.length ? featured : projects.slice(0, 3),
    name: profile?.displayName || basics.name,
    title: profile?.title || basics.label || '',
    location:
      profile?.city || [loc?.city, loc?.region, loc?.countryCode].filter(Boolean).join(', '),
    companies: distinct(work.map((r) => r.item.name?.trim() || r.item.company?.trim() || ''))
      .length,
  };
}
export type ResumeIndex = ReturnType<typeof buildResume>;
