// Issue #52: /open-government RU/KK/EN (RU master text, KK and EN Approved 30.11.2026; layout Approved 30.11.2026).
// The expected copy is read from tests/e2e/fixtures/open-government/<lang>.md, copied by hand from the Notion pages,
// not from the app's locale JSON, so a drift on either side fails AC-01. Runs in both projects (1440 and 390 px);
// the screenshot test writes the six full-page evidence screenshots (3 languages × 2 projects).
// Issue #64 (Fast Track Start Gate 03.12.2026, first screen Approved 03.12.2026): the full-screen first block with three
// approved frames is checked by the «#64» describe at the end (own viewports, desktop project only).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LANGS, PRERENDERED, langOf, urlOf } from '../../src/routing.js';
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

// #64: key areas of the three approved frames, as fractions of the original (Drive, PO 03.12.2026):
// desktop 1774 × 887 sha256 7439df20…, tablet 1536 × 1024 sha256 aad767e4…, mobile 1024 × 1536 sha256 d4ea7ed0….
// top = above the first head, docs = bottom of the documents and hands on the table, right = end of the scene.
const KEY64 = {
  desktop: { right: 1150 / 1774, top: 300 / 887 },
  tablet: { top: 325 / 1024, docs: 840 / 1024 },
  mobile: { top: 585 / 1536, docs: 1180 / 1536 },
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
      // §4: #66 (example Approved 03.12.2026) replaces the plain school example of #52 (PO clarification 30.11.2026,
      // Notion Impact Review): the square example, H2 and two paragraphs on a translucent white panel over the frame.
      // Details: «#66» describe at the end.
      const example = page.locator('main section').nth(2);
      const panel = example.locator('h2').locator('xpath=..');
      expect(await panel.evaluate((e) => getComputedStyle(e).backgroundColor), 'example on the white panel').toBe(PANEL_BG66);
      await expect(panel.locator('> p')).toHaveCount(2);
      await expect(example.locator('picture img')).toHaveCount(1);
      note('ac-01', `${url}: ${copy.blocks.length} blocks, title and description match the fixture`);
    });

    // #64 (first screen Approved 03.12.2026) replaces the #52 first-screen layout for this block only (Notion Impact
    // Review): scene left and text right on wide screens, text above the scene on phones. Details: #64 matrix below.
    test('AC-02 first screen: H1 and two paragraphs with the highlight, approved frame, no button or breadcrumbs', async ({ page }) => {
      const h = hero(page);
      await expect(h.locator('p')).toHaveCount(2);
      await expect(h.locator('p').first().locator('strong')).toHaveText(HIGHLIGHT[locale.key]);
      const img = h.locator('picture img');
      await expect(img).toHaveCount(1);
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
      const file = await img.evaluate((i) => new URL(i.currentSrc).pathname);
      await expect(h.locator('a, button'), 'no button or link in the first screen').toHaveCount(0);
      await expect(h.locator('nav'), 'no breadcrumbs in the first screen (PO clarification 30.11.2026)').toHaveCount(0);
      const text = await h.locator('h1').boundingBox();
      const lastP = await h.locator('p').last().boundingBox();
      const pic = await img.boundingBox();
      if (wide(page)) {
        expect(file).toMatch(/^\/illustrations\/open-government-hero-desktop(-1200w)?\.webp$/);
        expect(pic.x + KEY64.desktop.right * pic.width, 'scene left of the text').toBeLessThanOrEqual(text.x);
      } else {
        expect(file).toMatch(/^\/illustrations\/open-government-hero-mobile(-640w)?\.webp$/);
        expect(pic.y + KEY64.mobile.top * pic.height, 'scene after the text').toBeGreaterThanOrEqual(lastP.y + lastP.height);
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

// Issue #64 (Fast Track Start Gate 03.12.2026): full-screen first block of /open-government with three approved frames,
// served as WebP derived without upscaling. Layouts (same media queries as openGovernmentPage.jsx and its CSS):
// desktop from 1024 px at 3:2 and wider, tablet from 600 px otherwise, mobile below 600 px. Own contexts at their own
// viewports, so the matrix runs once (desktop project); every run records its measurements as an `og64` annotation and
// attaches a screenshot of the header + Hero (evidence).
const HERO64 = {
  'open-government-hero-desktop.webp': '7bcb714408c828b464847232cfe07dd363283cce5101d5e3da7483f67b72ecae',
  'open-government-hero-desktop-1200w.webp': 'af39cde697cec0b8b55c401944e07814dafe1d5cc7b845b6e4540c1f4845b6fa',
  'open-government-hero-tablet.webp': '2d45017229d96cb09b7f7f64758393160067a1b9b96e74f8253c18a6e5f419a3',
  'open-government-hero-tablet-1024w.webp': 'a125bc363a2c6f258aaa0efcfa4f826874166a26b084b48f564641acdd334edd',
  'open-government-hero-mobile.webp': '2a59366296a3e1a314474072acf9e88d2d2b10d42845716a1bf47c677daa3e42',
  'open-government-hero-mobile-640w.webp': '6d175def03e7c79131143ca01197b74c0e464711ac407a3b6f5c8980a2f8b02d',
};
const NATIVE64 = { desktop: 1774, tablet: 1536, mobile: 1024 };
// Pixel width of each served file (naturalWidth of a srcset image is divided by the candidate density).
const FILE_W64 = { 'open-government-hero-desktop.webp': 1774, 'open-government-hero-desktop-1200w.webp': 1200,
  'open-government-hero-tablet.webp': 1536, 'open-government-hero-tablet-1024w.webp': 1024,
  'open-government-hero-mobile.webp': 1024, 'open-government-hero-mobile-640w.webp': 640 };
const DESKTOP64 = '(min-width: 1024px) and (min-aspect-ratio: 3/2)';
const TABLET64 = '(min-width: 600px)';
// [width, height, fit]. exact: header + Hero = one screen. key: the Hero grows with the long two-paragraph text
// (AC-01), the faces, hands and documents stay in the first screen. grow: low windows, the Hero grows (AC-01).
const SIZES64 = [
  [1440, 900, 'exact'], [1024, 768, 'key'], [768, 1024, 'exact'], [390, 844, 'key'], [320, 568, 'grow'], [1920, 400, 'grow'],
  // mobile ↔ tablet at 600 px
  [599, 900, 'key'], [600, 900, 'exact'],
  // tablet ↔ desktop: at 1024 px (16:10) and at 3:2 (1024 × 682 / 683, 1440 × 960 / 961)
  [1023, 640, 'grow'], [1024, 640, 'exact'], [1024, 682, 'exact'], [1024, 683, 'grow'], [1440, 960, 'exact'], [1440, 961, 'key'],
  // controls: laptop, Full HD, QHD, portrait iPad Air
  [1280, 720, 'exact'], [1920, 1080, 'exact'], [2560, 1440, 'exact'], [820, 1180, 'exact'],
];

// WCAG contrast of every text element of the panel against the pixels actually behind it: the text is made transparent,
// the block is captured, and each pixel under the line boxes of an element is compared with the element's colour.
// Returns the minimum per element (worst pixel). `heading` is the tag of the panel heading, `hide` the selector of the
// block whose text is made transparent (#66 reuses it for section 4).
const textContrast = (page, hero) => panelContrast(page, hero, 'h1', 'main > div');
async function panelContrast(page, root, heading, hide) {
  const items = await root.evaluate((el, [heading, hide]) => {
    const panel = el.querySelector(heading).parentElement;
    const out = [];
    for (const e of panel.querySelectorAll(`${heading}, p, strong`)) {
      const range = document.createRange();
      range.selectNodeContents(e);
      const cs = getComputedStyle(e);
      out.push({ tag: e.tagName, color: cs.color, size: parseFloat(cs.fontSize), weight: +cs.fontWeight,
        rects: [...range.getClientRects()].map((r) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height })) });
    }
    const style = document.createElement('style');
    style.id = 'og64-hide';
    style.textContent = `${[heading, `${heading} *`, 'p', 'p *'].map((t) => `${hide} ${t}`).join(', ')} { color: transparent !important; text-shadow: none !important; }`;
    document.head.append(style);
    return out;
  }, [heading, hide]);
  const all = items.flatMap((i) => i.rects);
  const x0 = Math.floor(Math.min(...all.map((r) => r.x))), y0 = Math.floor(Math.min(...all.map((r) => r.y)));
  const x1 = Math.ceil(Math.max(...all.map((r) => r.x + r.w))), y1 = Math.ceil(Math.max(...all.map((r) => r.y + r.h)));
  const shot = await page.screenshot({ fullPage: true, clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, animations: 'disabled' });
  await page.evaluate(() => document.getElementById('og64-hide').remove());
  return page.evaluate(async ([b64, items, x0, y0]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const lum = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
    return items.map((it) => {
      const [r, gg, b] = it.color.match(/[\d.]+/g).map(Number);
      const lt = lum(r, gg, b);
      let min = Infinity, darkest = null;
      for (const rc of it.rects) {
        for (let y = Math.max(0, Math.floor(rc.y - y0)); y < Math.min(c.height, Math.ceil(rc.y - y0 + rc.h)); y++) {
          for (let x = Math.max(0, Math.floor(rc.x - x0)); x < Math.min(c.width, Math.ceil(rc.x - x0 + rc.w)); x++) {
            const i = (y * c.width + x) * 4;
            const lb = lum(d[i], d[i + 1], d[i + 2]);
            const ratio = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
            if (ratio < min) { min = ratio; darkest = [d[i], d[i + 1], d[i + 2]]; }
          }
        }
      }
      // Large text: ≥ 24 px, or ≥ 18.66 px bold (WCAG 2.x).
      const large = it.size >= 24 || (it.size >= 18.66 && it.weight >= 700);
      return { tag: it.tag, color: it.color, size: it.size, large, min: Math.round(min * 100) / 100, bg: darkest && `rgb(${darkest.join(',')})` };
    });
  }, [shot.toString('base64'), items, x0, y0]);
}

async function heroMetrics(hero) {
  return hero.evaluate((el, [desktopQ, tabletQ]) => {
    const box = (e) => e.getBoundingClientRect().toJSON();
    const img = el.querySelector('img');
    const panel = el.querySelector('h1').parentElement;
    return { hero: box(el), header: box(document.querySelector('header')), img: box(img), panel: box(panel),
      file: new URL(img.currentSrc).pathname.split('/').pop(), nw: img.naturalWidth, nh: img.naturalHeight,
      loading: img.getAttribute('loading'), priority: img.getAttribute('fetchpriority'), alt: img.getAttribute('alt'),
      panelBg: getComputedStyle(panel).backgroundColor, pCount: panel.querySelectorAll('p').length,
      clipped: [...panel.querySelectorAll('h1, p')].filter((e) => e.scrollWidth > e.clientWidth + 1).length,
      scrollW: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
      desktop: matchMedia(desktopQ).matches, tablet: matchMedia(tabletQ).matches };
  }, [DESKTOP64, TABLET64]);
}

test.describe('#64 full-screen first block of /open-government', () => {
  for (const locale of LOCALES) {
    const url = localizedUrl('/open-government', locale);
    for (const [width, height, fit] of SIZES64) {
      test(`AC-01…03 ${url} at ${width} × ${height}: first screen, frame, text clear of the scene, contrast, no overflow`, async ({ browser, baseURL }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
        const context = await browser.newContext({ baseURL, viewport: { width, height } });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const hero = page.locator('main > div').first();
        await expect(hero.locator('h1')).toHaveText(approved(locale.key).h1);
        await expect(hero.locator('p').first().locator('strong')).toHaveText(HIGHLIGHT[locale.key]);
        await expect(hero.locator('a, button, nav'), 'no button, link or breadcrumbs').toHaveCount(0);
        await expect(hero.locator('img'), 'one background image').toHaveCount(1);
        await expect.poll(() => hero.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
        const m = await heroMetrics(hero);
        const label = `${url} ${width}×${height}`;
        const layout = m.desktop ? 'desktop' : m.tablet ? 'tablet' : 'mobile';

        // AC-01: full width right under the header, at least the rest of the first screen; grows only when allowed.
        expect.soft(Math.abs(m.hero.width - m.client), `${label}: full width`).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(m.hero.y - m.header.bottom), `${label}: Hero right under the header`).toBeLessThanOrEqual(0.5);
        expect.soft(m.hero.bottom, `${label}: header + Hero fill the first screen`).toBeGreaterThanOrEqual(height - 0.5);
        if (fit === 'exact') expect.soft(Math.abs(m.hero.bottom - height), `${label}: header + Hero = one screen`).toBeLessThanOrEqual(0.5);
        // AC-02: decorative background, loaded eagerly, approved derivative of the frame of this layout.
        expect.soft(m.loading, `${label}: no lazy-loading`).toBeNull();
        expect.soft(m.priority, `${label}: fetchpriority`).toBe('high');
        expect.soft(m.alt, `${label}: decorative`).toBe('');
        expect.soft(m.file, `${label}: ${layout} frame`).toMatch(new RegExp(`^open-government-hero-${layout}(-\\d+w)?\\.webp$`));
        expect.soft(Math.abs(m.img.width / m.img.height - m.nw / m.nh), `${label}: proportions kept`).toBeLessThanOrEqual(0.01);
        // AC-03: HTML text, nothing clipped, no horizontal overflow, panel inside the viewport and the Hero.
        expect.soft(m.pCount, `${label}: two paragraphs`).toBe(2);
        expect.soft(m.clipped, `${label}: no clipped text`).toBe(0);
        expect.soft(m.scrollW, `${label}: no horizontal scroll`).toBeLessThanOrEqual(m.client);
        expect.soft(m.panel.left, `${label}: panel inside the viewport`).toBeGreaterThanOrEqual(0);
        expect.soft(m.panel.right, `${label}: panel inside the viewport`).toBeLessThanOrEqual(m.client);
        expect.soft(m.panel.bottom, `${label}: panel inside the Hero`).toBeLessThanOrEqual(m.hero.bottom);

        const record = { url, width, height, fit, layout, file: m.file,
          img: [m.img.left, m.img.top, m.img.right, m.img.bottom].map(Math.round), hero: [m.hero.top, m.hero.bottom].map(Math.round),
          grow: Math.round(m.hero.bottom - height), panel: [m.panel.left, m.panel.top, m.panel.right, m.panel.bottom].map(Math.round) };
        if (m.desktop) {
          // Scene left, text right of it on the free wall; the frame is never cropped at the top or the bottom.
          const sceneRight = m.img.left + KEY64.desktop.right * m.img.width;
          expect.soft(m.img.left, `${label}: frame on the left edge`).toBeLessThanOrEqual(0.5);
          expect.soft(m.img.top, `${label}: frame not cropped at the top`).toBeGreaterThanOrEqual(m.hero.top - 0.5);
          expect.soft(m.img.bottom, `${label}: frame on the bottom edge, not cropped`).toBeLessThanOrEqual(m.hero.bottom + 0.5);
          expect.soft(m.panel.left - sceneRight, `${label}: text ≥ 24 px right of the scene`).toBeGreaterThanOrEqual(24);
          expect.soft(m.panel.width, `${label}: text column ≥ 430 px`).toBeGreaterThanOrEqual(430);
          expect.soft(m.panelBg, `${label}: text on the free wall, no panel`).toBe('rgba(0, 0, 0, 0)');
          Object.assign(record, { sceneRight: Math.round(sceneRight), gap: Math.round(m.panel.left - sceneRight),
            frameShare: Math.round((m.img.height / m.hero.height) * 100) / 100, column: Math.round(m.panel.width) });
        } else {
          // Text above the scene: the frame at the full width on the bottom edge, its top under the panel.
          const k = KEY64[layout];
          const head = m.img.top + k.top * m.img.height;
          const docs = m.img.top + k.docs * m.img.height;
          expect.soft(Math.abs(m.img.width - m.hero.width), `${label}: frame at the full width, no side crop`).toBeLessThanOrEqual(0.5);
          expect.soft(m.img.bottom, `${label}: frame reaches the bottom edge`).toBeGreaterThanOrEqual(m.hero.bottom - 0.5);
          expect.soft(head - m.panel.bottom, `${label}: panel above the first head (≥ 16 px)`).toBeGreaterThanOrEqual(16);
          expect.soft(docs, `${label}: hands and documents inside the Hero`).toBeLessThanOrEqual(m.hero.bottom);
          if (fit !== 'grow') expect.soft(docs, `${label}: faces, hands and documents in the first screen`).toBeLessThanOrEqual(height);
          expect.soft(m.panelBg, `${label}: translucent white panel`).toBe('rgba(255, 255, 255, 0.88)');
          Object.assign(record, { head: Math.round(head), docs: Math.round(docs), gap: Math.round(head - m.panel.bottom) });
        }

        // AC-03 contrast on the actual background: ≥ 4.5:1 normal text, ≥ 3:1 large text.
        const contrast = await textContrast(page, hero);
        for (const c of contrast) {
          expect.soft(c.min, `${label}: ${c.tag} contrast ${c.min}:1 on ${c.bg}`).toBeGreaterThanOrEqual(c.large ? 3 : 4.5);
        }
        record.contrast = contrast.map((c) => `${c.tag}${c.large ? '(large)' : ''} ${c.min}`).join(', ');
        note('og64', JSON.stringify(record));

        const file = info.outputPath(`og64-${locale.htmlLang}-${width}x${height}.png`);
        await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width, height: Math.ceil(m.hero.bottom) }, animations: 'disabled' });
        await info.attach(`og64-${locale.htmlLang}-${width}x${height}`, { path: file, contentType: 'image/png' });
        await context.close();
      });
    }
  }

  // AC-02/05: the browser picks the frame of the layout and a candidate that covers the rendered width × DPR where the
  // original allows it; the remaining browser interpolation (rendered × DPR / native > 1) is recorded, never a file upscale.
  for (const [width, height] of [[1440, 900], [1920, 1080], [1280, 720], [1024, 768], [768, 1024], [820, 1180], [600, 900], [599, 900], [390, 844], [320, 568]]) {
    for (const dpr of [1, 2]) {
      test(`AC-05 frame choice at ${width} × ${height} DPR ${dpr}`, async ({ browser, baseURL }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
        const context = await browser.newContext({ baseURL, viewport: { width, height }, deviceScaleFactor: dpr });
        const page = await context.newPage();
        const requested = [];
        page.on('request', (r) => { if (r.url().includes('/illustrations/open-government-hero')) requested.push(r.url().split('/').pop()); });
        await page.goto('/open-government', { waitUntil: 'load' });
        const hero = page.locator('main > div').first();
        await expect.poll(() => hero.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
        const m = await heroMetrics(hero);
        const layout = m.desktop ? 'desktop' : m.tablet ? 'tablet' : 'mobile';
        const needed = m.img.width * dpr;
        expect.soft(m.file, `${width}×${height}@${dpr}: ${layout} frame`).toMatch(new RegExp(`^open-government-hero-${layout}(-\\d+w)?\\.webp$`));
        const fileW = FILE_W64[m.file];
        expect.soft(fileW, `${width}×${height}@${dpr}: candidate covers the need or is the native file`).toBeGreaterThanOrEqual(Math.min(needed, NATIVE64[layout]) - 1);
        expect.soft(requested, `${width}×${height}@${dpr}: exactly one Hero file requested`).toHaveLength(1);
        note('og64-dpr', JSON.stringify({ width, height, dpr, layout, file: m.file, fileWidth: fileW, rendered: Math.round(m.img.width),
          needed: Math.round(needed), interpolation: Math.round(Math.max(1, needed / fileW) * 100) / 100 }));
        await context.close();
      });
    }
  }

  // AC-05: no layout shift, the largest paint is in the first block.
  for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
    test(`AC-05 LCP and CLS at ${width} × ${height}`, async ({ browser, baseURL }, info) => {
      test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
      const context = await browser.newContext({ baseURL, viewport: { width, height } });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__og64 = { cls: 0, lcp: null };
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__og64.cls += e.value; })
          .observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((l) => { const e = l.getEntries().at(-1); window.__og64.lcp = { time: e.startTime, size: e.size,
          el: e.element && (e.element.tagName + (e.element.currentSrc ? ` ${e.element.currentSrc.split('/').pop()}` : '')),
          inHero: Boolean(e.element && document.querySelector('main > div').contains(e.element)) }; })
          .observe({ type: 'largest-contentful-paint', buffered: true });
      });
      await page.goto('/open-government', { waitUntil: 'load' });
      await page.waitForTimeout(1000);
      const r = await page.evaluate(() => window.__og64);
      expect.soft(r.cls, `${width}×${height}: CLS`).toBeLessThanOrEqual(0.1);
      expect.soft(r.lcp && r.lcp.inHero, `${width}×${height}: LCP element in the first block`).toBe(true);
      note('og64-vitals', JSON.stringify({ width, height, cls: Math.round(r.cls * 10000) / 10000, lcp: r.lcp && { ...r.lcp, time: Math.round(r.lcp.time) } }));
      await context.close();
    });
  }

  // AC-05: direct open, language switch, SEO head and applicable redirects for the three language URLs.
  for (const locale of LOCALES) {
    const lang = langOf(locale.key);
    const url = urlOf(lang, '/open-government');
    test(`AC-05 ${url}: direct open, SEO head, language switch keeps the first block, redirects`, async ({ page, request, baseURL }, info) => {
      test.skip(info.project.name !== 'desktop-1440', 'desktop project only');
      const res = await page.goto(url, { waitUntil: 'load' });
      expect(res.status()).toBe(200);
      expect(res.request().redirectedFrom(), 'direct request, no redirect').toBeNull();
      const head = async (u) => {
        const l = PRERENDERED.find((r) => r.url === u).lang;
        await expect(page.locator('html')).toHaveAttribute('lang', l.hreflang);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://opengov.kz${u}`);
        const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => ls.map((a) => [a.hreflang, a.href]));
        expect(alternates).toEqual([...LANGS.map((x) => [x.hreflang, `https://opengov.kz${urlOf(x, '/open-government')}`]),
          ['x-default', 'https://opengov.kz/open-government']]);
        await expect(page).toHaveTitle(approved(LANGS.find((x) => x.hreflang === l.hreflang).key).title);
      };
      await head(url);
      await page.evaluate(() => { window.__spa = 1; });
      for (const other of [...LANGS.filter((l) => l !== lang), lang]) {
        const to = urlOf(other, '/open-government');
        await page.locator(`header ul a[hreflang="${other.hreflang}"]`).click();
        await expect(page).toHaveURL(to);
        await head(to);
        const hero = page.locator('main > div').first();
        await expect(hero.locator('h1')).toHaveText(approved(other.key).h1);
        await expect.poll(() => hero.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
        expect(await hero.locator('img').evaluate((i) => i.currentSrc.split('/').pop())).toMatch(/^open-government-hero-desktop(-1200w)?\.webp$/);
      }
      expect(await page.evaluate(() => window.__spa), 'language switch is SPA navigation').toBe(1);
      for (const from of [`${url}/`, `${url}.html`]) {
        const r = await request.get(from, { maxRedirects: 0 });
        expect(r.status(), `${from}: permanent redirect`).toBe(308);
        expect(new URL(r.headers().location, baseURL).pathname, `${from} -> ${url}`).toBe(url);
        note('og64-redirect', `${from} -> 308 ${url}`);
      }
    });
  }

  test('AC-02 the served Hero WebP files are the approved derivatives (SHA-256)', async ({ request }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'desktop project only');
    for (const [file, sha] of Object.entries(HERO64)) {
      const res = await request.get(`/illustrations/${file}`);
      expect(res.status(), file).toBe(200);
      expect(createHash('sha256').update(await res.body()).digest('hex'), file).toBe(sha);
    }
  });
});

