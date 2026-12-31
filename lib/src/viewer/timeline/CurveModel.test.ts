import { describe, expect, it } from 'vitest';
import { calendar, dates } from '../CalendarModel';
import { parseDocument } from '../DocumentModel';
import { ViewerProfileSchema } from '../ProfileModel';
import { buildResume } from '../ResumeModel';
import { makeMovie, movieFrame, projectCue } from '../visualizer/MovieModel';
import { drawTracks, groups, plane } from './CurveModel';
import { dateRange, layout, projection, timelineState } from './TimelineModel';

const now = calendar('2026-12-30')!.at;
const basics = { name: 'Example' };
const source = parseDocument(
  JSON.stringify({
    basics,
    work: [
      { name: 'First', startDate: '1990', endDate: '1997' },
      { name: 'Long term', startDate: '2014-05' },
      { name: 'Overlap', startDate: '2023-10', endDate: '2025-08-31' },
    ],
    projects: [
      { name: 'Current', startDate: '2025-04-15' },
      { name: 'Short', startDate: '2025-10-10', endDate: '2025-10-30' },
      { name: 'Merge', startDate: '2025-10-13', endDate: '2025-10-13' },
      { name: 'Also current', startDate: '2025-10-16' },
      { name: 'Last month known', startDate: '2025-05-30', endDate: '2025-11' },
      { name: 'Archived' },
      { name: 'Finished today', startDate: '2024', endDate: '2026-12-30' },
    ],
  }),
);
const index = buildResume(source, undefined, false, now);

describe('Contribution dates', () => {
  it('keeps the supplied precision and distinguishes points, spans, and ongoing work', () => {
    const [open, short, point, , month, unknown, closed] = index.projects;
    expect(open.date).toBe('Apr 15, 2025 – Present');
    expect(short.date).toBe('Oct 10, 2025 – Oct 30, 2025');
    expect(month.date).toBe('May 30, 2025 – Nov 2025');
    expect(point).toMatchObject({ date: 'Oct 13, 2025', start: point.stop, open: false });
    expect(unknown.start).toBeNull();
    expect(closed).toMatchObject({ stop: now, open: false });
    expect(index.all).not.toContain(unknown);
    expect(index.projects).toContain(unknown);
    for (const d of ['2021', '2022-12', '2024-02-29']) {
      const single = dates({ startDate: d, endDate: d }, false, now);
      expect(single.start).toBe(single.stop);
      expect(single.open).toBe(false);
      expect(single.date).not.toContain('–');
    }
  });
  it('requires a usable start before assigning Present', () => {
    expect(dates({ endDate: '2025-10-07' }, false, now)).toMatchObject({
      date: 'Completed Oct 7, 2025',
      open: false,
      start: calendar('2025-10-07')!.at,
      stop: calendar('2025-10-07')!.at,
    });
    for (const row of [
      { startDate: '2025-02-29' },
      { startDate: '2021', endDate: '2020' },
      { startDate: '2020', endDate: 'current' },
      { startDate: '2024', endDate: '' },
      { startDate: '2024', endDate: null },
      { startDate: 'bad', endDate: '2021' },
    ]) {
      expect(dates(row, false, now)).toMatchObject({
        date: 'Check dates',
        start: null,
        stop: null,
        open: false,
      });
    }
    expect(dates({ startDate: '2027' }, false, now)).toMatchObject({
      open: false,
      start: null,
      date: 'From 2027',
    });
    expect(dates({ startDate: '2025-03' }, 'background', now).date).toBe('Mar 2025');
  });
  it('accepts only named palettes and well-formed milestones without modifying the source', () => {
    const doc = (palette: unknown) =>
      JSON.stringify({
        basics,
        meta: { theme: 'ink' },
        custom: { resumeViewer: { palette, signature: 'ignored' } },
        projects: [
          {
            name: 'Dates unknown',
            custom: {
              resumeViewer: {
                milestones: [
                  { date: '2026', label: ' Update ' },
                  { date: '2025-03-04', label: 'Release' },
                  null,
                  { date: '2024-18', label: 'none' },
                  { label: 42, date: '2024' },
                  { date: '2024', label: ' ' },
                ],
              },
            },
          },
        ],
      });
    const raw = doc('ink');
    const model = buildResume(parseDocument(raw));
    expect(model.palette).toBe('ink');
    expect(model.profile).toBeUndefined();
    expect(model.source.text).toBe(raw);
    expect(model.projects[0].milestones.map((m) => [m.text, m.label])).toEqual([
      ['Mar 4, 2025', 'Release'],
      ['2026', 'Update'],
    ]);
    expect(model.all).toHaveLength(0);
    const profile = ViewerProfileSchema.parse({ palette: 'ink' });
    expect(buildResume(source, profile).palette).toBe('ink');
    expect(buildResume(parseDocument(doc('graphite')), profile).palette).toBe('graphite');
    for (const value of [null, undefined, { color: 'red' }, 'url(example)', 'INK'])
      expect(buildResume(parseDocument(doc(value))).palette).toBe('graphite');
    expect(ViewerProfileSchema.parse({ palette: 'bad', displayName: 'Test' })).toEqual({
      displayName: 'Test',
    });
  });
  it('keeps existing project links and write-ups when the selection is reduced', () => {
    const current = { match: 'Current', short: 'Featured', title: 'Current', one: 'Active' };
    const history = { match: 'Short', short: 'Former', title: 'Historical', one: 'Closed' };
    const before = buildResume(source, { selected: [current, history] });
    const after = buildResume(source, { selected: [current], projects: [history] });
    expect(after.featured.map((p) => p.short)).toEqual(['Featured']);
    expect(after.records.map((r) => r.key)).toEqual(before.records.map((r) => r.key));
    expect(after.byKey.get('project-former')?.project).toEqual(history);
    expect(buildResume(source).byKey.has('project-former')).toBe(false);
  });
});

