// Issue #54: /implementation «В Казахстане» RU/KK/EN replaces the /tools catalog. The expected copy is read from
// tests/e2e/fixtures/implementation/<lang>.md, copied by hand from the Notion page «В Казахстане — мастер-текст RU, KK,
// EN и компоновка» (edition 01.12.2026), not from the app's locale JSON, so a drift on either side fails AC-2.
// Runs in both projects (1440 and 390 px); the screenshot test writes the six full-page evidence screenshots.
import { createHash } from 'node:crypto';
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

// Issue #62 (Standard Track, Start Gate PO 03.12.2026): full-screen first block like the first block of /community (#58).
// Two approved frames of the hero-tools story (Drive Evidence/Issue-62: implementation-hero-wide.png 1774 × 887 sha256
// 15b2c71b…, implementation-hero-portrait.png 941 × 1672 sha256 99422a32…), served as WebP derived without upscaling.
// Key area (faces and the laptop screen with the map): x 700–1665, y 160–650 of the wide frame; in the portrait frame
// the first head is at y 940 and the laptop screen ends at y 1400. Own contexts, so the matrix runs once (desktop project);
// each run attaches a screenshot of the first block (evidence).
const HERO62 = {
  'implementation-hero-desktop.webp': '372cbe75452f11ae6239b6c73513c1c1f4682fa815d6fcc351bf30b3fa095f39',
  'implementation-hero-desktop-1200w.webp': '9b872bafe389e9bb726c38748e1ea67e38ff82f44191a76a28b6c95db28910e0',
  'implementation-hero-mobile.webp': '32e858b8852cb256668d624a7feac9dc8685e5766ead8644d59dff4c077c46fe',
  'implementation-hero-mobile-640w.webp': 'd0c6f47cebcc26982a0194d7569d0c1171d97c814d82b8b77f4020f0fcdc43b8',
};
const KEY = { left: 700 / 1774, right: 1665 / 1774, top: 160 / 887, bottom: 650 / 887, head: 940 / 1672, screen: 1400 / 1672 };
// [width, height, one screen exactly?] — the three AC sizes, 320 px for overflow, control sizes of the wide formula,
// the tablet 1024 × 768 and both sides of the layout boundaries: wide ↔ tablet at 1200 px (1199 × 750 / 1200 × 750) and
// 16:10 (1200 × 750 / 1200 × 751), tablet ↔ portrait at 3:4 (768 × 1024 / 767 × 1024; the portrait side grows with the
// longer KK/EN text, as allowed by AC-01).
const HERO62_SIZES = [[1440, 900, true], [390, 844, true], [1920, 400, false], [320, 568, false], [1200, 750, true], [1280, 720, true], [2560, 600, false],
  [1024, 768, true], [1199, 750, true], [1200, 751, true], [768, 1024, true], [767, 1024, false]];

