# UI Contract: главная `/`, `/kk`, `/en`

- `<main>` содержит ровно один блок Hero; других `section` и `h2` нет.
- Hero: `h1` (`hero.title`), один `p` (`hero.text`), три ссылки в порядке DOM и фокуса:
  1. `a.btn` (залитая) → `/community` языка страницы;
  2. `a.btn.secondary` → `/open-government`;
  3. `a.btn.secondary` → `/implementation`.
- `<picture>`: `source media="(min-width: 600px)"` с `home-hero-desktop-*w.webp`; `img` с `home-hero-mobile-*w.webp`,
  `alt=""`, `fetchpriority="high"`, заданы `width`/`height`.
- `head`: title `seoTitle`, description `seoDescription`; canonical/hreflang — без изменений (`headTags()`).
- Геометрия: `header.bottom + hero.height ≥ innerHeight − 1`; прямоугольники `h1`, `p`, кнопок не пересекают
  прямоугольник сцены (HOME-01 — правее x 594, HOME-02 — ниже y 950 в координатах отрисованного кадра); кадр не выходит за
  Hero; `scrollWidth ≤ innerWidth`.
