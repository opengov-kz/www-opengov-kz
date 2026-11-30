// Issue #54: /implementation «В Казахстане» RU/KK/EN replaces the /tools catalog. The expected copy is read from
// tests/e2e/fixtures/implementation/<lang>.md, copied by hand from the Notion page «В Казахстане — мастер-текст RU, KK,
// EN и компоновка» (edition 01.12.2026), not from the app's locale JSON, so a drift on either side fails AC-2.
// Runs in both projects (1440 and 390 px); the screenshot test writes the six full-page evidence screenshots.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LANGS, MOVED_URLS, PRERENDERED, langOf, urlOf } from '../../src/routing.js';
import { APPROVED } from './approved-copy.js';
import { LOCALES, localizedUrl, note, overflow } from './helpers.js';

const SITE = 'https://opengov.kz';
const PORTALS = ['https://data.egov.kz/', 'https://budget.egov.kz/', 'https://legalacts.egov.kz/', 'https://eotinish.kz/', 'https://epetition.kz/'];
const CHILDREN = ['/tools/open-data', '/tools/open-budgets', '/tools/legal-acts'];
const JOIN = '/illustrations/join-desktop-1200w.webp'; // the handshake of the home page (#38 «join»)

const clean = (s) => s.replace(/<\/?b>/g, '').replace(/\s+/g, ' ').trim();

// Fixture -> ordered text blocks of main (h1/h2/h3/p), the five cards, the community CTA, the menu label and the
// deferred caption of the legal-acts list link (not shown in #54).
function approved(key) {
  const md = readFileSync(new URL(`./fixtures/implementation/${key}.md`, import.meta.url), 'utf8').replace(/\r/g, '');
  const [body, meta] = md.split('\n---\n');
  const blocks = [];
  const cards = [];
  let cta;
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const card = line.match(/^- <b>(.+?)<\/b>\. (.+) \[([^\]]+)\]\(([^)]+)\)$/);
    if (card) {
      const [, title, text, label, href] = card;
      cards.push({ title, text, label, href });
      blocks.push(title, text);
      continue;
    }
    const button = line.match(/^<b>(.+)<\/b> → (\/\S*)$/);
    if (button) { cta = { label: button[1], path: button[2] }; continue; }
    blocks.push(clean(line.replace(/^#{1,3}\s+/, '')));
  }
  const m = Object.fromEntries(meta.trim().split('\n').map((l) => l.split(' — ')));
  return { blocks, cards, cta, h1: blocks[0], menu: m.Menu, deferred: m.Deferred };
}

const renderedBlocks = (page) => page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p')]
  .map((el) => el.textContent.replace(/\s+/g, ' ').trim()));

const wide = (page) => page.viewportSize().width > 800;
const section = (page, i) => page.locator('main section').nth(i);

async function expectHead(page, url, path, noindex = false) {
  const lang = PRERENDERED.find((r) => r.url === url).lang;
  await expect(page.locator('html')).toHaveAttribute('lang', lang.hreflang);
  if (noindex) return;
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + url);
  const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => ls.map((l) => [l.hreflang, l.href]));
  expect(alternates).toEqual([
    ...LANGS.map((l) => [l.hreflang, SITE + urlOf(l, path)]),
    ['x-default', SITE + path],
  ]);
  await expect(page.locator('meta[name="description"]')).toHaveCount(1);
}

