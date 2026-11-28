// Issue #50 (Human Civic Asset Package v1.1, Q-OGK-VISUAL-24/25/26, Start Gate Q-OGK-VISUAL-SG-01): five Hero
// illustrations on grid B (Q-1=A), four approved SVG icons — 48 px on the /tools cards, 96/64 px in the /projects
// plaque (Q-3=A) — and /projects without a Hero illustration. Matrix: 6 routes × RU/KK/EN × 10 widths × DPR 1/2 = 360
// combinations, run once in the desktop project; every combination is recorded as a `hc11` annotation.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LANGS, urlOf } from '../../src/routing.js';
import { note, overflow } from './helpers.js';

const WIDTHS = [1440, 1024, 801, 800, 768, 561, 560, 390, 375, 320];
const HERO = {
  '/open-government': 'hero-open-government', '/tools': 'hero-tools', '/tools/open-data': 'hero-open-data',
  '/tools/open-budgets': 'hero-open-budgets', '/tools/legal-acts': 'hero-legal-acts',
};
const ROUTES = [...Object.keys(HERO), '/projects'];
const CRUMBS = ['/open-government', '/tools/open-data', '/tools/open-budgets', '/tools/legal-acts'];
const TOOL_ICONS = ['icon-open-data', 'icon-open-budgets', 'icon-legal-acts'];
const GLYPHS = /[◈▤▥▣]/;
const eyebrow = (lang) => JSON.parse(readFileSync(new URL(`../../src/locales/${lang.key}/openGovernmentPage.json`, import.meta.url), 'utf8')).hero.eyebrow;

async function heroImage(img) {
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveJSProperty('complete', true);
  return img.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      src: el.currentSrc.replace(location.origin, ''), nw: el.naturalWidth, nh: el.naturalHeight, x: r.left, right: r.right,
      w: r.width, h: r.height, top: r.top + scrollY, fit: getComputedStyle(el).objectFit, alt: el.getAttribute('alt'),
      attrW: el.getAttribute('width'), attrH: el.getAttribute('height'), priority: el.getAttribute('fetchpriority'),
      loading: el.getAttribute('loading'),
      afterH1: Boolean(document.querySelector('main h1').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  });
}

async function iconBox(img) {
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveJSProperty('complete', true);
  return img.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { src: el.getAttribute('src'), w: r.width, h: r.height, nw: el.naturalWidth, alt: el.getAttribute('alt'), hidden: Boolean(el.closest('[aria-hidden="true"]')) };
  });
}

