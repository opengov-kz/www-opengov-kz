// Issue #56: /community «Сообщество» RU/KK/EN, first stage (Start Gate 02.12.2026, AC-01…AC-05). The expected copy is
// read from tests/e2e/fixtures/community/<lang>.md, copied by hand from the Notion page «Сообщество /community —
// мастер-текст RU, KK, EN и компоновка (Approved)» (01.12.2026), not from the app's locale JSON, so a drift on either
// side fails AC-01. Images: the four Human Civic versions approved 03.12.2026 (#58, WebP 1536 × 1024 from the Drive PNG originals).
// Runs in both projects (1440 and 390 px); the screenshot test writes the six full-page evidence screenshots.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LANGS, PRERENDERED, urlOf } from '../../src/routing.js';
import { APPROVED } from './approved-copy.js';
import { LOCALES, localizedUrl, note, overflow, setLocale } from './helpers.js';

const SITE = 'https://opengov.kz';
const TOLERANCE = 1; // CSS px, AC-03
const IMAGES = {
  'community-why-work-together.webp': '672945fc3b4bc207f5326cd72f5e682a49d365be87ed13980b770aaa32028e93',
  'community-experts.webp': 'f74f2db3c2f752056385a99f9149c0a20a59332a18d776d47d00fbbb33c0d7bb',
  'community-citizens.webp': '514a810d97ee0e680c125dc6520d5051df4d8a797b616ea5e073274d955d2d7c',
  'community-public-associations.webp': '91f1cad42420b4a07f75ec9051db16fe037cbaafe73e0c91ebc2428c6f05b355',
};
const CARD_IMAGE = { experts: 'community-experts.webp', citizens: 'community-citizens.webp', associations: 'community-public-associations.webp' };

// Fixture -> ordered text blocks of main (h1/h2/h3/p) and the captions deferred to the form stage.
function approved(key) {
  const md = readFileSync(new URL(`./fixtures/community/${key}.md`, import.meta.url), 'utf8').replace(/\r/g, '');
  const [body, meta] = md.split('\n---\n');
  const blocks = body.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.replace(/^#{1,4}\s+/, ''));
  const deferred = meta.trim().replace(/^Deferred — /, '').split(' | ');
  return { blocks, deferred, h1: blocks[0] };
}

const renderedBlocks = (page) => page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p')]
  .map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
const wide = (page) => page.viewportSize().width > 800;
const section = (page, i) => page.locator('main section').nth(i);

async function loadAll(page) {
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll('main img')) { img.loading = 'eager'; await img.decode().catch(() => {}); }
  });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('main img')]
    .every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
}

async function expectHead(page, url) {
  const lang = PRERENDERED.find((r) => r.url === url).lang;
  await expect(page.locator('html')).toHaveAttribute('lang', lang.hreflang);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + url);
  const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => ls.map((l) => [l.hreflang, l.href]));
  expect(alternates).toEqual([...LANGS.map((l) => [l.hreflang, SITE + urlOf(l, '/community')]), ['x-default', SITE + '/community']]);
  await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
}

