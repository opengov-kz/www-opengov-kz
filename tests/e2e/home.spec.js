// Issue #88: home page — header, one full-screen Hero, footer (specs/ISSUE-88-home-hero). The expected copy is read from
// tests/e2e/fixtures/home/<lang>.md, the RU/KK/EN text of the Notion page «Главная / — RU Master» (редакция 22.12.2026)
// and the SEO description approved by the PO on 22.12.2026, not from the app's locale JSON, so a drift on either side fails.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { LOCALES, localizedUrl, overflow } from './helpers.js';

const desktopOnly = (info) => test.skip(info.project.name !== 'desktop-1440', 'viewport matrix runs once, in desktop project');

// Files derived from HOME-01 (1672 × 941, SHA-256 cb177fe9…dac65e) and HOME-02 (941 × 1672, SHA-256 b5d53966…fc69a).
const FILES = {
  'home-hero-desktop-960w.webp': '0632c62ab7bf03d35ccf27ca8b0f6296026e08bf999172ee89efd8af22175395',
  'home-hero-desktop-1280w.webp': 'f280817abdd26785c3b9c6af20dbf369ab59c6dc4b9a4f9d1f4982471dd02fa5',
  'home-hero-desktop-1672w.webp': 'd2550e3e6b8d4fd7bdbdaf67a57e41d317914d0fe1af0cc0d41336c0c38f29ed',
  'home-hero-mobile-480w.webp': '532d81741c3c6c0ec376df707711f0683cb418c0e6cc5fb12e2fcd0a271ef9dc',
  'home-hero-mobile-720w.webp': 'd9f56dd84fd60af15626446b73323ffab7ec26da1991f483e53a87e850de089e',
  'home-hero-mobile-941w.webp': '6d20d0d23f504091c9a8ca51e39d05063dbc6be742f41b9f1760b3a5beb7158f',
};

// Scene of each frame in its own pixels, as boxes [left, top] to the bottom right (research.md R1–R3): the panorama from
// x 594 below the buildings' tops (y 200) plus the leaves in its top right corner; the portrait from y 950.
const PANORAMA = { w: 1672, h: 941, scene: [[594, 200], [1290, 0]] };
const PORTRAIT = { w: 941, h: 1672, scene: [[0, 950]] };

const SCREENS = [[2560, 1080], [1920, 1080], [1920, 600], [1920, 400], [1600, 900], [1440, 900], [1366, 768], [1280, 1024],
  [1280, 800], [1100, 800], [1100, 733], [1099, 800], [1024, 768], [1000, 800], [844, 390], [800, 1000], [768, 1024], [720, 360],
  [719, 360], [600, 900], [599, 900], [430, 932], [390, 844], [360, 640], [320, 568]];
// SC-002: H1, paragraph and the main button are on the first screen.
const FIRST_SCREEN = [[1440, 900], [1024, 768], [390, 844]];

