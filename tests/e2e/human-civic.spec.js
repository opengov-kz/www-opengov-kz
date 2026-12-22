// Issue #38: local Human Civic prototype. HC-IMP-01…06 browser checks: opt-in hero image on /,
// join in the home `participate` section, natural aspect ratio without crop, 800px single column, 560px mobile
// composition, decorative alt, no horizontal overflow, H1 + primary CTA in the 390×844 first screen.
import { expect, test } from '@playwright/test';
import { LOCALES, note, overflow, setLocale } from './helpers.js';

const WIDTHS = [1440, 1024, 801, 800, 799, 768, 561, 560, 559, 390, 375, 320];
// #56/#58: /community has its own first screen (full-screen adaptive background, community.spec.js), not this hero.
// #86: the same for /about (about.spec.js). #88: the same for the home page (home.spec.js); its old Hero and the
// `participate` section with the join illustration are removed, so HC-IMP-05/06 moved to home.spec.js.
const TARGETS = {};
const desktopOnly = (testInfo) => test.skip(testInfo.project.name !== 'desktop-1440', 'viewport matrix runs once, in desktop project');

async function measure(img) {
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveJSProperty('complete', true);
  return img.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      src: el.currentSrc, nw: el.naturalWidth, nh: el.naturalHeight, x: r.left, right: r.right, w: r.width, h: r.height,
      top: r.top + scrollY, fit: cs.objectFit, alt: el.getAttribute('alt'), attrW: el.getAttribute('width'),
      attrH: el.getAttribute('height'),
    };
  });
}

function expectUncropped(m, width, label) {
  expect.soft(m.nw, `${label}: image decoded`).toBeGreaterThan(0);
  expect.soft(m.fit, `${label}: no object-fit crop`).toBe('fill');
  expect.soft(Math.abs(m.w / m.h - m.nw / m.nh), `${label}: rendered ratio = natural ratio`).toBeLessThan(0.01);
  expect.soft(m.x, `${label}: left edge inside viewport`).toBeGreaterThanOrEqual(0);
  expect.soft(m.right, `${label}: right edge inside viewport`).toBeLessThanOrEqual(width);
}

test.describe('@human-civic #38', () => {
  for (const [route] of Object.entries(TARGETS)) {
    test(`HC-IMP-02/03/04 ${route}: source, ratio, layout, overflow on ${WIDTHS.join('/')} × RU/KK/EN`, async ({ page }, testInfo) => {
      desktopOnly(testInfo);
      test.setTimeout(300_000);
      for (const width of WIDTHS) {
        for (const locale of LOCALES) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(route, { waitUntil: 'load' });
          await setLocale(page, locale);
          const label = `${route} ${locale.key} ${width}`;
          const hero = page.locator('main > div').first();
          const img = hero.locator('img');
          await expect(img, `${label}: one hero illustration`).toHaveCount(1);
          const m = await measure(img);
          expect.soft(m.src, `${label}: currentSrc composition`).toContain(`/illustrations/${TARGETS[route]}-`);
          expectUncropped(m, width, label);
          expect.soft(m.alt, `${label}: decorative alt`).toBe('');
          expect.soft(m.attrW && m.attrH, `${label}: width/height attributes reserve space`).toBeTruthy();
          const h1 = await page.locator('main h1').boundingBox();
          const lh = await page.locator('main h1').evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
          const lines = Math.round(h1.height / lh);
          const cols = await hero.locator(':scope > div').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat));
          if (width > 800) {
            // Q-OGK-HC-GRID-38=A: grid B 1.15fr / 0.85fr (minus the 30px gap) on the home Human Civic hero.
            expect.soft(cols.length, `${label}: two columns`).toBe(2);
            expect.soft(Math.abs(cols[0] / cols[1] - 1.15 / 0.85), `${label}: grid B ratio`).toBeLessThan(0.01);
            expect.soft(m.x, `${label}: image in the second column`).toBeGreaterThanOrEqual(h1.x + 1);
          } else {
            expect.soft(cols.length, `${label}: one column at <=800px`).toBe(1);
            expect.soft(m.top, `${label}: one column, image after the text`).toBeGreaterThan(h1.y + h1.height);
          }
          const o = await overflow(page);
          expect.soft(o.scrollWidth, `${label}: horizontal overflow`).toBeLessThanOrEqual(width);
          note('measure', JSON.stringify({ route, locale: locale.key, width, file: m.src.split('/').pop(),
            img: `${Math.round(m.w)}x${Math.round(m.h)}`, natural: `${m.nw}x${m.nh}`, h1Lines: lines,
            h1Width: Math.round(h1.width), scrollWidth: o.scrollWidth }));
        }
      }
    });
  }

  // #50 (Q-OGK-VISUAL-25 Q-2=A): the five other Hero routes got Human Civic v1.1 illustrations, checked in
  // human-civic-v11.spec.js; /projects keeps the decorative plaque (VISUAL-03/11), now with the approved icon.
  test('HC-IMP-01/04 /projects keeps the decorative plaque', async ({ page }) => {
    await page.goto('/projects', { waitUntil: 'load' });
    await expect.soft(page.locator('main img[src*="/illustrations/"], main source'), '/projects: no illustration').toHaveCount(0);
    const art = page.locator('main > div').first().locator('[aria-hidden="true"]');
    await expect.soft(art, '/projects: plaque kept').toHaveCount(1);
    await expect.soft(art.locator('img[src="/icons/icon-projects.svg"]'), '/projects: approved icon in the plaque').toHaveCount(1);
    await expect.soft(art.locator('img'), '/projects: decorative icon').toHaveAttribute('alt', '');
  });

  test('HC-IMP-04 illustrations are decorative, absent from the accessibility tree, after H1 in DOM order', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    // #84: the header and footer logos are informative images (alt OpenGov.kz); the illustrations are in main.
    await expect(page.locator('main').getByRole('img')).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'OpenGov.kz', exact: true })).toHaveCount(2);
    const order = await page.evaluate(() => {
      const h1 = document.querySelector('main h1');
      return [...document.querySelectorAll('main img')].map((img) => Boolean(h1.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    expect(order).toEqual([true]); // #88: one decorative Hero frame, eager
    await expect(page.locator('main img').first()).toHaveAttribute('fetchpriority', 'high');
  });
});
