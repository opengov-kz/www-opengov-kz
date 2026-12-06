# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Язык общения

С пользователем (Product Owner) общаться только на русском языке: ответы, вопросы, отчёты и пояснения в чате. Код, идентификаторы, имена файлов и сообщения коммитов — по соглашениям, принятым в проекте.

## Project

OpenGov.kz is an independent non-profit civic initiative for open government in Kazakhstan; it is not an official government resource (PO decision of 03.12.2026, #68). This repository is its static website: React 19 + Vite 6, React Router 7, i18next, CSS Modules. No backend and no API; all content is local. Licence: MIT (`LICENSE`).

**Environments** (DEC-OGK-TEST-02, NR-04 §16):

- **Local** — development and the Playwright Test gate (`npm run preview` mirrors the Vercel routing).
- **Preview** — Vercel builds every pushed branch automatically (deployment target Preview, alias `www-opengov-kz-git-<branch>-….vercel.app`); it does not touch Staging or Production.
- **Staging** — https://www-opengov-kz.vercel.app/ (approved MVP demonstration URL, DEC-OGK-MVP-URL-01, 2026-11-05). Vercel deploys `main` automatically with the technical target `production`, but for the project this is Staging; merging to `main` updates it, so the Release Gate applies.
- **Production** — https://opengov.kz, a separate environment (also the canonical origin in `src/routing.js`). A release there is a separate PO decision (BRULE-TEST-04).

Deployment status alone (`READY`) does not constitute functional acceptance.

## Commands

```bash
npm ci                    # install exactly from package-lock.json
npm run dev               # Vite dev server, http://localhost:5173
npm run lint              # ESLint (flat config, eslint.config.js)
npm run check:routes      # vercel.json and src/App.jsx vs src/routing.js (also runs before build)
npm run build             # client build + SSR prerender of the 27 URLs to dist/
npm run preview           # serve the build with the Vercel routing and HTTP 404
npm run test:e2e:smoke    # Playwright smoke (@smoke)
npm run test:e2e          # full Playwright regression
node scripts/check-publish.mjs   # before every push: no Taste Skill copy, mount, demo, evidence or local settings in new commits
```

Playwright E2E tests live in `tests/e2e/`. Without `PW_BASE_URL` Playwright runs `npm run build` and `npm run preview` on port 4173 itself; with `PW_BASE_URL=https://<host>` it tests that deployment (optional `PW_STORAGE_STATE` for a protected Preview). There is no `npm test` script.

## Architecture

- **Routing (language URLs, #44 D-3)** — `src/routing.js` is the single source of routes and languages: `PAGES` holds the 9 routes (`/`, `/open-government`, `/implementation` («In Kazakhstan»), `/tools/open-data`, `/tools/open-budgets`, `/tools/legal-acts`, `/community`, `/about` (design v1.2, #26), `/projects`), `LANGS` the three languages. The catalog moved from `/tools` to `/implementation` in #54: `MOVED` makes `/tools`, `/kk/tools`, `/en/tools` and their former `.html` files 308 to the new language URL (also on SPA navigation), while the portal pages keep their `/tools/*` URLs. Every route exists as 3 language URLs — RU without prefix, Kazakh under `/kk`, English under `/en` (e.g. `/kk/tools/open-data`, `/en`) — 27 URLs in all. `src/App.jsx` builds its `<Route>`s from `PRERENDERED` (no literal route paths there) plus the client catch-all `*` → `NotFoundPage`. To add a route: add it to `PAGES` (namespace, SEO key prefix, H1 key) and its element to `PAGE_ELEMENTS` in `src/App.jsx`, then regenerate `vercel.json`. The legacy `/aboutMe`, `/news`, `/newsDetail`, `/projectDetail`, `/members`, `/membersDetail` were removed in #28 (Q-OGK-MVP-RB-04=A) and must return HTTP 404. Each page component renders its own `<Header />` and `<Footer />`; there is no shared layout route.
- **Build-time prerender (SSG)** — `npm run build` = client build → SSR bundle `vite build --ssr src/entry-server.jsx` (build time only, `dist-ssr/`, never deployed) → `scripts/prerender.js` writes one static HTML per language URL (`dist/index.html`, `dist/kk/tools/open-data.html`, …) with `<html lang>`, title, description, canonical/hreflang and the rendered page → `check-routes --dist`. On the client `src/main.jsx` hydrates the prerendered HTML (`hydrateRoot`). There is no runtime server and no SPA shell.
- **Vercel routing** — `vercel.json` is generated from `src/routing.js` (`vercelRouting()`), never edited by hand: `node scripts/check-routes.js --write`. No `cleanUrls`: rewrites map each language URL to its `.html` file; 308 redirects send `*.html` of known pages and `/index`, `/kk/index(.html)`, `/en/index(.html)` to the clean URL; `trailingSlash: false` (308 `/path/` → `/path`). Every other path — unknown or removed routes, `/404`, `/ru`, `/kz`, `/KK`, unknown `.html` — gets the static trilingual `public/404.html` with HTTP 404; `/404.html` itself is 200 noindex (Q-OGK-44-P0-02…06). `npm run check:routes` (run automatically before `npm run build`) fails if `vercel.json` or `src/App.jsx` diverge from `src/routing.js`. `npm run preview` follows the same rules (`vite.config.js`), so local Playwright sees real HTTP 404 too.
- **SEO head** — `src/routing.js` `headTags()` gives the self-canonical on `https://opengov.kz`, reciprocal `hreflang` ru/kk/en and `x-default` → RU URL for the 24 indexable URLs; the three `/projects` URLs get `noindex` without canonical and hreflang. Prerender and `src/usePageMeta.js` (SPA navigation) use the same function and replace, never duplicate, the tags.
- **`/projects`** is the Approved «Areas of work» page (#14): text and SEO in the `projectsPage` namespace, no project cards and no detail pages, not in the header or footer menu.
- **Page structure** — `src/pages/<page>/<page>.jsx`; the v1.2 pages share `src/ui/` (`hero.jsx`, `illustration.jsx`, `breadcrumbs.jsx`, `link.jsx`, `externalLink.jsx`, `page.module.css`) and `src/usePageMeta.js`, while other pages keep a sibling `<page>.module.css`. Header, footer, and `scrollTop/` live directly under `src/`.

### Localization

**UI strings** — i18next namespaces, one JSON per page per language in `src/locales/{ru,kz,en}/<namespace>.json`. Every namespace is imported and registered manually in `src/i18n.js`; adding a namespace means adding three imports and three entries there. Components use `useTranslation("<namespace>")`. Default and fallback language is `ru`; the i18next key for Kazakh is `kz`, while URLs, `<html lang>` and `hreflang` use `kk` (`/kk`).

**Language comes from the URL** (#44). Each page renders inside `LangScope` (`src/App.jsx`) with an i18next instance fixed to the language of its URL (`fixedI18n`, `src/i18n.js`), so prerender, hydration and SPA navigation show the right language from the first frame. The header language switcher is a set of links to the same page in each language (visible РУС/ҚАЗ/ENG, accessible names «РУС — Русский» / «ҚАЗ — Қазақша» / «ENG — English» that start with the visible label (WCAG 2.5.3; `LANGS.a11yName`), `lang`/`hreflang`, `aria-current="page"` on the current one) — there are no language buttons and no `i18n.changeLanguage` calls in components. Internal links use `src/ui/link.jsx`, which turns a RU route path into the URL of the current language. The language is not persisted (no cookies or Web Storage).

`src/data/projectsData.js` (texts as `{ ru, kz, en }` objects) and `src/pages/projectsPage/projectsCard1/` are kept but not rendered since #14 (K5=A); do not show them without a separate PO decision.

When adding user-facing text, put it in the matching locale namespace (all three languages) — don't hard-code Russian strings in JSX.

### Static assets

Images live in `public/` and must be referenced from the root (`/pp_Card1.png`), **not** `/public/...` — the latter only works on the dev server and 404s in production builds.

### Mocks

`src/mocks/` contains an MSW setup that is not wired into the app (nothing imports it) and uses the pre-v2 `rest` API, which doesn't exist in the installed msw v2.

## Использование Taste Skill

Основание: [Регламент NR-04 v2.3](https://app.notion.com/p/41d341823d5581a597cad2023822c254), §12, и [решение PO от 03.12.2026](https://app.notion.com/p/42b341823d5581559620dd667c9ca1b3). Раздел не меняет регламенты, полномочия, Quality Gates и правила исполнения задач.

**Навык.** Taste Skill — upstream [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT), идентификатор навыка `design-taste-frontend`.

- **Что используется.** Только оригинальная неизменённая копия Taste Skill 2.5.1, коммит `952435f63acece7d2fcb4b4d3c1786c1c43603e0`, лицензия MIT. Копия установлена `npx skills` в `~/.agents/skills/design-taste-frontend` и лежит вне репозитория (Issue #70, Q-70-10=C).
  - В репозитории только `.claude/skills/design-taste-frontend.UPSTREAM.md` (происхождение, лицензии ресурсов, модель guard), `design-taste-frontend.LICENSE` и `design-taste-frontend.SHA256SUMS` (эталон 1631 файла).
  - Копию не редактировать, не нормализовать и не обновлять: никаких `npx skills update`, `add` или `remove`. Личный навык в `~/.claude/skills` не создавать. Новая версия — только по решению PO.
- **Запуск — только через launcher** `.claude/taste-guard/launch.mjs` (guard, решения F-01…F-07, Issue #70).
  - Сессия запускается во **внешнем терминале**, не во встроенном терминале VS Code. Решение PO по CP-5.4D, вариант b: встроенный терминал подключает к сессии расширение IDE и режим auto.
  - Запуск — в worktree задачи `.worktrees/ISSUE-N`, из её корня или из любой подпапки, например `src/`:
  ```
  node "$(git rev-parse --show-toplevel)/.claude/taste-guard/launch.mjs" -- --setting-sources project --strict-mcp-config --permission-mode default
  ```
  - Аргументы после `--` передаются `claude`.
  - `--setting-sources project --strict-mcp-config` — проверенная конфигурация: пользовательские и локальные настройки, плагины и MCP в сессию не попадают.
  - `--permission-mode default`: каждое действие вне разрешённых подтверждается вручную, режим auto не применяется.
  - При первом запуске в worktree Claude Code может показать «Quick safety check» — вопрос о доверии к папке и репозиторию. Отвечает пользователь (PO); Claude Code сам этот диалог не подтверждает.
  - Stop hook ищет состояние сборки `.taste-skill/` в папке запуска и на два уровня ниже. Поэтому запускать из папки, где ведётся сборка задачи.
  - Проверено:
    - CP-5.3 — неинтерактивные сессии (`-p`) из корня и `src/`, Claude Code 2.1.336;
    - CP-5.4D — интерактивная сессия (TTY) из `src/`, Claude Code 2.1.337 (действующая версия по решению PO).
  - Если версия Claude Code другая — выполнить `--dry-run` и сообщить версию в Issue.
- **Наличие worktree не разрешает работу с навыком.** Сессия допустима, только если её явно разрешает Start Gate Issue N.
- **Предусловия.** Launcher проверяет их сам и при любом расхождении печатает `STOP` и ничего не подключает:
  - Запуск идёт из зарегистрированной worktree `.worktrees/ISSUE-<N>` этого репозитория на ветке `ISSUE-<N>` с тем же N. В `config.json` записан шаблон `.worktrees/ISSUE-<N>`, `ISSUE-<N>`, поэтому правка под каждую Issue не нужна.
  - Отказ (`STOP`), если:
    - это основной checkout, чужой репозиторий или чужой origin;
    - номер в имени ветки не совпадает с номером worktree, или HEAD отсоединён (detached);
    - папка не зарегистрирована как worktree или принадлежит другой;
    - путь идёт через junction или symlink;
    - задана переменная `GIT_DIR`, `GIT_WORK_TREE` или `GIT_COMMON_DIR`;
  - файлы guard закоммичены и равны `HEAD`;
  - копия навыка: коммит lock и 1631 файл совпадают с `SHA256SUMS`;
  - браузер — Playwright `chrome-headless-shell` 1248 с проверкой пути и SHA-256;
  - `.taste-mount/` игнорируется Git, «осиротевших» точек подключения нет.
- **Проверка без запуска.** `node "$(git rev-parse --show-toplevel)/.claude/taste-guard/launch.mjs" --dry-run`. Выполняет те же проверки, ничего не пишет и не подключает; exit 0 и `"wouldLaunch": true` означают, что запуск возможен.
- **Что делает launcher.**
  - Подключает навык ссылкой (junction) `.taste-mount/<nonce>/.claude/skills/design-taste-frontend` на проверенную копию.
  - Пишет `guard.settings.json`: `CHROME` и `CHROME_PATH` — только headless shell 1248, `NODE_OPTIONS` с `preload.cjs` (сеть скриптов и браузера — только loopback), hook PreToolUse.
  - Запускает `claude --add-dir … --settings …` и снимает подключение после выхода.
  - `CHROME`/`CHROME_PATH` существуют только внутри такой сессии; глобальные и пользовательские настройки не менять.
- **Завершение сессии.** Выйти из Claude Code штатно (`/exit` или Ctrl+C), launcher сам снимет подключение.
  - Если он напечатал `mount not fully removed` или процесс был прерван — `node "$(git rev-parse --show-toplevel)/.claude/taste-guard/launch.mjs" --cleanup`. Команда снимает только точки завершённых сессий, цель ссылки не трогает. После неё в `.taste-mount/` остаётся только `taste-guard.log`.
  - Точку подключения не удалять вручную (`rm -rf`, `Remove-Item -Recurse`): это ссылка на копию навыка.
  - Перед `git worktree remove` — `--cleanup` и проверка, что в `.taste-mount/` нет подключений (F-06).
- **Запрещено.**
  - Подключать навык вручную в `.claude/skills/` или запускать `claude` с путём активной точки подключения без settings guard. Это принятый остаточный риск S09, а не допустимый способ.
  - Обходить guard, Stop hook и проверки навыка; вручную править состояние `.taste-skill/` (`build.json`); сбрасывать раунды ради PASS.
  - Запускать `assets/backgrounds/check.mjs` (F-02, guard запрещает) и сетевые загрузчики `scripts/photos.mjs`, `scripts/icons.mjs`, `assets/components/fx-map/bake.mjs` (F-04). Внешние материалы — только вручную и по отдельному решению PO.
- **Guard — проектный предохранитель для фиксированного upstream, а не песочница.**
  - Он защищает от известных рисков этой версии: системного браузера вместо shell 1248, внешней сети скриптов и браузера, подмены копии, ручных путей.
  - Принятые исключения: S09; входящий WebRTC на wildcard UDP (G-3, FW-3); неопределённость штатной IPv6-пробы shell (Q-70-IPV6-01=C).
  - Nonce — не граница доступа. Изоляция всей машины не гарантируется.
- **Окружение (Q-70-DEV-ENV-01=A).** Локальная машина — обычная рабочая станция разработчика. Firewall, его журналы, сторонние процессы и хэш глобальных настроек Claude Code не проверяются.
  - Проверяется эффективная конфигурация защищённой сессии: только project-настройки, MCP 0, переменные браузера и preload — только из guard.
  - STOP, если возникает неопределённость, относящаяся к самой сессии: браузер не shell 1248, системный Chrome или Edge, признаки fallback или обхода guard, лишние собственные процессы или точки подключения.
- **Палитра.** Палитра OpenGov.kz задаётся только механизмом `brand` навыка, случайные палитры (`deal` палитр, `pick`) не применяются. Ключи `--page` и `--type` обязательны. Тип страницы OpenGov.kz — `service`, шрифтовая пара — `source-serif` (Source Serif 4 / Libre Franklin, выбрана в Issue #70). В сессии guard путь к навыку — `.taste-mount/<nonce>/.claude/skills/design-taste-frontend/` (его печатает загрузка навыка):
  ```
  node <путь к навыку>/scripts/start.mjs brand --page service --bg "#F4F6F8" --ink "#142C46" --accent "#2463CF" --muted "#3B5368" --type source-serif --radius soft
  ```
  Другие пары перечисляет `start.mjs types --page service`. Для KK пара должна покрывать казахские буквы (cyrillic-ext).
- **Line и Teal.** Line `#DCE4ED` и Teal `#0B8175` задаются в CSS страницы поверх блока `:root`, который печатает `brand`.
  - Line — переменная `--line` (тонкие линии светлых фонов).
  - Teal — только логотип, иллюстрации, графика и контрастно безопасные сочетания. Его нельзя использовать для текста и как второй интерактивный акцент.
  - Основной интерактивный акцент — синий `#2463CF`.
- **Проверки и Stop hook.**
  - Stop hook навыка (`scripts/gate.mjs --hook claude`) работает после вызова навыка и исполняет `gate.mjs` подключённой копии. Его исход обязателен: `PASS` или `OPEN` с перечнем открытых FAIL. `OPEN` означает, что раунды исчерпаны, и не является PASS.
  - Оригинальные проверки: `gate.mjs`, `consistency.mjs`, `copy-lint.mjs`, `shoot.mjs`, `perf.mjs`, `assets/layout/check.mjs`, `start.mjs brand` / `deal --types-only`.
  - Состояние и профили браузера пишутся в игнорируемые `.taste-skill/`.
  - Waivers — только с обоснованием в отчёте.
- **RU/KK/EN.** Проверять каждую языковую версию: `consistency.mjs` на 1440/1024/820/768/390, `assets/layout/check.mjs`, `shoot.mjs` (в том числе `--reduced`), `perf.mjs`. Утверждённые тексты не менять ради проверок.
- **Что не переносить.** Ассеты навыка (`assets/`: kit, фото, иконки, логотипы) не переносятся в репозиторий, `public/`, `src/` и сборку сайта. Ассеты навыка нельзя использовать на сайте без отдельного решения PO: это не разрешает ни локальное хранение копии, ни лицензии ресурсов.
- **Ограничения, установленные в Issue #70 (демо `.taste-lab`).** Они относятся только к демонстрационному стенду и не переносятся на реальные страницы:
  - **COPY-01.** Содержательная поддержка RU/KK в `copy-lint.mjs` не подтверждена (Not Verified). Его результат для RU/KK справочный; тексты проверять по SSOT.
  - **DESIGN-01.** Исключения гейта приняты только для конкретных объектов, языков и ширин демо.
  - **GATE-03.** Итог гейта CP-5.3 — `FAIL 4, round 1 of 3`; финальный `OPEN` не получен (Accepted limitation). Для новых задач гейт обязателен.
  - **LAZY-01.** FAIL lazy-loading демо принят из-за клиентского рендера стенда. На реальном пререндеренном сайте lazy и фактическую загрузку изображений проверять заново.
- **Порядок в UI-задаче.**
  1. Start Gate Issue явно разрешает сессию с навыком; dry-run launcher.
  2. Палитра `brand` и шрифты.
  3. Сборка страницы.
  4. `gate.mjs` по раундам навыка (`--quick` между раундами) и проверки RU/KK/EN выше. Гейт проверяет высоту секций только на 1440 и 390; планшеты (1024/820/768) — оригинальными `consistency.mjs`, `assets/layout/check.mjs` и Playwright, без собственного checker.
  5. Проверки проекта — обычным способом, вне сессии guard: `npm run lint`, `npm run check:routes`, `npm run build`, Playwright. Google Fonts допустимы только в обычном smoke (Q-70-SMOKE-01=S-A), не в сессии навыка.
  6. Отчёт: исход гейта (PASS/OPEN и открытые FAIL), исключения по SSOT с причиной, waivers. Отчёты скриптов и снимки — в Drive `Evidence/Issue-N/` с SHA-256 и read-back; решения о дизайне и исключениях — в Notion SSOT и Issue.
- **STOP в задаче с навыком:**
  - launcher напечатал `STOP` или `--cleanup` оставил подключение (`KEPT`);
  - копия, guard или браузер не совпадают с эталоном;
  - нужны внешняя сеть, внешние ассеты, изменение guard, глобальных настроек или зависимостей;
  - FAIL гейта требует отступить от утверждённого SSOT (см. «Приоритет»);
  - признаки запуска другого браузера или обхода guard;
  - `node scripts/check-publish.mjs` завершился с exit 1 или 2 — push не выполнять.

  Не обходить STOP: сообщить в Issue и запросить решение.
- **Пилот.** Первое практическое применение — редизайн `/community`, отдельной Issue после закрытия #70 (Q-70-20).

**Когда применять.** Регулярно, при доступности и применимости навыка:

- проектирование новых страниц;
- разработка визуальных компонентов и блоков;
- изменение компоновки страниц;
- улучшение визуальной иерархии и типографики;
- визуальный аудит.

**Перед UI-задачей** проверить, что навык доступен Claude Code в этой сессии (запущенной через launcher; есть в списке skills), и прочитать его действующие инструкции (`SKILL.md`). Навык недоступен — отметить это в отчёте и продолжить по AC; установка или обновление навыка — только по отдельному разрешению PO.

**Приоритет.** Рекомендации Taste Skill не заменяют утверждённые требования и AC, решения PO, дизайн-систему Human Civic v1.1, доступность, адаптивность, мультиязычность RU/KK/EN и требования производительности. Если FAIL гейта противоречит утверждённому SSOT (например, требует CTA, факт или иную формулировку H1, которых нет в утверждённом тексте), его не устранять новым текстом. Такой FAIL фиксируется в отчёте как исключение с причиной, существенные — на решение PO (решение 9, Issue #70). Навык не разрешает менять стек, зависимости, дизайн-систему, тексты или иллюстрации, подключать внешние шрифты, фотографии, CDN и ассеты навыка, а также запускать его скрипты и hooks без соответствующего решения PO.

**В отчёте** по такой задаче указать: источник и версию (commit SHA) навыка, применимость, использованные рекомендации и существенные отклонения от рекомендаций с причиной.

**Другие UI Skills.** `impeccable` и `shadcn-ui` применяются по NR-04 §12, как и прежде: при доступности и применимости, с проверкой до UI-задачи и отметкой в отчёте. `shadcn-ui` не разрешает автоматически добавлять зависимости, Tailwind, менять CSS Modules или маршрутизацию.

## Управление знаниями и Quality Gate (OpenGov.kz)

При создании или существенном изменении объектов знаний в Notion OpenGov.kz применять действующий [Регламент NR-04 v2.3](https://app.notion.com/p/41d341823d5581a597cad2023822c254) и [Knowledge Standards](https://app.notion.com/p/410341823d5581c4a51be5d9f7639029):

- **OGK-QG-01 v0.2** — критерии QG-01…07: SSOT, уникальность, прослеживаемость, статусы, актуальность, границы проектов и история изменений.
- **OGK-STD-08** — Atomic Knowledge Objects: один основной самостоятельный объект знаний на содержательную страницу, с предусмотренными стандартом исключениями.
- **До изменения:** определить объект и SSOT, выполнить Duplicate Check и необходимый Impact Review, проверить действующую редакцию и разрешение PO.
- **После изменения:** выполнить read-back, проверить применимые критерии Quality Gate и соответствие фактических изменений разрешённому scope.

Неприменимый критерий отмечать N/A; отсутствие достаточных свидетельств — Not Verified. Не вводить новые базы, свойства, статусы или нормативные правила автоматически.

Notion OpenGov.kz является источником продуктовых знаний и решений; GitHub Issues — техническим backlog и журналом выполнения; OG — независимым каноническим источником предметных знаний, доступным проекту только для чтения без отдельного разрешения.

Этот раздел содержит ссылки на действующие нормы, не создаёт их новых редакций и не заменяет решения Product Owner.

## Fast Track / Standard Track, Start Gate и Release Gate

Краткая сводка для исполнения. Нормативный SSOT — [Регламент NR-04 v2.3](https://app.notion.com/p/41d341823d5581a597cad2023822c254), разделы 5, 6, 8–11; этот раздел не создаёт самостоятельных норм и не заменяет решения Product Owner.

**Классификация (раздел 5).**

- **Fast Track** допустим только при одновременном выполнении условий: требования и AC утверждены; scope и файлы/компоненты ограничены и проверяемы; не меняются бизнес-правила, существенные API-контракты, архитектура, модель данных, права доступа, обработка персональных данных или секретов; нет миграций, изменения production-конфигурации, инфраструктуры или DNS; известны возможные preview deployments и последствия merge; проверки воспроизводимы; нет существенных нерешённых зависимостей.
- **Standard Track** обязателен при существенных изменениях архитектуры, интеграций, данных, безопасности, прав доступа, инфраструктуры, бизнес-поведения, сложных зависимостях или недостаточной определённости. Дополнительные Review/Approval Gates определяются рисками конкретной Issue.
- Классификация определяется последствиями, зависимостями и рисками, а не количеством файлов, строк или продолжительностью. Название задачи не разрешает Fast Track. При сомнении — Standard Track. При новом существенном риске остановить затронутые действия и инициировать пересмотр; переход Standard → Fast — только по решению PO.

**Start Gate (раздел 6).** Fast Track требует явного Start Gate PO для конкретной Issue, утверждённого scope и конкретной редакции AC. Он может единым разрешением делегировать создание worktree, реализацию, локальные исправления в пределах AC, проверки, commit с `#ISSUE-N`, push, безопасную очистку своей worktree, PR, технический отчёт и загрузку предусмотренных заданием файловых результатов/evidence в `Evidence/Issue-N/` Google Drive. Удаление, перезапись существующих файлов и изменение доступа в Drive требуют отдельного разрешения. Полномочия не распространяются на другие задачи и прекращаются при существенном изменении требований, рисков или полномочий. Start Gate не разрешает merge, production deployment или закрытие Issue. В Standard Track допустимые операции задаются индивидуально.

**Независимый BA Review (раздел 8).** ChatGPT независимо проверяет AC, требования, diff и доказательства; замечания и повторные проверки фиксируются в Issue. BA Review Passed не даёт автоматического права на merge. При изменении проверенного head SHA нужен повторный Review затронутого результата.

**Release Gate (раздел 9).** Решение PO однозначно определяет Issue, PR, проверенный head SHA, разрешение на merge, допустимые последствия deployment, обязательные Post-Merge Checks, Stop Conditions и право условного закрытия Issue. Перед ним подтверждаются BA Review Passed, отсутствие блокирующих замечаний, соответствие diff scope, обязательные проверки и известные последствия merge/deploy. В Fast Track всё это может быть разрешено одним решением PO; Standard Track может требовать дополнительные решения.

**Pre-Merge Gate (раздел 9).** Непосредственно перед merge сверить PR, head SHA, scope, diff, конфликты, обязательные проверки и актуальный `main`. Изменение base SHA само по себе не блокер при подтверждённой совместимости и неизменном проверенном результате. При изменении head SHA, содержательном конфликте или провале проверок merge запрещён до исправления и необходимого повторного BA Review.

**Post-Merge Verification (раздел 10).** Проверить: PR Merged; проверенный commit включён в `main`; merge SHA установлен; ожидаемый diff присутствует; обязательные deployment и проверки завершены; AC сохраняются; итоговый отчёт опубликован в Issue. Каждый обязательный критерий проверяется отдельно с исходом Passed, Failed, Not Verified или N/A; N/A допустим только с обоснованием неприменимости. Deployment `READY` не означает функциональную приёмку; главная страница не доказывает работоспособность всех маршрутов, локализаций, мобильного интерфейса и контента.

**Условное закрытие Issue (раздел 10).** Claude Code вправе закрыть Issue как Completed только если Release Gate явно делегирует такое право и все обязательные Post-Merge Checks успешны; после закрытия обязателен read-back. При Failed или Not Verified хотя бы одного обязательного критерия закрытие запрещено: Issue остаётся открытой, факты и ограничения фиксируются.

**Stop Conditions (раздел 11).** Остановить затронутую операцию при изменении утверждённых требований или необходимости нового решения PO; расширении scope; конфликте SSOT/норм; изменении проверенного head SHA без повторного Review; несовместимости с `main`; провале обязательных проверок; риске потери уникальных данных; необходимости изменения секретов, доступа или production-конфигурации вне разрешения; нарушении границ OG/других проектов; отсутствии полномочий; обязательном Not Verified. Безопасная read-only диагностика и отчёт допустимы в рамках разрешения.

## Процесс работы с GitHub Issues (Git worktree)

Обязательно для каждой GitHub Issue №N. Источник: [Регламент NR-04 v2.3](https://app.notion.com/p/41d341823d5581a597cad2023822c254), раздел 7.

**Последовательность сдачи:** проверки → коммит с `#ISSUE-N` → push → загрузка обязательных evidence в Drive с read-back → PR, если он разрешён Start Gate или отдельным решением PO → финальный отчёт в Issue с base/head SHA, ссылкой на PR и статусом worktree → независимый BA Review. Если PR создан, worktree сохраняется до merge и очищается после успешной Post-Merge Verification (при закрытии PR без merge — только после фиксации причины и решения PO); если PR нет — очистка до финального отчёта (п. 6).

1. **Изоляция до изменений.** Прежде чем менять любые файлы, выполнить `git fetch origin` и создать ветку `ISSUE-N` и worktree `.worktrees/ISSUE-N` от актуальной основной ветки: `git worktree add -b ISSUE-N .worktrees/ISSUE-N origin/main`. Если задача зависит от изменений, ещё не включённых в `main`, сначала проверить зависимости и вместо `origin/main` использовать утверждённый проверенный HEAD родительской ветки: `git worktree add -b ISSUE-N .worktrees/ISSUE-N <SHA>`. Base SHA и порядок интеграции зафиксировать в финальном отчёте; чужую работу не сбрасывать и не перезаписывать. При неоднозначности остановиться и запросить решение.
2. **Существующая ветка или worktree.** Если ветка `ISSUE-N` или каталог `.worktrees/ISSUE-N` уже существуют — сначала проверить их состояние (`git worktree list`, `git status`, `git log`). Не перезаписывать, не пересоздавать и не сбрасывать чужую работу; при сомнениях остановиться и сообщить. Продолжить работу в проверенной ветке без своей worktree можно командой без `-b`: `git worktree add .worktrees/ISSUE-N ISSUE-N`.
3. **Работа только в своей worktree.** Все изменения Issue №N вносить только в `.worktrees/ISSUE-N`. Не редактировать файлы через основную рабочую директорию и не смешивать изменения разных Issues. Каталог `.worktrees/` игнорируется через корневой `.gitignore`; никогда не добавлять его содержимое в индекс.
4. **Коммит.** Выполнить проверки из критериев приёмки Issue (и `npm run lint` / `npm run build`, если затронут код). В **сообщении каждого коммита** указывать маркер `#ISSUE-N`, например `docs: update navigation #ISSUE-12`. Это текст сообщения, а не Git tag — теги не создавать.
5. **Push.**
   - Перед push выполнить `node scripts/check-publish.mjs` из worktree. Push допустим только при exit 0:
     - exit 1 — найдены запрещённые файлы;
     - exit 2 — проверку выполнить не удалось.
   - Опубликовать ветку: `git push -u origin ISSUE-N`.
   - CI `publish-check` повторяет проверку уже после push, поэтому первую публикацию он не предотвращает.
6. **Безопасная очистка.** Срок — по «Последовательности сдачи» выше. Только после успешного push убедиться, что в worktree нет незакоммиченных (`git status`), игнорируемых (`git status --ignored`) и неотправленных (`git log origin/ISSUE-N..ISSUE-N`) уникальных данных, затем удалить её штатно: `git worktree remove .worktrees/ISSUE-N` — **без `--force`**. `git worktree remove` молча удаляет ignored-файлы, поэтому их проверка обязательна. Игнорирование Git не доказывает безопасность удаления: `node_modules/`, `dist/` и другие воспроизводимые ignored-артефакты допустимо считать неуникальными только после проверки отсутствия ручных изменений, секретов, локальных пользовательских или невосстановимых данных. Обязательные уникальные evidence до очистки загрузить в Google Drive (`Evidence/Issue-N/`) и проверить read-back на наличие и доступность; SHA-256 сверять для критичных файлов и наборов с контрольным манифестом. Если остались уникальные данные, не сохранённые в Git или Drive, загрузка в Drive не подтверждена, есть сомнения или push не прошёл — не удалять, остановиться и сообщить о блокере. Локальную и удалённую ветку `ISSUE-N` не удалять (`git branch -d/-D` не применять). Чужие worktrees, ветки и stash не трогать.
7. **Финальный отчёт в Issue.** Без PR — публиковать после очистки по п. 6; с PR — до BA Review, а результат отложенной очистки публиковать отдельным комментарием. Указать Issue, имя и ссылку на ветку, base/head SHA, ссылку на PR (если создан), diff/файлы, результаты AC и проверок, свидетельства, результат очистки или статус worktree, ограничения и блокеры. Промежуточные комментарии — при значимых контрольных результатах, блокерах, существенных отклонениях и по Standard Track. Каждый обязательный комментарий проверять read-back. Если нет доступа к публикации комментариев в GitHub — передать готовый отчёт пользователю и не утверждать, что он опубликован.
8. **Запрещено без разрешения PO:** создавать PR без явного разрешения Start Gate или отдельного решения PO; выполнять merge, production deployment/публикацию сайта и закрывать Issue вне пределов Release Gate. Push ветки не является разрешением на merge. После сдачи ожидать BA Review.
9. **Skills задач и общие git-skills.** Порядок действий по п. 1–8 описан в проектных skills `.claude/skills/task-lifecycle` (жизненный цикл Issue) и `.claude/skills/task-handoff` (передача задачи и входных файлов через `Evidence/Issue-N/` с manifest и read-back). `superpowers:finishing-a-development-branch` применяется только по NR-04 §7.5: локальный merge (Option 1) не применяется, discard — только по решению PO и без удаления ветки, при конфликте действует NR-04. После закрытия Issue проверить по `git worktree list`, что `.worktrees/ISSUE-N` отсутствует.

**Read-only и диагностические Issues.** Если Issue ограничена диагностикой или отчётом в комментарии, не создавать фиктивных изменений файлов и коммитов ради формального соблюдения процесса. Worktree используется, только если задаче нужен локальный репозиторий: сначала завершить диагностику, затем безопасно удалить worktree по п. 6 (условие о push неприменимо, если коммитов нет) и только после этого опубликовать финальный отчёт. Более строгий scope и ограничения конкретной Issue имеют приоритет над этими общими правилами.

## Хранение отчётов и технических результатов (модель C)

Источник: [Регламент NR-04 v2.3](https://app.notion.com/p/41d341823d5581a597cad2023822c254), раздел 8 (модель C). GitHub Issues — единый журнал выполнения технических задач и BA Review; Notion — утверждённые продуктовые решения и требования; Git-репозиторий — код и самостоятельная техническая документация; Google Drive OpenGov.kz (folder ID `1R7jwicXo74pGRVhnX03t0j4hKNGg3qaV`) — передаваемые файловые результаты и evidence в `Evidence/Issue-N/`, не самостоятельный SSOT требований, кода или CI. Отчёты между системами не дублировать.

- **Финальный отчёт** — комментарий в соответствующей GitHub Issue, публикуется по п. 7 раздела выше: без PR — после безопасной очистки worktree, с PR — до BA Review с отдельным последующим комментарием о cleanup. Содержит Issue, ветку, base/head SHA, PR, diff/файлы, результаты AC и проверок, свидетельства, ограничения и блокеры, результат очистки, ссылки на самостоятельные технические результаты и на evidence в Drive.
- **Ревью.** BA Review, замечания, исправления, повторные сдачи и решения о приёмке фиксируются в GitHub Issue и не требуют коммита ради обновления служебного отчёта.
- **Файлы отчётов.** Не создавать автоматически `ISSUE-N-report.md` и другие дубликаты служебного отчёта; не копировать в репозиторий содержание финального комментария. Самостоятельный файл отчёта — только по заданию или при необходимости отдельного результата; он передаётся в Drive.
- **Файлы в `docs/`.** Создавать только если файл является самостоятельным долговременным техническим результатом, предусмотренным scope/AC: архитектура, протокол испытаний, runbook, миграции, исследования. Такой файл проходит обычные commit, push и review и обновляется, только если меняется его собственное содержимое.
- **Ссылки.** В отчёте Issue ссылаться на такие документы с указанием точного SHA. Логи CI/тестов — в GitHub Actions/CI со ссылками; оригиналы предусмотренных заданием скриншотов, файловых отчётов и бинарных evidence — в Google Drive `OpenGov.kz/Evidence/Issue-N/`, в Issue/PR — ссылки и при необходимости превью. После загрузки проверить наличие и доступность файлов; при сбое сохранить уникальные локальные данные и указать `Not Verified`. Секреты и запрещённые данные не загружать.
- **Задания из чата.** ChatGPT формирует задания Claude Code в чате: цель, scope, AC, ограничения, полномочия, требования к evidence. Чат — канал передачи, а не замена Issue, Start Gate или решения PO. Разрешённое read-only исследование без Issue сдаётся в чате без внешней публикации. Claude Artifacts/Docs не заменяют обязательную передачу в Drive.
- **Notion и OG.** Не переносить в Notion технические отчёты и backlog. Каноническую базу знаний OG не изменять.
- **Приоритет.** Специальные требования конкретной Issue имеют приоритет над этими правилами.

## Локальные рабочие каталоги Claude Code

Все файлы, которые Claude Code создаёт для работы с проектом, размещаются только внутри каталога проекта. Не создавать рабочие каталоги и файлы результатов вне него (в домашней папке пользователя и т. п.); исключение — scratchpad сессии для временных промежуточных файлов, которые не нужно сохранять.

- **Задачи с GitHub Issue** — по-прежнему только в `.worktrees/ISSUE-N` (см. раздел «Процесс работы с GitHub Issues»).
- **Задания без Issue** (исследования, дизайн, анализ и прочее) — результаты сохранять в `.evidence/<ТЕМА>/` в корне проекта, например `.evidence/TASTE-EXPLORATION/`. Имя подкаталога — короткое, в верхнем регистре, через дефис.
- **Локальные копии evidence по Issue** — в `.evidence/ISSUE-N/` (с суффиксом при нескольких раундах, например `ISSUE-25-v12`). Это не заменяет обязательную загрузку в Google Drive `Evidence/Issue-N/` с read-back.
- Каталог `.evidence/` игнорируется через корневой `.gitignore`; никогда не добавлять его содержимое в индекс. Существующие подкаталоги не удалять и не перезаписывать без разрешения пользователя.
