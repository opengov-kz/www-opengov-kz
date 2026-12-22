# Tasks: Главная — один полноэкранный Hero

**Input**: `specs/ISSUE-88-home-hero/` — spec.md, plan.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: требуются (Constitution V, Brief §8): новый `tests/e2e/home.spec.js` и обновление регрессии.

## Phase 1: Setup

- [X] T001 Сверить SHA-256 оригиналов HOME-01/HOME-02 с data-model.md (Кадры.SHA-256) и получить 6 производных WebP по research.md R6 в public/illustrations/home-hero-{desktop-{960,1280,1672},mobile-{480,720,941}}w.webp; манифест SHA-256 оригиналов и производных — в .evidence/ISSUE-88/images-manifest.json

## Phase 2: Foundational

- [X] T002 Заменить namespace на ключи data-model.md (Namespace mainPage: seoTitle, seoDescription, hero.title, hero.text, hero.ctaJoin, hero.ctaOpenGov, hero.ctaImplementation) в src/locales/ru/mainPage.json, src/locales/kz/mainPage.json, src/locales/en/mainPage.json дословно по SSOT и spec.md Clarifications
- [X] T003 [P] Сохранить копию SSOT (H1, абзац, CTA, SEO по языкам) в tests/e2e/fixtures/home/ru.md, tests/e2e/fixtures/home/kz.md, tests/e2e/fixtures/home/en.md

## Phase 3: User Story 1 — первый экран (P1) 🎯 MVP

**Goal**: шапка + один Hero + подвал на трёх языках с утверждённым текстом.
**Independent Test**: `/`, `/kk`, `/en` — H1 и абзац равны fixtures, в `main` нет `section`/`h2`, Hero заполняет первый экран.

- [X] T004 [US1] Переписать src/pages/mainPage/mainPage.jsx: один Hero с `<picture>` (contracts/ui.md), H1, абзац, `useHeaderHeight`; удалить блоки principles/tools/participate/about
- [X] T005 [US1] Создать src/pages/mainPage/mainPage.module.css: раскладки R1 (широкий), R2 (планшет), R3 (телефон), высота R4
- [X] T006 [US1] Тесты текста, `head` и состава страницы на трёх языках в tests/e2e/home.spec.js

## Phase 4: User Story 2 — три CTA (P1)

**Goal**: три кнопки с утверждёнными подписями и переходами в языке страницы.
**Independent Test**: 9 переходов, порядок фокуса Tab.

- [X] T007 [US2] Добавить три `Link` (`.btn`, `.btn.secondary` ×2) по research.md R5 в src/pages/mainPage/mainPage.jsx и их раскладку в src/pages/mainPage/mainPage.module.css
- [X] T008 [US2] Тесты переходов, порядка фокуса и стилей (залитая/контурные) в tests/e2e/home.spec.js

## Phase 5: User Story 3 — адаптивность (P2)

**Goal**: текст не перекрывает сцену, кадр целиком, нет горизонтальной прокрутки.
**Independent Test**: матрица размеров quickstart.md × RU/KK/EN.

- [X] T009 [US3] Тест геометрии (contracts/ui.md «Геометрия»), выбора кадра, размера загруженного изображения (SC-005), контраста текста по пикселям фона под ним (FR-008, ≥ 4,5:1) и видимого фокуса с вложенными снимками в tests/e2e/home.spec.js
- [X] T010 [US3] Подстроить src/pages/mainPage/mainPage.module.css по результатам T009 и визуальной критики (Impeccable) снимков

## Phase 6: Polish & Cross-Cutting

- [X] T011 Обновить ожидания главной в регрессии: tests/e2e/approved-copy.js (SEO), tests/e2e/human-civic.spec.js, tests/e2e/redesign.spec.js и другие спецификации, проверяющие удалённые блоки; эталоны tests/e2e/d3-spike.spec.js-snapshots/*-home-*
- [X] T012 `npm run lint`, `npm run check:speckit`, `npm run build`, `npm run test:e2e` — всё зелёное
- [ ] T013 Evidence: снимки RU/KK/EN и адаптивные, отчёт Playwright, манифест изображений — в Drive Evidence/Issue-88 с read-back

## Dependencies

T001 → T004/T005; T002 → T004, T006; T003 → T006. US1 → US2 → US3 (один файл компонента). T011 после US1–US3; T012 после T011; T013 после T012.

## Parallel Example

T002 и T003 параллельно; T006 и T005 можно писать параллельно после T004.

## Implementation Strategy

MVP — US1 + US2 (страница без кнопок бессмысленна, поэтому они идут вместе), затем US3 и регрессия.
