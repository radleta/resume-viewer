import { strict as assert } from 'node:assert';

// Exercise both palettes on the same data. Enough dated skills for the
// Infographic to draw real rays, history lines and paired strands.
const skills = ['Print', 'Audio', 'Modeling', 'Text'].map((name) => ({
  name,
  keywords: [name + ' design', name + ' production'],
}));
const resume = {
  basics: { name: 'Jo Ng', label: 'Designer' },
  skills,
  work: ['Studio', 'Museum'].map((name, i) => ({
    name,
    position: 'Designer',
    startDate: i ? '2020' : '2014',
    endDate: i ? undefined : '2019',
    skills: skills.flatMap((s) => s.keywords),
  })),
  projects: [{ name: 'Guide', startDate: '2022', keywords: ['Print design'] }],
};

async function paint(page, selector, property, token) {
  const [actual, expected] = await page
    .locator(selector)
    .first()
    .evaluate(
      (node, [property, token]) => {
        // Resolve the CSS color as the browser does, including minified variables.
        const ref = document.createElement('span');
        ref.style.color = getComputedStyle(node).getPropertyValue('--' + token);
        document.body.append(ref);
        const target = ref.style.color && getComputedStyle(ref).color;
        ref.remove();
        return [getComputedStyle(node)[property], target];
      },
      [property, token],
    );
  assert.ok(expected, 'Missing color --' + token);
  assert.equal(actual, expected, selector + ' ' + property + ' should use --' + token);
  return actual;
}

export async function checkPalettes(browser, url) {
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(6500);
  const personal = 'https://resume.richardadleta.com/';
  const external = [];
  await page.context().route('**/*', (r) => {
    if (r.request().url().startsWith(url)) return r.continue();
    external.push(r.request().url());
    return r.fulfill({ contentType: 'text/html', body: '<h1>Example destination</h1>' });
  });
  try {
    await page.goto(url);
    await page.locator('.rv[data-palette="graphite"] .demo-poster[data-palette="ink"]').waitFor();
    const base = await paint(page, '.demo-hero .primary', 'backgroundColor', 'accent');
    const poster = await paint(page, '.demo-poster', 'backgroundColor', 'curve-ground');
    const links = page.locator('.demo-hero a');
    assert.deepEqual(await links.evaluateAll((nodes) => nodes.map((a) => a.href)), [
      personal + '#visualizer',
      personal + '#visualizer',
    ]);
    assert.deepEqual(external, []);
    await page.locator('.demo-hero a.primary').click();
    await page.waitForURL(personal + '#visualizer');
    await page.goto(url);
    await page.locator('.demo').waitFor();
    await page.evaluate(() => {
      location.hash = 'example/connections?topic=audio&detail=studio';
    });
    await page.waitForURL(personal + '#skills?topic=audio&detail=studio');
    assert.deepEqual(external, [personal, personal]);

    await page.goto(url);
    const rays = new Set();
    for (const palette of ['graphite', 'ink']) {
      const ink = palette === 'ink';
      const custom = ink ? { resumeViewer: { palette } } : undefined;
      await page.locator('.demo-actions .drop').click();
      await page.locator('input[type=file]').setInputFiles({
        name: 'sample.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ ...resume, custom })),
      });
      await page.locator('button[type=submit]').click();
      await page.locator('.rv[data-palette="' + palette + '"] .reader').waitFor();
      const accent = await paint(page, '.bar nav .here', 'color', 'accent');
      assert.equal(accent === base, !ink);
      await paint(page, '.product-logo path', 'fill', 'accent');
      await paint(page, '.mini-chart .baseline', 'stroke', 'curve-guide');
      await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
      await page.emulateMedia({ media: 'print' });
      await paint(page, '.sheet h2', 'color', 'deep');
      await page.emulateMedia({ media: 'screen' });
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      await page.locator('.job .row-link').first().click();
      await paint(page, 'dialog[open]', 'color', 'ink');
      await page.keyboard.press('Escape');
      await page.locator('dialog').waitFor({ state: 'detached' });
      const view = async (name) => {
        await page.locator('.bar nav').getByText(name, { exact: true }).click();
        await page.locator('main h1').waitFor();
        await paint(page, '.bar nav .here', 'color', 'accent');
      };
      await view('Infographic');
      const ray = await page
        .locator('.skill-rays .ray')
        .first()
        .evaluate((el) => getComputedStyle(el).stroke);
      assert.notEqual(ray, 'none');
      rays.add(ray);
      await paint(page, '.skill-history .year-dot.picked', 'backgroundColor', 'series-0');
      await paint(page, '.braid .strand', 'stroke', 'strand');
      await view('Visualizer');
      assert.equal(
        (await paint(page, '.night', 'backgroundColor', 'curve-ground')) === poster,
        ink,
      );
      await paint(page, '.plot.full .baseline', 'stroke', 'curve-guide');
      await page.getByRole('button', { name: 'Play timeline' }).click();
      await paint(page, '.cinema[open]', 'backgroundColor', 'curve-ground');
      await page.getByRole('button', { name: 'Explore now' }).click();
      await page.locator('.cinema').waitFor({ state: 'detached' });
      await view('Skills');
      await paint(page, '.skills-list .on', 'backgroundColor', 'deep');
      await paint(page, '.wires svg > circle', 'fill', 'accent');
      await view('Projects');
      await paint(page, '.project-art path', 'fill', 'tint');
      await view('JSON');
      await paint(page, '.code', 'backgroundColor', 'curve-ground');
      await page.locator('.brand').click();
      await page.locator('.rv[data-palette="graphite"] .demo').waitFor();
      assert.equal(await page.locator('.demo-poster').getAttribute('target'), '_blank');
    }
    assert.equal(rays.size, 2);
    // An example opened with a file in memory must leave that document available.
    const [example] = await Promise.all([
      page.waitForEvent('popup'),
      page.locator('.demo-poster').click(),
    ]);
    await example.waitForURL(personal + '#visualizer');
    await example.close();
    await page.locator('a[href="#local/resume"]').click();
    await page.locator('.rv[data-palette="ink"] .reader').waitFor();
    assert.deepEqual(external, [personal, personal, personal]);
  } finally {
    await page.context().close();
  }
}
