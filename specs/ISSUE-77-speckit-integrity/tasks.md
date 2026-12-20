# Tasks: Проверка целостности установки GitHub Spec Kit

**Input**: документы из `specs/ISSUE-77-speckit-integrity/`, Issue #77

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/cli.md](./contracts/cli.md), [quickstart.md](./quickstart.md)

**Tests**: обязательны, `node:test`. В каждой истории тесты пишутся до реализации и сначала должны падать.

**Organization**: задачи сгруппированы по пользовательским историям. Пути указаны от корня `.worktrees/ISSUE-77`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: можно выполнять параллельно (другой файл, нет зависимости от незавершённых задач)
- **[Story]**: пользовательская история из spec.md (US1, US2, US3)
- Запись `data-model.md`, `Сущность.поле` указывает на каноническое правило поля; в задачах правила не повторяются

---

## Phase 1: Setup

**Purpose**: убедиться, что исходное состояние пригодно для работы. Новых зависимостей и каталогов нет.

- [X] T001 Проверить исходное состояние: `node --version` показывает Node.js 26, файла `.claude/settings.json` нет, `git status --short` не показывает изменений в `.specify/` и `.claude/skills/speckit-*`. При расхождении остановиться и сообщить; файлы Spec Kit не исправлять

---

## Phase 2: Foundational

**Purpose**: общий каркас теста и скрипта, от которого зависят все истории

**⚠️ CRITICAL**: работа над историями начинается после этой фазы

- [X] T002 [P] Создать `scripts/check-speckit.test.mjs` с помощниками (research.md, R9): копирование `.specify/` и `.claude/skills/speckit-*` в новый каталог `os.tmpdir()` с удалением после теста; запуск `scripts/check-speckit.mjs` через `process.execPath` отдельным процессом с `cwd` копии и возвратом кода, stdout и stderr; чтение и запись JSON в копии; снимок состава и SHA-256 всех файлов копии. Пути, число файлов и версию брать из манифестов копии, а не константами. Добавить первый тест: неизвестный аргумент даёт код 2 и `CANNOT CHECK`
- [X] T003 [P] Создать каркас `scripts/check-speckit.mjs` в стиле `scripts/check-publish.mjs`: шапка с назначением и кодами выхода, корень `process.cwd()`, код 2 при любом аргументе и при внутренней ошибке (research.md, R1 и R2). Реализовать сбор результатов по `data-model.md`, `Результат проверки.вид`, `Результат проверки.файл`, `Результат проверки.источник` и `Результат проверки.причина`, печать и итоговую строку по contracts/cli.md, код выхода по data-model.md. Использовать только `node:fs`, `node:path`, `node:crypto`; функций записи не импортировать
- [X] T004 Добавить в `scripts/check-speckit.mjs` однократную загрузку служебных файлов и всех `.specify/integrations/*.manifest.json`. Правила — `data-model.md`, `.specify/init-options.json.весь файл`, `.specify/integration.json.весь файл` и `Манифест.весь файл`. Ошибка одного файла не прерывает загрузку остальных. Каждая проверка, которой нужен незагруженный файл, печатает для него свою строку `CANNOT CHECK` и не печатает `OK`; для версии действует уточнение из T014. Отсутствие каталога `.specify/integrations/` равнозначно отсутствию манифестов (зависит от T003)

**Checkpoint**: тест неизвестного аргумента проходит

---

## Phase 3: User Story 1 - Обнаружить изменённые файлы Spec Kit (Priority: P1) 🎯 MVP

**Goal**: одна команда сверяет управляемые файлы с манифестами и называет каждый изменённый или отсутствующий файл

**Independent Test**: на чистой копии — код 0 и число файлов из манифестов; на копии с одним изменённым и одним удалённым файлом — код 1 и обе строки с путём, причиной и манифестом

### Tests for User Story 1 ⚠️

> Написать до T008–T010 и убедиться, что новые тесты падают. T005–T007 меняют один файл и выполняются последовательно.

