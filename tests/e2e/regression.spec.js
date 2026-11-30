// Regression: applicable PW-02…09 across all 12 routes, both viewports and RU/KZ/EN.
// Baseline (current implementation) and target-delta checks are separate tests; known product
// defects stay Failed (BRULE-TEST-05). /projects: no assertions on unpublished content (#14).
import { expect, test } from '@playwright/test';
import {
  HEADER_LINKS, LANGUAGE_URLS, LOCALES, NOT_FOUND_MODE, P0_ROUTES, ROUTES, UNKNOWN_ROUTE, expectNotFound, expectRendered,
  headerText, htmlLang, isServerNotFound, note, openLocalized, overflow, setLocale, watchErrors,
} from './helpers.js';

const TOOL_PORTALS = {
  '/tools/open-data': 'https://data.egov.kz/',
  '/tools/open-budgets': 'https://budget.egov.kz/',
  '/tools/legal-acts': 'https://legalacts.egov.kz/',
};
const isMobile = (testInfo) => testInfo.project.name.startsWith('mobile');

// Per rendered <a>: full visible label, raw href, page region, a selector unique on the page and,
// for React Router links (data-discover), whether the source <Link> received `to`. The `to` prop
// is read from the parent React fiber (ForwardRef, tag 11): React internals, test-only, no app change.
const auditLinks = (page) => page.locator('a').evaluateAll((as) => as.map((a) => {
  const img = a.querySelector('img[src]');
  const region = a.closest('header') ? 'header' : a.closest('footer') ? 'footer' : a.closest('main') ? 'main' : 'body';
  const href = a.getAttribute('href');
  const base = `${region} ${href === null ? 'a:not([href])' : `a[href="${href.replace(/"/g, '\\"')}"]`}`
    + (img ? `:has(img[src="${img.getAttribute('src')}"])` : '');
  const same = [...document.querySelectorAll(base)];
  let to = 'n/a';
  if (a.hasAttribute('data-discover')) {
    const key = Object.keys(a).find((k) => k.startsWith('__reactFiber$'));
    const owner = key ? a[key].return : null;
    to = owner?.tag === 11 && owner.memoizedProps
      ? (owner.memoizedProps.to == null || owner.memoizedProps.to === '' ? 'missing' : 'set')
      : 'unreadable';
  }
  return {
    href,
    region,
    to,
    selector: same.length > 1 ? `${base} >> nth=${same.indexOf(a)}` : base,
    label: (a.innerText || a.getAttribute('aria-label') || img?.getAttribute('alt') || img?.getAttribute('src') || '')
      .replace(/\s+/g, ' ').trim(),
  };
}));

