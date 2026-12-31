import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildResume } from './ResumeModel';
import { calendar, dates } from './CalendarModel';
import { byteLimit, decode, parseDocument, readFile, requestText, safeUrl } from './DocumentModel';
import { parseRoute, address, exampleDestination } from './RouteModel';
import { arc, layout, dateRange, timelineState } from './timeline/TimelineModel';

const input = {
  basics: { name: 'Jo Ng', label: 'Designer', avatar: 'https://example.invalid/avatar' },
  work: [
    {
      name: 'Studio',
      position: 'Producer',
      id: 7,
      startDate: '2020-02',
      endDate: '2022-03-31',
      skills: ['Mix', 'MIX', 'Music'],
    },
    { name: 'Studio', position: 'Lead', id: 7, startDate: '2020-08', skills: [{ name: 'Mix' }] },
    { name: 'East', startDate: '1993', endDate: '1998' },
  ],
  projects: [
    { name: 'One', client: 'Cache', startDate: '2023-06', keywords: ['Mix', 'Mixing'] },
    { name: 'Two', keywords: ['Print'] },
  ],
  skills: [{ name: 'Other', keywords: ['Painting', 'Mix'] }],
  meta: { other: 'café' },
  extra: [null],
};
const text = '\ufeff' + JSON.stringify(input, null, '\t') + '\r\n';
const make = () => buildResume(parseDocument(text), undefined, false, 2026.5);
describe('original documents', () => {
  it('retains all original text including BOM, spacing, extensions and duplicate IDs', async () => {
    const bytes = new TextEncoder().encode(text);
    const file = new File([bytes], 'resume.JSON');
    const source = await readFile(file);
    const index = buildResume(source);
    expect(source.text).toBe(text);
    expect(source.raw).toEqual(input);
    expect(index.projects[0].item.client).toBe('Cache');
    expect(new TextEncoder().encode(index.source.text)).toEqual(bytes);
  });
  it('validates required and optional fields', () => {
    expect(() => parseDocument('{}')).toThrow('basics.name');
    expect(() => parseDocument('{"basics":{"name":" "}}')).toThrow('basics.name');
    expect(() => parseDocument('{"basics":{"name":"Ana"},"work":{}}')).toThrow('work');
    expect(() => parseDocument('[')).toThrow('valid JSON');
    expect(() => decode(new Uint8Array([255]).buffer)).toThrow('UTF-8');
    expect(() => parseDocument('é'.repeat(byteLimit / 2 + 1))).toThrow('2 MB');
  });
  it('accepts a short profile, with empty lists and no inferred roles', () => {
    const simple = buildResume(parseDocument('{"basics":{"name":"Ana"}}'));
    expect(simple.topics).toHaveLength(0);
    expect(simple.records).toHaveLength(0);
    expect(simple.companies).toBe(0);
    expect(timelineState(simple, {}).items).toEqual([]);
  });
  it('permits only ordinary web links without credentials', () => {
    expect(safeUrl('https://example.org/path')).toBe('https://example.org/path');
    for (const value of [
      '//example.org',
      'mailto:hi@example.org',
      'data:text/html,hi',
      'https://user@example.org',
      'javascript:void(0)',
    ]) {
      expect(safeUrl(value)).toBeUndefined();
    }
  });
  afterEach(() => vi.unstubAllGlobals());
  it('bounds streamed and declared bodies, and omits credentials and referrer', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(text))
      .mockResolvedValueOnce(
        new Response('too large', { headers: { 'content-length': String(byteLimit + 1) } }),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array(byteLimit + 1)))
      .mockResolvedValueOnce(new Response('missing', { status: 404 }));
    vi.stubGlobal('fetch', fetcher);
    const signal = new AbortController().signal;
    const run = () => requestText('https://example.org/cv.json', signal);
    expect(await run()).toBe(text);
    expect(fetcher).toHaveBeenCalledWith(
      'https://example.org/cv.json',
      expect.objectContaining({ signal, credentials: 'omit', referrerPolicy: 'no-referrer' }),
    );
    await expect(run()).rejects.toThrow('2 MB');
    await expect(run()).rejects.toThrow('2 MB');
    await expect(run()).rejects.toThrow('HTTP 404');
  });
});

describe('calendar dates', () => {
  it('uses calendar month and preserves year precision in any time zone', () => {
    expect(calendar('2014-05-01')?.label).toBe('May 2014');
    expect(calendar('2014-05-01T00:00:00.000Z')?.label).toBe('May 2014');
    expect(calendar('2024-02-29')?.label).toBe('Feb 2024');
    expect(calendar('2024')?.label).toBe('2024');
    for (const value of ['2025-02-29', '2024-00', '2024-13', '2024-01-32', 'yesterday'])
      expect(calendar(value)).toBeNull();
  });
  it('keeps projects open unless the author supplies an end date', () => {
    expect(dates({ startDate: '2014-05-01' }, true, 2026).date).toBe('May 2014 – Present');
    expect(dates({ startDate: '2014' }, false, 2026)).toMatchObject({
      open: true,
      stop: 2026,
      date: '2014 – Present',
    });
    expect(dates({ startDate: '2014' }, 'background', 2026).date).toBe('2014');
    expect(dates({ endDate: '2014' }, true, 2026)).toMatchObject({
      date: 'Until 2014',
      start: null,
    });
    expect(dates({ startDate: '2029' }, true, 2026).open).toBe(false);
    expect(dates({ startDate: '2020', endDate: '2012' }, true)).toMatchObject({
      start: null,
      date: 'Check dates',
    });
    expect(dates({ startDate: '2020', endDate: 'unknown' }, true).start).toBeNull();
  });
});