- [X] T005 [US1] Добавить в `scripts/check-speckit.test.mjs` тесты содержимого: чистая копия (код 0, `files: OK`, верное число файлов и манифестов); изменённый файл (код 1, `modified`); замена только LF на CRLF (код 1, `modified`); удалённый файл (код 1, `missing`). Для расхождений проверять в stderr путь файла и путь манифеста
- [X] T006 [US1] Добавить в `scripts/check-speckit.test.mjs` тесты манифестов и путей. Код 1: пустой `files`; нет `claude.manifest.json`; нет `speckit.manifest.json`; нет ни одного манифеста; некорректный SHA-256; пути `../`, абсолютный, с `\` и с `:`; каталог на месте файла; каталог управляемого файла заменён на junction (`fs.symlinkSync(…, 'junction')`) с тем же содержимым. Для пути за пределы копии положить туда файл с совпадающим хэшем и убедиться, что проверка всё равно не пройдена. Код 2: повреждённый JSON манифеста, `files` не объект, повреждённый или отсутствующий `.specify/integration.json`, `installed_integrations` не массив
- [X] T007 [US1] Добавить в `scripts/check-speckit.test.mjs` тест полного перечня (изменённый и удалённый файлы из `speckit.manifest.json` и повреждённый `claude.manifest.json` в одной копии: код 2, в выводе все три) и тест неизменности: снимок копии до и после успешного и неуспешного запусков совпадает (FR-007, FR-009, SC-004)

### Implementation for User Story 1

- [X] T008 [US1] Реализовать в `scripts/check-speckit.mjs` проверку состава манифестов: обязательны `speckit` и каждая интеграция из списка `data-model.md`, `.specify/integration.json.installed_integrations` (research.md, R6); отсутствующий обязательный манифест — `FAIL`. Список записей проверять по `data-model.md`, `Манифест.files` (зависит от T004)
- [X] T009 [US1] Реализовать в `scripts/check-speckit.mjs` проверку записей до чтения файла: ключ и значение — по `data-model.md`, `Манифест.ключ files` и `Манифест.значение files`; каждый компонент пути — через `lstat` (research.md, R4) (зависит от T008)
- [X] T010 [US1] Реализовать в `scripts/check-speckit.mjs` сравнение SHA-256 точных байтов и все состояния из таблицы `data-model.md`, `Управляемый файл.Состояние на диске`; при успехе печатать `files: OK` с числом файлов и манифестов (зависит от T009)
- [X] T011 [P] [US1] Добавить в `package.json` скрипт `"check:speckit": "node scripts/check-speckit.mjs"` после `check:routes`; зависимости и `package-lock.json` не менять

**Checkpoint**: `node --test scripts/check-speckit.test.mjs` проходит, `npm run check:speckit` в рабочей копии завершается кодом 0. MVP готов

---

## Phase 4: User Story 2 - Убедиться, что Spec Kit не влияет на сессии Taste guard (Priority: P2)

**Goal**: та же команда подтверждает, что runtime events отключены и `.claude/settings.json` нет

**Independent Test**: на отдельных копиях включить events и создать `.claude/settings.json`; в обоих случаях код 1 и строка соответствующей проверки

### Tests for User Story 2 ⚠️

- [X] T012 [US2] Добавить в `scripts/check-speckit.test.mjs` тесты. Events: `"true"`, запись `events` удалена, нет настроек интеграции и пустой `installed_integrations` — код 1 и `events: FAIL`; `false` (boolean), `"OFF"`, `"no"`, `"0"` — код 0; повреждённый `.specify/integration.json` — код 2 и `events: CANNOT CHECK`. Settings: создан `.claude/settings.json` — код 1 и `settings: FAIL`; создан только `.claude/settings.local.json` — код 0. На чистой копии есть `events: OK` и `settings: OK`. Убедиться, что новые тесты падают

### Implementation for User Story 2

- [X] T013 [US2] Реализовать в `scripts/check-speckit.mjs` проверку `events` для каждой установленной интеграции по `data-model.md`, `.specify/integration.json.integration_settings.<ключ>.parsed_options.events` (research.md, R5), с расхождением `events` при пустом `data-model.md`, `.specify/integration.json.installed_integrations`, и проверку `settings` через `lstat` по разделу `.claude/settings.json` в data-model.md: содержимое не читать, в сообщении указать влияние на сессии Taste guard (зависит от T004, T012)

**Checkpoint**: тесты US1 и US2 проходят

---

## Phase 5: User Story 3 - Подтвердить единую версию Spec Kit (Priority: P3)

**Goal**: та же команда подтверждает, что версия указана и одинакова во всех служебных файлах и манифестах

**Independent Test**: на копии изменить версию в одном файле; команда показывает значения всех файлов и завершается кодом 1

### Tests for User Story 3 ⚠️

- [X] T014 [US3] Добавить в `scripts/check-speckit.test.mjs` тесты. Чистая копия: `version: OK` с версией и числом файлов. Версия отличается — отдельно в `init-options.json`, `integration.json` и одном манифесте; версия удалена, пустая или не строка: код 1, `version: FAIL` и значение для каждого файла. Повреждённый или отсутствующий `init-options.json`, остальные версии одинаковы: код 2 и `version: CANNOT CHECK`. Один файл не читается, а версии остальных отличаются: код 2, строка `version: FAIL`, где нечитаемый файл показан как `unreadable`, и строка `version: CANNOT CHECK` с именем этого файла (правило T004 без исключений). Если обязательного манифеста нет, `version` сравнивает только найденные файлы; отсутствие обнаруживает проверка `files`. Убедиться, что новые тесты падают

### Implementation for User Story 3

- [X] T015 [US3] Реализовать в `scripts/check-speckit.mjs` проверку `version` (research.md, R7) по `data-model.md`, `.specify/init-options.json.speckit_version`, `.specify/integration.json.version` и `Манифест.version`, с поведением для нечитаемых файлов из T014. Ожидаемую версию в скрипт не записывать (зависит от T004, T014)

**Checkpoint**: все три истории работают, чистая копия даёт четыре `OK` и итоговую строку `check-speckit: OK`

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T016 Расширить в `scripts/check-speckit.test.mjs` тест полного перечня из T007: изменённый и удалённый файлы, включённые events, `.claude/settings.json`, другая версия и повреждённый манифест в одной копии; код 2, в выводе все нарушения, числа в итоговой строке верны
- [X] T017 [P] Добавить в раздел `Commands` файла `CLAUDE.md` одну строку про `npm run check:speckit`: проверка файлов Spec Kit по манифестам, events и версии, только чтение
- [X] T018 Проверить `scripts/check-speckit.mjs` по contracts/cli.md и FR-009, FR-010: нет функций записи, сетевых модулей, `node:child_process` и новых зависимостей; формат вывода и коды выхода совпадают с контрактом
- [X] T019 Выполнить шаги 1–3 из `specs/ISSUE-77-speckit-integrity/quickstart.md`: код 0, время менее 5 секунд, все тесты проходят, `git status --short` до и после запусков одинаков
- [X] T020 Выполнить проверки проекта из шага 4 `specs/ISSUE-77-speckit-integrity/quickstart.md`: `npm run lint`, `npm run check:routes`, `npm run build`; Playwright — N/A с причиной из plan.md. Указать, что ESLint не применяет правила проекта к `.mjs` (research.md, R9)
- [X] T021 Проверить diff фичи относительно `5220c77` (последний коммит до неё; полный diff PR сверяется со scope Issue #77 отдельно) на соответствие scope из plan.md (`scripts/check-speckit.mjs`, `scripts/check-speckit.test.mjs`, `package.json`, `CLAUDE.md`, `specs/ISSUE-77-speckit-integrity/`), создать commit с маркером `#ISSUE-77` и выполнить `node scripts/check-publish.mjs`; push допустим только при коде 0

