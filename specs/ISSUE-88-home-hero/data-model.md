# Data Model: Главная — один полноэкранный Hero

## Namespace `mainPage` (`src/locales/{ru,kz,en}/mainPage.json`)

| Ключ | Содержание | Источник |
|---|---|---|
| `seoTitle` | без изменений | действующая редакция |
| `seoDescription` | новый, по абзацу | spec.md, Clarifications |
| `hero.title` | H1 | Notion, 22.12.2026 |
| `hero.text` | абзац | Notion, 22.12.2026 |
| `hero.ctaJoin` | «Присоединиться к инициативе» → `/community` | Notion, CTA Approved |
| `hero.ctaOpenGov` | «Что такое открытое правительство» → `/open-government` | Notion, CTA Approved |
| `hero.ctaImplementation` | «Реализация в Казахстане» → `/implementation` | Notion, CTA Approved |

Удаляются: `hero.questions`, `hero.intro`, `hero.ctaPrimary`, `hero.ctaSecondary`, `principles`, `tools`,
`participate`, `about`. `src/routing.js` берёт H1 по ключу `hero.title` — ключ сохраняется.

## Кадры

| ID | Оригинал (вне репозитория) | Размер | SHA-256 | Производные |
|---|---|---|---|---|
| HOME-01 | `content/home/images/home-hero-desktop.png` | 1672 × 941 | `cb177fe95fe8732508aafde9696cbfddfb57b8d25d5606940e5b7af1fddac65e` | `home-hero-desktop-{960,1280,1672}w.webp` |
| HOME-02 | `content/home/images/home-hero-mobile.png` | 941 × 1672 | `b5d53966bfc7ca96f01f1478ca95c56c40709be102c51154dd7b02ec218fc69a` | `home-hero-mobile-{480,720,941}w.webp` |

Сцена в пикселях кадра (не перекрывается текстом): HOME-01 — x ≥ 594; HOME-02 — y ≥ 950.
