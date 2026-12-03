// Issue #56: /community «Сообщество» RU/KK/EN, first stage (Start Gate 02.12.2026, AC-01…AC-05). The expected copy is
// read from tests/e2e/fixtures/community/<lang>.md, copied by hand from the Notion page «Сообщество /community —
// мастер-текст RU, KK, EN и компоновка (Approved)» (01.12.2026), not from the app's locale JSON, so a drift on either
// side fails AC-01. Images: the four Human Civic versions approved 03.12.2026 (#58, WebP 1536 × 1024 from the Drive PNG originals).
// #58: first screen = one viewport minus the site header with the adaptive «Карта из нескольких городов» (wide frame on
// wide landscape screens, portrait frame elsewhere, both approved by PO 03.12.2026) behind the text panel.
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
const HERO_IMAGES = {
  'community-hero-desktop.webp': '3abcfa6101fc3a9d231ccf257a9fa5a94f752e712620163baa680081e9be60d7',
  'community-hero-desktop-1200w.webp': '17461a657237e363191f03b4ac2f452d5c7ede81d79512caa742b67c7998d689',
  'community-hero-mobile.webp': '6cacdfe1c37c4e3a4812f48c0237ad80564286a47f204f6aa06ecfea1ca01273',
  'community-hero-mobile-640w.webp': 'd62352b9030973176eb3513a3853517ad610fe55d7ccb9e30f31add69dca5d27',
};
// First scene pixel in the approved frames: the first chair (x 712 of 1672) and the first participant (x 748) in the
// wide frame, the first head (y 1135 of 1672) in the portrait frame.
const SCENE = { chair: 712 / 1672, person: 748 / 1672, head: 1135 / 1672 };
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
const heroBlock = (page) => page.locator('main > div').first();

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
      await expect(heroBlock(page).locator('img'), '#58: one background image in the first screen').toHaveCount(1);
      note('ac-01', `${url}: ${copy.blocks.length} blocks match the fixture`);
    });

    test('#58 AC-01 Hero: header + Hero fill the first screen, frame per format, panel clear of the scene', async ({ page }) => {
      await expect.poll(() => heroBlock(page).locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
      const vp = page.viewportSize();
      const m = await heroBlock(page).evaluate((hero) => {
        const box = (e) => e.getBoundingClientRect().toJSON();
        const img = hero.querySelector('img');
        const panel = hero.querySelector('h1').parentElement;
        return { hero: box(hero), header: box(document.querySelector('header')), img: box(img), panel: box(panel),
          file: new URL(img.currentSrc).pathname.split('/').pop(), nw: img.naturalWidth, nh: img.naturalHeight,
          loading: img.getAttribute('loading'), priority: img.getAttribute('fetchpriority'), alt: img.getAttribute('alt'),
          panelBg: getComputedStyle(panel).backgroundColor, client: document.documentElement.clientWidth,
          // Same query as WIDE in communityPage.jsx and the wide layout in communityPage.module.css.
          wide: matchMedia('(min-width: 1200px) and (min-aspect-ratio: 8/5)').matches };
      });
      expect(m.hero.width, 'full width').toBeCloseTo(m.client, 0);
      expect(Math.abs(m.hero.y - m.header.bottom), 'Hero right under the header').toBeLessThanOrEqual(0.5);
      expect(Math.abs(m.hero.bottom - vp.height), 'header + Hero = one screen').toBeLessThanOrEqual(0.5);
      expect(m.loading, 'no lazy-loading').toBeNull();
      expect(m.priority).toBe('high');
      expect(m.alt, 'decorative').toBe('');
      expect(m.panelBg, 'translucent white panel').toBe('rgba(255, 255, 255, 0.88)');
      expect(m.wide, 'project viewports: 1440 × 900 wide, 390 × 844 portrait').toBe(wide(page));
      if (m.wide) {
        expect(m.file).toMatch(/^community-hero-desktop(-1200w)?.webp$/);
        expect(m.nw / m.nh, 'wide frame').toBeCloseTo(1672 / 941, 2);
        // object-fit: cover anchored right: the frame scale and offset follow from the block size.
        const sc = Math.max(m.img.width / m.nw, m.img.height / m.nh);
        const left = m.img.right - m.nw * sc;
        const chair = left + SCENE.chair * m.nw * sc;
        const person = left + SCENE.person * m.nw * sc;
        expect(chair - m.panel.right, 'panel ends at least 24 px before the first chair').toBeGreaterThanOrEqual(24);
        expect(person - m.panel.right, 'panel clear of the first participant').toBeGreaterThanOrEqual(48);
        note('ac-01-hero', JSON.stringify({ url, width: vp.width, panelRight: +m.panel.right.toFixed(1), chair: +chair.toFixed(1), person: +person.toFixed(1) }));
      } else {
        expect(m.file).toMatch(/^community-hero-mobile(-640w)?.webp$/);
        expect(m.nh / m.nw, 'portrait frame').toBeCloseTo(1672 / 941, 2);
        expect(Math.abs(m.img.width - m.hero.width), 'portrait frame at the full width, no side crop').toBeLessThanOrEqual(0.5);
        expect(Math.abs(m.img.bottom - m.hero.bottom), 'frame on the bottom edge').toBeLessThanOrEqual(0.5);
        const head = m.img.y + SCENE.head * m.img.height;
        expect(head - m.panel.bottom, 'panel above the first head').toBeGreaterThanOrEqual(16);
        expect(head, 'scene starts inside the first screen').toBeLessThan(vp.height);
        note('ac-01-hero', JSON.stringify({ url, width: vp.width, panelBottom: +m.panel.bottom.toFixed(1), head: +head.toFixed(1) }));
      }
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

    test('AC-04 no horizontal overflow, no clipped text, five local images load without errors', async ({ page }) => {
      const failed = [];
      page.on('requestfailed', (r) => failed.push(r.url()));
      page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
      await page.reload({ waitUntil: 'load' });
      await loadAll(page);
      const srcs = await page.locator('main img').evaluateAll((is) => is.map((i) => i.currentSrc));
      const [hero, ...rest] = srcs.map((s) => new URL(s).pathname);
      expect(Object.keys(HERO_IMAGES).map((f) => `/illustrations/${f}`), 'Hero: one of the approved frames').toContain(hero);
      expect(rest.sort()).toEqual(Object.keys(IMAGES).map((f) => `/illustrations/${f}`).sort());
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

// #58: low wide windows. The Hero grows (AC-01) so the key band of the wide frame — heads, hands, the map and its
// notes, y 300–690 of 941 — stays whole inside the block; the panel stays clear of the scene.
test.describe('#58 Hero in low wide windows', () => {
  for (const [w, h] of [[1920, 400], [2560, 600]]) {
    for (const locale of LOCALES) {
      const url = localizedUrl('/community', locale);
      test(`${url} at ${w} × ${h}: faces, hands and map whole inside the Hero`, async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'viewport set by the test, one project is enough');
        await page.setViewportSize({ width: w, height: h });
        await page.goto(url, { waitUntil: 'load' });
        await expect.poll(() => heroBlock(page).locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
        const m = await heroBlock(page).evaluate((hero) => {
          const box = (e) => e.getBoundingClientRect().toJSON();
          const img = hero.querySelector('img');
          return { hero: box(hero), img: box(img), panel: box(hero.querySelector('h1').parentElement),
            nw: img.naturalWidth, nh: img.naturalHeight, pos: getComputedStyle(img).objectPosition };
        });
        expect(m.nw > m.nh, 'wide frame').toBe(true);
        const sc = Math.max(m.img.width / m.nw, m.img.height / m.nh);
        const [px, py] = m.pos.split(' ').map((v) => parseFloat(v) / 100);
        const left = m.img.x + (m.img.width - m.nw * sc) * px;
        const top = m.img.y + (m.img.height - m.nh * sc) * py;
        const band = { top: top + (300 / 941) * m.nh * sc, bottom: top + (690 / 941) * m.nh * sc };
        expect(band.top - m.hero.y, 'heads below the top edge of the Hero').toBeGreaterThanOrEqual(16);
        expect(m.hero.bottom - band.bottom, 'map and notes above the bottom edge of the Hero').toBeGreaterThanOrEqual(16);
        expect(left + (712 / 1672) * m.nw * sc - m.panel.right, 'panel clear of the scene').toBeGreaterThanOrEqual(24);
        note('ac-01-low-wide', JSON.stringify({ url, size: `${w}x${h}`, hero: [+m.hero.y.toFixed(1), +m.hero.bottom.toFixed(1)],
          band: [+band.top.toFixed(1), +band.bottom.toFixed(1)] }));
      });
    }
  }
});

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
    for (const [file, sha] of Object.entries({ ...HERO_IMAGES, ...IMAGES })) {
      const res = await request.get(`/illustrations/${file}`);
      expect(res.status(), file).toBe(200);
      expect(res.headers()['content-type'], file).toContain('image/webp');
      const got = createHash('sha256').update(await res.body()).digest('hex');
      expect(got, file).toBe(sha);
      note('sha256', `${file} ${got}`);
    }
  });
});