// Issue #66 (Fast Track Start Gate 03.12.2026, example Approved 03.12.2026): section 4 «How it works in practice» —
// the urban square example on three approved Human Civic frames (Drive, PO 03.12.2026: desktop 1765 × 891 sha256
// a7354a65…, tablet 1448 × 1086 sha256 9d589983…, mobile 941 × 1672 sha256 7d444b0a…) served as WebP derived without
// upscaling, a full-width background with the H2 and both paragraphs on a translucent white CSS panel. Layouts (same
// media queries as openGovernmentPage.jsx and its CSS): desktop from 1600 px, tablet from 600 px, mobile below 600 px.
// Own contexts at their own viewports (desktop project only); every run records an `og66` annotation and attaches a
// screenshot of the section, the desktop/tablet/mobile controls also a full-page screenshot (evidence).
const PANEL_BG66 = 'rgba(255, 255, 255, 0.9)';
const TITLE66 = { ru: 'Как это работает на практике', kz: 'Бұл іс жүзінде қалай жұмыс істейді', en: 'How it works in practice' };
// Protected part of each frame, in pixels of the original: desktop — the participants and the plan start at x 385
// (the first participant's jacket; her hair from x 425), the panel keeps ≥ 16 px left of it; tablet and mobile —
// the square, the participants and the plan start at y 240 / y 680, the panel keeps ≥ 16 px above.
const FRAME66 = {
  desktop: { w: 1765, h: 891, sceneX: 385 },
  tablet: { w: 1448, h: 1086, sceneY: 240 },
  mobile: { w: 941, h: 1672, sceneY: 680 },
};
const PRACTICE66 = {
  'open-government-practice-desktop.webp': ['10b51626bf61ab254f25bf2c169798800edbf7f77fc5b17174d5bba805506df4', 1765],
  'open-government-practice-tablet.webp': ['414b6df05f365580239a975fdd60fa9c6f3fc43f1530c902000c8f71c05743bc', 1448],
  'open-government-practice-tablet-1024w.webp': ['d3fe40906736a3556200d58737b0b8bb1f25449ad56a1e3d36b25db8d732546a', 1024],
  'open-government-practice-mobile.webp': ['5ae49ae07d891e0bd8ae5667d03ccfce7a54ebced69238478fac8c90a8d590d5', 941],
  'open-government-practice-mobile-640w.webp': ['134d09e5dd00004aa6cdba034e53bf41da2ac019b3f6165f347c9c276159157f', 640],
};
const DESKTOP66 = '(min-width: 1600px)';
const TABLET66 = '(min-width: 600px)';
// AC-05 matrix plus both sides of the 600 px and 1600 px boundaries and a QHD control.
const SIZES66 = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 568], [1920, 400],
  [1599, 900], [1600, 900], [599, 900], [600, 900], [2560, 1440]];
