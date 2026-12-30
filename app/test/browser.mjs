import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';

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
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      viewport: { width, height: 940 },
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
    await view('Connections');
    await check();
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
    await page.goto(url);
    await page.locator('.demo-hero a.primary').click();
    await page.locator('.spotlight h2').waitFor();
    assert.equal(external.length, 1);
    await view('Reader');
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