test.describe('@regression', () => {
  test('PW-02 target delta: header links to approved /implementation page (#54)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const current = await page.locator('header nav a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    note('current-header-links', current.join(', '));
    note('target-source', 'Menu item "В Казахстане" -> /implementation (#54, former "Инструменты" -> /tools, #8); legacy links in nav vs Q-TS05-02=B and '
      + '"Проекты" vs Q-OGK-PROJECTS-TS-01=A reported for BA, owner: product issue, not #17');
    expect(current, 'approved target link /implementation in header navigation').toContain('/implementation');
    expect(current, 'no menu link to the former /tools').not.toContain('/tools');
  });

  for (const route of [...ROUTES, UNKNOWN_ROUTE]) {
    for (const locale of LOCALES) {
      test(`PW-03 html lang ${route} [${locale.key}] = ${locale.htmlLang}`, async ({ page }) => {
        if (isServerNotFound(route)) {
          // Static 404: document lang is ru, each language is marked by its own <section lang> with its copy.
          await expectNotFound(page, route, locale);
          await expect(page.locator('main section[lang]')).toHaveCount(LOCALES.length);
          return;
        }
        await page.goto(route, { waitUntil: 'load' });
        await setLocale(page, locale);
        const actual = await htmlLang(page);
        note('baseline-html-lang', `actual="${actual}"`);
        expect(actual, 'target html lang (Q-OGK-TEST-12=A)').toBe(locale.htmlLang);
      });
    }
  }

  for (const route of ROUTES) {
    test(`PW-04 direct load and refresh ${route}`, async ({ page }) => {
      expect((await page.goto(route, { waitUntil: 'load' })).status()).toBe(200);
      await expectRendered(page);
      expect((await page.reload({ waitUntil: 'load' })).status()).toBe(200);
      await expect(page).toHaveURL(route);
      await expectRendered(page);
    });
  }

  test('PW-05 browser back/forward across header navigation', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    for (const href of ['/open-government', '/community']) {
      await page.locator(`header nav a[href="${href}"]`).click();
      await expect(page).toHaveURL(href);
    }
    await page.goBack();
    await expect(page).toHaveURL('/open-government');
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expectRendered(page);
    await page.goForward();
    await expect(page).toHaveURL('/open-government');
    await expectRendered(page);
  });

  // #54: the catalog cards link to external portals, so back/forward runs between a portal page and /implementation.
  test('PW-05 browser back/forward between a tool page and /implementation', async ({ page }) => {
    await page.goto('/tools/open-data', { waitUntil: 'load' });
    await page.locator('main a[href="/implementation"]', { hasText: 'Все инструменты' }).click();
    await expect(page).toHaveURL('/implementation');
    await page.goBack();
    await expect(page).toHaveURL('/tools/open-data');
    await expect(page.locator('main a[href="/implementation"]').first()).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL('/implementation');
  });

  test(`PW-06 nested unknown path renders ${NOT_FOUND_MODE} NotFound`, async ({ page }) => {
    // #44 Phase 1: also under a language prefix (/kk/…, /en/…) an unknown path is the static HTTP 404.
    for (const path of ['/nested/pw-e2e/unknown', '/kk/pw-e2e-unknown', '/en/tools/pw-e2e-unknown']) {
      for (const locale of LOCALES) await expectNotFound(page, path, locale);
    }
  });

  for (const route of [...ROUTES, UNKNOWN_ROUTE]) {
    for (const locale of LOCALES) {
      test(`PW-07 no horizontal overflow ${route} [${locale.key}]`, async ({ page }) => {
        await openLocalized(page, route, locale);
        const o = await overflow(page);
        note('overflow', `scrollWidth=${o.scrollWidth}, viewport=${o.viewport}`);
        expect(o.scrollWidth, '0 px tolerance (Q-OGK-TEST-16=A)').toBeLessThanOrEqual(o.viewport);
      });
    }
  }

  // PW-08 link audit (Q-OGK-TEST-13=A, Q-OGK-TEST-30=A). Confirmed missing destinations fail:
  // missing/empty href, unknown internal route, React Router <Link> rendered without `to` (it
  // falls back to the current URL, so in the DOM it looks like a self-link). A link that merely
  // points to the current page is a candidate for BA review, not a failure: no such product rule.
  for (const route of ROUTES) {
    test(`PW-08 rendered links have usable destinations ${route}`, async ({ page }, testInfo) => {
      await page.goto(route, { waitUntil: 'load' });
      const confirmed = [];
      const unclassified = [];
      const candidates = [];
      const external = new Set();
      const headerMarkers = new Set();
      for (const locale of LOCALES) {
        await setLocale(page, locale);
        const current = new URL(page.url()).pathname; // #44: the page in this locale is its language URL
        for (const l of await auditLinks(page)) {
          const where = `route=${route} | locale=${locale.key} | viewport=${testInfo.project.name} | `
            + `selector=${l.selector} | label="${l.label}" | href=${JSON.stringify(l.href)}`;
          if (l.region === 'header' && l.href?.startsWith('/')) headerMarkers.add(l.to);
          const path = l.href?.startsWith('/') ? new URL(l.href, 'http://x').pathname : null;
          if (l.href === null) confirmed.push(`missing href | ${where}`);
          else if (l.href === '') confirmed.push(`empty href | ${where}`);
          else if (l.to === 'missing') confirmed.push(`router Link without "to" (renders current URL) | ${where}`);
          else if (path && !ROUTES.includes(path) && !LANGUAGE_URLS.includes(path)) confirmed.push(`unknown internal route | ${where}`);
          else if (path === current && l.region !== 'header' && l.region !== 'footer') {
            (l.to === 'unreadable' ? unclassified : candidates).push(`candidate self-link | ${where}`);
          } else if (/^https?:/.test(l.href)) external.add(l.href);
        }
      }
      for (const c of candidates) note('candidate self-link (BA disposition, not a failure)', c);
      if (external.size) note('external-links (href only, not visited)', [...external].join(', '));
      // Sentinel (F-MR-02): header NavLinks always pass `to`. Anything but 'set' means the React
      // Router marker or fiber props this audit relies on are gone, so `to` checks would be silent.
      expect.soft([...headerMarkers], 'header router-link markers unreadable (test limitation)').toEqual(['set']);
      expect.soft(unclassified, 'self-link whose source <Link> props could not be read (test limitation)').toEqual([]);
      expect(confirmed, 'links without a usable destination (Q-OGK-TEST-13=A)').toEqual([]);
    });
  }

  for (const [route, portal] of Object.entries(TOOL_PORTALS)) {
    test(`PW-08 ${route} links to approved portal ${portal} (href only)`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'load' });
      await expect(page.locator(`main a[href="${portal}"]`)).toHaveCount(1);
      // #54: breadcrumb and «Все инструменты» link the catalog at /implementation.
      await page.locator('main a[href="/implementation"]', { hasText: 'Все инструменты' }).click();
      await expect(page).toHaveURL('/implementation');
    });
  }

  test('PW-08 homepage hero CTA navigates to /open-government (v1.2)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.locator('main a[href="/open-government"]').first().click(); // primary hero CTA (#26)
    await expect(page).toHaveURL('/open-government');
    await expectRendered(page);
  });

  test('PW-08 target delta: homepage CTA destinations approved in Q-TS05-08=A', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const hrefs = await page.locator('#root a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    note('target-source', 'Q-TS05-08=A hero CTA -> /open-government, /community, /about; routes not in App.jsx');
    for (const target of ['/open-government', '/community', '/about']) {
      expect.soft(hrefs, `approved CTA target ${target}`).toContain(target);
    }
  });

  test('PW-09 desktop keyboard: header links and language links', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'desktop header layout; mobile menu covered by PW-09 mobile test');
    await page.goto('/', { waitUntil: 'load' });
    const seen = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      seen.push(await page.evaluate(() => {
        const el = document.activeElement;
        const cs = getComputedStyle(el);
        return {
          // #44: language controls are identified by their visible label.
          id: el.closest('header ul') ? el.textContent.trim() : el.getAttribute('href') ?? el.textContent.trim(),
          inHeader: !!el.closest('header'),
          visibleFocus: (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px') || cs.boxShadow !== 'none',
        };
      }));
    }
    const header = seen.filter((s) => s.inHeader);
    for (const id of ['/', ...HEADER_LINKS, 'РУС', 'ҚАЗ', 'ENG']) {
      expect.soft(header.map((s) => s.id), `${id} reachable by Tab`).toContain(id);
    }
    const noRing = [...new Set(header.filter((s) => !s.visibleFocus).map((s) => s.id))];
    expect.soft(noRing, 'header controls without visible focus indicator').toEqual([]);
    expect(new Set(seen.map((s) => s.id)).size, 'focus keeps moving (no trap)').toBeGreaterThan(8);

    await page.locator('header nav a[href="/community"]').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/community');
    // #44 Phase 1: the language controls are links (accessible names «ENG — English», «ҚАЗ — Қазақша»), activated by
    // Enter; Space scrolls the page on a link by platform convention, so the former Space-on-button step uses Enter too.
    await page.locator('header').getByRole('link', { name: 'ENG — English', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/en/community');
    await expect(page.locator('header nav a[href="/en/implementation"]')).toHaveText(headerText('en').implementation);
    await page.locator('header').getByRole('link', { name: 'ҚАЗ — Қазақша', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/kk/community');
    await expect(page.locator('header nav a[href="/kk/implementation"]')).toHaveText(headerText('kz').implementation);
  });

  // #26 replaced the burger (#19 D5) with the approved always-visible two-row navigation (Q-OGK-DESIGN-11=A).
  test('PW-09 mobile keyboard: logo, navigation and language links in order, no burger', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'mobile two-row header');
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('header button[aria-expanded]'), 'no burger').toHaveCount(0);
    const order = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => {
        const el = document.activeElement; // #44: language controls by label, as in the desktop test
        return el.closest('header ul') ? el.textContent.trim() : el.getAttribute('href') ?? el.textContent.trim();
      }));
    }
    expect(order).toEqual(['/', ...HEADER_LINKS, 'РУС', 'ҚАЗ', 'ENG']);
  });

  // PW-10 on the routes outside the P0 Smoke sample (P0 routes are covered in smoke.spec.js).
  for (const route of ROUTES.filter((r) => !P0_ROUTES.includes(r))) {
    test(`PW-10 no uncaught JS errors ${route}`, async ({ page, baseURL }) => {
      const errors = watchErrors(page, baseURL);
      await page.goto(route, { waitUntil: 'networkidle' });
      if (errors.consoleErrors.length) note('console.error (diagnostic)', errors.consoleErrors.join(' | '));
      expect(errors.pageErrors).toEqual([]);
    });

    test(`PW-10 first-party resources load ${route}`, async ({ page, baseURL }) => {
      const errors = watchErrors(page, baseURL);
      await page.goto(route, { waitUntil: 'networkidle' });
      if (errors.thirdPartyFailures.length) note('third-party failures (diagnostic)', errors.thirdPartyFailures.join(' | '));
      expect(errors.firstPartyFailures, 'first-party resource HTTP >= 400 or network failure').toEqual([]);
    });
  }

  test('PW-09 homepage has no interactive element nested in a link', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('a button, a a, button a'), 'nested interactive controls (double Tab stop)').toHaveCount(0);
  });
});