---

## Dependencies & Execution Order

### Phase Dependencies

```text
T001 → Foundational (T002 ∥ T003 → T004)
         ├─→ US1 (T005 → T006 → T007 → T008 → T009 → T010; T011 независимо)
         ├─→ US2 (T012 → T013)
         └─→ US3 (T014 → T015)
US1 + US2 + US3 → Polish (T016 → T018 → T019 → T020 → T021; T017 до T021)
```

### User Story Dependencies

- **US1 (P1)**: зависит только от Phase 2.
- **US2 (P2)** и **US3 (P3)**: логически зависят только от Phase 2 и проверяются отдельно.
- Все истории меняют `scripts/check-speckit.mjs` и `scripts/check-speckit.test.mjs`, поэтому в одной worktree их выполняют последовательно: US1 → US2 → US3.

### Parallel Opportunities

- T002 и T003 — разные файлы; тест из T002 пройдёт после T003.
- T011 (`package.json`) — параллельно с любой задачей US1.
- T017 (`CLAUDE.md`) — параллельно с T016.
- Внутри US2 и US3 параллельных задач нет.

## Parallel Example

```text
Phase 2:  T002 scripts/check-speckit.test.mjs   ∥  T003 scripts/check-speckit.mjs
US1:      T005–T010 последовательно             ∥  T011 package.json
US2, US3: параллельных задач нет
Polish:   T016 scripts/check-speckit.test.mjs   ∥  T017 CLAUDE.md
```

---

## Implementation Strategy

### MVP

1. Phase 1 и Phase 2.
2. Phase 3 (US1): команда уже обнаруживает изменённые и удалённые файлы.
3. Остановиться и проверить US1 отдельно.

### Incremental Delivery

1. US2 добавляет проверки `events` и `settings`.
2. US3 добавляет проверку `version`.
3. После каждой истории запускать весь `scripts/check-speckit.test.mjs`: прежние тесты должны проходить.

MVP — промежуточная точка проверки. Issue #77 сдаётся после всех историй и Phase 6.

## Notes

- Нарушения вносить только во временные копии; файлы Spec Kit в рабочей копии не менять.
- Тесты не ослаблять ради прохождения (Constitution, V).
- Если тест чистой копии падает из-за повреждённой установки в рабочей копии, это реальное расхождение, а не ошибка теста (research.md, R9).