describe('Mirrored timeline', () => {
  it('draws both kinds of work on one calendar and returns to the axis only on completion', () => {
    const chart = layout(dateRange(index.all), 1200, 'full', false, index.all, 360);
    const tracks = drawTracks(chart, index.all);
    expect(chart.hi).toBe(now);
    expect(chart.ticks[chart.ticks.length - 1]?.label).toBe('Now');
    expect(tracks.filter((t) => t.point).map((t) => t.item.name)).toEqual(['Merge']);
    for (const { item, edge, point } of tracks) {
      expect(edge.a).toBeCloseTo(chart.x(item.start));
      expect(edge.b).toBeCloseTo(chart.x(item.stop));
      expect(edge.startY).toBe(chart.y);
      if (!point) expect((edge.cy - chart.y) * (item.job ? -1 : 1)).toBeGreaterThan(0);
      if (item.open) expect(Math.abs(edge.endY - chart.y)).toBeGreaterThan(36);
      else expect(edge.endY).toBe(chart.y);
    }
  });
  it('keeps all open outlines and inner strokes moving outward through the camera move', () => {
    for (const recent of [false, true]) {
      const movie = makeMovie(index.all, recent);
      for (const width of [282, 600, 1200]) {
        const chart = layout(movie.span, width, 'full', false, movie.list, 265);
        const active = drawTracks(chart, movie.list).filter((t) => t.item.open);
        expect(active).toHaveLength(3);
        for (const { edge, fibers, outline } of active) {
          for (const path of (outline + fibers).split('M').slice(1)) {
            const heights = path
              .split(/[ C]/)
              .map(Number)
              .filter((_, i) => i % 2)
              .map((y) => Math.abs(y - chart.y));
            expect(heights).toHaveLength(4);
            expect(heights).toEqual([...heights].sort((a, b) => a - b));
          }
          let previous = 0;
          for (let ms = 0; ms <= movie.total; ms += 50) {
            const frame = movieFrame(movie, ms);
            const { head, cursor, screen } = projection(chart, frame);
            if (head < edge.a) continue;
            expect(cursor).toBeCloseTo(screen(head));
            const distance = Math.abs(chart.y - edge.height(head));
            expect(distance).toBeGreaterThanOrEqual(previous - 1e-6);
            previous = distance;
          }
          expect(previous).toBeCloseTo(Math.abs(chart.y - edge.endY));
        }
      }
    }
  });
  it('preserves the old ten-year link and clips ongoing and closed work at the three-year boundary', () => {
    expect(timelineState(index, { range: 'recent' }).span).toEqual([2017, 2027]);
    const state = timelineState(index, { range: 'years' });
    expect(state.span).toEqual([2024, 2027]);
    expect(state.shown.map((r) => r.name)).not.toContain('First');
    const chart = layout(state.span, 370, 'full', false, state.shown, 260);
    const roles = drawTracks(chart, state.shown).filter((t) => t.item.job);
    expect(roles).toHaveLength(2);
    for (const role of roles) {
      expect(role.edge.left).toBe(true);
      expect(role.edge.startY).toBeLessThan(chart.y);
    }
  });
  it('uses one curve for one hundred coincident spans and keeps all projects addressable', () => {
    const chart = plane(2000, 2026, 345, 260, true, true);
    const records = Array.from({ length: 100 }, (_, i) => ({
      job: false,
      open: true,
      start: 2025,
      stop: 2026,
      key: String(i),
    }));
    const batch = drawTracks(chart, records);
    expect(batch).toHaveLength(1);
    expect(batch[0].items).toEqual(records);
    const staggered = records.map((item, i) => ({ ...item, start: 2015 + i * 0.1 }));
    const tracks = drawTracks(chart, staggered);
    expect(tracks).toHaveLength(100);
    expect(tracks.every((t) => t.edge.endY > chart.y && t.edge.endY < chart.h)).toBe(true);
    const buttons = groups(chart, staggered);
    expect(buttons.flatMap((g) => g.items)).toEqual(staggered);
    expect(buttons.every((b, i) => !i || b.x - buttons[i - 1].x >= 44)).toBe(true);
    expect(chart.h).toBe(260);
  });
  it('gives brief projects time to unfold without stopping playback or showing future cues', () => {
    for (const recent of [false, true]) {
      const movie = makeMovie(index.all, recent);
      expect(movie.total).toBe(recent ? 16000 : 30000);
      const short = movie.byKey.get('project-short')!;
      expect(short.off - short.at).toBeGreaterThan(680);
      expect(movie.dateAt(short.at)).toBeCloseTo(short.entry.start);
      expect(movie.dateAt(short.off)).toBeCloseTo(short.entry.stop);
      expect(movieFrame(movie, short.at + 100).inner).toBeLessThan(short.entry.start);
      for (let t = 70; t < movie.pullback; t += 70) {
        expect(movie.dateAt(t)).toBeGreaterThan(movie.dateAt(t - 70));
        for (const entry of projectCue(movie, t)?.items ?? [])
          expect(movie.dateAt(t)).toBeGreaterThanOrEqual(entry.start - 1e-8);
      }
      const group = projectCue(movie, movie.byKey.get('project-also-current')!.at + 300);
      expect(group?.items.map((r) => r.name)).toEqual(['Short', 'Merge', 'Also current']);
      const returned = movieFrame(movie, movie.pullback - 1000);
      expect(returned.entry.short).toBe('Long term');
      expect(movie.chapters[returned.chapterIndex].entry.name).toBe('Also current');
    }
  });
});
