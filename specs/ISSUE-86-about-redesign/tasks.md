# Tasks: Редизайн страницы «О проекте»

**Input**: `specs/ISSUE-86-about-redesign/` — plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: включены — их требуют AC-11 и Constitution V.

## Phase 1: Setup

- [X] T001 Подготовить WebP по таблице «Изображения» из data-model.md в `public/illustrations/about-*.webp`; исходные PNG не менять, SHA-256 до и после совпадают (FR-003, FR-004, SC-005)
- [X] T002 [P] Сохранить разделы RU/KK/EN из SSOT в `tests/e2e/fixtures/about/{ru,kz,en}.md` (R8)

## Phase 2: Foundational

- [X] T003 Заменить `src/locales/{ru,kz,en}/aboutProjectPage.json` по data-model.md: `aboutProjectPage.hero`, `aboutProjectPage.why`, `aboutProjectPage.mission`, `aboutProjectPage.goals`, `aboutProjectPage.areas`, `aboutProjectPage.process`, `aboutProjectPage.principles`, `aboutProjectPage.growth`, `aboutProjectPage.join`, `aboutProjectPage.seoTitle`, `aboutProjectPage.seoDescription` — число и порядок элементов каждого поля определены там же (FR-002, FR-009, FR-015)
- [X] T004 [P] Обновить H1, title и description `/about` в `tests/e2e/approved-copy.js` (FR-009)
- [X] T005 [P] Создать hook высоты шапки в `src/useHeaderHeight.js` (R1)

## Phase 3: User Story 1 — содержание (P1) 🎯 MVP

**Goal**: девять блоков с утверждённым текстом на трёх языках.

**Independent Test**: тест AC-01/02/03/05 в `tests/e2e/about.spec.js`.

- [X] T006 [US1] Написать тесты порядка блоков, текста, изображений и этапов в `tests/e2e/about.spec.js` (FR-001, FR-002, FR-003, FR-006, FR-007, FR-008)
- [X] T007 [US1] Реализовать девять блоков в `src/pages/aboutProjectPage/aboutProjectPage.jsx` по contracts/ui.md (FR-001, FR-003, FR-006, FR-007, FR-013)

## Phase 4: User Story 2 — любой экран (P1)

**Goal**: адаптивная композиция без обрезки и наложений.

**Independent Test**: матрица экранов в `tests/e2e/about.spec.js`.

- [X] T008 [US2] Добавить тесты первого экрана (сцена целиком, текст не пересекает сцену), раскладки блоков и переполнения на матрице 320–2560 px в `tests/e2e/about.spec.js` (FR-005, FR-007, FR-011)
- [X] T009 [US2] Реализовать первый экран по R1–R3 в `src/pages/aboutProjectPage/aboutProjectPage.module.css` (FR-005)
- [X] T010 [US2] Реализовать блоки 2–9 в `src/pages/aboutProjectPage/aboutProjectPage.module.css` по R5, R6 и contracts/ui.md (FR-007, FR-008, FR-011)

## Phase 5: User Story 3 — переход к участию (P2)

**Independent Test**: нажатие CTA на трёх языках.

- [X] T011 [US3] Добавить блок 9 с одной ссылкой `src/ui/link.jsx` в `src/pages/aboutProjectPage/aboutProjectPage.jsx` и тест перехода в `tests/e2e/about.spec.js` (FR-010)

## Phase 6: User Story 4 — поиск (P3)

**Independent Test**: сырой HTML трёх адресов.

- [X] T012 [US4] Добавить проверку title, description, canonical и hreflang в сыром HTML в `tests/e2e/about.spec.js` (FR-009)

## Phase 7: Polish & Cross-Cutting

- [X] T013 Удалить панораму и запись `hero-about` в `src/ui/hero.jsx`, `src/ui/illustration.jsx`, `src/ui/page.module.css`; удалить `tests/e2e/a2ls.spec.js`, исключить `/about` из `tests/e2e/human-civic.spec.js` (R7, FR-014)
- [X] T014 Добавить axe на трёх языках в `tests/e2e/about.spec.js`, если `tests/e2e/a11y-axe.spec.js` не покрывает `/about` (FR-012)
- [X] T015 Визуально проверить страницу на экранах из quickstart.md, исправить недостатки в `src/pages/aboutProjectPage/` (FR-005, FR-008, FR-011)
- [X] T016 Обновить только 6 снимков `/about` в `tests/e2e/d3-spike.spec.js-snapshots/` после просмотра (FR-014)
- [X] T017 Выполнить проверки quickstart.md, пункты 1–3, и code review диффа (FR-014)

## Dependencies & Execution Order

- T001–T005 → T006 → T007 → T008–T010 → T011, T012 → T013–T017.
- [P]: T002, T004 и T005 независимы от остальных задач своей фазы.
- US3 и US4 независимы друг от друга и используют компонент из T007.

## Parallel Example

`T004` и `T005` меняют разные файлы и выполняются одновременно.

## Implementation Strategy

MVP — US1 и US2: полная страница на трёх языках. Затем US3, US4 и регрессия. Публикация — одним PR; merge после приёмки PO.