test.describe('#62 full-screen first block of /implementation', () => {
  for (const locale of LOCALES) {
    const url = urlOf(langOf(locale.key), '/implementation');
    for (const [width, height, oneScreen] of HERO62_SIZES) {
      test(`AC-01…04 ${url} at ${width} × ${height}: full screen, frame, panel clear of faces and laptop, no overflow`, async ({ browser, baseURL }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
        const context = await browser.newContext({ baseURL, viewport: { width, height } });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const hero = page.locator('main > div').first();
        await expect(hero.locator('h1')).toHaveText(approved(locale.key).h1);
        await expect(hero.locator('img'), 'one background image').toHaveCount(1);
        await expect.poll(() => hero.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);

        const m = await hero.evaluate((el) => {
          const box = (e) => e.getBoundingClientRect().toJSON();
          const img = el.querySelector('img');
          const panel = el.querySelector('h1').parentElement;
          const cs = getComputedStyle(img);
          const push = /calc\(100% \+ ([\d.]+)px\)/.exec(cs.objectPosition);
          return { hero: box(el), header: box(document.querySelector('header')), img: box(img), panel: box(panel),
            file: new URL(img.currentSrc).pathname.split('/').pop(), nw: img.naturalWidth, nh: img.naturalHeight,
            fit: cs.objectFit, push: push ? +push[1] : 0, posY: parseFloat(cs.objectPosition.split(' ').pop()) / 100,
            loading: img.getAttribute('loading'), priority: img.getAttribute('fetchpriority'), alt: img.getAttribute('alt'),
            panelBg: getComputedStyle(panel).backgroundColor, pInPanel: panel.contains(el.querySelector('p')),
            clipped: [...panel.querySelectorAll('h1, p')].filter((e) => e.scrollWidth > e.clientWidth + 1).length,
            scrollW: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
            // Same query as WIDE in implementationPage.jsx and the wide layout in implementationPage.module.css.
            wide: matchMedia('(min-width: 1200px) and (min-aspect-ratio: 8/5)').matches,
            // Same query as TABLET (implementationPage.jsx / .module.css); applies only where the wide layout does not.
            tablet: matchMedia('(min-aspect-ratio: 3/4)').matches };
        });
        const label = `${url} ${width}×${height}`;
        // AC-01: full width, right under the header, at least the rest of the first screen; grows when needed.
        expect.soft(Math.abs(m.hero.width - m.client), `${label}: full width`).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(m.hero.y - m.header.bottom), `${label}: Hero right under the header`).toBeLessThanOrEqual(0.5);
        expect.soft(m.hero.bottom, `${label}: header + Hero fill the first screen`).toBeGreaterThanOrEqual(height - 0.5);
        if (oneScreen) expect.soft(Math.abs(m.hero.bottom - height), `${label}: header + Hero = one screen`).toBeLessThanOrEqual(0.5);
        // AC-03: HTML text on the translucent white panel; nothing clipped, no horizontal overflow.
        expect.soft(m.panelBg, `${label}: translucent white panel`).toBe('rgba(255, 255, 255, 0.88)');
        expect.soft(m.pInPanel, `${label}: description on the panel`).toBe(true);
        expect.soft(m.clipped, `${label}: no clipped text`).toBe(0);
        expect.soft(m.scrollW, `${label}: no horizontal scroll`).toBeLessThanOrEqual(m.client);
        for (const [name, v] of [['left', m.panel.left], ['right', m.panel.right]]) {
          expect.soft(v, `${label}: panel ${name} inside the viewport`).toBeGreaterThanOrEqual(0);
          expect.soft(v, `${label}: panel ${name} inside the viewport`).toBeLessThanOrEqual(m.client);
        }
        expect.soft(m.panel.bottom, `${label}: panel inside the Hero`).toBeLessThanOrEqual(m.hero.bottom);
        // AC-04: decorative background, loaded eagerly, local approved files at their native size.
        expect.soft(m.loading, `${label}: no lazy-loading`).toBeNull();
        expect.soft(m.priority, `${label}: fetchpriority`).toBe('high');
        expect.soft(m.alt, `${label}: decorative`).toBe('');
        expect.soft(Object.keys(HERO62), `${label}: approved derivative`).toContain(m.file);

        const layout = m.wide ? 'wide' : m.tablet ? 'tablet' : 'portrait';
        const record = { url, width, height, layout, file: m.file, hero: [Math.round(m.hero.top), Math.round(m.hero.bottom)],
          panel: [Math.round(m.panel.left), Math.round(m.panel.top), Math.round(m.panel.right), Math.round(m.panel.bottom)] };
        // AC-02: frame per format; faces and the laptop screen stay visible and clear of the panel.
        if (m.wide) {
          expect.soft(m.file, `${label}: wide frame`).toMatch(/^implementation-hero-desktop(-1200w)?\.webp$/);
          expect.soft(m.fit).toBe('cover');
          const sc = Math.max(m.img.width / m.nw, m.img.height / m.nh);
          const iw = m.nw * sc, ih = m.nh * sc;
          const left = m.img.x + (m.img.width - iw) + m.push, top = m.img.y + (m.img.height - ih) * m.posY;
          const k = { left: left + KEY.left * iw, right: left + KEY.right * iw, top: top + KEY.top * ih, bottom: top + KEY.bottom * ih };
          expect.soft(left, `${label}: frame covers the left edge`).toBeLessThanOrEqual(m.hero.x + 0.5);
          expect.soft(left + iw, `${label}: frame covers the right edge`).toBeGreaterThanOrEqual(m.hero.right - 0.5);
          expect.soft(k.right, `${label}: last face inside the viewport`).toBeLessThanOrEqual(m.client);
          expect.soft(k.top, `${label}: faces inside the Hero (top)`).toBeGreaterThanOrEqual(m.hero.top);
          expect.soft(k.bottom, `${label}: laptop screen inside the Hero (bottom)`).toBeLessThanOrEqual(m.hero.bottom);
          expect.soft(k.left - m.panel.right, `${label}: panel left of the scene, ≥ 24 px before the first face`).toBeGreaterThanOrEqual(24);
          Object.assign(record, { keyL: Math.round(k.left), keyR: Math.round(k.right), keyT: Math.round(k.top), keyB: Math.round(k.bottom), gap: Math.round(k.left - m.panel.right) });
        } else if (m.tablet) {
          // Tablet: the wide frame at its own proportions under the panel, covering the full width, bottom part cropped.
          expect.soft(m.file, `${label}: wide frame`).toMatch(/^implementation-hero-desktop(-1200w)?\.webp$/);
          expect.soft(Math.abs(m.img.width / m.img.height - m.nw / m.nh), `${label}: proportions kept`).toBeLessThanOrEqual(0.01);
          expect.soft(m.img.left, `${label}: frame covers the left edge`).toBeLessThanOrEqual(m.hero.x + 0.5);
          expect.soft(m.img.right, `${label}: frame covers the right edge`).toBeGreaterThanOrEqual(m.hero.right - 0.5);
          const k = { left: m.img.x + KEY.left * m.img.width, right: m.img.x + KEY.right * m.img.width,
            top: m.img.y + KEY.top * m.img.height, bottom: m.img.y + KEY.bottom * m.img.height };
          expect.soft(k.left, `${label}: first face inside the viewport`).toBeGreaterThanOrEqual(0);
          expect.soft(k.right, `${label}: last face inside the viewport`).toBeLessThanOrEqual(m.client);
          expect.soft(k.bottom, `${label}: laptop screen inside the Hero`).toBeLessThanOrEqual(m.hero.bottom);
          expect.soft(k.top - m.panel.bottom, `${label}: panel above the faces (≥ 16 px)`).toBeGreaterThanOrEqual(16);
          if (oneScreen) expect.soft(k.bottom, `${label}: faces and laptop screen in the first screen`).toBeLessThanOrEqual(height);
          Object.assign(record, { keyL: Math.round(k.left), keyR: Math.round(k.right), keyT: Math.round(k.top), keyB: Math.round(k.bottom), gap: Math.round(k.top - m.panel.bottom) });
        } else {
          expect.soft(m.file, `${label}: portrait frame`).toMatch(/^implementation-hero-mobile(-640w)?\.webp$/);
          expect.soft(Math.abs(m.img.width - m.hero.width), `${label}: portrait frame at the full width, no side crop`).toBeLessThanOrEqual(0.5);
          expect.soft(Math.abs(m.img.bottom - m.hero.bottom), `${label}: frame on the bottom edge`).toBeLessThanOrEqual(0.5);
          const head = m.img.y + KEY.head * m.img.height;
          const screen = m.img.y + KEY.screen * m.img.height;
          expect.soft(head - m.panel.bottom, `${label}: panel above the first head (≥ 16 px)`).toBeGreaterThanOrEqual(16);
          expect.soft(screen, `${label}: laptop screen inside the Hero`).toBeLessThanOrEqual(m.hero.bottom);
          if (oneScreen) expect.soft(screen, `${label}: faces and laptop screen in the first screen`).toBeLessThanOrEqual(height);
          Object.assign(record, { head: Math.round(head), screen: Math.round(screen), gap: Math.round(head - m.panel.bottom) });
        }
        note('impl62', JSON.stringify(record));

        const file = info.outputPath(`first-block-${locale.htmlLang}-${width}x${height}.png`);
        await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: m.hero.top, width, height: m.hero.height }, animations: 'disabled' });
        await info.attach(`first-block-${locale.htmlLang}-${width}x${height}`, { path: file, contentType: 'image/png' });
        await context.close();
      });
    }
  }

  test('AC-04 the served Hero WebP files are the approved derivatives (SHA-256)', async ({ request }) => {
    for (const [file, sha] of Object.entries(HERO62)) {
      const res = await request.get(`/illustrations/${file}`);
      expect(res.status(), file).toBe(200);
      expect(createHash('sha256').update(await res.body()).digest('hex'), file).toBe(sha);
    }
  });
});