// Full-page evidence: desktop, tablet, mobile.
const FULL66 = ['1920x1080', '1024x768', '390x844'];

const practice = (page) => page.locator('main section').nth(2);

async function practiceReady(page) {
  const sec = practice(page);
  await sec.scrollIntoViewIfNeeded();
  await expect.poll(() => sec.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  await sec.locator('img').evaluate((i) => i.decode().catch(() => {}));
  return sec;
}

async function practiceMetrics(sec) {
  return sec.evaluate((el, [desktopQ, tabletQ]) => {
    const box = (e) => e.getBoundingClientRect().toJSON();
    const img = el.querySelector('img');
    const panel = el.querySelector('h2').parentElement;
    return { sec: box(el), img: box(img), panel: box(panel), file: new URL(img.currentSrc).pathname.split('/').pop(),
      nw: img.naturalWidth, nh: img.naturalHeight, loading: img.getAttribute('loading'), alt: img.getAttribute('alt'),
      panelBg: getComputedStyle(panel).backgroundColor, h2: panel.querySelector('h2').textContent,
      ps: [...panel.querySelectorAll(':scope > p')].map((p) => p.textContent),
      clipped: [...panel.querySelectorAll('h2, p')].filter((e) => e.scrollWidth > e.clientWidth + 1).length,
      scrollW: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
      desktop: matchMedia(desktopQ).matches, tablet: matchMedia(tabletQ).matches };
  }, [DESKTOP66, TABLET66]);
}

test.describe('#66 section 4 «How it works in practice»', () => {
  for (const locale of LOCALES) {
    const url = localizedUrl('/open-government', locale);
    const blocks = approved(locale.key).blocks;
    const at = blocks.indexOf(TITLE66[locale.key]);
    for (const [width, height] of SIZES66) {
      test(`AC-01…03 ${url} at ${width} × ${height}: frame, panel clear of the scene, approved text, contrast, no overflow`, async ({ browser, baseURL }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
        const context = await browser.newContext({ baseURL, viewport: { width, height } });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const sec = await practiceReady(page);
        const m = await practiceMetrics(sec);
        const label = `${url} ${width}×${height}`;
        const layout = m.desktop ? 'desktop' : m.tablet ? 'tablet' : 'mobile';
        const f = FRAME66[layout];

        // AC-03: the approved text of the language (fixture from Notion), HTML, nothing clipped, no overflow.
        expect(at, 'practice title in the fixture').toBeGreaterThan(0);
        expect.soft(m.h2, `${label}: H2`).toBe(blocks[at]);
        expect.soft(m.ps, `${label}: two approved paragraphs`).toEqual([blocks[at + 1], blocks[at + 2]]);
        await expect.soft(sec.locator('h2 strong, p strong, p b'), `${label}: no emphasis in the approved text`).toHaveCount(0);
        expect.soft(m.clipped, `${label}: no clipped text`).toBe(0);
        expect.soft(m.scrollW, `${label}: no horizontal scroll`).toBeLessThanOrEqual(m.client);
        expect.soft(m.panel.left, `${label}: panel inside the viewport`).toBeGreaterThanOrEqual(0);
        expect.soft(m.panel.right, `${label}: panel inside the viewport`).toBeLessThanOrEqual(m.client);
        expect.soft(m.panel.top, `${label}: panel inside the section`).toBeGreaterThanOrEqual(m.sec.top);
        expect.soft(m.panel.bottom, `${label}: panel inside the section`).toBeLessThanOrEqual(m.sec.bottom);
        expect.soft(m.panelBg, `${label}: translucent white CSS panel (90 %)`).toBe(PANEL_BG66);

        // AC-01: decorative, lazy (below the first screen), frame of this layout, full width, proportions kept, on the
        // bottom edge and never cropped at the top (the section grows instead).
        expect.soft(m.alt, `${label}: decorative`).toBe('');
        expect.soft(m.loading, `${label}: lazy-loaded below the first screen`).toBe('lazy');
        expect.soft(m.file, `${label}: ${layout} frame`).toMatch(new RegExp(`^open-government-practice-${layout}(-\\d+w)?\\.webp$`));
        expect.soft(Math.abs(m.sec.width - m.client), `${label}: section at the full width`).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(m.img.width - m.sec.width), `${label}: frame at the full width`).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(m.img.left - m.sec.left), `${label}: frame on the left edge`).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(m.img.width / m.img.height - f.w / f.h), `${label}: proportions of the original`).toBeLessThanOrEqual(0.005);
        expect.soft(Math.abs(m.img.bottom - m.sec.bottom), `${label}: frame on the bottom edge`).toBeLessThanOrEqual(0.5);
        expect.soft(m.img.top, `${label}: frame not cropped at the top`).toBeGreaterThanOrEqual(m.sec.top - 0.5);

        // AC-02: the panel stays off the participants, the plan and (tablet, mobile) the square.
        const scale = m.img.width / f.w;
        const record = { url, width, height, layout, file: m.file, section: [m.sec.top, m.sec.bottom].map((v) => Math.round(v - m.sec.top)),
          img: [m.img.left, m.img.top - m.sec.top, m.img.width, m.img.height].map(Math.round),
          grow: Math.round(m.sec.height - m.img.height), panel: [m.panel.left, m.panel.top - m.sec.top, m.panel.width, m.panel.height].map(Math.round) };
        if (layout === 'desktop') {
          const scene = m.img.left + f.sceneX * scale;
          expect.soft(scene - m.panel.right, `${label}: panel ≥ 16 px left of the participants`).toBeGreaterThanOrEqual(16 - 0.5);
          expect.soft(m.panel.width, `${label}: text column ≥ 300 px`).toBeGreaterThanOrEqual(300);
          Object.assign(record, { sceneX: Math.round(scene), gap: Math.round(scene - m.panel.right) });
        } else {
          const scene = m.img.top + f.sceneY * scale;
          expect.soft(scene - m.panel.bottom, `${label}: panel ≥ 16 px above the square and the participants`).toBeGreaterThanOrEqual(16 - 0.5);
          Object.assign(record, { sceneY: Math.round(scene - m.sec.top), gap: Math.round(scene - m.panel.bottom) });
        }

        // AC-03 contrast on the actual background: ≥ 4.5:1 normal text, ≥ 3:1 large text.
        const contrast = await panelContrast(page, sec, 'h2', 'main section:nth-of-type(3)');
        for (const c of contrast) {
          expect.soft(c.min, `${label}: ${c.tag} contrast ${c.min}:1 on ${c.bg}`).toBeGreaterThanOrEqual(c.large ? 3 : 4.5);
        }
        record.contrast = contrast.map((c) => `${c.tag}${c.large ? '(large)' : ''} ${c.min}`).join(', ');
        note('og66', JSON.stringify(record));

        const name = `og66-${locale.htmlLang}-${width}x${height}`;
        const top = await page.evaluate(() => scrollY);
        const file = info.outputPath(`${name}.png`);
        await page.screenshot({ path: file, fullPage: true, animations: 'disabled',
          clip: { x: 0, y: Math.floor(m.sec.top + top), width: m.client, height: Math.ceil(m.sec.height) } });
        await info.attach(name, { path: file, contentType: 'image/png' });
        if (FULL66.includes(`${width}x${height}`)) {
          await page.locator('main img').evaluateAll((imgs) => Promise.all(imgs.map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
          const full = info.outputPath(`og66-page-${locale.htmlLang}-${width}x${height}.png`);
          await page.screenshot({ path: full, fullPage: true, animations: 'disabled' });
          await info.attach(`og66-page-${locale.htmlLang}-${width}x${height}`, { path: full, contentType: 'image/png' });
        }
        await context.close();
      });
    }
  }

  // AC-05: the browser picks the frame of the layout and a candidate that covers the rendered width × DPR where the
  // original allows it; the remaining browser interpolation (rendered × DPR / native > 1) is recorded, never a file
  // upscale. One practice file per page.
  for (const [width, height] of [[2560, 1440], [1920, 1080], [1600, 900], [1599, 900], [1440, 900], [1024, 768], [768, 1024], [600, 900], [599, 900], [390, 844], [320, 568]]) {
    for (const dpr of [1, 2]) {
      test(`AC-05 practice frame choice at ${width} × ${height} DPR ${dpr}`, async ({ browser, baseURL }, info) => {
        test.skip(info.project.name !== 'desktop-1440', 'own viewports, desktop project only');
        const context = await browser.newContext({ baseURL, viewport: { width, height }, deviceScaleFactor: dpr });
        const page = await context.newPage();
        const requested = [];
        page.on('request', (r) => { if (r.url().includes('/illustrations/open-government-practice')) requested.push(r.url().split('/').pop()); });
        await page.goto('/open-government', { waitUntil: 'load' });
        const m = await practiceMetrics(await practiceReady(page));
        const layout = m.desktop ? 'desktop' : m.tablet ? 'tablet' : 'mobile';
        const native = FRAME66[layout].w;
        const needed = m.img.width * dpr;
        const fileW = PRACTICE66[m.file] && PRACTICE66[m.file][1];
        expect.soft(m.file, `${width}×${height}@${dpr}: ${layout} frame`).toMatch(new RegExp(`^open-government-practice-${layout}(-\\d+w)?\\.webp$`));
        expect.soft(fileW, `${width}×${height}@${dpr}: candidate covers the need or is the native file`).toBeGreaterThanOrEqual(Math.min(needed, native) - 1);
        expect.soft(requested, `${width}×${height}@${dpr}: exactly one practice file requested`).toHaveLength(1);
        note('og66-dpr', JSON.stringify({ width, height, dpr, layout, file: m.file, fileWidth: fileW, rendered: Math.round(m.img.width),
          needed: Math.round(needed), interpolation: Math.round(Math.max(1, needed / fileW) * 100) / 100 }));
        await context.close();
      });
    }
  }

  // AC-01/05: below the first screen the practice frame is not the largest paint and the first block keeps its LCP.
  test('AC-05 LCP stays in the first block at 1440 × 900 and 390 × 844', async ({ browser, baseURL }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'desktop project only');
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const context = await browser.newContext({ baseURL, viewport: { width, height } });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__og66 = null;
        new PerformanceObserver((l) => { const e = l.getEntries().at(-1); window.__og66 = { el: e.element && (e.element.currentSrc || e.element.tagName),
          inHero: Boolean(e.element && document.querySelector('main > div').contains(e.element)) }; })
          .observe({ type: 'largest-contentful-paint', buffered: true });
      });
      await page.goto('/open-government', { waitUntil: 'load' });
      await page.waitForTimeout(1000);
      const lcp = await page.evaluate(() => window.__og66);
      expect.soft(lcp && lcp.inHero, `${width}×${height}: LCP in the first block`).toBe(true);
      expect.soft(String(lcp && lcp.el), `${width}×${height}: LCP is not the practice frame`).not.toContain('open-government-practice');
      note('og66-vitals', JSON.stringify({ width, height, lcp }));
      await context.close();
    }
  });

  // AC-05: direct open and the language switch keep the approved section 4 of each language.
  for (const locale of LOCALES) {
    const url = localizedUrl('/open-government', locale);
    test(`AC-05 ${url}: direct open and language switch keep the approved section 4`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop-1440', 'desktop project only');
      const res = await page.goto(url, { waitUntil: 'load' });
      expect(res.status()).toBe(200);
      await page.evaluate(() => { window.__spa = 1; });
      for (const other of [...LOCALES.filter((l) => l !== locale), locale]) {
        const to = localizedUrl('/open-government', other);
        await page.locator(`header ul a[hreflang="${langOf(other.key).hreflang}"]`).click();
        await expect(page).toHaveURL(to);
        const b = approved(other.key).blocks;
        const i = b.indexOf(TITLE66[other.key]);
        const m = await practiceMetrics(await practiceReady(page));
        expect(m.h2, `${to}: H2`).toBe(b[i]);
        expect(m.ps, `${to}: paragraphs`).toEqual([b[i + 1], b[i + 2]]);
        expect(m.file, `${to}: tablet frame at 1440 px`).toMatch(/^open-government-practice-tablet(-1024w)?\.webp$/);
      }
      expect(await page.evaluate(() => window.__spa), 'language switch is SPA navigation').toBe(1);
    });
  }

  test('AC-01 the served practice WebP files are the approved derivatives (SHA-256)', async ({ request }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'desktop project only');
    for (const [file, [sha]] of Object.entries(PRACTICE66)) {
      const res = await request.get(`/illustrations/${file}`);
      expect(res.status(), file).toBe(200);
      expect(createHash('sha256').update(await res.body()).digest('hex'), file).toBe(sha);
    }
  });
});