for (const dpr of [1, 2]) {
  test.describe(`@human-civic-v11 #50 DPR ${dpr}`, () => {
    for (const route of ROUTES) {
      test(`HC11 ${route} DPR ${dpr}: Hero, icons, layout, a11y, overflow on ${WIDTHS.join('/')} × RU/KK/EN`, async ({ browser, baseURL }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop-1440', 'viewport matrix runs once, in desktop project');
        test.setTimeout(300_000);

        for (const lang of LANGS) {
          for (const width of WIDTHS) {
            const label = `${route} ${lang.hreflang} ${width} DPR${dpr}`;
            // Every combination is a cold first visit in its own context at its own viewport and DPR (#50 CP-3
            // diagnosis): reusing one tab makes a loaded page re-select a srcset candidate on resize, and Chromium
            // re-requests the cached `src` fallback on the next load in the same tab (also on the v1.0 Hero of /).
            const context = await browser.newContext({ baseURL, viewport: { width, height: 900 }, deviceScaleFactor: dpr,
              storageState: testInfo.project.use.storageState });
            const page = await context.newPage();
            const errors = [];
            const heroRequests = [];
            page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
            page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
            page.on('requestfailed', (r) => { if (r.url().startsWith(baseURL)) errors.push(`requestfailed: ${r.url()}`); });
            page.on('response', (r) => { if (r.url().startsWith(baseURL) && r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
            page.on('request', (r) => { if (r.url().includes('/illustrations/')) heroRequests.push(r.url().replace(baseURL, '')); });
            await page.goto(urlOf(lang, route), { waitUntil: 'load' });
            const hero = page.locator('main > div').first();
            const h1 = await page.locator('main h1').boundingBox();
            expect.soft(await page.locator('main').textContent(), `${label}: no temporary glyphs`).not.toMatch(GLYPHS);
            const record = { route, lang: lang.hreflang, width, dpr };

            if (HERO[route]) {
              const img = hero.locator('picture img');
              await expect(img, `${label}: one Hero illustration`).toHaveCount(1);
              const m = await heroImage(img);
              expect.soft(m.src, `${label}: Hero file`).toMatch(new RegExp(`^/illustrations/${HERO[route]}-desktop-(768|1200|1600)w\\.webp$`));
              expect.soft(m.nw, `${label}: decoded`).toBeGreaterThan(0);
              expect.soft(m.fit, `${label}: no object-fit crop`).toBe('fill');
              expect.soft(Math.abs(m.w / m.h - m.nw / m.nh), `${label}: rendered ratio = natural ratio`).toBeLessThan(0.01);
              expect.soft(m.x, `${label}: left edge inside viewport`).toBeGreaterThanOrEqual(0);
              expect.soft(m.right, `${label}: right edge inside viewport`).toBeLessThanOrEqual(width);
              expect.soft(m.alt, `${label}: decorative alt`).toBe('');
              expect.soft(m.attrW && m.attrH, `${label}: width/height reserve space`).toBeTruthy();
              expect.soft(m.priority, `${label}: fetchpriority high`).toBe('high');
              expect.soft(m.loading, `${label}: eager`).toBe('eager');
              expect.soft(m.afterH1, `${label}: H1 before the image in DOM`).toBe(true);
              expect.soft(heroRequests, `${label}: exactly one Hero derivative requested, the one shown`).toEqual([m.src]);
              await expect.soft(hero.getByRole('img'), `${label}: Hero image absent from the accessibility tree`).toHaveCount(0);
              const cols = await hero.locator(':scope > div').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat));
              if (width > 800) {
                expect.soft(cols.length, `${label}: grid B two columns`).toBe(2);
                expect.soft(Math.abs(cols[0] / cols[1] - 1.15 / 0.85), `${label}: grid B ratio`).toBeLessThan(0.01);
                expect.soft(m.x, `${label}: image in the second column`).toBeGreaterThanOrEqual(h1.x + 1);
              } else {
                expect.soft(cols.length, `${label}: one column at <=800px`).toBe(1);
                expect.soft(m.top, `${label}: image after the text`).toBeGreaterThan(h1.y + h1.height);
              }
              Object.assign(record, { file: m.src.split('/').pop(), img: `${Math.round(m.w)}x${Math.round(m.h)}`, natural: `${m.nw}x${m.nh}`, cols: cols.length });
            } else {
              await expect.soft(page.locator('main img[src*="/illustrations/"], main source'), `${label}: no illustration`).toHaveCount(0);
              expect.soft(heroRequests, `${label}: no illustration requested`).toEqual([]);
              const plaque = hero.locator('[aria-hidden="true"]');
              await expect.soft(plaque, `${label}: plaque kept`).toHaveCount(1);
              const icon = plaque.locator('img[src="/icons/icon-projects.svg"]');
              await expect(icon, `${label}: approved icon`).toHaveCount(1);
              const b = await iconBox(icon);
              const size = width > 800 ? 96 : 64;
              expect.soft([Math.round(b.w), Math.round(b.h)], `${label}: plaque icon ${size} px`).toEqual([size, size]);
              expect.soft(b.nw, `${label}: icon loaded`).toBeGreaterThan(0);
              expect.soft(b.alt, `${label}: decorative icon`).toBe('');
              Object.assign(record, { icon: `${Math.round(b.w)}x${Math.round(b.h)}` });
            }

            if (CRUMBS.includes(route)) await expect.soft(hero.locator('nav ol'), `${label}: breadcrumbs kept`).toHaveCount(1);
            if (route === '/open-government') await expect.soft(hero.getByText(eyebrow(lang), { exact: true }), `${label}: eyebrow kept`).toHaveCount(1);

            if (route === '/tools') {
              const icons = page.locator('main section li [aria-hidden="true"] img');
              await expect(icons, `${label}: three card icons`).toHaveCount(3);
              const boxes = [];
              for (let i = 0; i < 3; i++) {
                const b = await iconBox(icons.nth(i));
                expect.soft(b.src, `${label}: card icon ${i + 1}`).toBe(`/icons/${TOOL_ICONS[i]}.svg`);
                expect.soft([Math.round(b.w), Math.round(b.h)], `${label}: card icon 48 px`).toEqual([48, 48]);
                expect.soft(b.nw, `${label}: card icon loaded`).toBeGreaterThan(0);
                expect.soft(b.alt, `${label}: decorative card icon`).toBe('');
                boxes.push(`${Math.round(b.w)}x${Math.round(b.h)}`);
              }
              record.cardIcons = boxes.join(' ');
            }

            const o = await overflow(page);
            expect.soft(o.scrollWidth, `${label}: horizontal overflow`).toBeLessThanOrEqual(width);
            expect.soft(errors, `${label}: no page/console errors or failed first-party requests`).toEqual([]);
            note('hc11', JSON.stringify({ ...record, heroRequests: heroRequests.length, scrollWidth: o.scrollWidth, errors: errors.length }));
            await context.close();
          }
        }
      });
    }
  });
}
