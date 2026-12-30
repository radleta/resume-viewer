import { describe, expect, it } from 'vitest';
import { parseDocument } from '../DocumentModel';
import { buildResume } from '../ResumeModel';
import { hitTest } from '../timeline/TargetModel';
import { layout, projectLayout } from '../timeline/TimelineModel';
import { makeMovie, movieFrame, movieContext, monthLabel } from './MovieModel';

const source = parseDocument(
  JSON.stringify({
    basics: { name: 'Example' },
    work: [
      { name: 'Late', startDate: '2021-11' },
      { name: 'Early', startDate: '2014', endDate: '2022-03' },
      { name: 'Parallel', startDate: '2021-11', endDate: '2021-12' },
      { name: 'Unknown' },
    ],
    projects: [{ name: 'Released', startDate: '2022-01-31' }, { name: 'Paper' }],
  }),
);
const resume = buildResume(source, undefined, false, 2025.25);
const movie = makeMovie(resume.all);

describe('Visualizer', () => {
  it('gives every dated job a separate reading interval, including simultaneous roles', () => {
    expect(movie.list.map((r) => r.name)).toEqual(['Early', 'Late', 'Parallel', 'Released']);
    expect(movie.jobs).toBe(3);
    for (const c of movie.chapters) {
      expect(c.length).toBeGreaterThanOrEqual(c.entry.job ? 3300 : 2400);
      const focus = movieFrame(movie, c.at + 700);
      expect(focus.entry).toBe(c.entry);
      expect(focus.intro || focus.outro).toBe(false);
      expect(focus.titleOpacity).toBe(1);
    }
  });
  it('moves monotonically through calendar time, then settles at an interactive overview', () => {
    let date = movie.start;
    for (let ms = 0; ms < movie.total; ms += 93) {
      const frame = movieFrame(movie, ms);
      expect(frame.date).toBeGreaterThanOrEqual(date);
      date = frame.date;
    }
    expect(movieFrame(movie, -1)).toMatchObject({ intro: true, zoom: 0, ms: 0 });
    expect(movieFrame(movie, movie.pullback)).toMatchObject({
      date: 2025.25,
      zoom: 1,
      outro: true,
    });
    expect(movieFrame(movie, movie.total + 10)).toMatchObject({ finished: true, zoom: 0 });
    expect(monthLabel(2021 + 10 / 12)).toBe('Nov 2021');
  });
  it('only lists the skills and other roles that have started by the playhead date', () => {
    const entries = buildResume(
      parseDocument(
        JSON.stringify({
          basics: { name: 'Example' },
          work: [
            {
              name: 'First',
              startDate: '2018',
              endDate: '2022',
              skills: ['Old', { name: 'New', startDate: '2020' }],
            },
            { name: 'Second', startDate: '2021', endDate: '2023', skills: ['Managing'] },
            { name: 'Later', startDate: '2025' },
          ],
        }),
      ),
      undefined,
      false,
      2026,
    );
    const m = makeMovie(entries.all);
    const info = (i: number, date: number) =>
      movieContext(m, { ...movieFrame(m, m.chapters[i].at + 710), date });
    expect(info(0, 2019)).toBe('Old');
    expect(info(0, 2020)).toBe('Old · New');
    expect(info(1, 2021)).toBe('Also active · First');
    expect(info(1, 2024)).toBe('Next · Later');
  });
  it('resolves targets in screen pixels with a stable crossing and a generous touch margin', () => {
    const paths = [
      {
        key: 'a',
        path: [
          [0, 0],
          [100, 100],
        ],
      },
      {
        key: 'b',
        path: [
          [0, 100],
          [100, 0],
        ],
      },
    ] as const;
    const strokes = paths.map((p) => ({
      key: p.key,
      path: p.path.map(([x, y]): [number, number] => [x, y]),
    }));
    expect(hitTest(strokes, 100, 25, 2, 0.5, 'b')[0]).toEqual('b');
    expect(hitTest(strokes, 101, 25, 2, 0.5, 'a')[0]).toEqual('a');
    expect(hitTest(strokes, 130, 18, 2, 0.5, 'a')[0]).toEqual('b');
    expect(hitTest(strokes, 100, 46, 2, 0.5)).toHaveLength(0);
    expect(hitTest(strokes, 100, 46, 2, 0.5, undefined, true).length).toBeGreaterThan(0);
  });
  it('separates clustered projects and leaves their date anchors in place', () => {
    for (const width of [390, 1440]) {
      const point = projectLayout(layout([1990, 2027], width, 'full', false));
      const cluster = Array.from({ length: 7 }, () => point(2025.8));
      expect(new Set(cluster.map((p) => p.stamp)).size).toBe(1);
      expect(new Set(cluster.map((p) => [p.cx, p.cy].join(','))).size).toBe(7);
    }
  });
});
