# Quickstart: проверка главной (Issue #88)

Из `.worktrees/ISSUE-88`:

```bash
npm ci
npm run lint && npm run check:speckit
npm run build                      # check:routes + prerender 27 URL
npx playwright test tests/e2e/home.spec.js   # текст SSOT, CTA, композиция на матрице размеров, изображения
npm run test:e2e                   # полная регрессия
```

Ожидаемо: всё зелёное; `home.spec.js` прикладывает снимки RU/KK/EN на 1440 × 900, 1024 × 768, 390 × 844, 1920 × 400,
320 × 568 и границах breakpoint (599/600, 1099/1100, 720 × 360).

Ручная проверка (`npm run preview`, http://localhost:4173/, `/kk`, `/en`): Tab — фокус на трёх кнопках по порядку;
переходы ведут на `/community`, `/open-government`, `/implementation` того же языка; в DevTools Network на телефоне
грузится только `home-hero-mobile-*`, на широком — только `home-hero-desktop-*`.
