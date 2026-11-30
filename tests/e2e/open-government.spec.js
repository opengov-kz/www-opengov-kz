// Issue #52: /open-government RU/KK/EN (RU master text, KK and EN Approved 30.11.2026; layout Approved 30.11.2026).
// The expected copy is read from tests/e2e/fixtures/open-government/<lang>.md, copied by hand from the Notion pages,
// not from the app's locale JSON, so a drift on either side fails AC-01. Runs in both projects (1440 and 390 px);
// the screenshot test writes the six full-page evidence screenshots (3 languages × 2 projects).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LOCALES, localizedUrl, note, overflow } from './helpers.js';

const SOURCES = [
  'https://legalinstruments.oecd.org/en/instruments/OECD-LEGAL-0438',
  'https://www.opengovpartnership.org/',
  'https://sdgs.un.org/goals/goal16',
];
const HIGHLIGHT = {
  ru: 'каждый гражданин может участвовать в управлении страной',
  kz: 'әр азамат елді басқаруға қатыса алатын',
  en: 'every citizen can take part in governing their country',
};

const clean = (s) => s.replace(/<\/?b>/g, '').replace(/\s+/g, ' ').trim();
const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

// Fixture -> ordered text blocks of main, the source links, the CTA and the SEO pair.
function approved(key) {
  const md = readFileSync(new URL(`./fixtures/open-government/${key}.md`, import.meta.url), 'utf8').replace(/\r/g, '');
  const [body, seo] = md.split('\n---\n');
  const blocks = [];
  const links = [];
  let cta;
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const linksHere = [...line.matchAll(LINK)].map((m) => ({ label: m[1], href: m[2] }));
    if (linksHere.length > 1) { links.push(...linksHere); blocks.push(...linksHere.map((l) => l.label)); continue; }
    if (linksHere.length === 1) { cta = linksHere[0]; continue; }
    blocks.push(clean(line.replace(/^(#{1,3}|\d+\.|-)\s+/, '')));
  }
  const meta = Object.fromEntries(seo.trim().split('\n').map((l) => l.split(' — ')).map(([k, ...v]) => [k, v.join(' — ')]));
  return { blocks, links, cta, title: meta['SEO title'], description: meta['Meta description'], h1: blocks[0] };
}

// Rendered text blocks of main in document order: headings, paragraphs, list items (step text without its number,
// source links without the ↗ marker and the hidden "(external site)"). The CTA link is excluded.
const renderedBlocks = (page) => page.evaluate(() => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const out = [];
  for (const el of document.querySelectorAll('main h1, main h2, main h3, main p, main li')) {
    if (el.tagName === 'LI' && el.querySelector('h3, p')) continue; // element rows: their h3 and p are blocks
    if (el.tagName === 'LI' && el.parentElement.tagName === 'OL') { out.push(norm(el.children[1].textContent)); continue; }
    const a = el.tagName === 'LI' && el.querySelector('a[href^="http"]');
    if (a) { out.push(norm(a.firstChild.textContent)); continue; }
    out.push(norm(el.textContent));
  }
  return out;
});

const hero = (page) => page.locator('main > div').first();
const wide = (page) => page.viewportSize().width > 800;

for (const locale of LOCALES) {
  const url = localizedUrl('/open-government', locale);
  const copy = approved(locale.key);

  test.describe(`#52 ${url}`, () => {
    test.beforeEach(async ({ page }) => {
      const res = await page.goto(url, { waitUntil: 'load' });
      expect(res.status()).toBe(200);
    });

    test('AC-01 content: eight sections, texts, captions and SEO match the approved edition', async ({ page }) => {
      await expect(page).toHaveTitle(copy.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', copy.description);
      await expect(page.locator('main h1')).toHaveText(copy.h1);
      await expect(page.locator('main h2'), 'seven h2 after the first screen = eight sections').toHaveCount(7);
      expect(await renderedBlocks(page)).toEqual(copy.blocks);
      await expect(page.locator('main a', { hasText: copy.cta.label })).toHaveCount(1);
      // §4 school example on the plain section background, no separate panel (PO clarification 30.11.2026).
      const example = page.locator('main section').nth(2);
      const exampleBg = await example.locator('h2 + div').evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).paddingLeft]);
      expect(exampleBg, 'example without its own background or padding').toEqual(['rgba(0, 0, 0, 0)', '0px']);
      await expect(example.locator('h2 + div p')).toHaveCount(2);
      note('ac-01', `${url}: ${copy.blocks.length} blocks, title and description match the fixture`);
    });

    test('AC-02 first screen: text left, approved illustration right (after the text on mobile), no button', async ({ page }) => {
      const h = hero(page);
      await expect(h.locator('p')).toHaveCount(2);
      await expect(h.locator('p').first().locator('strong')).toHaveText(HIGHLIGHT[locale.key]);
      const img = h.locator('picture img');
      await expect(img).toHaveCount(1);
      expect(await img.getAttribute('src')).toBe('/illustrations/hero-open-government-desktop-1200w.webp');
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
      await expect(h.locator('a, button'), 'no button or link in the first screen').toHaveCount(0);
      await expect(h.locator('nav'), 'no breadcrumbs in the first screen (PO clarification 30.11.2026)').toHaveCount(0);
      const text = await h.locator('h1').boundingBox();
      const lastP = await h.locator('p').last().boundingBox();
      const pic = await h.locator('picture').boundingBox();
      if (wide(page)) {
        expect(pic.x, 'illustration right of the text').toBeGreaterThanOrEqual(text.x + text.width - 1);
        expect(pic.y, 'illustration in the same row').toBeLessThan(lastP.y + lastP.height);
      } else {
        expect(pic.y, 'illustration after the text').toBeGreaterThanOrEqual(lastP.y + lastP.height);
      }
    });

    test('AC-03 scenarios: steps 1-2 and 1-4, circle left, text right, joined by a vertical line, list semantics', async ({ page }) => {
      for (const [key, n] of [['before', 2], ['after', 4]]) {
        const sc = page.locator(`[data-scenario="${key}"]`);
        const list = sc.getByRole('list');
        await expect(list, `${key}: one ordered list`).toHaveCount(1);
        expect(await list.evaluate((el) => el.tagName)).toBe('OL');
        await expect(list.getByRole('listitem'), `${key}: ${n} list items for screen readers`).toHaveCount(n);
        const m = await list.evaluate((ol) => [...ol.children].map((li) => {
          const [num, text, line] = li.children;
          const r = (e) => e && e.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(text);
          const first = range.getClientRects()[0];
          const lineStyle = line && getComputedStyle(line);
          return {
            num: num.textContent, numBox: r(num), textBox: r(text), firstLine: first && { top: first.top, bottom: first.bottom },
            radius: getComputedStyle(num).borderRadius, line: line && { box: r(line), bg: lineStyle.backgroundColor, hidden: line.getAttribute('aria-hidden') },
          };
        }));
        m.forEach((s, i) => {
          expect(s.num, `${key} step ${i + 1}: number`).toBe(String(i + 1));
          expect(s.radius, `${key} step ${i + 1}: circle`).toBe('50%');
          expect(s.numBox.right, `${key} step ${i + 1}: circle left of the text`).toBeLessThanOrEqual(s.textBox.left);
          const mid = (s.numBox.top + s.numBox.bottom) / 2;
          expect(Math.abs(mid - (s.firstLine.top + s.firstLine.bottom) / 2), `${key} step ${i + 1}: number on the first line`).toBeLessThanOrEqual(3);
          if (i < m.length - 1) {
            const next = m[i + 1].numBox;
            const cx = (s.numBox.left + s.numBox.right) / 2;
            expect(s.line, `${key} step ${i + 1}: line to the next step`).toBeTruthy();
            expect(Math.abs(s.line.box.top - s.numBox.bottom), `${key} ${i + 1}: line starts at this circle`).toBeLessThanOrEqual(1);
            expect(Math.abs(s.line.box.bottom - next.top), `${key} ${i + 1}: line reaches the next circle`).toBeLessThanOrEqual(1);
            expect(Math.abs((s.line.box.left + s.line.box.right) / 2 - cx), `${key} ${i + 1}: line through the centres`).toBeLessThanOrEqual(1);
            expect(s.line.box.height, `${key} ${i + 1}: line visible between circles`).toBeGreaterThan(0);
            expect(s.line.bg).not.toBe('rgba(0, 0, 0, 0)');
            expect(s.line.hidden).toBe('true');
          } else {
            expect(s.line, `${key}: no line after the last step`).toBeFalsy();
          }
        });
      }
      const before = await page.locator('[data-scenario="before"]').boundingBox();
      const after = await page.locator('[data-scenario="after"]').boundingBox();
      const bg = await page.locator('[data-scenario="after"]').evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(bg, 'second scenario on a soft background').not.toBe('rgba(0, 0, 0, 0)');
      if (wide(page)) expect(after.x, 'scenarios side by side').toBeGreaterThanOrEqual(before.x + before.width);
      else expect(after.y, 'AC-04 scenarios one after the other').toBeGreaterThanOrEqual(before.y + before.height);
    });

    test('AC-04 wrapping: no horizontal overflow and no clipped text', async ({ page }) => {
      const o = await overflow(page);
      expect(o.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(o.viewport);
      const clipped = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map((e) => `${e.tagName} ${e.textContent.slice(0, 40)}`));
      expect(clipped).toEqual([]);
    });

    // #54: the CTA leads straight to /implementation of the language (former /tools, now a redirect).
    test('AC-05 navigation: one CTA to the «In Kazakhstan» page of the language, three approved sources', async ({ page }) => {
      const tools = localizedUrl('/implementation', locale);
      expect(copy.cta.href).toBe(tools);
      await expect(page.locator(`main a[href="${tools}"]`), 'single link to «In Kazakhstan»').toHaveCount(1);
      const sources = page.locator('main ul a[href^="https://"]');
      await expect(sources).toHaveCount(3);
      for (let i = 0; i < 3; i++) {
        await expect(sources.nth(i)).toHaveAttribute('href', SOURCES[i]);
        expect(copy.links[i].href).toBe(SOURCES[i]);
        await expect(sources.nth(i)).toHaveAttribute('rel', 'noopener');
      }
      const cta = page.locator('main section').last().getByRole('link', { name: copy.cta.label, exact: true });
      await cta.click();
      await expect(page).toHaveURL(tools);
    });

    test('evidence full-page screenshot', async ({ page }, info) => {
      await page.evaluate(() => document.fonts.ready);
      await page.locator('main img').evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode().catch(() => {}))));
      const file = info.outputPath(`open-government-${locale.htmlLang}-${info.project.name}.png`);
      await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
      await info.attach(`open-government-${locale.htmlLang}-${info.project.name}`, { path: file, contentType: 'image/png' });
    });
  });
}

// AC-04 at the intermediate widths (desktop project only, to avoid duplicates): 320–1024 px, all three languages.
test.describe('#52 AC-04 widths', () => {
  for (const locale of LOCALES) {
    test(`AC-04 ${locale.htmlLang} 320-1024 px`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop-1440', 'desktop project only');
      await page.goto(localizedUrl('/open-government', locale), { waitUntil: 'load' });
      for (const width of [320, 375, 560, 561, 768, 800, 801, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        const o = await overflow(page);
        expect.soft(o.scrollWidth, `${width}px: no horizontal scroll`).toBeLessThanOrEqual(o.viewport);
        const clipped = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 40)));
        expect.soft(clipped, `${width}px: no clipped text`).toEqual([]);
      }
    });
  }
});
