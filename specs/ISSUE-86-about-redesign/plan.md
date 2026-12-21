# Implementation Plan: Редизайн страницы «О проекте»

**Branch**: `ISSUE-86` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: спецификация `specs/ISSUE-86-about-redesign/spec.md`, Issue #86, SSOT Notion

## Summary

Компонент страницы `/about` переписывается на девять блоков с собственным CSS Module поверх общих стилей `src/ui/page.module.css`. Тексты и SEO заменяются в существующем namespace `aboutProjectPage` на трёх языках. 12 утверждённых PNG преобразуются в WebP. Маршруты, prerender, canonical и hreflang работают через существующий механизм без изменений.

## Technical Context

**Language/Version**: JavaScript (ESM, JSX), Node.js 26

**Primary Dependencies**: React 19, React Router 7, i18next, Vite 6; новых зависимостей нет

**Storage**: N/A, весь контент локальный

**Testing**: Playwright (Chromium 1440 и 390 px, матрица размеров), axe, ESLint, `check:routes`, `check:speckit`

**Target Platform**: статический сайт на Vercel, современные браузеры

**Project Type**: web, статический сайт с prerender

**Performance Goals**: изображение первого экрана ≤ 250 КБ на телефоне и ≤ 400 КБ на широком экране (SC-005); ниже первого экрана — lazy loading; без сдвигов макета из-за изображений

**Constraints**: без апскейла и кадрирования изображений; тексты дословно по SSOT; другие страницы не меняются

**Scale/Scope**: 1 страница × 3 языка, 12 изображений, 9 блоков

## Constitution Check

*GATE: пройден до Phase 0 и повторно после Phase 1.*

| Принцип | До Phase 0 | После Phase 1 | Основание |
|---|---|---|---|
| I. Статический сайт на утверждённом стеке | PASS | PASS | Стек, зависимости, `src/routing.js` и `vercel.json` не меняются |
| II. Утверждённый контент | PASS | PASS | Тексты и SEO извлекаются из SSOT скриптом; тест сверяет их с отдельной копией SSOT. НКО — только план |
| III. Три языка | PASS | PASS | Все строки в `src/locales/{ru,kz,en}/aboutProjectPage.json`, в JSX строк нет |
| IV. Доступность, адаптивность, SEO, Human Civic | PASS | PASS | axe, один H1, матрица 320–2560 px, утверждённые иллюстрации, действующие токены |
| V. Проверяемый результат | PASS | PASS | Полный локальный Playwright. Ожидания меняются только для `/about` вместе с SSOT |
| VI. Безопасность и защита публикации | PASS | PASS | `check-publish` перед push; Taste Skill не используется |
| VII. Минимальное обратимое изменение | PASS | PASS | Общие стили меняются только удалением кода, который использовала одна `/about` |

Нарушений нет.

## Project Structure

### Documentation (this feature)

```text
specs/ISSUE-86-about-redesign/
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
public/illustrations/about-*.webp                    # новые производные файлы
src/pages/aboutProjectPage/aboutProjectPage.jsx      # переписать
src/pages/aboutProjectPage/aboutProjectPage.module.css  # новый
src/useHeaderHeight.js                               # новый hook высоты шапки
src/locales/{ru,kz,en}/aboutProjectPage.json         # заменить
src/ui/{hero.jsx,illustration.jsx,page.module.css}   # удалить неиспользуемую панораму
tests/e2e/about.spec.js                              # новый
tests/e2e/fixtures/about/{ru,kz,en}.md               # новая копия SSOT
tests/e2e/approved-copy.js                           # H1 и SEO /about
tests/e2e/a2ls.spec.js                               # удалить: композиция заменена
tests/e2e/human-civic.spec.js                        # исключить /about
tests/e2e/d3-spike.spec.js-snapshots/*-about-*       # обновить 6 эталонов
```

**Structure Decision**: существующая структура сайта: страница в `src/pages/aboutProjectPage/`, локальные стили в CSS Module, общие — в `src/ui/`.

## Проектные решения

Обоснования — в [research.md](./research.md), состав контента и изображений — в [data-model.md](./data-model.md), композиция по ширинам — в [contracts/ui.md](./contracts/ui.md).

### Покрытие требований

| Требование | Реализация | Проверка |
|---|---|---|
| FR-001, FR-008, FR-015 | JSX и CSS Module страницы | `about.spec.js`, визуальный просмотр |
| FR-002 | Локали из SSOT | сверка с `fixtures/about` |
| FR-003, FR-004 | WebP из реестра | сверка SHA-256, файла и блока |
| FR-005, FR-006 | R1–R3 | геометрия текста и сцены на матрице экранов |
| FR-007 | R5 | порядок, цифры, отсутствие изображений, ориентация |
| FR-009 | Локали, существующий prerender | сырой HTML трёх адресов |
| FR-010 | `src/ui/link.jsx` | переход на трёх языках |
| FR-011 | CSS | матрица 320–2560 px |
| FR-012, FR-013 | Семантика, `loading`, `width`/`height` | axe, атрибуты |
| FR-014 | Нет изменений вне `/about` | полная регрессия, снимки остальных страниц |

## Complexity Tracking

Нарушений Constitution нет.
