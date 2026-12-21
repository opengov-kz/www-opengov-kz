// Issue #86: /about «О проекте» RU/KK/EN (specs/ISSUE-86-about-redesign). The expected copy is read from
// tests/e2e/fixtures/about/<lang>.md, the RU/KK/EN sections of the Notion page «О проекте /about — мастер-текст RU, KK,
// EN и компоновка (Approved) · 21.12.2026», not from the app's locale JSON, so a drift on either side fails AC-02.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LANGS, urlOf } from '../../src/routing.js';
import { LOCALES, localizedUrl, overflow } from './helpers.js';

const SITE = 'https://opengov.kz';
const desktopOnly = (info) => test.skip(info.project.name !== 'desktop-1440', 'viewport matrix runs once, in desktop project');

// Files derived from the 12 approved originals (AB-01…AB-09 v2, AB-10 and AB-11 v1).
const FILES = {
  'about-hero-desktop-1200w.webp': 'b7308a18f8910e813a19f7fe86e1483439d658e2a5c4360c01b29a1feabdbef7',
  'about-hero-desktop-1774w.webp': '9e5e000d48132cea4bc045bc57e487f4d4463f1409d56d9c2065135cd2ad10cd',
  'about-hero-mobile-640w.webp': '8c31282b207e7adc1d0eae48c8aecf8d0d4f3249896cf5b35438b713bbc0ddb0',
  'about-hero-mobile-962w.webp': '41d6c442ae3b603a1e9321395f3f2f66f344af8dd93b48ed083f8c5c046ed66b',
  'about-why-640w.webp': 'f3efaae6360a38ffcc95f101f036fdfda65bfad20be1b7076ff00273b31614d0',
  'about-why-1120w.webp': '52de51ec791e19c9dab649df212d36921d0a2236863a3dfced83847d96c1b65b',
  'about-why-1536w.webp': 'fddce1b86431d0cc7b529bef8a2909a04471981028868c688d51e1c90469db06',
  'about-transparency-480w.webp': '296b195878d027e9e422b503ecdc32928f024dfdd2f416823a5980a550949e02',
  'about-transparency-768w.webp': 'a25146692d36f6b646cd687846b9bf81a08f640feaf927af3c74b5be4b1ab940',
  'about-transparency-1120w.webp': 'ded10593b0b062dcb5e50306bad42440f953faf776edfa0d39becc2a89c32317',
  'about-accountability-480w.webp': '2eaea4fab4076c070e7797ff20afb2f5370160d9e5cf6fae151cf29da1bfed41',
  'about-accountability-768w.webp': '8cd7f29fe6448d2d7e66dbf4549bfc28e3894e754fc7d1e7beecb52b4ec07fb1',
  'about-accountability-1120w.webp': '498f4dc0b611b969dcb58e1870fe5a7ed11e2a082ed6c0a0b41b7aac78297255',
  'about-participation-480w.webp': 'bafa26a3daa30c92e4f93cbef38855cce0e44614bde825ba61836dbc58203a02',
  'about-participation-768w.webp': '3dd9d1096da0b83d9d3c024c776a5e736cbba552fa9a7571b8d6e76c8437fb62',
  'about-participation-1120w.webp': 'fb74dac2c283c835baa57a63a4299e5df00bb89f5cc6654c61ff5c65531f7dd2',
  'about-research-640w.webp': '35c60d2c5c0b841a4ca51e8904eff0f41092e811c392968250dab397152ca5b4',
  'about-research-1120w.webp': 'c9214667ed0ce59b6422c871ea1f7a82706e180d55faec2ff132822110fb3bed',
  'about-legislation-640w.webp': 'c81e3a5d16d4afc3dd62ca323868f6a0eeb154bacd6cd9a46577db2af9315f21',
  'about-legislation-1120w.webp': 'b8b3c8fe40affdabcbd72d2ebef0dfb7f46cb51e1ed96f85d34e9b9960e36635',
  'about-open-data-640w.webp': '6416817137eebf8e0130d329b2b4cd2799deb749de99231f596e676145f49b56',
  'about-open-data-1120w.webp': 'daa6ee6210b4c57bf9896f28602005580c508315e79fc803bd55acdbacd49fe0',
  'about-expert-community-640w.webp': '9ce07ea1007355bae0cd6735f1209e11f8ff92f0f653aaca230fe9c8ab41ae5b',
  'about-expert-community-1120w.webp': '43f6e192917095241c937a42efb065a3b934b22b6a8992c9d9c38fb795168011',
  'about-education-640w.webp': '38cd3b396b860af5bb31621bedd559db21a9525ecfd5ac35a78b1c4791cda173',
  'about-education-1120w.webp': 'd46a4b4b495b1e0d77bb0361a0376f45bb986101c3a72c0f15bbddf4ace7cb47',
  'about-institutional-640w.webp': '0414f131e2d9340d60d4c3ede58ec1d030ef42fbb76276f7f3dc4b45bb79f3f8',
  'about-institutional-1120w.webp': '602069a461de2658bbc5462d09db603d9d7bfd4a1bab99dbe6c28c8952bffaed',
};
// Illustration of every picture after the first block, in page order, with the heading it belongs to (block, item).
const PICTURES = [['why', 0, null], ['transparency', 2, 0], ['accountability', 2, 1], ['participation', 2, 2],
  ['research', 3, 0], ['legislation', 3, 1], ['open-data', 3, 2], ['expert-community', 3, 3], ['education', 3, 4],
  ['institutional', 3, 5]];

