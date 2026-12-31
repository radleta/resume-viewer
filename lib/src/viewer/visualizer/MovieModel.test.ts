import { describe, expect, it } from 'vitest';
import { parseDocument } from '../DocumentModel';
import { buildResume } from '../ResumeModel';
import { hitTest } from '../timeline/TargetModel';
import { layout } from '../timeline/TimelineModel';
import { groups } from '../timeline/CurveModel';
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
    projects: [
      { name: 'Released', startDate: '2022-01-31', endDate: '2022-01-31' },
      { name: 'Paper' },
    ],
  }),
);
const resume = buildResume(source, undefined, false, 2025.25);
const movie = makeMovie(resume.all);

describe('Visualizer', () => {
  it('allows stepping to every dated entry, including simultaneous starts', () => {
    expect(movie.list.map((r) => r.name)).toEqual(['Early', 'Late', 'Parallel', 'Released']);
    expect(movie.jobs).toBe(3);
    expect(movie.chapters[1].at).toBe(movie.chapters[2].at);
    for (const [i, c] of movie.chapters.entries()) {
      const focus = movieFrame(movie, c.at, i);
      expect(focus.entry).toBe(c.entry);
      expect(focus.outro).toBe(false);
      expect(focus.date).toBeCloseTo(c.entry.start, 7);
    }
  });
  it('moves monotonically through calendar time, then settles at an interactive overview', () => {
    let date = movie.start;
    for (let ms = 0; ms < movie.total; ms += 93) {
      const frame = movieFrame(movie, ms);
      expect(frame.date).toBeGreaterThanOrEqual(date);
      date = frame.date;
    }
    expect(movieFrame(movie, -1)).toMatchObject({ entry: movie.list[0], ms: 0, titleOpacity: 1 });
    expect(movieFrame(movie, movie.pullback)).toMatchObject({
      date: 2025.25,
      zoom: 1,
      outro: true,
    });
    expect(movieFrame(movie, movie.total + 10)).toMatchObject({ finished: true, zoom: 0 });
    expect(monthLabel(2021 + 10 / 12)).toBe('Nov 2021');
  });
  it('compresses early years and progressively slows down without adding holds', () => {
    const entries = Array.from({ length: 34 }, (_, i) => ({
      ...resume.all[0],
      key: String(i),
      start: 1993 + i,
      stop: 1994 + i,
    }));
    const long = makeMovie(entries.reverse());
    expect(long.total).toBe(30000);
    expect(long.dateAt(9000)).toBeCloseTo(2011, 3);
    expect(long.dateAt(15000)).toBeCloseTo(2021, 3);
    expect(long.dateAt(28000)).toBe(2027);
    expect(long.dateAt(60)).toBeGreaterThan(1993);
    for (let ms = 32; ms < long.pullback; ms += 32)
      expect(long.dateAt(ms)).toBeGreaterThan(long.dateAt(ms - 32));
    for (const [index, c] of long.beats.entries()) {
      expect((long.beats[index + 1]?.at ?? long.pullback) - c.at).toBeGreaterThanOrEqual(1580);
    }
    expect(movie.total).toBeLessThan(long.total);
    expect(movie.total).toBeGreaterThanOrEqual(8000);
  });
  it('keeps finite dates on a single project and densely clustered entries', () => {
    const one = resume.all.find((r) => !r.job)!;
    const shot = makeMovie([one]);
    expect(shot.total).toBe(8000);
    expect(shot.dateAt(1500)).toBe(one.start);
    const dense = makeMovie(
      Array.from({ length: 30 }, (_, i) => ({
        ...one,
        key: String(i),
        start: one.start + i / 365,
        stop: one.start + i / 365,
      })),
    );
    expect(dense.chapters).toHaveLength(30);
    expect(dense.beats).toHaveLength(1);
    expect(dense.total).toBeLessThan(11000);
    expect(dense.dateAt(dense.pullback)).toBe(dense.end);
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
      movieContext(m, { ...movieFrame(m, m.chapters[i].at, i), date });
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
  it('groups coincident starts without moving the actual projects', () => {
    for (const width of [390, 1440]) {
      const chart = layout([1990, 2027], width, 'full', false);
      const records = Array.from({ length: 7 }, (_, i) => ({
        ...resume.projects[0],
        key: String(i),
        start: 2025.8,
        stop: 2026,
      }));
      const cluster = groups(chart, records);
      expect(cluster).toHaveLength(1);
      expect(cluster[0].items).toEqual(records);
      expect(cluster[0].x).toBeCloseTo(chart.x(2025.8));
    }
  });
});