for (const locale of LOCALES) {
  const url = localizedUrl('/implementation', locale);
  const copy = approved(locale.key);
  const seo = APPROVED['/implementation'][locale.key];

  test.describe(`#54 ${url}`, () => {
    test.beforeEach(async ({ page }) => {
      const res = await page.goto(url, { waitUntil: 'load' });
      expect(res.status()).toBe(200);
      expect(res.request().redirectedFrom(), 'direct request, no redirect').toBeNull();
    });

    test('AC-1 direct request: lang, canonical, hreflang, title; menu item and language links', async ({ page }) => {
      await expectHead(page, url, '/implementation');
      await expect(page).toHaveTitle(seo.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', seo.description);
      const item = page.locator(`header nav a[href="${url}"]`);
      await expect(item, 'menu label from Notion').toHaveText(copy.menu);
      await expect(item).toHaveAttribute('aria-current', 'page');
      await expect(page.locator(`footer a[href="${url}"]`)).toHaveText(copy.menu);
      await expect(page.locator('header nav a[href*="/tools"], footer a[href*="/tools"]'), 'no menu link to the former /tools').toHaveCount(0);
      for (const l of LANGS) {
        await expect(page.locator(`header ul a[hreflang="${l.hreflang}"]`)).toHaveAttribute('href', urlOf(l, '/implementation'));
      }
    });

    test('AC-2 content: block order, texts and captions match the Notion edition', async ({ page }) => {
      await expect(page.locator('main h1')).toHaveText(copy.h1);
      await expect(page.locator('main h2'), 'intro + four sections').toHaveCount(4);
      expect(await renderedBlocks(page)).toEqual(copy.blocks);
      await expect(page.locator('main a', { hasText: copy.cta.label })).toHaveCount(1);
      note('ac-2', `${url}: ${copy.blocks.length} blocks, ${copy.cards.length} cards match the fixture`);
    });

    test('AC-2 layout: legal block in one column, cards 3 + 2 (one column on the phone), handshake and CTA', async ({ page }) => {
      const laws = await section(page, 0).locator('p').evaluateAll((ps) => ps.map((p) => p.getBoundingClientRect().toJSON()));
      expect(laws).toHaveLength(3);
      laws.forEach((b, i) => {
        expect(Math.abs(b.x - laws[0].x), `law ${i + 1}: same column`).toBeLessThanOrEqual(1);
        if (i) expect(b.y, `law ${i + 1}: below the previous one`).toBeGreaterThanOrEqual(laws[i - 1].bottom);
      });

      const cards = await section(page, 1).locator('ul > li').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect().toJSON()));
      expect(cards).toHaveLength(5);
      if (wide(page)) {
        const rows = [cards.slice(0, 3), cards.slice(3)];
        for (const row of rows) for (const c of row) expect(Math.abs(c.y - row[0].y), 'cards in one row').toBeLessThanOrEqual(1);
        expect(rows[1][0].y, 'second row below the first').toBeGreaterThanOrEqual(rows[0][0].bottom);
        expect(cards[1].x).toBeGreaterThan(cards[0].right);
        expect(cards[2].x).toBeGreaterThan(cards[1].right);
        expect(Math.abs(cards[3].x - cards[0].x), '4th card under the 1st').toBeLessThanOrEqual(1);
        expect(Math.abs(cards[4].x - cards[1].x), '5th card under the 2nd').toBeLessThanOrEqual(1);
      } else {
        cards.forEach((c, i) => {
          expect(Math.abs(c.x - cards[0].x), `card ${i + 1}: one column`).toBeLessThanOrEqual(1);
          expect(Math.abs(c.width - cards[0].width), `card ${i + 1}: full width`).toBeLessThanOrEqual(1);
          if (i) expect(c.y, `card ${i + 1}: same order, below`).toBeGreaterThanOrEqual(cards[i - 1].bottom);
        });
      }

      const join = section(page, 3);
      await join.scrollIntoViewIfNeeded();
      const img = join.locator('picture img');
      await expect(img).toHaveCount(1);
      expect(await img.getAttribute('src'), 'handshake of the home page').toBe(JOIN);
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
      const h2 = await join.locator('h2').boundingBox();
      const cta = await join.getByRole('link', { name: copy.cta.label, exact: true }).boundingBox();
      const pic = await join.locator('picture').boundingBox();
      expect(cta.x, 'button under the text, left').toBeLessThanOrEqual(h2.x + 1);
      if (wide(page)) {
        expect(pic.x, 'handshake right of the text').toBeGreaterThanOrEqual(h2.x + h2.width - 1);
        expect(pic.y, 'handshake in the same row').toBeLessThan(cta.y + cta.height);
      } else {
        expect(pic.y, 'handshake after the button').toBeGreaterThanOrEqual(cta.y + cta.height);
      }
    });

    test('AC-3 links: five cards to the government resources, community of the language, no legal-acts list link', async ({ page }) => {
      const links = section(page, 1).locator('li a');
      await expect(links).toHaveCount(5);
      for (let i = 0; i < 5; i++) {
        expect(copy.cards[i].href, 'fixture = Notion URL').toBe(PORTALS[i]);
        await expect(links.nth(i)).toHaveAttribute('href', PORTALS[i]);
        await expect(links.nth(i)).toHaveAttribute('rel', 'noopener');
        expect((await links.nth(i).evaluate((a) => a.firstChild.textContent)).trim()).toBe(copy.cards[i].label);
      }
      // Main holds exactly the five portal links and the community button: no link in the legal block (#54 scope).
      await expect(page.locator('main a')).toHaveCount(6);
      await expect(section(page, 0).locator('a')).toHaveCount(0);
      await expect(page.getByText(copy.deferred, { exact: false }), 'legal-acts list caption not shown').toHaveCount(0);

      const community = localizedUrl('/community', locale);
      const cta = page.locator('main section').last().getByRole('link', { name: copy.cta.label, exact: true });
      await expect(cta).toHaveAttribute('href', community);
      await page.evaluate(() => { window.__spa = 1; });
      await cta.click();
      await expect(page).toHaveURL(community);
      await expect(page.locator('main h1')).toHaveText(APPROVED['/community'][locale.key].h1);
      expect(await page.evaluate(() => window.__spa), 'SPA navigation').toBe(1);
    });

    test('AC-5 no horizontal overflow and no clipped text', async ({ page }) => {
      const o = await overflow(page);
      expect(o.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(o.viewport);
      const clipped = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map((e) => `${e.tagName} ${e.textContent.slice(0, 40)}`));
      expect(clipped).toEqual([]);
    });

    test('evidence full-page screenshot', async ({ page }, info) => {
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(async () => {
        for (const img of document.querySelectorAll('main img')) { img.loading = 'eager'; await img.decode().catch(() => {}); }
      });
      const file = info.outputPath(`implementation-${locale.htmlLang}-${info.project.name}.png`);
      await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
      await info.attach(`implementation-${locale.htmlLang}-${info.project.name}`, { path: file, contentType: 'image/png' });
    });
  });
}