describe('resume index and timeline', () => {
  it('keeps overlapping positions, stable keys, exact skill links and undated records', () => {
    const a = make();
    expect(a.records.map((r) => r.key)).toEqual(make().records.map((r) => r.key));
    expect(a.byKey.size).toBe(5);
    expect(a.companies).toBe(2);
    expect(a.all).toHaveLength(4);
    expect(a.skills.get('mix')?.matches).toHaveLength(3);
    expect(a.skills.get('mixing')?.matches).toHaveLength(1);
    expect(a.skills.get('painting')?.matches).toHaveLength(0);
    const undated = timelineState(a, { item: a.projects[1].key, range: 'focus' });
    expect(undated.entry).toBe(a.projects[1]);
    expect(undated.range).toBe('all');
    expect(undated.rows).toHaveLength(5);
  });
  it('keeps range and topic constraints separate', () => {
    const index = make();
    const filtered = timelineState(index, { topic: 'mix', kind: 'project', range: 'focus' });
    expect(filtered.items).toEqual([index.projects[0]]);
    const recent = timelineState(index, { range: 'recent', item: index.work[2].key });
    expect(recent.span).toEqual([2017, 2027]);
    expect(recent.shown).not.toContain(index.work[2]);
    expect(recent.rows).toContain(index.work[2]);
    expect(recent.shown).toContain(recent.entry);
  });
  it('separates days in a short cluster of projects when all dates have day precision', () => {
    const x = buildResume(
      parseDocument(
        JSON.stringify({
          basics: input.basics,
          projects: [10, 13, 16].map((day) => ({
            name: 'Clip ' + day,
            startDate: '2025-10-' + day,
            endDate: '2025-10-' + day,
          })),
        }),
      ),
    );
    const span = dateRange(x.all);
    const chart = layout(span, 320, 'full', true, x.all);
    expect(chart.ticks.map((t) => t.label)).toEqual(['Oct 10', 'Oct 13', 'Oct 16']);
    const focus = dateRange(x.all, x.projects[1], 'focus');
    expect(focus[1] - focus[0]).toBeLessThan(span[1] - span[0]);
    expect(dateRange(x.all.map((r) => ({ ...r, day: undefined })))).toEqual([2025, 2026]);
  });
  it('draws a clipped role without implying it starts or ends in view', () => {
    const e = make().all.find((t) => t.open)!;
    const chart = layout([2022, 2025], 390, 'full', false);
    const clipped = arc(chart, e, 0);
    expect(clipped.left && clipped.right).toBe(true);
    expect(clipped.h0).toBeGreaterThan(0);
    expect(clipped.h1).toBeGreaterThan(0);
    expect(clipped.path(1)).not.toContain('NaN');
    const all = layout(dateRange([e]), 1440, 'full', false);
    expect(arc(all, e, 0)).toMatchObject({ left: false, right: false });
  });
  it('distinguishes selected examples from supplied tags', () => {
    const role = make().work[0].key;
    const index = buildResume(parseDocument(text), {
      curated: [
        {
          key: 'film',
          name: 'Film',
          intro: 'Examples',
          items: [
            { entry: role, note: 'Example' },
            { entry: 'missing', note: 'Missing' },
          ],
        },
      ],
    });
    expect(index.topics[0].matches).toEqual([index.work[0]]);
    expect(index.topics[0].notes?.get(index.work[0])).toBe('Example');
    expect(index.skills.has('film')).toBe(false);
  });
  it('keeps identifying information out of local keys', () => {
    const a = buildResume(parseDocument(text), undefined, true);
    for (const r of [...a.records, ...a.topics])
      expect(r.key).toMatch(/^(role|project|skill)-\d+$/);
  });
});
describe('navigation', () => {
  it('moves old example links to a configured host and keeps the view and selection', () => {
    const example = {
      name: 'Jo Ng',
      title: 'Designer',
      work: [],
      projects: [],
      url: 'https://example.org/data/resume.json',
      viewerUrl: 'https://example.org/jo/',
    };
    const route = parseRoute('#example/connections?topic=C%2B%2B&detail=a+role', false);
    expect(exampleDestination(example, route.view, route.params)).toBe(
      'https://example.org/jo/#skills?topic=C%2B%2B&detail=a+role',
    );
    expect(exampleDestination(example, parseRoute('#example', false).view)).toBe(
      'https://example.org/jo/#visualizer',
    );
    expect(exampleDestination(undefined, 'timeline')).toBeUndefined();
    for (const viewerUrl of [undefined, '', 'javascript:alert(1)', 'https://a:b@example.org']) {
      expect(exampleDestination({ ...example, viewerUrl }, 'timeline')).toBeUndefined();
    }
  });
  it('keeps personal and demo modes apart, supports old labels and round trips punctuation', () => {
    expect(parseRoute('', true).welcome).toBe(false);
    expect(parseRoute('', false).welcome).toBe(true);
    expect(parseRoute('#local/reader', true).mode).toBe('host');
    expect(parseRoute('#example/visualizer', false)).toMatchObject({
      view: 'timeline',
      mode: 'example',
    });
    expect(parseRoute('#infographic', true).view).toBe('infographic');
    for (const [old, label] of [
      ['reader', 'resume'],
      ['text', 'resume'],
      ['connections', 'skills'],
      ['source', 'json'],
      ['timeline', 'visualizer'],
    ]) {
      const route = parseRoute('#sample/' + old + '?item=entry', false);
      expect(address(route.mode, route.view, route.params)).toBe(
        '#sample/' + label + '?item=entry',
      );
    }
    expect(parseRoute('#constructor', true).view).toBe('reader');
    expect(
      parseRoute(address('sample', 'connections', { topic: 'C++ and C#', item: null }), false)
        .params,
    ).toEqual({ topic: 'C++ and C#' });
  });
});