function approved(key) {
  const md = readFileSync(new URL(`./fixtures/home/${key}.md`, import.meta.url), 'utf8').replace(/\r/g, '');
  const [body, meta] = md.split('\n---\n');
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean);
  return {
    h1: lines.find((l) => l.startsWith('# ')).slice(2),
    text: lines.find((l) => !/^[#-]/.test(l)),
    cta: lines.filter((l) => l.startsWith('- [')).map((l) => l.match(/^- \[(.*)\]\((.*)\)$/).slice(1)),
    title: meta.match(/^title: (.*)$/m)[1],
    description: meta.match(/^description: (.*)$/m)[1],
  };
}

// Relative luminance contrast, WCAG 2.x.
const lum = ([r, g, b]) => {
  const c = [r, g, b].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('#88 AC-05 published files are the derivatives of HOME-01 and HOME-02', async ({ request }, info) => {
  desktopOnly(info);
  for (const [file, sha] of Object.entries(FILES)) {
    const res = await request.get(`/illustrations/${file}`);
    expect.soft(res.status(), file).toBe(200);
    expect.soft(createHash('sha256').update(await res.body()).digest('hex'), file).toBe(sha);
  }
});

for (const locale of LOCALES) {
  const url = localizedUrl('/', locale);
  const copy = approved(locale.key);

  test.describe(`#88 ${url}`, () => {
    test('AC-01/02/03 @smoke header, one Hero with the approved text, footer; nothing else', async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      await expect(page).toHaveTitle(copy.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', copy.description);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main h1')).toHaveText(copy.h1);
      await expect(page.locator('main p')).toHaveCount(1);
      await expect(page.locator('main p')).toHaveText(copy.text);
      await expect(page.locator('main section, main h2, main h3, main article')).toHaveCount(0);
      await expect(page.locator('main > *')).toHaveCount(1);
      await expect(page.locator('body header')).toHaveCount(1);
      await expect(page.locator('body footer')).toHaveCount(1);
      const html = await (await page.request.get(url)).text();
      for (const gone of ['hero-home-desktop', 'join-desktop']) expect(html).not.toContain(gone);
    });

    test('AC-04 three CTA: labels, destinations in the same language, order, filled and outlined', async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      const links = page.locator('main a');
      await expect(links).toHaveCount(3);
      for (const [i, [label, path]] of copy.cta.entries()) {
        await expect.soft(links.nth(i)).toHaveText(label);
        await expect.soft(links.nth(i)).toHaveAttribute('href', localizedUrl(path, locale));
      }
      const look = await links.evaluateAll((els) => els.map((el) => {
        const s = getComputedStyle(el);
        return [s.backgroundColor, s.color, s.borderTopColor, s.borderTopStyle];
      }));
      expect(look).toEqual([
        ['rgb(36, 99, 207)', 'rgb(255, 255, 255)', 'rgb(36, 99, 207)', 'solid'],
        ['rgb(255, 255, 255)', 'rgb(36, 99, 207)', 'rgb(36, 99, 207)', 'solid'],
        ['rgb(255, 255, 255)', 'rgb(36, 99, 207)', 'rgb(36, 99, 207)', 'solid'],
      ]);
      // Every button opens its page in the language of the home page.
      for (const [i, [, path]] of copy.cta.entries()) {
        await page.goto(url, { waitUntil: 'load' });
        await links.nth(i).click();
        await expect(page).toHaveURL(localizedUrl(path, locale));
        await expect(page.locator('h1')).toHaveCount(1);
      }
    });

    test('AC-09 keyboard: after the header, Tab reaches the three buttons in order with a visible focus', async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      const hrefs = copy.cta.map(([, path]) => localizedUrl(path, locale));
      const seen = [];
      for (let i = 0; i < 30 && seen.length < 3; i += 1) {
        await page.keyboard.press('Tab');
        const f = await page.evaluate(() => {
          const el = document.activeElement;
          const s = getComputedStyle(el);
          return { inMain: !!el.closest('main'), href: el.getAttribute('href'), ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 };
        });
        if (f.inMain) seen.push(f);
      }
      expect(seen.map((f) => f.href)).toEqual(hrefs);
      for (const f of seen) expect.soft(f.ring, `${f.href}: focus ring`).toBe(true);
    });

    test('AC-05/10 phones load only the portrait frame, wider screens only the panorama, light and eager', async ({ page }) => {
      const requested = [];
      let bytes = 0;
      page.on('response', async (r) => {
        if (!r.url().includes('/illustrations/home-hero-')) return;
        requested.push(r.url().split('/').pop());
        bytes += (await r.body()).length;
      });
      await page.goto(url, { waitUntil: 'networkidle' });
      const phone = page.viewportSize().width < 600;
      expect(requested.length).toBe(1);
      expect(requested[0]).toMatch(phone ? /^home-hero-mobile-\d+w\.webp$/ : /^home-hero-desktop-\d+w\.webp$/);
      expect(bytes, 'SC-005').toBeLessThanOrEqual(phone ? 350_000 : 500_000);
      const html = await (await page.request.get(url)).text();
      expect(html).toMatch(/<img[^>]*fetchpriority="high"/i);
      expect(html).not.toMatch(/<img[^>]*loading="lazy"/i);
      await expect(page.locator('main img')).toHaveAttribute('alt', '');
    });

    test('AC-06/07/08 composition on every screen: first screen filled, scene whole and clear of text, no overflow', async ({ page }, info) => {
      desktopOnly(info);
      test.setTimeout(240_000);
      for (const [w, h] of SCREENS) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto(url, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const label = `${w}×${h}`;
        const m = await page.locator('main > div').evaluate(async (hero) => {
          const img = hero.querySelector('img');
          await img.decode();
          const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
          const lines = [...hero.querySelectorAll('h1, p')].flatMap((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return [...range.getClientRects()].map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom }));
          });
          return { hero: box(hero), img: box(img), src: img.currentSrc, lines, buttons: [...hero.querySelectorAll('a')].map(box),
            header: document.querySelector('header').getBoundingClientRect().bottom };
        });
        const phone = w < 600;
        const frame = phone ? PORTRAIT : PANORAMA;
        expect.soft(m.src, label).toContain(phone ? 'home-hero-mobile-' : 'home-hero-desktop-');
        expect.soft(m.hero.w, `${label}: full width`).toBe(w);
        expect.soft(Math.abs(m.hero.t - m.header), `${label}: Hero right under the header`).toBeLessThan(1);
        expect.soft(m.hero.b, `${label}: header and Hero fill the first screen`).toBeGreaterThanOrEqual(h - 1);
        expect.soft(Math.abs(m.img.w / m.img.h - frame.w / frame.h), `${label}: proportions`).toBeLessThan(0.01);
        expect.soft(Math.abs(m.img.b - m.hero.b), `${label}: frame on the bottom edge`).toBeLessThan(1);
        expect.soft(Math.abs(m.img.r - m.hero.r), `${label}: frame on the right edge`).toBeLessThan(1);
        if (!phone) expect.soft(m.img.w, `${label}: illustration spans the Hero`).toBeGreaterThanOrEqual(Math.min(w, m.img.h * frame.w / frame.h) - 1);
        const k = m.img.w / frame.w;
        const scene = frame.scene.map(([x, y]) => ({ l: m.img.l + x * k, t: m.img.t + y * k }));
        // The scene is inside the block, so nothing of it is cropped.
        for (const s of scene) expect.soft(s.t, `${label}: scene inside at the top`).toBeGreaterThanOrEqual(m.hero.t - 0.5);
        expect.soft(m.img.l, `${label}: frame inside on the left`).toBeGreaterThanOrEqual(-0.5);
        for (const r of [...m.lines, ...m.buttons]) {
          expect.soft(r.l, `${label}: inside`).toBeGreaterThanOrEqual(0);
          expect.soft(r.r, `${label}: inside`).toBeLessThanOrEqual(w);
          expect.soft(r.b, `${label}: inside the block`).toBeLessThanOrEqual(m.hero.b);
          const hit = scene.some((s) => r.r > s.l && r.b > s.t);
          expect.soft(hit, `${label}: text or button at ${Math.round(r.r)},${Math.round(r.b)} over the scene`).toBe(false);
        }
        expect.soft((await overflow(page)).scrollWidth, `${label}: horizontal scroll`).toBeLessThanOrEqual(w);
        if (FIRST_SCREEN.some(([a, b]) => a === w && b === h)) {
          expect.soft(Math.max(...m.lines.map((l) => l.b), m.buttons[0].b), `${label}: text and main button on the first screen`).toBeLessThanOrEqual(h);
        }
        if (['1440×900', '1024×768', '390×844', '1920×400', '320×568', '599×900', '600×900', '1099×800', '1100×800'].includes(label)) {
          await info.attach(`home-${locale.key}-${label.replace('×', 'x')}.png`, { body: await page.screenshot(), contentType: 'image/png' });
        }
      }
    });

    test('AC-09 contrast of the text against the sky behind it is at least 4.5:1', async ({ page }, info) => {
      desktopOnly(info);
      for (const [w, h] of [[1440, 900], [1024, 768], [390, 844], [1920, 400], [320, 568]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto(url, { waitUntil: 'load' });
        await page.locator('main img').evaluate((img) => img.decode());
        const items = await page.locator('main h1, main p').evaluateAll((els) => els.map((el) => {
          const r = el.getBoundingClientRect();
          return { color: getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number), x: r.left, y: r.top, width: r.width, height: r.height };
        }));
        await page.addStyleTag({ content: 'main h1, main p { color: transparent !important; }' });
        for (const it of items) {
          const shot = await page.screenshot({ clip: { x: it.x, y: it.y, width: it.width, height: it.height } });
          // Darkest background pixel under the dark text gives the worst contrast.
          const darkest = await page.evaluate(async (b64) => {
            const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
            const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
            c.drawImage(bmp, 0, 0);
            const d = c.getImageData(0, 0, bmp.width, bmp.height).data;
            let best = [255, 255, 255];
            let min = Infinity;
            for (let i = 0; i < d.length; i += 4) {
              const v = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
              if (v < min) { min = v; best = [d[i], d[i + 1], d[i + 2]]; }
            }
            return best;
          }, shot.toString('base64'));
          expect.soft(contrast(it.color, darkest), `${w}×${h}: text ${it.color} on ${darkest}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  });
}