test.describe('#54 routing', () => {
  for (const locale of LOCALES) {
    const lang = langOf(locale.key);
    const url = urlOf(lang, '/implementation');

    test(`AC-1 SPA: menu, language switch and open-government CTA reach ${url} [${locale.key}]`, async ({ page }) => {
      await page.goto(urlOf(lang, '/'), { waitUntil: 'load' });
      await page.evaluate(() => { window.__spa = 1; });
      await page.locator(`header nav a[href="${url}"]`).click();
      await expect(page).toHaveURL(url);
      await expect(page.locator('main h1')).toHaveText(approved(locale.key).h1);
      await expectHead(page, url, '/implementation');

      for (const other of LANGS.filter((l) => l !== lang)) {
        await page.locator(`header ul a[hreflang="${other.hreflang}"]`).click();
        await expect(page).toHaveURL(urlOf(other, '/implementation'));
        await expectHead(page, urlOf(other, '/implementation'), '/implementation');
        await page.locator(`header ul a[hreflang="${lang.hreflang}"]`).click();
        await expect(page).toHaveURL(url);
      }

      // AC-4: the final CTA of «Open government» links straight to the new URL of the language (no redirect hop).
      await page.locator(`header nav a[href="${urlOf(lang, '/open-government')}"]`).click();
      const cta = page.locator('main section').last().locator('a');
      await expect(cta).toHaveAttribute('href', url);
      await cta.click();
      await expect(page).toHaveURL(url);
      await expectHead(page, url, '/implementation');
      expect(await page.evaluate(() => window.__spa), 'the whole walk is SPA navigation').toBe(1);
    });

    test(`AC-4 former ${urlOf(lang, '/tools')} redirects to ${url}, portal pages still open [${locale.key}]`, async ({ page, request, baseURL }) => {
      for (const { from, to } of MOVED_URLS.filter((m) => m.to === url)) {
        const res = await request.get(from, { maxRedirects: 0 });
        expect(res.status(), `${from}: permanent redirect`).toBe(308);
        expect(new URL(res.headers().location, baseURL).pathname, `${from}: same language`).toBe(to);
        const nav = await page.goto(from, { waitUntil: 'load' });
        expect(nav.status()).toBe(200);
        await expect(page).toHaveURL(to);
        await expect(page.locator('main h1')).toHaveText(approved(locale.key).h1);
        await expectHead(page, to, '/implementation');
        note('redirect', `${from} -> 308 ${to}`);

        // A stale SPA link to the former URL lands on the new page too (client redirect, no NotFound).
        await page.goto(urlOf(lang, '/'), { waitUntil: 'load' });
        await page.evaluate((p) => { window.history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }, from);
        await expect(page).toHaveURL(to);
        await expect(page.locator('main h1')).toHaveText(approved(locale.key).h1);
      }
      for (const child of CHILDREN) {
        const childUrl = urlOf(lang, child);
        const res = await page.goto(childUrl, { waitUntil: 'load' });
        expect(res.status(), `${childUrl} opens`).toBe(200);
        expect(res.request().redirectedFrom(), `${childUrl}: no redirect`).toBeNull();
        await expect(page.locator('main h1')).toHaveText(APPROVED[child][locale.key].h1);
        await expect(page.locator(`header nav a[href="${url}"]`), 'section item marked on a portal page').toHaveAttribute('aria-current', 'true');
        const back = page.locator(`main a[href="${url}"]`);
        await expect(back, 'breadcrumb and «All tools» lead to the new URL').toHaveCount(2);
        await expect(page.locator(`main a[href="${urlOf(lang, '/tools')}"]`)).toHaveCount(0);
      }
    });
  }
});
