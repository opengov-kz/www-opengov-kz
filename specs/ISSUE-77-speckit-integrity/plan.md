# Implementation Plan: Проверка целостности установки GitHub Spec Kit

**Branch**: `ISSUE-77` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Input**: спецификация `specs/ISSUE-77-speckit-integrity/spec.md`, Issue #77

## Summary

Команда `npm run check:speckit` запускает один скрипт `scripts/check-speckit.mjs`. Он только читает файлы и за один запуск выполняет четыре проверки: содержимое управляемых файлов по SHA-256 из манифестов, отключение runtime events, отсутствие `.claude/settings.json`, единую версию Spec Kit. Скрипт собирает все расхождения и завершается кодом 0, 1 или 2. Контрольные нарушения проверяет `node:test` на временной копии установки.

## Technical Context

**Language/Version**: JavaScript (ESM, `.mjs`), Node.js 26 (локально v26.13.1)

**Primary Dependencies**: нет новых. Скрипт использует только `node:fs`, `node:path`, `node:crypto`; тесты — также `node:test`, `node:assert`, `node:os`, `node:child_process`, `node:url`

**Storage**: N/A. Скрипт только читает файлы рабочей копии

**Testing**: встроенный `node:test`, запуск `node --test scripts/check-speckit.test.mjs`

**Target Platform**: локальная рабочая копия, Windows 11; код не зависит от ОС

**Project Type**: служебный CLI-скрипт в существующем репозитории сайта

**Performance Goals**: полный результат менее чем за 5 секунд (SC-001)

**Constraints**: без сети, без записи файлов, без запуска внешних процессов; любая невыполненная проверка — ненулевой код (fail-closed)

**Scale/Scope**: сейчас 2 манифеста, 22 управляемых файла (9 + 13), 2 служебных файла

## Constitution Check

*GATE: пройден до Phase 0 и повторно после Phase 1.*

| Принцип | До Phase 0 | После Phase 1 | Основание |
|---|---|---|---|
| I. Статический сайт на утверждённом стеке | PASS | PASS | Зависимости, стек, `src/routing.js` и `vercel.json` не меняются; в `package.json` добавляется только npm-скрипт |
| II. Утверждённый контент | N/A | N/A | Тексты сайта не затрагиваются |
| III. Три языка | N/A | N/A | Пользовательских строк сайта нет |
| IV. Доступность, адаптивность, SEO | N/A | N/A | Интерфейс и страницы не меняются |
| V. Проверяемый результат | PASS | PASS | `node:test`, `npm run lint`, `npm run check:routes`, `npm run build`. Playwright — N/A: код сайта, маршруты и сборка не меняются |
| VI. Безопасность и защита публикации | PASS | PASS | Guard, hooks и permissions не меняются; перед push — `node scripts/check-publish.mjs` |
| VII. Минимальное обратимое изменение | PASS | PASS | Два новых файла и по одной строке в `package.json` и `CLAUDE.md`; откат — обычный revert |

Нарушений нет.

## Проектные решения

Обоснования и альтернативы — в [research.md](./research.md), правила данных — в [data-model.md](./data-model.md), вывод и коды выхода — в [contracts/cli.md](./contracts/cli.md).

1. Корень — `process.cwd()`. Параметров нет, неизвестные аргументы дают код 2 (R1).
2. Проверки независимы: ошибка в одном файле не останавливает остальные. Результаты делятся на `finding` и `cannot check` (R2).
3. Код 2 важнее кода 1; в обоих случаях печатаются все результаты (R2).
4. Сравниваются точные байты, без нормализации окончаний строк (R3).
5. Путь из манифеста проверяется до чтения. Абсолютные пути, `..`, `\`, диски и символические ссылки — расхождение, файл не читается (R4).
6. Runtime events отключены, только если это явно записано в `parsed_options.events` (R5).
7. Кроме манифестов установленных интеграций, обязателен общий `speckit.manifest.json` (R6).

### Покрытие требований

| Требования | Где реализуется | Чем проверяется |
|---|---|---|
| FR-001 | npm-скрипт `check:speckit` | запуск из quickstart |
| FR-002, FR-003 | проверка файлов | тесты: изменённый файл, CRLF, удалённый файл |
| FR-004 | проверка манифестов и events | тесты: events включены, запись отсутствует, нет манифеста |
| FR-005 | проверка settings | тесты: `settings.json` создан; `settings.local.json` допустим |
| FR-006 | проверка версии | тесты: версия отличается, версия не указана |
| FR-007, FR-008 | сбор результатов, код выхода | тест с несколькими нарушениями и повреждённым файлом |
| FR-009, SC-004 | только операции чтения | снимок копии до и после запусков |
| FR-010 | нет сетевых модулей | review импортов |
| SC-005 | путь и причина в каждой строке `FAIL` | тесты US1–US3 и полного перечня |
| FR-011 | проверка структуры и путей | тесты: повреждённый JSON, пустой манифест, путь за пределы репозитория |
| SC-001 | — | замер в quickstart |
| SC-002, SC-003 | — | контрольные нарушения и чистая копия |

## Project Structure

### Documentation (this feature)

```text
specs/ISSUE-77-speckit-integrity/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── cli.md
├── checklists/
│   └── requirements.md
└── tasks.md             # создаёт /speckit-tasks
```

### Source Code (repository root)

```text
scripts/
├── check-speckit.mjs        # новый: проверка
├── check-speckit.test.mjs   # новый: тесты node:test
├── check-publish.mjs        # образец стиля, не меняется
└── check-routes.js          # не меняется
package.json                 # + "check:speckit": "node scripts/check-speckit.mjs"
CLAUDE.md                    # + одна строка в разделе Commands
```

**Structure Decision**: скрипт и тест лежат в `scripts/`, рядом с существующими проверками. Playwright ищет тесты только в `tests/e2e` (`playwright.config.js`) и новый файл не подхватит. Отдельный npm-скрипт для тестов не добавляется.

## Complexity Tracking

Нарушений Constitution нет, обоснования не требуются.
