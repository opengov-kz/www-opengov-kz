# Data Model: Редизайн страницы «О проекте»

## Namespace `aboutProjectPage` (ru, kz, en — одинаковая структура)

| Ключ | Тип | Правило |
|---|---|---|
| `seoTitle`, `seoDescription` | строка | SSOT, «SEO /about» |
| `hero`, `why` | `title`, `paragraphs[]` | 2 и 4 абзаца |
| `mission` | `title`, `items[2]` | `title`, `text` |
| `goals` | `title`, `items[3]` | `title`, `text` |
| `areas` | `title`, `items[6]` | `title`, `paragraphs[1..2]` |
| `process` | `title`, `lead`, `items[6]` | порядок = порядок этапов |
| `principles` | `title`, `items[7]` | `title`, `text` |
| `growth` | `title`, `lead`, `items[4]` | `title`, `text` |
| `join` | `title`, `text`, `cta` | CTA → `/community` |

Редакционное условие блока 6 в SSOT («не выводить на сайт») в локали не попадает.

## Изображения

Пропорции исходника сохраняются; ширины — без увеличения. SHA-256 исходников — в манифесте evidence.

| ID | Блок | Исходник | Файл `public/illustrations/` |
|---|---|---|---|
| AB-01 Desktop | hero | v2, 1774 × 887 | `about-hero-desktop-{1200,1774}w.webp` |
| AB-01 Mobile | hero | v2, 962 × 1634 | `about-hero-mobile-{640,962}w.webp` |
| AB-02 | why | v2, 1536 × 1024 | `about-why-{640,1120,1536}w.webp` |
| AB-03 | goals 1 | v2 | `about-transparency-{480,768,1120}w.webp` |
| AB-04 | goals 2 | v2 | `about-accountability-{480,768,1120}w.webp` |
| AB-05 | goals 3 | v2 | `about-participation-{480,768,1120}w.webp` |
| AB-06 | areas 1 | v2 | `about-research-{640,1120}w.webp` |
| AB-07 | areas 2 | v2 | `about-legislation-{640,1120}w.webp` |
| AB-08 | areas 3 | v2 | `about-open-data-{640,1120}w.webp` |
| AB-09 | areas 4 | v2 | `about-expert-community-{640,1120}w.webp` |
| AB-10 | areas 5 | v1 | `about-education-{640,1120}w.webp` |
| AB-11 | areas 6 | v1 | `about-institutional-{640,1120}w.webp` |
