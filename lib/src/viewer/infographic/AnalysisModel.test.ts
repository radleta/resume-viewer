import { describe, expect, it } from 'vitest';
import { parseDocument } from '../DocumentModel';
import { buildResume } from '../ResumeModel';
import { analyzeResume, monthsThrough, orderTopics } from './AnalysisModel';
import { organizations } from './OrganizationModel';

const source = {
  basics: { name: 'Example' },
  work: [
    {
      name: 'Studio',
      position: 'Engineer',
      startDate: '2018-01',
      endDate: '2020-07',
      skills: [{ name: 'Go', startDate: '2018-07' }, 'SQL'],
      keywords: ['Go'],
    },
    {
      name: 'STUDIO',
      position: 'Lead',
      startDate: '2019-03',
      endDate: '2021-01',
      skills: [{ name: 'go', endDate: '2020-10' }, 'Design'],
    },
    { name: 'Field', position: 'Manager', startDate: '2020-01', skills: ['Training'] },
    { name: 'Studio', position: 'Lead', startDate: '2023-01', endDate: '2023-07', skills: ['SQL'] },
  ],
  skills: [
    { name: 'Engineering', keywords: ['Go', 'SQL'] },
    { name: 'Design', keywords: ['Design', 'Type 10', 'Type 2'] },
  ],
  projects: [
    { name: 'Exhibit', startDate: '1999', endDate: '2018', keywords: ['Go', 'Project tag'] },
  ],
  certificates: [{ name: 'Pilot' }],
};
const document = parseDocument(JSON.stringify(source));
const resume = buildResume(document, undefined, false, 2024.5);

describe('Infographic', () => {
  it('uses skill dates, fills missing dates from roles and merges overlapping ranges', () => {
    const { categories, stats, skillsByTime } = analyzeResume(resume);
    expect(stats).toMatchObject({
      careerDuration: 78,
      uniqueCompanies: 2,
      careerProgressions: 1,
      totalProjects: 1,
      totalCertifications: 1,
    });
    expect(categories).toHaveLength(2);
    const group = categories.find((g) => g.name === 'Engineering')!;
    // SQL covers Jan 2018–Jul 2020 and six months in 2023. Go extends the first range to Oct 2020.
    expect(group.months).toBe(39);
    expect(group.members.map((t) => t.topic.name)).toEqual(['SQL', 'Go']);
    const go = skillsByTime.get(resume.skills.get('go')!)!;
    expect(go.months).toBe(27);
    expect(go.topic.matches).toHaveLength(3);
    expect(go.periods[0].startDate.getMonth()).toBe(6);
    expect(go.periods[0].endDate.getMonth()).toBe(9);
    expect(skillsByTime.get(resume.skills.get('project tag')!)?.periods).toHaveLength(0);
    expect(categories.find((g) => g.name === 'Design')?.months).toBe(22);
  });
  it('tracks years with no starts and keeps gaps flat through the final total', () => {
    const { categories } = analyzeResume(resume);
    const { periods, months } = categories[0];
    expect(
      [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024].map((year) => monthsThrough(periods, year)),
    ).toEqual([0, 12, 24, 33, 33, 33, months, months]);
  });
  it('keeps separate tenures and overlapping titles in one company row', () => {
    const [org, other] = organizations(resume);
    expect(org).toMatchObject({ name: 'Studio', months: 42, current: false, lanes: 2 });
    expect(org.roles).toHaveLength(3);
    expect(other).toMatchObject({ months: 54, current: true });
  });
  it('never counts host editorial groups or mutates the source JSON', () => {
    const key = resume.work[0].key;
    const branded = buildResume(
      document,
      {
        curated: [
          {
            key: 'lead',
            name: 'Leadership',
            intro: 'Examples',
            items: [{ entry: key, note: 'Example' }],
          },
        ],
      },
      false,
      2024.5,
    );
    expect(branded.topics.length).toBe(resume.topics.length + 1);
    expect(analyzeResume(branded).stats).toEqual(analyzeResume(resume).stats);
    expect(analyzeResume(branded).entries.map((s) => s.months)).toEqual(
      analyzeResume(resume).entries.map((s) => s.months),
    );
    expect(document.text).toBe(JSON.stringify(source));
    expect(document.raw).toEqual(source);
  });
  it('does not invent work history for missing, reversed, future or undated records', () => {
    const x = buildResume(
      parseDocument(
        JSON.stringify({
          basics: source.basics,
          work: [
            { name: 'A', startDate: '2021', endDate: '2020', skills: ['Python'] },
            { name: 'B', startDate: '2026', skills: ['Python'] },
            { name: 'C', skills: ['Python'] },
          ],
          skills: [{ name: 'Python' }],
        }),
      ),
      undefined,
      false,
      2024,
    );
    const result = analyzeResume(x);
    expect(result.stats.careerDuration).toBe(0);
    expect(result.series).toHaveLength(0);
    expect(result.entries[0].months).toBe(0);
    expect(organizations(x)).toHaveLength(0);
  });
  it('provides a career series for a standard resume with no dated skills', () => {
    const doc = parseDocument(
      JSON.stringify({
        basics: source.basics,
        work: [{ name: 'A', startDate: '2010', endDate: '2017' }],
        skills: [{ name: 'Visual', keywords: ['Ink'] }],
      }),
    );
    const result = analyzeResume(buildResume(doc));
    expect(result.series[0]).toMatchObject({ key: 'work', months: 84 });
    expect(result.categories[0].months).toEqual(0);
    expect(result.entries[0].periods).toHaveLength(0);
  });
  it('orders names naturally and breaks count ties by name without reordering the Resume', () => {
    const original = [...resume.topics];
    const list = orderTopics(resume.topics);
    expect(list.map((t) => t.name)).toEqual([
      'Design',
      'Go',
      'Project tag',
      'SQL',
      'Training',
      'Type 2',
      'Type 10',
    ]);
    expect(orderTopics(resume.topics, true).map((t) => t.name)).toEqual([
      'Go',
      'SQL',
      'Design',
      'Project tag',
      'Training',
      'Type 2',
      'Type 10',
    ]);
    expect(resume.topics).toEqual(original);
  });
});
