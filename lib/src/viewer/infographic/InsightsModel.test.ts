import { describe, expect, it } from 'vitest';
import { parseDocument } from '../DocumentModel';
import { buildResume } from '../ResumeModel';
import { analyzeResume } from './AnalysisModel';
import { insights } from './InsightsModel';

const analyze = (fields: object) => {
  const doc = parseDocument(JSON.stringify({ basics: { name: 'Person' }, ...fields }));
  const index = buildResume(doc, undefined, true, 2026);
  return insights(index, analyzeResume(index));
};
describe('Insights from the resume', () => {
  it('separates skill evidence, roles and distinct employers', () => {
    const data = analyze({
      work: [
        {
          name: 'Office',
          position: 'Engineer',
          startDate: '2010',
          endDate: '2014',
          skills: ['A', 'B', 'a', 'Shared'],
        },
        {
          company: ' OFFICE ',
          position: 'Lead',
          startDate: '2012',
          endDate: '2018',
          keywords: ['a', 'C'],
        },
        { name: 'Next', startDate: '2020', skills: ['A', 'B'] },
        { name: 'Next', startDate: '2020', skills: ['Shared'] },
        { skills: ['a'] },
      ],
      projects: [{ name: 'Demo', keywords: ['A', 'B', 'C'] }],
      skills: [
        { name: 'Design', keywords: ['A', 'Shared'] },
        { name: 'Research', keywords: ['B', 'C', 'Shared'] },
      ],
    });
    expect(data.reach.map((s) => [s.topic.name.toLowerCase(), s.count])).toEqual([
      ['a', 2],
      ['b', 2],
      ['shared', 2],
    ]);
    expect(data.pairs).toHaveLength(1);
    expect(data.pairs[0].roles.map((r) => r.idx)).toEqual([2, 1, 0]);
    expect(data.pairs[0].employers).toBe(2);
    for (const [role, terms] of data.pairs[0].examples) {
      expect(new Set(terms).size).toBe(2);
      for (const term of terms)
        expect(role.tags.map((t) => t.toLowerCase())).toContain(term.toLowerCase());
    }
    expect(data.totalEmployers).toBe(2);
    expect(data.multiple).toHaveLength(1);
    expect(data.multiple[0]).toMatchObject({ months: 96, titles: 2 });
  });
  it('keeps shared tags alone from implying parallel disciplines', () => {
    const data = analyze({
      work: [
        { name: 'a', skills: ['Shared'] },
        { name: 'b', skills: ['Shared'] },
      ],
      skills: [
        { name: 'A', keywords: ['Shared'] },
        { name: 'B', keywords: ['Shared'] },
      ],
    });
    expect(data.pairs).toEqual([]);
    expect(data.focus).toBeUndefined();
  });
  it('places the three-year window at the most recent skill date, preserving gaps', () => {
    const { focus } = analyze({
      work: [
        {
          name: 'B',
          startDate: '2020',
          endDate: '2022-04',
          skills: ['Earlier', 'Late', { name: 'Last', startDate: '2021' }],
        },
        { name: 'A', startDate: '2010', endDate: '2019-04', skills: ['Old', 'Earlier'] },
        { name: 'C', startDate: '2023' },
      ],
      projects: [{ name: 'D', startDate: '2025', keywords: ['Extra'] }],
    });
    expect(focus?.since).toEqual(new Date(2019, 3, 1));
    expect(focus?.through).toEqual(new Date(2022, 3, 1));
    expect(focus?.earlier.map((s) => s.topic.name)).toEqual(['Earlier']);
    expect(focus?.introduced.map((s) => s.topic.name)).toEqual(['Last', 'Late']);
  });
  it('does not invent history or a comparison on sparse and short resumes', () => {
    for (const fields of [
      {},
      { projects: [{ name: 'P', keywords: ['Go', 'SQL'] }] },
      { work: [{ name: 'A', startDate: '2024', skills: ['SQL', 'Go'] }] },
    ]) {
      const { reach, focus, pairs, multiple } = analyze(fields);
      expect([reach, pairs, multiple]).toEqual([[], [], []]);
      expect(focus).toBeUndefined();
    }
  });
});