// People, table and board of the wide frame in its own pixels (1774 × 887), as boxes [left, top] to the bottom right.
const WIDE_SCENE = [[862, 80], [795, 258], [620, 440], [560, 545], [515, 625], [428, 728]];
const MOBILE_SCENE_TOP = 838; // of 1634: the plant, the first object of the portrait frame

const SCREENS = [[2560, 1080], [1920, 1080], [1920, 600], [1920, 400], [1600, 900], [1440, 900], [1440, 765], [1366, 768], [1280, 1024],
  [1280, 720], [1200, 800], [1100, 800], [1099, 800], [1024, 768], [1000, 800], [999, 800], [844, 390], [801, 1000], [800, 1000], [768, 1024],
  [561, 900], [560, 900], [430, 932], [390, 844], [360, 640], [320, 568]];
const isWide = ([w, h]) => w >= 1000 && w / h >= 6 / 5;

function approved(key) {
  const md = readFileSync(new URL(`./fixtures/about/${key}.md`, import.meta.url), 'utf8').replace(/\r/g, '');
  const [body, meta] = md.split('\n---\n');
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean);
  const cta = lines.find((l) => l.startsWith('CTA: ')).slice(5);
  const blocks = lines.filter((l) => !l.startsWith('CTA: ')).map((l) => {
    const [, hashes, text] = l.match(/^(#*)\s*(.*)$/);
    return [hashes ? `H${hashes.length}` : 'P', text];
  });
  return { blocks, cta, title: meta.match(/^Title: (.*)$/m)[1], description: meta.match(/^Description: (.*)$/m)[1] };
}

const section = (page, i) => page.locator('main section').nth(i);
const boxes = (loc) => loc.evaluateAll((els) => els.map((el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height, right: r.right, bottom: r.bottom + scrollY };
}));
const columns = (list) => new Set(list.map((b) => Math.round(b.x))).size;

async function loadAll(page) {
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll('main img')) { img.loading = 'eager'; await img.decode().catch(() => {}); }
  });
}

test('#86 AC-03 published files are the approved derivatives', async ({ request }, info) => {
  desktopOnly(info);
  for (const [file, sha] of Object.entries(FILES)) {
    const res = await request.get(`/illustrations/${file}`);
    expect.soft(res.status(), file).toBe(200);
    expect.soft(createHash('sha256').update(await res.body()).digest('hex'), file).toBe(sha);
  }
});