for (const locale of LOCALES) {
  const url = localizedUrl('/community', locale);
  const copy = approved(locale.key);
  const seo = APPROVED['/community'][locale.key];

  test.describe(`#56 ${url}`, () => {
    test.beforeEach(async ({ page }) => {
      const res = await page.goto(url, { waitUntil: 'load' });
      expect(res.status()).toBe(200);
      expect(res.request().redirectedFrom(), 'direct request, no redirect').toBeNull();
    });

    test('AC-04 direct request and reload: SEO kept, canonical, hreflang, menu, footer, language links', async ({ page }) => {
      for (const pass of ['direct', 'reload']) {
        if (pass === 'reload') await page.reload({ waitUntil: 'load' });
        await expectHead(page, url);
        await expect(page, `${pass}: SEO title unchanged`).toHaveTitle(seo.title);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', seo.description);
        await expect(page.locator('main h1')).toHaveText(copy.h1);
        await expect(page.locator(`header nav a[href="${url}"]`)).toHaveAttribute('aria-current', 'page');
        await expect(page.locator(`footer a[href="${url}"]`)).toHaveCount(1);
        for (const l of LANGS) {
          await expect(page.locator(`header ul a[hreflang="${l.hreflang}"]`)).toHaveAttribute('href', urlOf(l, '/community'));
        }
      }
    });

    test('AC-01 content: block order and texts match the Notion edition, laws card, no form or CTA', async ({ page }) => {
      expect(await renderedBlocks(page)).toEqual(copy.blocks);
      await expect(page.locator('main h2'), 'why, who, what').toHaveCount(3);
      // Fixture order: … h2 «what» (13), open data (14, 15), laws (16, 17) — the laws card is the second direction.
      await expect(section(page, 2).locator('h3').nth(1), 'second direction is the laws card').toHaveText(copy.blocks[16]);
      await expect(page.locator('main form, main input, main textarea, main button'), 'no form UI').toHaveCount(0);
      await expect(page.locator('main a'), 'no CTA in main').toHaveCount(0);
      const texts = await page.locator('main *').evaluateAll((els) => els.map((e) => e.textContent.trim()));
      for (const d of copy.deferred) expect(texts, `deferred caption «${d}» not shown`).not.toContain(d);
      // First screen in one column: H1 and both lead paragraphs share the left edge and follow each other.
      const hero = await page.locator('main > div').first().locator('h1, p').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
      expect(hero).toHaveLength(3);
      hero.forEach((b, i) => {
        expect(Math.abs(b.x - hero[0].x), `hero block ${i + 1}: same column`).toBeLessThanOrEqual(1);
        if (i) expect(b.y, `hero block ${i + 1}: below`).toBeGreaterThanOrEqual(hero[i - 1].bottom);
      });
      await expect(page.locator('main > div').first().locator('img')).toHaveCount(0);
      note('ac-01', `${url}: ${copy.blocks.length} blocks match the fixture`);
    });

    test('AC-02 «Who we invite»: experts full width text|image, citizens + associations side by side, 3:2', async ({ page }) => {
      await loadAll(page);
      const m = await section(page, 1).evaluate((sec) => [...sec.querySelectorAll('[data-card]')].map((card) => {
        const box = (el) => el.getBoundingClientRect().toJSON();
        const img = card.querySelector('img');
        return { id: card.dataset.card, card: box(card), text: box(card.querySelector('h3').parentElement), img: box(img),
          src: new URL(img.src).pathname, nw: img.naturalWidth, nh: img.naturalHeight, fit: getComputedStyle(img).objectFit,
          alt: img.getAttribute('alt'), wrap: box(sec.querySelector('h2').parentElement) };
      }));
      expect(m.map((c) => c.id)).toEqual(['experts', 'citizens', 'associations']);
      for (const c of m) {
        expect(c.src).toBe(`/illustrations/${CARD_IMAGE[c.id]}`);
        expect([c.nw, c.nh], `${c.id}: native 1536 × 1024`).toEqual([1536, 1024]);
        expect(Math.abs(c.img.width / c.img.height - 1.5), `${c.id}: rendered 3:2`).toBeLessThan(0.01);
        expect(c.fit, `${c.id}: no crop`).toBe('fill');
        expect(c.alt, `${c.id}: decorative`).toBe('');
      }
      const [experts, citizens, assoc] = m;
      if (wide(page)) {
        expect(Math.abs(experts.card.x - citizens.card.x), 'experts card starts at the left column').toBeLessThanOrEqual(1);
        expect(Math.abs(experts.card.right - assoc.card.right), 'experts card ends at the right column').toBeLessThanOrEqual(1);
        expect(experts.img.x, 'experts: image right of the text').toBeGreaterThanOrEqual(experts.text.right);
        expect(experts.img.y, 'experts: image in the same row').toBeLessThan(experts.text.bottom);
        expect(citizens.card.y, 'citizens below experts').toBeGreaterThanOrEqual(experts.card.bottom);
        expect(Math.abs(assoc.card.y - citizens.card.y), 'citizens and associations in one row').toBeLessThanOrEqual(1);
        expect(assoc.card.x, 'associations right of citizens').toBeGreaterThan(citizens.card.right);
        for (const c of [citizens, assoc]) expect(c.img.y, `${c.id}: image under the text`).toBeGreaterThanOrEqual(c.text.bottom);
      } else {
        m.forEach((c, i) => {
          expect(Math.abs(c.card.x - m[0].card.x), `${c.id}: one column`).toBeLessThanOrEqual(1);
          expect(Math.abs(c.card.width - m[0].card.width), `${c.id}: same width`).toBeLessThanOrEqual(1);
          if (i) expect(c.card.y, `${c.id}: below the previous card`).toBeGreaterThanOrEqual(m[i - 1].card.bottom);
          expect(c.img.y, `${c.id}: text before the image`).toBeGreaterThanOrEqual(c.text.bottom);
        });
      }
    });

    test('AC-03 «Why work together»: heading over both columns, image edges = paragraph block edges ±1 px, 3:2', async ({ page }) => {
      await loadAll(page);
      const m = await section(page, 0).evaluate((sec) => {
        const box = (el) => el.getBoundingClientRect().toJSON();
        const ps = [...sec.querySelectorAll('p')];
        const img = sec.querySelector('img');
        return { h2: box(sec.querySelector('h2')), first: box(ps[0]), last: box(ps[ps.length - 1]), count: ps.length,
          img: box(img), src: new URL(img.src).pathname, nw: img.naturalWidth, nh: img.naturalHeight,
          fit: getComputedStyle(img).objectFit, wrap: box(sec.querySelector('h2').parentElement),
          pad: parseFloat(getComputedStyle(sec.querySelector('h2').parentElement).paddingRight) };
      });
      expect(m.count, 'two approved paragraphs').toBe(2);
      expect(m.src).toBe('/illustrations/community-why-work-together.webp');
      expect([m.nw, m.nh]).toEqual([1536, 1024]);
      expect(m.fit, 'no crop').toBe('fill');
      expect(Math.abs(m.img.width / m.img.height - 1.5), 'rendered 3:2').toBeLessThan(0.01);
      expect(m.img.right, 'image inside the content box').toBeLessThanOrEqual(m.wrap.right - m.pad + 0.5);
      const dTop = m.img.y - m.first.y;
      const dBottom = m.img.bottom - m.last.bottom;
      if (wide(page)) {
        expect(m.first.y, 'heading above both columns').toBeGreaterThanOrEqual(m.h2.bottom);
        expect(m.img.y, 'heading above the image').toBeGreaterThanOrEqual(m.h2.bottom);
        expect(m.img.x, 'image right of the text').toBeGreaterThanOrEqual(Math.max(m.first.right, m.last.right));
        expect(Math.abs(dTop), `top: image ${m.img.y.toFixed(2)} vs text ${m.first.y.toFixed(2)}`).toBeLessThanOrEqual(TOLERANCE);
        expect(Math.abs(dBottom), `bottom: image ${m.img.bottom.toFixed(2)} vs text ${m.last.bottom.toFixed(2)}`).toBeLessThanOrEqual(TOLERANCE);
      } else {
        expect(m.img.y, 'phone: image after the text').toBeGreaterThanOrEqual(m.last.bottom);
      }
      note('ac-03', JSON.stringify({ url, width: page.viewportSize().width, textTop: +m.first.y.toFixed(2),
        textBottom: +m.last.bottom.toFixed(2), imgTop: +m.img.y.toFixed(2), imgBottom: +m.img.bottom.toFixed(2),
        dTop: +dTop.toFixed(2), dBottom: +dBottom.toFixed(2), img: `${m.img.width.toFixed(1)}x${m.img.height.toFixed(1)}` }));
    });

    test('AC-04 no horizontal overflow, no clipped text, four local images load without errors', async ({ page }) => {
      const failed = [];
      page.on('requestfailed', (r) => failed.push(r.url()));
      page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
      await page.reload({ waitUntil: 'load' });
      await loadAll(page);
      const srcs = await page.locator('main img').evaluateAll((is) => is.map((i) => i.src));
      expect(srcs.map((s) => new URL(s).pathname).sort()).toEqual(Object.keys(IMAGES).map((f) => `/illustrations/${f}`).sort());
      for (const s of srcs) expect(new URL(s).origin, 'served by the site itself').toBe(new URL(page.url()).origin);
      expect(failed, 'no failed requests').toEqual([]);
      const o = await overflow(page);
      expect(o.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(o.viewport);
      const clipped = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main img')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map((e) => `${e.tagName} ${(e.textContent || e.src).slice(0, 40)}`));
      expect(clipped).toEqual([]);
    });

    test('AC-04 keyboard: Tab reaches the menu, language links and footer with a visible focus', async ({ page }) => {
      const seen = [];
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab');
        const f = await page.evaluate(() => {
          const el = document.activeElement;
          const cs = getComputedStyle(el);
          return { href: el.getAttribute('href'), inMain: Boolean(el.closest('main')), inFooter: Boolean(el.closest('footer')),
            visible: cs.outlineStyle !== 'none' || cs.boxShadow !== 'none' };
        });
        if (!f.href) continue;
        seen.push(f);
        expect(f.visible, `focus indicator on ${f.href}`).toBe(true);
        if (f.inFooter) break;
      }
      const hrefs = seen.map((f) => f.href);
      expect(hrefs).toContain(url);
      for (const l of LANGS) expect(hrefs).toContain(urlOf(l, '/community'));
      expect(seen.some((f) => f.inFooter), 'Tab reaches the footer').toBe(true);
      expect(seen.some((f) => f.inMain), 'main holds no focusable CTA in this stage').toBe(false);
    });

    test('evidence full-page screenshot', async ({ page }, info) => {
      await page.evaluate(() => document.fonts.ready);
      await loadAll(page);
      const file = info.outputPath(`community-${locale.htmlLang}-${info.project.name}.png`);
      await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
      await info.attach(`community-${locale.htmlLang}-${info.project.name}`, { path: file, contentType: 'image/png' });
    });
  });
}

test.describe('#56 language switch and served files', () => {
  test('AC-04 SPA language switch keeps the page and updates H1, title and lang', async ({ page }) => {
    await page.goto('/community', { waitUntil: 'load' });
    await page.evaluate(() => { window.__spa = 1; });
    for (const locale of [LOCALES[1], LOCALES[2], LOCALES[0]]) {
      await setLocale(page, locale);
      await expect(page.locator('main h1')).toHaveText(approved(locale.key).h1);
      await expect(page).toHaveTitle(APPROVED['/community'][locale.key].title);
      await expectHead(page, localizedUrl('/community', locale));
    }
    expect(await page.evaluate(() => window.__spa), 'no reload').toBe(1);
  });

  test('AC-02/AC-04 the served WebP files are the approved ones (SHA-256)', async ({ request }) => {
    for (const [file, sha] of Object.entries(IMAGES)) {
      const res = await request.get(`/illustrations/${file}`);
      expect(res.status(), file).toBe(200);
      expect(res.headers()['content-type'], file).toContain('image/webp');
      const got = createHash('sha256').update(await res.body()).digest('hex');
      expect(got, file).toBe(sha);
      note('sha256', `${file} ${got}`);
    }
  });
});
