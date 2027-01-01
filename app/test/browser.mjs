import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';
import { checkPalettes } from './palette.mjs';

const engine = process.env.ENGINE || 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: process.env.BROWSER_PATH,
});
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL('../../scripts/preview.mjs', import.meta.url)), '--standalone'],
  {
    env: { ...process.env, VIEWER_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  },
);
const resume = {
  basics: { name: 'Jo Ng', label: 'Designer', image: 'https://example.invalid/avatar' },
  work: [{ name: 'Union Studio', position: 'Designer', startDate: '2014-05-01', skills: ['Mix'] }],
  projects: [
    { name: 'Podcast', client: 'Archive', startDate: '2023-04', keywords: ['Mix'] },
    { name: 'Tape' },
  ],
  meta: { customField: 'café' },
};
const original = '\ufeff' + JSON.stringify(resume, null, '\t') + '\r\n';
const fixture = Buffer.from(original);
const file = { name: 'private.json', mimeType: 'application/json', buffer: fixture };
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const errors = [];
try {
  const [data] = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Preview server exited');
    }),
  ]);
  const url = String(data).match(/http:.*\//)[0];
  for (const scheme of ['light', 'dark']) await checkPalettes(browser, url, scheme);
  // A blocked entry still offers a readable example. A transient failure in
  // a later view must be recoverable in the same tab, including in WebKit.
  const interrupted = await browser.newPage({ reducedMotion: 'reduce' });
  interrupted.setDefaultTimeout(8000);
  await interrupted.route('**/assets/index-*.js', (r) => r.abort(), { times: 1 });
  await interrupted.goto(url);
  await interrupted.locator('.viewer-start a[href$="/resume/full"]').waitFor();
  await interrupted.route('**/assets/InfographicUI-*.js', (r) => r.abort(), { times: 1 });
  await interrupted.goto('about:blank');
  await interrupted.goto(url + '#sample/infographic');
  await interrupted.getByRole('button', { name: 'Reload' }).click();
  await interrupted.locator('.infographic h1').waitFor();
  assert.equal(await interrupted.locator('.viewer-start').count(), 0);
  await interrupted.close();

  for (const width of [390, 768, 1440]) {
    const touch = width <= 768;
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      viewport: { width, height: 940 },
      hasTouch: touch,
      colorScheme: process.env.COLOR_SCHEME || (width === 768 ? 'dark' : 'light'),
      timezoneId: 'America/Los_Angeles',
    });
    page.setDefaultTimeout(6500);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const external = [];
    await page.route('**/*', (route) => {
      const source = route.request().url();
      if (source.startsWith(url)) return route.continue();
      external.push(source);
      return route.fulfill({
        body: fixture,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    });
    const view = async (name) => {
      await page.locator('.bar nav').getByText(name, { exact: true }).click();
      await page.locator('main h1').waitFor();
    };
    const button = (name) => page.getByRole('button', { name, exact: true });
    const download = async () => {
      const [result] = await Promise.all([
        page.waitForEvent('download'),
        button('Download JSON').click(),
      ]);
      assert.deepEqual(readFileSync(await result.path()), fixture);
    };
    const check = async () => {
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const issues = await page.evaluate(async () => {
        const result = await window.axe.run({
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        });
        return result.violations.map((v) => [v.id, v.nodes[0].target]);
      });
      assert.deepEqual(issues, [], page.url() + ' ' + JSON.stringify(issues));
      assert.equal(
        await page.locator('.rv-page').evaluate((el) => el.scrollWidth - el.clientWidth),
        0,
      );
    };
    await page.goto(url);
    await page.addScriptTag({ path: axe });
    await page.locator('.demo h1').waitFor();
    await check();
    await page.getByText('Maya Ellis').click();
    await page.locator('.reader').waitFor();
    await check();
    await page.locator('.mini-chart').click();
    await page.locator('.spotlight h2').waitFor();
    await check();
    assert.equal(await page.locator('.role-arc').count(), 2);
    assert.equal(await page.locator('.event').count(), 4);
    const plot = page.locator('.plot.full svg');
    const domain = () => plot.evaluate((svg) => svg.dataset.domain.split(' ').map(Number));
    const full = await domain();
    assert.equal(full[0], 2021);
    await page.locator('.project-point').dispatchEvent('click');
    assert.equal(await page.locator('.spotlight h2').innerText(), 'The river table');
    await page.locator('.segment').getByText('Focus', { exact: true }).click();
    const focused = await domain();
    assert(focused[0] > full[0] && focused[1] < full[1]);
    assert(focused[0] < 2024.2 && focused[1] > 2024.2);
    await page.goBack();
    await page.locator('.segment .chosen').filter({ hasText: 'All years' }).waitFor();
    assert.deepEqual(await domain(), full);
    assert.equal(await page.locator('.spotlight h2').innerText(), 'The river table');
    await page.locator('.event').filter({ hasText: 'Field guide' }).click();
    assert.equal(await page.locator('.spotlight h2').innerText(), 'Field guide');
    await page.locator('.spotlight a.primary').click();
    await page.locator('dialog[open]').waitFor();
    await check();
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'detached' });
    // Reduced motion enters interactive mode. A visitor can still choose
    // to play a particular chapter or skip straight to the finished chart.
    assert.equal(await page.locator('.cinema').count(), 0);
    await button('Play timeline').click();
    const film = page.locator('.cinema[open]');
    await film.getByRole('button', { name: 'Pause timeline' }).click();
    await film.locator('[data-state="paused"]').waitFor();
    await film.getByLabel('Playback speed').selectOption('0.75');
    await film.locator('.chapters select').selectOption('0');
    assert.equal(await film.locator('.caption h2').innerText(), 'Field & Pine');
    await page.keyboard.press('ArrowRight');
    assert.equal(await film.locator('.caption h2').innerText(), 'North Quay Museum');
    await check();
    await button('Explore now').click();
    await film.waitFor({ state: 'detached' });
    await button('Replay timeline').waitFor();
    assert.equal(await page.locator('.spotlight h2').innerText(), 'North Quay Museum');
    await button('Explore full screen').click();
    await film.locator('[data-state="explore"]').waitFor();
    assert.equal(await film.locator('.role-arc').count(), 2);
    assert.equal(await film.locator('.project-point').count(), 1);
    // showModal makes the plot measurable. Wait for ResizeObserver to replace
    // the initial viewBox before comparing the arc before and after selection.
    await page.waitForFunction(() => {
      const svg = document.querySelector('.cinema[open] .plot.full > svg');
      if (!svg) return false;
      const { width, height } = svg.viewBox.baseVal;
      return width === svg.parentElement.clientWidth && height === svg.parentElement.clientHeight;
    });
    // Exercise the actual chart surface away from the thin outer path.
    const peak = film.locator('.role-arc[data-id*="field-pine"] .arc-target');
    const coords = () =>
      peak.evaluate((path) => {
        const local = path.getPointAtLength(path.getTotalLength() / 2);
        const point = local.matrixTransform(path.getScreenCTM());
        return { x: point.x, y: point.y };
      });
    const { x, y } = await coords();
    if (touch) {
      await page.touchscreen.tap(x, y - 16);
    } else {
      for (const dx of [0, -1, 1, 0]) {
        await page.mouse.move(x + dx, y - 9);
        await film
          .locator('.role-arc[data-id*="field-pine"][data-near]')
          .waitFor({ state: 'attached' });
      }
      await page.mouse.click(x, y - 9);
    }
    await film.locator('.caption h2').filter({ hasText: 'Field & Pine' }).waitFor();
    assert.deepEqual(await coords(), { x, y });
    await check();
    await page.keyboard.press('Escape');
    await film.waitFor({ state: 'detached' });
    await view('Infographic');
    await page.locator('.infographic').waitFor();
    assert.equal(await page.locator('.org-choice').count(), 2);
    assert.equal(await page.locator('.career-map,.work-highlights,.pairing').count(), 0);
    assert.equal(await page.locator('.recent-output').count(), 1);
    const contents = page.getByRole('navigation', { name: 'On this page' });
    const picker = contents.locator('.current-section');
    const compact = await picker.isVisible();
    assert.equal(compact, width <= 1100);
    if (compact) await picker.click();
    await contents.getByRole('link', { name: 'Roles & titles' }).click();
    await page.waitForFunction(
      () => window.scrollY > 0 && document.querySelector('.rv-page').scrollTop === 0,
    );
    assert(page.url().includes('section=organizations'));
    await page.locator('.org-choice').filter({ hasText: 'Field & Pine' }).click();
    assert.equal(await page.locator('.employer h3').innerText(), 'Field & Pine');
    const year = page.getByRole('slider', { name: 'Experience through year' });
    await year.press('Home');
    assert.equal(await year.inputValue(), '2021');
    assert.equal(await page.locator('.history-roles a').first().innerText(), 'Field & Pine');
    await button('Next year').click();
    assert.equal(await year.inputValue(), '2022');
    await check();
    // Embedded hosts may opt into a fixed height, even after mounting.
    // Verify that the contents follows the actual scroller in both modes.
    const bounds = await page.addStyleTag({
      content: '#resume-viewer { --resume-viewer-height: 520px }',
    });
    await page.locator('.rv-page[data-bounded]').waitFor();
    assert.equal(await page.locator('.rv-page').evaluate((node) => node.clientHeight), 520);
    if (compact) {
      await picker.click();
      await page.keyboard.press('Escape');
      assert.equal(await picker.getAttribute('aria-expanded'), 'false');
      await picker.click();
    }
    await contents.locator('a[href*="section=growth"]').click();
    await page.waitForFunction(() => {
      const scroller = document.querySelector('.rv-page');
      const active = document.querySelector('.contents-list a[aria-current="location"]');
      return (
        window.scrollY === 0 && scroller.scrollTop > 0 && active?.href.includes('section=growth')
      );
    });
    await bounds.evaluate((style) => style.remove());
    await page.locator('.rv-page[data-bounded]').waitFor({ state: 'detached' });
    await view('Skills');
    await check();
    const topics = page.locator('.skills-list a span:first-child');
    assert.deepEqual(await topics.allTextContents(), [
      'Exhibit design',
      'Model making',
      'Typography',
      'Wayfinding',
    ]);
    await page.getByLabel('Sort skills').selectOption('matches');
    assert.equal(await page.locator('.skills-list a span:last-child').last().innerText(), '0');
    await page.locator('.finder input').fill('Typography');
    await page.locator('.finder input').press('Enter');
    await page.locator('.facts h2').filter({ hasText: 'Typography' }).waitFor();
    await view('Projects');
    await check();
    await page.locator('.project-list a').first().click();
    await page.getByText('Source record').click();
    await page.locator('.code code').waitFor();
    assert.equal(
      JSON.parse(await page.locator('.code code').textContent()).name,
      'The river table',
    );
    await check();
    await page.locator('.brand').click();
    await button('Open a resume').click();
    await page.locator('input[type=file]').setInputFiles(file);
    await button('Open resume').click();
    await page.getByRole('heading', { name: 'Jo Ng' }).waitFor();
    assert.equal(await page.locator('.jdate').innerText(), 'May 2014 – Present');
    await view('Infographic');
    await page.locator('.employer h3').waitFor();
    assert.equal(await page.locator('.employer h3').innerText(), 'Union Studio');
    await page.locator('.org-choice').first().click();
    assert(!/Jo|Studio|private/.test(page.url() + (await page.title())));
    await view('Resume');
    await page.locator('.job .row-link').click();
    await page.getByText('Source record').click();
    await page.locator('.code code').waitFor();
    assert(!/Jo|Studio|private/.test(page.url() + (await page.title())));
    await download();
    await download();
    await button('About sharing local files').click();
    await page.getByText('This file stays in this tab').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.brand').click();
    await button('Forget file').click();
    await page.goBack();
    await page.getByText(/Please reopen/).waitFor();
    assert.deepEqual(external, []);
    // Consumers without a dedicated host still open their configured JSON
    // example in place. Keep exercising switches between two documents.
    await page.goto('about:blank');
    await page.route(url + '**', async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const response = await route.fetch();
      const body = (await response.text()).replace(/ data-example-viewer="[^"]*"/, '');
      return route.fulfill({ response, body });
    });
    await page.goto(url);
    await page.locator('.demo-hero a.primary').click();
    await page.locator('.spotlight h2').waitFor();
    assert.equal(external.length, 1);
    await view('Resume');
    if (engine === 'chromium') {
      await page.evaluate(
        () =>
          (window.print = () => {
            window.printRequested = true;
          }),
      );
      await button('Print / PDF').click();
      await page.locator('.print-option').first().click();
      await page.waitForFunction(() => window.printRequested);
      const pdf = await page.pdf({ preferCSSPageSize: true });
      assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
      assert(await page.locator('.rv-page').isVisible());
    }
    // A new visit can start a film. Let the short sample reach its natural
    // finish, change resumes directly, then return to the first document.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // Leave the current document before navigating so its hash listener
    // cannot start an opening during the test of a new visit.
    await page.goto('about:blank');
    await page.goto(url + '#sample/visualizer');
    await film.locator('[data-state="playing"]').waitFor();
    const seconds = Number(await film.locator('.scrub input').getAttribute('max')) / 1000;
    assert(seconds >= 8 && seconds < 30);
    await film.getByLabel('Playback speed').selectOption('2');
    await film.waitFor({ state: 'detached', timeout: seconds * 500 + 5000 });
    await button('Replay timeline').waitFor();
    await page.waitForFunction(() => !document.querySelector('.night.arriving'));
    assert.equal(await page.locator('.event').count(), 4);
    assert.equal(await page.locator('.role-arc').count(), 2);
    assert.equal(await page.locator('.project-point').count(), 1);
    await view('Resume');
    await view('Visualizer');
    await button('Replay timeline').waitFor();
    assert.equal(await film.count(), 0);
    await page.evaluate(() => {
      location.hash = 'example/visualizer';
    });
    await film.locator('[data-state="playing"]').waitFor();
    await button('Explore now').click();
    await film.waitFor({ state: 'detached' });
    assert.equal(await page.locator('.event').count(), 3);
    await page.evaluate(() => {
      location.hash = 'sample/visualizer';
    });
    await page.waitForFunction(() => document.querySelectorAll('.event').length === 4);
    await button('Replay timeline').waitFor();
    assert.equal(await film.count(), 0);
    await page.close();
    console.log(
      engine,
      width,
      'passed navigation, import, source integrity, keyboard, layout and accessibility checks',
    );
  }
  assert.deepEqual(errors, []);
} finally {
  server.kill();
  await browser.close();
}