for (const locale of LOCALES) {
  const url = localizedUrl('/about', locale);
  const copy = approved(locale.key);

  test.describe(`#86 ${url}`, () => {
    test('AC-01/02 @smoke nine blocks with the approved text, in order, without block numbers', async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      const rendered = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main h4, main p')]
        .map((el) => [el.tagName, el.textContent.replace(/\s+/g, ' ').trim()]));
      expect(rendered).toEqual(copy.blocks);
      await expect(page.locator('main section')).toHaveCount(8);
      // Everything else in main: the stage numbers and the button.
      const rest = await page.evaluate(() => {
        const main = document.querySelector('main').cloneNode(true);
        main.querySelectorAll('h1, h2, h3, p').forEach((el) => el.remove());
        return main.textContent.trim();
      });
      expect(rest).toBe(`123456${copy.cta}`);
    });

    test('AC-03 every approved illustration in its block, decorative, whole, lazy below the first screen', async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      await expect(page.locator('main img')).toHaveCount(11);
      await loadAll(page);
      for (const [n, [name, block, item]] of PICTURES.entries()) {
        const img = page.locator('main section img').nth(n);
        const m = await img.evaluate((el) => ({ src: el.currentSrc, ratio: el.clientWidth / el.clientHeight, fit: getComputedStyle(el).objectFit,
          alt: el.getAttribute('alt'), size: [el.getAttribute('width'), el.getAttribute('height')], nw: el.naturalWidth }));
        expect.soft(m.src).toContain(`/illustrations/about-${name}-`);
        expect.soft(Math.abs(m.ratio - 1.5), `${name}: 3:2 kept`).toBeLessThan(0.02);
        expect.soft([m.fit, m.alt, ...m.size]).toEqual(['fill', '', '1536', '1024']);
        const owner = section(page, block);
        await expect.soft(owner.locator(`img[src*="about-${name}-"]`)).toHaveCount(1);
        if (item !== null) {
          const h3 = await img.evaluate((el) => el.parentElement.querySelector('h3').textContent);
          expect.soft(h3, name).toBe(await owner.locator('h3').nth(item).textContent());
        }
      }
      const html = await (await page.request.get(url)).text();
      expect(html.match(/<img[^>]*loading="lazy"/g)).toHaveLength(10);
      expect(html).not.toContain('hero-about');
    });

    test('AC-04 first block: no links, no buttons, scene whole and clear of the text on every screen', async ({ page }, info) => {
      desktopOnly(info);
      test.setTimeout(180_000);
      for (const [w, h] of SCREENS) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto(url, { waitUntil: 'load' });
        const label = `${w}×${h}`;
        const m = await page.locator('main > div').first().evaluate(async (hero) => {
          const img = hero.querySelector('img');
          await img.decode();
          const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
          const lines = [...hero.querySelectorAll('h1, p')].flatMap((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return [...range.getClientRects()].map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom }));
          });
          return { hero: box(hero), img: box(img), src: img.currentSrc, fit: getComputedStyle(img).objectFit, lines,
            controls: hero.querySelectorAll('a, button, nav').length, header: document.querySelector('header').getBoundingClientRect().height };
        });
        const wide = isWide([w, h]);
        expect.soft(m.controls, label).toBe(0);
        expect.soft(m.src, label).toContain(wide ? 'about-hero-desktop-' : 'about-hero-mobile-');
        expect.soft(m.hero.w, `${label}: full width`).toBe(w);
        const [nw, nh] = wide ? [1774, 887] : [962, 1634];
        const k = m.img.w / nw;
        expect.soft(Math.abs(m.img.w / m.img.h - nw / nh), `${label}: proportions`).toBeLessThan(0.01);
        // The scene (everything that is not the plain wall) is inside the block, so nothing of it is cropped.
        expect.soft(Math.abs(m.img.b - m.hero.b), `${label}: frame on the bottom edge`).toBeLessThan(1);
        expect.soft(Math.abs(m.img.r - m.hero.r), `${label}: frame on the right edge`).toBeLessThan(1);
        expect.soft(m.img.l + (wide ? 428 * k : 0), `${label}: scene inside on the left`).toBeGreaterThanOrEqual(-0.5);
        expect.soft(m.img.t + (wide ? 0 : MOBILE_SCENE_TOP * k), `${label}: scene inside at the top`).toBeGreaterThanOrEqual(m.hero.t - 0.5);
        for (const line of m.lines) {
          expect.soft(line.l, `${label}: text inside`).toBeGreaterThanOrEqual(0);
          expect.soft(line.r, `${label}: text inside`).toBeLessThanOrEqual(w);
          expect.soft(line.b, `${label}: text inside the block`).toBeLessThanOrEqual(m.hero.b);
          const hit = wide
            ? WIDE_SCENE.some(([x, y]) => line.r > m.img.l + x * k && line.b > m.img.t + y * k)
            : line.b > m.img.t + MOBILE_SCENE_TOP * k;
          expect.soft(hit, `${label}: line at ${Math.round(line.r)},${Math.round(line.b)} over the scene`).toBe(false);
        }
        if (wide && h >= 600) expect.soft(m.hero.b, `${label}: whole first block on the first screen`).toBeLessThanOrEqual(h + 1);
      }
    });

    test('AC-05 six stages: numbers in circles, order, no pictures, row or column', async ({ page }, info) => {
      desktopOnly(info);
      await page.goto(url, { waitUntil: 'load' });
      const process = section(page, 4);
      const steps = process.locator('ol > li');
      await expect(steps).toHaveCount(6);
      await expect(process.locator('img, svg, picture')).toHaveCount(0);
      for (const width of [1440, 1100, 1099, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const list = await boxes(steps);
        for (let i = 0; i < 6; i += 1) {
          const num = steps.nth(i).locator('span');
          await expect.soft(num).toHaveText(String(i + 1));
          const c = await num.evaluate((el) => ({ w: el.offsetWidth, h: el.offsetHeight, r: getComputedStyle(el).borderRadius }));
          expect.soft([c.w === c.h, c.r]).toEqual([true, '50%']);
          if (i) {
            if (width >= 1100) expect.soft(list[i].x, `${width}: row`).toBeGreaterThan(list[i - 1].right);
            else expect.soft(list[i].y, `${width}: column`).toBeGreaterThanOrEqual(list[i - 1].bottom - 1);
          }
        }
        const p = await boxes(steps.locator('p'));
        if (width >= 1100) expect.soft(new Set(p.map((b) => Math.round(b.y))).size, 'descriptions on one line').toBe(1);
      }
    });

    test('AC-01/08 layout of the blocks and no overflow on every screen', async ({ page }, info) => {
      desktopOnly(info);
      test.setTimeout(180_000);
      await page.goto(url, { waitUntil: 'load' });
      for (const [width, height] of SCREENS) {
        await page.setViewportSize({ width, height });
        const label = `${width}×${height}`;
        expect.soft((await overflow(page)).scrollWidth, `${label}: horizontal scroll`).toBeLessThanOrEqual(width);
        const clipped = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main section a')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline').map((el) => el.textContent.slice(0, 40)));
        expect.soft(clipped, `${label}: text wider than its box`).toEqual([]);
        const cols = async (i, sel) => columns(await boxes(section(page, i).locator(sel)));
        const two = width > 800 ? 2 : 1;
        expect.soft([await cols(1, 'h3'), await cols(2, 'h3'), await cols(3, 'article'), await cols(5, 'h3'), await cols(6, 'h3')], label)
          .toEqual([two, width > 800 ? 3 : 1, two, two, width >= 1000 ? 4 : 1]);
        const [text] = await boxes(section(page, 0).locator('h2'));
        const [img] = await boxes(section(page, 0).locator('img'));
        if (width > 800) expect.soft(img.x, `${label}: picture on the right`).toBeGreaterThan(text.right);
        else expect.soft(img.y, `${label}: picture after the text`).toBeGreaterThan(text.bottom);
        const [join] = await boxes(section(page, 7));
        expect.soft(join.w, `${label}: full-width last block`).toBe(width);
      }
    });

    test('AC-07 one button opens the community page in the same language', async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      const link = page.locator('main a, main button');
      await expect(link).toHaveCount(1);
      await expect(link).toHaveText(copy.cta);
      await link.click();
      await expect(page).toHaveURL(localizedUrl('/community', locale));
      await expect(page.locator('html')).toHaveAttribute('lang', locale.htmlLang);
    });

    test('AC-06 approved SEO, canonical and hreflang in the raw HTML', async ({ request }) => {
      const html = await (await request.get(url)).text();
      const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1].toLowerCase(), x[2]]));
      const tags = (name) => (html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? []).map(attrs);
      expect(html.match(/<title>(.*?)<\/title>/)[1]).toBe(copy.title);
      expect(tags('meta').filter((x) => x.name === 'description').map((x) => x.content)).toEqual([copy.description]);
      expect(tags('html')[0].lang).toBe(locale.htmlLang);
      expect(tags('link').filter((x) => x.rel === 'canonical').map((x) => x.href)).toEqual([SITE + url]);
      expect(tags('link').filter((x) => x.hreflang).map((x) => [x.hreflang, x.href])).toEqual(
        [...LANGS.map((l) => [l.hreflang, SITE + urlOf(l, '/about')]), ['x-default', `${SITE}/about`]]);
      expect(html).toContain(copy.blocks[0][1]);
    });
  });
}
