# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Язык общения

С пользователем (Product Owner) общаться только на русском языке: ответы, вопросы, отчёты и пояснения в чате. Код, идентификаторы, имена файлов и сообщения коммитов — по соглашениям, принятым в проекте.

## Project

OpenGov.kz is an independent non-profit civic initiative for open government in Kazakhstan; it is not an official government resource (PO decision of 03.12.2026, #68). This repository is its static website: React 19 + Vite 6, React Router 7, i18next, CSS Modules. No backend and no API; all content is local. Licence: MIT (`LICENSE`).

**Environments** (DEC-OGK-TEST-02, NR-04 §16):

- **Local** — development and the Playwright Test gate (`npm run preview` mirrors the Vercel routing).
- **Preview** — Vercel builds every pushed branch automatically (deployment target Preview, alias `www-opengov-kz-git-<branch>-….vercel.app`); it does not touch Staging or Production.
- **Staging** — https://www-opengov-kz-git-main-qbs-kz.vercel.app (branch alias of `main`, PO decision of 20.12.2026, #79, option A; replaces the URL of DEC-OGK-MVP-URL-01). Vercel builds `main` automatically after every merge with the technical target `production` and moves only this alias; for the project this is Staging, so the merge rules of «Порядок работы» apply. The former Staging URL https://www-opengov-kz.vercel.app/ is a production domain of the project and moves together with Production on promotion.
- **Production** — https://opengov.kz (`opengov.kz` 308 → `www.opengov.kz`; also the canonical origin in `src/routing.js`). Both are production domains of the Vercel project, but «Auto-assign Custom Production Domains» is off (#79, PO decision of 20.12.2026): a new `main` build stays *staged* and reaches Production only by promotion of that specific verified deployment, which is a separate PO decision (BRULE-TEST-04).

Deployment status alone (`READY`) does not constitute functional acceptance.

## Commands

```bash
npm ci                    # install exactly from package-lock.json
npm run dev               # Vite dev server, http://localhost:5173
npm run lint              # ESLint (flat config, eslint.config.js)
npm run check:routes      # vercel.json and src/App.jsx vs src/routing.js (also runs before build)
npm run check:speckit     # Spec Kit files vs their manifests, events off, one version (read-only)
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

При создании или существенном изменении объектов знаний в Notion OpenGov.kz применять действующий [Регламент NR-04 v3.0](https://app.notion.com/p/43c341823d5581f58cb1ec2a1648610d) (§2; OGK-QG-01 и OGK-STD-08 сохранены при переходе) и [Knowledge Standards](https://app.notion.com/p/410341823d5581c4a51be5d9f7639029):

- **OGK-QG-01 v0.2** — критерии QG-01…07: SSOT, уникальность, прослеживаемость, статусы, актуальность, границы проектов и история изменений.
- **OGK-STD-08** — Atomic Knowledge Objects: один основной самостоятельный объект знаний на содержательную страницу, с предусмотренными стандартом исключениями.
- **До изменения:** определить объект и SSOT, выполнить Duplicate Check и необходимый Impact Review, проверить действующую редакцию и разрешение PO.
- **После изменения:** выполнить read-back, проверить применимые критерии Quality Gate и соответствие фактических изменений разрешённому scope.

Неприменимый критерий отмечать N/A; отсутствие достаточных свидетельств — Not Verified. Не вводить новые базы, свойства, статусы или нормативные правила автоматически.

Notion OpenGov.kz является источником продуктовых знаний и решений; GitHub Issues — техническим backlog и журналом выполнения; OG — независимым каноническим источником предметных знаний, доступным проекту только для чтения без отдельного разрешения.

Этот раздел содержит ссылки на действующие нормы, не создаёт их новых редакций и не заменяет решения Product Owner.

## Порядок работы (NR-04 v3.0, Spec-Driven Development)

Нормативный источник — [NR-04 v3.0](https://app.notion.com/p/43c341823d5581f58cb1ec2a1648610d) (решение PO Q-OGK-SDD-01=A, 20.12.2026; [v2.3](https://app.notion.com/p/41d341823d5581a597cad2023822c254) — историческая редакция). Устойчивые принципы — в Constitution [`.specify/memory/constitution.md`](.specify/memory/constitution.md); здесь — порядок действий, без повторения принципов.

**Роли.** PO ставит цели и приоритеты, утверждает существенные требования и изменения, принимает пользовательские результаты, разрешает операции повышенного риска. ChatGPT отвечает за стратегию, контент и Product Brief; BA Review — только по запросу PO или по требованию конкретной Issue. Claude Code самостоятельно ведёт инженерную разработку: уточняет требования у PO, ведёт Spec Kit и GitHub backlog, проектирует, выбирает Skills, реализует, тестирует, проводит review и выпускает результат в пределах полномочий. Общение с PO — напрямую.

**Полномочия без отдельного согласования** (в пределах поручения PO): техническая детализация и обратимые инженерные решения, локальный UI/UX, создание и актуализация Issues, веток и worktrees, код и техдокументация, проверки, исправления, commit, push, PR, Preview, загрузка новых evidence в Drive, безопасная очистка своей работы, merge и закрытие Issue по правилам ниже. Отдельный Start Gate на обычную задачу не нужен.

**Нужно решение PO:** существенное изменение требований или UX, scope, архитектурных границ, стека и зависимостей, интеграций, безопасности, данных, прав или инфраструктуры; необратимые операции; Production, DNS, секреты и доступы; принятие существенного риска; обход или снятие специального ограничения. При конфликте норм или новом риске остановить только затронутую операцию; независимую работу и безопасную диагностику продолжать. Адресные STOP и ограничения существующих Issues (например, #76) действуют до прямого решения PO. В разделе «Использование Taste Skill» «Start Gate Issue N» означает явное разрешение PO в этой Issue на сессию с навыком: это специальное ограничение сохраняется.

### Выбор процесса

- **Консультация или read-only исследование** без изменений файлов — без Issue, сдача в чате.
- **Небольшое исправление** (дефект, документация, инструментарий без нового поведения) — облегчённый процесс: Issue с проверяемыми AC, без спецификации.
- **Новая или существенно меняемая функциональность** — Spec Kit SDD (ниже).
- Сначала проверить существующие Issues и PR (`gh issue list --state all --search "<слова>"`) и переиспользовать подходящую; иначе создать одну Issue. `tasks.md` в отдельные Issues не превращать.

### GitHub Spec Kit

Установлен официальный [github/spec-kit](https://github.com/github/spec-kit) v1.5.1 (тег `v1.5.1`, commit `76b80b5f439b7413978c2b28c752a09f92918b3e`, MIT; Issue #77): интеграция `claude`, скрипты `sh`, без runtime events (`--events false`: Spec Kit не пишет `.claude/settings.json`, поэтому конфигурация сессий Taste guard не меняется) и без расширения `git`.

- **Состав.** `.claude/skills/speckit-*/` — 9 skills ядра; `.specify/` — шаблоны, bash-скрипты, workflow и Constitution; `specs/` — спецификации фич. Сгенерированные файлы не править вручную: настройка — через Constitution, presets или project-local overrides Spec Kit. Целостность — манифесты `.specify/integrations/*.manifest.json` (SHA-256); `.gitattributes` держит LF на этих путях.
- **CLI не установлен глобально.** Запуск — через `uvx`, закреплённый на теге, например проверка: `uvx --from git+https://github.com/github/spec-kit.git@v1.5.1 specify version`. Обновление версии, `specify integration`, `extension`, `preset`, `bundle` и `workflow` — отдельной Issue с проверкой upstream и generated diff. Расширения из каталогов сообщества — только после review их кода.
- **Скрипты** — `.specify/scripts/bash/*.sh` (`--script sh`), на Windows через Git Bash; PowerShell-варианты не установлены.
- **Workflow SDD** (skills вызываются в чате Claude Code по одному, результат каждого шага проверяется):
  1. `/speckit-specify` — `spec.md` (что и зачем, без стека). Каталог задаётся явно: `SPECIFY_FEATURE_DIRECTORY=specs/ISSUE-<N>-<short-name>`.
  2. `/speckit-clarify` — при значимой неопределённости; продуктовые вопросы — PO.
  3. `/speckit-plan` — `plan.md`, `research.md`, `quickstart.md` и др. в существующей архитектуре; Constitution Check обязателен.
  4. `/speckit-tasks` — `tasks.md`; `/speckit-analyze` — read-only проверка согласованности до реализации.
  5. `/speckit-implement` — реализация; затем `/speckit-converge` до результата `Converged`.
  6. `/speckit-checklist` — по необходимости; отметки `[x]` в нём ставит проверяющий, а не реализация.
- **Ветки.** Spec Kit веток не создаёт (расширение `git` не установлено): ветка и worktree — `ISSUE-N` по разделу ниже, каталог спецификации — `specs/ISSUE-<N>-<short-name>`. Указатель текущей фичи `.specify/feature.json` локален для каждой worktree и игнорируется Git.
- **Тексты** спецификаций — на русском (идентификаторы, пути и команды — как в коде). Спецификации ссылаются на Issue и утверждённые страницы Notion и не копируют их целиком.

### Git worktree, проверки и push

1. **Изоляция до изменений.** `git fetch origin`, затем `git worktree add -b ISSUE-N .worktrees/ISSUE-N origin/main`. Если задача зависит от изменений вне `main` — от проверенного HEAD родительской ветки (`<SHA>` вместо `origin/main`), base SHA и порядок интеграции указать в сдаче.
2. **Существующая ветка или worktree** — сначала проверить (`git worktree list`, `git status`, `git log`); чужую работу не перезаписывать, не пересоздавать и не сбрасывать. Продолжение в существующей ветке: `git worktree add .worktrees/ISSUE-N ISSUE-N`.
3. **Только своя worktree.** Изменения Issue N — только в `.worktrees/ISSUE-N`; не смешивать Issues. `.worktrees/` игнорируется Git, его содержимое не индексировать.
4. **Проверки** по impact и AC: `npm run lint`, `npm run check:routes`, `npm run build`, локальный Playwright (`npm run test:e2e:smoke` или `npm run test:e2e`). Проверки не ослаблять; неприменимые — N/A с причиной.
5. **Commit.** В сообщении каждого коммита — маркер `#ISSUE-N` (текст, не Git tag).
6. **Push.** Перед push — `node scripts/check-publish.mjs` из worktree, push только при exit 0 (exit 1 — запрещённые файлы, exit 2 — проверка не выполнена). `git push -u origin ISSUE-N`; force-push — только по решению PO. CI `publish-check` повторяет проверку после push и первую публикацию не предотвращает.

### PR, merge, Staging и закрытие

- **PR** — по готовности; Preview Vercel собирается автоматически. Перед merge сверить head/base SHA, diff и scope, конфликты, обязательные проверки и актуальный `main`.
- **Merge технических изменений и документации** без изменения публичного поведения — самостоятельно после успешных проверок, если нет специального ограничения.
- **Merge изменений, видимых пользователю**, — после приёмки PO конкретного проверенного head (Preview и краткая демонстрация). Если результат изменился — повторно проверить затронутое и получить приёмку изменённого результата. Приёмка фиксируется в Issue или PR.
- **После merge** проверить: PR merged, commit в `main`, ожидаемый diff, deployment Staging и AC на Staging. Каждый обязательный критерий — Passed, Failed, Not Verified или N/A с обоснованием. `READY` и главная страница не доказывают работоспособность всех маршрутов, языков и мобильной версии.
- **Production** (https://opengov.kz) — только по отдельному решению PO о конкретной проверенной сборке (deployment id и commit SHA). Автопривязка production-доменов в Vercel отключена (#79), поэтому merge в `main` Production не меняет; не включать её и не менять домены без решения PO. Выпуск — promotion этой сборки (Vercel: Deployments → … → Promote; `vercel promote <url>`), без пересборки. После promotion: алиасы `opengov.kz`/`www.opengov.kz` указывают на неё, ключевые URL RU/KK/EN и 404 отвечают как на Staging, Playwright smoke с `PW_BASE_URL=https://www.opengov.kz`. Откат — Instant Rollback по решению PO (после rollback Vercel сам отключает автопривязку).
- **Закрытие Issue** как Completed — самостоятельно после всех обязательных AC, проверок, необходимой приёмки и проверки после merge, затем read-back. При Failed или Not Verified Issue остаётся открытой, факты фиксируются.

### Безопасная очистка worktree

- Worktree сохраняется до завершения PR и обязательных проверок; без PR — очистка до сдачи.
- Перед удалением проверить незакоммиченное (`git status`), ignored (`git status --ignored`), неотправленное (`git log origin/ISSUE-N..ISSUE-N`) и stash. `git worktree remove` без `--force` молча удаляет ignored-файлы. `node_modules/` и `dist/` считать неуникальными только после проверки, что в них нет ручных изменений и секретов; `playwright-report/`, `test-results/`, скриншоты и логи — уникальные evidence, пока не доказано обратное.
- Удаление — `git worktree remove .worktrees/ISSUE-N` без `--force`, `git worktree prune` не запускать. Ветки `ISSUE-N` (локальную и удалённую) не удалять. Чужие worktrees, ветки и stash не трогать.
- Остались уникальные данные, есть сомнения, push или загрузка в Drive не подтверждены — не удалять, сообщить в Issue.
- Порядок команд и read-back комментариев — skill `.claude/skills/task-lifecycle`; передача входных файлов через Drive — `.claude/skills/task-handoff`. `superpowers:finishing-a-development-branch`: локальный merge (Option 1) не применяется, discard — только по решению PO и без удаления ветки.

### Сдача и хранение результатов

- **Краткая сдача** — один комментарий в Issue или описание PR: что сделано, ссылки на спецификацию и PR, AC и результаты проверок, существенные ограничения, приёмка (если нужна), deployment и закрытие. Промежуточные комментарии — только при блокере, существенном отклонении или вопросе PO. Не дублировать отчёты, не создавать `ISSUE-N-report.md`.
- **Read-back** каждого обязательного комментария (skill `task-lifecycle`, раздел 5). Нет доступа к GitHub — передать текст PO и не утверждать, что он опубликован.
- **Где что хранится.** GitHub — код, спецификации Spec Kit, Constitution, технические решения; Issues — единственный технический backlog и журнал исполнения; PR и CI — результаты изменений и проверок. Notion — стратегия, утверждённые требования и решения, мастер-тексты и переводы, дизайн-система; технические отчёты и backlog туда не переносить. Google Drive OpenGov.kz (`1R7jwicXo74pGRVhnX03t0j4hKNGg3qaV`), `Evidence/Issue-N/` — только необходимые самостоятельные файлы и бинарные evidence, не SSOT.
- **Evidence в Drive** — только новые файлы, с read-back состава и доступности, SHA-256 для критичных файлов и манифестов. Существующие файлы не удалять и не перезаписывать, доступ не менять, секреты не загружать. При сбое сохранить уникальные локальные данные и указать Not Verified.
- **Файлы в `docs/`** — только самостоятельные долговременные технические результаты, предусмотренные scope (архитектура, runbook, протокол испытаний, исследование).

## Локальные рабочие каталоги Claude Code

Все файлы, которые Claude Code создаёт для работы с проектом, размещаются только внутри каталога проекта. Не создавать рабочие каталоги и файлы результатов вне него (в домашней папке пользователя и т. п.); исключение — scratchpad сессии для временных промежуточных файлов, которые не нужно сохранять.

- **Задачи с GitHub Issue** — по-прежнему только в `.worktrees/ISSUE-N` (см. «Порядок работы», «Git worktree, проверки и push»).
- **Задания без Issue** (исследования, дизайн, анализ и прочее) — результаты сохранять в `.evidence/<ТЕМА>/` в корне проекта, например `.evidence/TASTE-EXPLORATION/`. Имя подкаталога — короткое, в верхнем регистре, через дефис.
- **Локальные копии evidence по Issue** — в `.evidence/ISSUE-N/` (с суффиксом при нескольких раундах, например `ISSUE-25-v12`). Это не заменяет обязательную загрузку в Google Drive `Evidence/Issue-N/` с read-back.
- Каталог `.evidence/` игнорируется через корневой `.gitignore`; никогда не добавлять его содержимое в индекс. Существующие подкаталоги не удалять и не перезаписывать без разрешения пользователя.
