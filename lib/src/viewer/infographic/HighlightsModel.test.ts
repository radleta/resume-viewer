import { describe, expect, it } from 'vitest';
import { buildResume } from '../ResumeModel';
import { parseDocument } from '../DocumentModel';
import { workHighlights } from './HighlightsModel';

const named = (name: string, lines: string[], startDate = '2020', endDate?: string) => ({
  name,
  highlights: lines,
  startDate,
  endDate,
});
function read(...work: ReturnType<typeof named>[]) {
  const source = parseDocument(JSON.stringify({ basics: { name: 'Example' }, work }));
  return workHighlights(buildResume(source, undefined, false, 2026).work);
}
describe('Work highlights', () => {
  it('keeps the text and ranges intact, one recency-ordered example per employer', () => {
    const full = 'Grew the team from 20+ to 150+ people';
    const items = read(
      named('B', ['Cut waits by 50%'], '2016', '2021'),
      named('A', ['Saved $1,200 annually'], '2013', '2016'),
      named('C', ['Cut waits by 50%', 'Handled up to 1M+ requests/day'], '2021', '2022'),
      named('a', ['Managed the team', full], '2017'),
    );
    expect(items.map((item) => item.figure)).toEqual(['20+ to 150+', '50%']);
    expect(items[0].line).toEqual(full);
    expect(items[1].entry.name).toEqual('C');
    expect(read(named('Test', ['Handled up to 1M+ requests/day']))[0].figure).toEqual('1M+');
    expect(read(named('Test', ['Saved $1,200 annually']))[0].figure).toEqual('$1,200');
  });
  it('leaves unrelated numbers, versions and undetailed roles alone', () => {
    expect(
      read(
        named('Test', [
          'Handled the 2021 launch',
          'Used Java 17',
          'Built web2x',
          'Scaled v1.4+',
          'Worked with C++',
        ]),
      ),
    ).toHaveLength(0);
  });
});
