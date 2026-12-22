# Implementation Plan: Главная — один полноэкранный Hero

**Branch**: `ISSUE-88` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: спецификация `specs/ISSUE-88-home-hero/spec.md`, Issue #88, SSOT Notion «Главная / — RU Master» (22.12.2026)

## Summary

Компонент `src/pages/mainPage/mainPage.jsx` переписывается на один собственный Hero (по образцу первого блока `/about`,
#86) с CSS Module `mainPage.module.css`. Кадр выбирается `<picture>`: HOME-02 на телефонах, HOME-01 на остальных
экранах; кадр всегда показан целиком, свободная часть Hero продолжает небо кадра фоном, текст и кнопки — HTML поверх
свободной области. Namespace `mainPage` на трёх языках заменяется новой редакцией и SEO description. Удалённые блоки и
их строки уходят со страницы; маршруты, prerender, шапка, подвал и общие стили не меняются.

## Technical Context

**Language/Version**: JavaScript (ESM, JSX), Node.js 26

**Primary Dependencies**: React 19, React Router 7, i18next, Vite 6; новых зависимостей нет

**Storage**: N/A

**Testing**: Playwright (проекты desktop-1440 и mobile-390, матрица размеров в одном проекте), axe, ESLint,
`check:routes`, `check:speckit`

**Target Platform**: статический сайт на Vercel, современные браузеры

**Project Type**: web, статический сайт с prerender

**Performance Goals**: изображение первого экрана ≤ 350 КБ на телефоне и ≤ 500 КБ на широком экране (SC-005),
`fetchpriority="high"`, без сдвига макета

**Constraints**: без апскейла и кадрирования; тексты дословно по SSOT; другие страницы, шапка, подвал не меняются

**Scale/Scope**: 1 страница × 3 языка, 2 кадра → 6 производных WebP

## Constitution Check

*GATE: пройден до Phase 0 и повторно после Phase 1.*

| Принцип | До Phase 0 | После Phase 1 | Основание |
|---|---|---|---|
| I. Статический сайт | PASS | PASS | Стек, зависимости, `src/routing.js`, `vercel.json` не меняются |
| II. Утверждённый контент | PASS | PASS | RU, KK, EN, CTA и SEO description утверждены PO 22.12.2026; тест сверяет страницу с копией SSOT |
| III. Три языка | PASS | PASS | Строки только в `src/locales/{ru,kz,en}/mainPage.json` |
| IV. Доступность, адаптивность, SEO, Human Civic | PASS | PASS | axe, один H1, матрица 320–2560 px, утверждённые HOME-01/02, токены `--og-*` |
| V. Проверяемый результат | PASS | PASS | Полный локальный Playwright; ожидания главной меняются вместе с SSOT |
| VI. Безопасность публикации | PASS | PASS | `check-publish` перед push; Taste Skill не запускается (нет разрешения в Issue) |
| VII. Минимальное обратимое изменение | PASS | PASS | Меняются только главная, её локали и тесты; `src/ui/*` и прежние изображения не трогаются |

Нарушений нет.

## Project Structure

### Documentation (this feature)

```text
specs/ISSUE-88-home-hero/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
public/illustrations/home-hero-desktop-{960,1280,1672}w.webp   # новые производные HOME-01
public/illustrations/home-hero-mobile-{480,720,941}w.webp      # новые производные HOME-02
src/pages/mainPage/mainPage.jsx                                # переписать: один Hero
src/pages/mainPage/mainPage.module.css                         # новый
src/locales/{ru,kz,en}/mainPage.json                           # заменить
tests/e2e/home.spec.js                                         # новый: текст, CTA, композиция, изображения
tests/e2e/fixtures/home/{ru,kz,en}.md                          # копия SSOT
tests/e2e/approved-copy.js                                     # SEO description главной
tests/e2e/human-civic.spec.js, redesign.spec.js, …             # убрать ожидания удалённых блоков главной
tests/e2e/d3-spike.spec.js-snapshots/*-home-*                  # обновить эталоны главной
```

**Structure Decision**: существующая структура: страница в `src/pages/mainPage/`, локальные стили — CSS Module рядом,
`useHeaderHeight` (#86) переиспользуется.

## Complexity Tracking

Нет.
