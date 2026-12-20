// Issue #84: brand book 2.0, stage 1 — logo 2.0 in the header and footer, favicon and app icons, Inter served from
// the site (no Google Fonts). Texts are unchanged; every language URL of the home page is checked.
import { expect, test } from '@playwright/test';
import { LANGUAGE_URLS, note } from './helpers.js';

const HOMES = ['/', '/kk', '/en'];

test.describe('@brand-v2', () => {
  for (const url of HOMES) {
    test(`#84 AC1/AC2 logo 2.0 in header and footer ${url}`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      const link = page.locator('header').getByRole('link', { name: 'OpenGov.kz', exact: true });
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute('href', url);
      const img = link.locator('img');
      await expect(img).toHaveAttribute('src', '/brand/opengov-horizontal-color.svg');
      const box = await img.boundingBox();
      // the mark is 248 of 922 viewBox units wide: at least 32 px (brand book 2.0)
      expect(box.width * 248 / 922, 'mark width, px').toBeGreaterThanOrEqual(32);
      expect(await img.evaluate((i) => i.complete && i.naturalWidth > 0), 'header logo loaded').toBe(true);
      expect(await link.evaluate((a) => getComputedStyle(a, '::before').content), 'old ◩ mark removed').toBe('none');
      const foot = page.locator('footer img[alt="OpenGov.kz"]');
      await expect(foot).toHaveAttribute('src', '/brand/opengov-horizontal-white.svg');
      expect(await foot.evaluate((i) => i.complete && i.naturalWidth > 0), 'footer logo loaded').toBe(true);
    });
  }

  test('#84 AC3 icons and manifest linked on every language URL and in 404.html, all served', async ({ page, request }) => {
    for (const [path, type] of [['/favicon.svg', 'image/svg+xml'], ['/favicon.ico', 'image/'], ['/apple-touch-icon.png', 'image/png'],
      ['/brand/icon-192.png', 'image/png'], ['/brand/icon-512.png', 'image/png'], ['/site.webmanifest', ''],
      ['/brand/opengov-horizontal-color.svg', 'image/svg+xml'], ['/brand/opengov-horizontal-white.svg', 'image/svg+xml'],
      ['/fonts/inter-400.woff2', ''], ['/fonts/inter-600.woff2', ''], ['/fonts/OFL.txt', '']]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()['content-type'] ?? '', path).toContain(type);
    }
    const manifest = await (await request.get('/site.webmanifest')).json();
    expect(manifest.icons.map((i) => i.sizes)).toEqual(['192x192', '512x512']);
    for (const url of LANGUAGE_URLS) {
      const html = await (await request.get(url)).text();
      for (const tag of ['<link rel="icon" href="/favicon.svg" type="image/svg+xml"', '<link rel="icon" href="/favicon.ico"',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png"', '<link rel="manifest" href="/site.webmanifest"']) {
        expect(html, `${url}: ${tag}`).toContain(tag);
      }
    }
    const static404 = await (await request.get('/404.html')).text();
    expect(static404).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(static404).toContain('<link rel="manifest" href="/site.webmanifest" />');
    note('icons', `${LANGUAGE_URLS.length} language URLs + 404.html`);
    await page.goto('/', { waitUntil: 'load' });
  });

  for (const url of HOMES) {
    test(`#84 AC4 Inter from the site, no Google Fonts ${url}`, async ({ page }) => {
      const requests = [];
      page.on('request', (r) => requests.push(r.url()));
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      expect(requests.filter((u) => /fonts\.(googleapis|gstatic)\.com/.test(u)), 'no Google Fonts requests').toEqual([]);
      const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded' && f.family.replace(/"/g, '') === 'Inter').map((f) => f.weight));
      expect(loaded.length, 'Inter faces loaded').toBeGreaterThan(0);
      const family = await page.locator('main h1').evaluate((h) => getComputedStyle(h).fontFamily);
      expect(family.replace(/"/g, '').split(',')[0].trim()).toBe('Inter');
      // the H1 is rendered with Inter, not a fallback: Kazakh letters included on /kk
      expect(await page.evaluate(() => document.fonts.check('600 16px Inter', 'ӘәҒғҚқҢңӨөҰұҮүҺһІі'))).toBe(true);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSynthesis)).toContain('none');
    });
  }
});
