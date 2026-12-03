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

// Issue #60 (Fast Track, PO 03.12.2026): the first block follows the first block of /community — section background
// and padding steps of /community, height set by the content. Wide: the whole hero-tools illustration left, H1 and
// description right in their own column, left-aligned. Phone: H1, description, illustration. Checked at 1440 × 900,
// 390 × 844 and 1920 × 400 in RU/KK/EN; each run attaches a screenshot of the first block (evidence). Own contexts,
// so the matrix runs once, in the desktop project.
const FIRST_BLOCK_SIZES = [[1440, 900], [390, 844], [1920, 400]];
const HERO_BG = 'rgb(230, 224, 234)'; // #e6e0ea, the first block of /community

test.describe('#60 first block of /implementation', () => {
  for (const locale of LOCALES) {
    const url = urlOf(langOf(locale.key), '/implementation');
    for (const [width, height] of FIRST_BLOCK_SIZES) {
      test(`AC-01/02/03 ${url} at ${width} × ${height}: composition, order, whole illustration, no overflow`, async ({ browser, baseURL }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
        const context = await browser.newContext({ baseURL, viewport: { width, height } });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const hero = page.locator('main > div').first();
        await expect(hero.locator('h1')).toHaveText(approved(locale.key).h1);
        await expect(hero.locator('img')).toHaveCount(1);
        await expect(hero.locator('img')).toHaveJSProperty('complete', true);

        const m = await hero.evaluate((el) => {
          const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }; };
          const img = el.querySelector('img');
          const h1 = el.querySelector('h1');
          const p = el.querySelector('p');
          const cs = getComputedStyle(el);
          return {
            hero: box(el), h1: box(h1), p: box(p), img: box(img), header: box(document.querySelector('header')),
            src: img.currentSrc.replace(location.origin, ''), nw: img.naturalWidth, nh: img.naturalHeight,
            fit: getComputedStyle(img).objectFit, bg: cs.backgroundColor, padTop: cs.paddingTop, padBottom: cs.paddingBottom,
            align: [getComputedStyle(h1).textAlign, getComputedStyle(p).textAlign],
            textCol: box(h1.parentElement), pInText: h1.parentElement.contains(p),
            clipped: [...el.querySelectorAll('h1, p')].filter((e) => e.scrollWidth > e.clientWidth + 1).length,
            scrollW: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth,
          };
        });
        const label = `${url} ${width}×${height}`;
        note('impl60', JSON.stringify({ url, width, height, hero: [Math.round(m.hero.top), Math.round(m.hero.bottom)],
          img: [Math.round(m.img.x), Math.round(m.img.top), Math.round(m.img.w), Math.round(m.img.h)],
          h1: [Math.round(m.h1.x), Math.round(m.h1.top)], file: m.src.split('/').pop() }));

        // AC-03: the existing hero-tools illustration, whole: natural ratio, no object-fit crop, inside the block.
        expect.soft(m.src).toMatch(/^\/illustrations\/hero-tools-desktop-(768|1200|1600)w\.webp$/);
        expect.soft(m.fit, `${label}: no crop`).toBe('fill');
        expect.soft(Math.abs(m.img.w / m.img.h - m.nw / m.nh), `${label}: natural ratio`).toBeLessThan(0.01);
        for (const [name, b] of [['image', m.img], ['H1', m.h1], ['description', m.p]]) {
          expect.soft(b.top, `${label}: ${name} inside the block (top)`).toBeGreaterThanOrEqual(m.hero.top);
          expect.soft(b.bottom, `${label}: ${name} inside the block (bottom)`).toBeLessThanOrEqual(m.hero.bottom);
          expect.soft(b.x, `${label}: ${name} inside the viewport (left)`).toBeGreaterThanOrEqual(0);
          expect.soft(b.right, `${label}: ${name} inside the viewport (right)`).toBeLessThanOrEqual(m.vw);
        }
        // Background and padding of the first block of /community; height follows the content.
        expect.soft(m.bg, `${label}: section background of /community`).toBe(HERO_BG);
        expect.soft([m.padTop, m.padBottom], `${label}: padding`).toEqual(width >= 1200 ? ['40px', '40px'] : ['32px', '32px']);
        expect.soft(Math.abs(m.hero.top - m.header.bottom), `${label}: block right under the header`).toBeLessThan(1);
        // AC-01/02: text in its own column, left-aligned; wide: image left; phone: H1, description, image.
        expect.soft(m.pInText, `${label}: H1 and description share their own column`).toBe(true);
        expect.soft(m.align, `${label}: left-aligned`).toEqual(['left', 'left']);
        expect.soft(Math.abs(m.p.x - m.h1.x), `${label}: description starts at the H1 left edge`).toBeLessThan(1);
        if (width > 800) {
          expect.soft(m.img.right, `${label}: illustration left of the text column`).toBeLessThanOrEqual(m.textCol.x - 24);
          expect.soft(m.h1.top, `${label}: H1 above the description`).toBeLessThan(m.p.top);
        } else {
          expect.soft(m.h1.bottom, `${label}: H1 first`).toBeLessThanOrEqual(m.p.top);
          expect.soft(m.p.bottom, `${label}: description before the illustration`).toBeLessThanOrEqual(m.img.top);
        }
        // AC-02: no clipping and no horizontal overflow; low wide window: the whole illustration is in the first screen.
        expect.soft(m.clipped, `${label}: no clipped text`).toBe(0);
        expect.soft(m.scrollW, `${label}: no horizontal scroll`).toBeLessThanOrEqual(m.vw);
        if (height <= 400) expect.soft(m.img.bottom, `${label}: illustration whole in the first screen`).toBeLessThanOrEqual(height + 2);

        const file = info.outputPath(`first-block-${locale.htmlLang}-${width}x${height}.png`);
        await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: m.hero.top, width, height: m.hero.h }, animations: 'disabled' });
        await info.attach(`first-block-${locale.htmlLang}-${width}x${height}`, { path: file, contentType: 'image/png' });
        await context.close();
      });
    }
  }
});
