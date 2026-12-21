# Quickstart: проверка редизайна `/about`

Рабочий каталог — `.worktrees/ISSUE-86`, зависимости установлены `npm ci`.

1. `npm run lint`, `npm run check:routes`, `npm run check:speckit`, `npm run build` — код 0.
2. `npx playwright test about.spec.js` — тексты, композиция, матрица экранов, SEO, CTA, axe.
3. `npm run test:e2e:smoke` и `npm run test:e2e` — регрессия; снимки других страниц не обновляются.
4. `npm run build && npm run preview` — просмотреть `/about`, `/kk/about`, `/en/about` на 1920 × 1080, 1440 × 900, 1024 × 768, 768 × 1024, 390 × 844, 320 × 568, 1920 × 400. Ожидание — [contracts/ui.md](./contracts/ui.md).
5. `node scripts/check-publish.mjs` — код 0 до push.
6. На Preview: `PW_BASE_URL=https://<preview> npx playwright test about.spec.js`.
