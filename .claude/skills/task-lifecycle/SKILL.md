---
name: task-lifecycle
description: Use for every OpenGov.kz GitHub Issue that Claude Code executes — from reading the Issue and choosing the process (lightweight or Spec Kit SDD) through worktree, checks, commit/push/PR, merge, Staging verification, Issue comments with read-back, closing the Issue and the deferred worktree cleanup. Also use before applying superpowers:finishing-a-development-branch or superpowers:using-git-worktrees in this repository.
---

# Claude Task Lifecycle (OpenGov.kz)

Нормы — [NR-04 v3.0](https://app.notion.com/p/43c341823d5581f58cb1ec2a1648610d) §§3–5, Constitution `.specify/memory/constitution.md` и раздел CLAUDE.md «Порядок работы». При расхождении действует NR-04. Skill задаёт порядок действий и не расширяет полномочия.

## 1. Issue, scope и процесс

1. Прочитать Issue и все комментарии: `gh issue view N --comments`. Найти связанные PR (`gh pr list --state all --search "ISSUE-N"`) и решения PO в Notion.
2. Определить scope, AC и **специальные ограничения** Issue: адресные STOP, принятые риски, запреты. Они действуют до прямого решения PO и сильнее общих полномочий.
   Если постановка оформлена по шаблону Product Brief (NR-04 v3.0 §8), её раздел «Применение навыков» — ориентир: состав навыков выбрать самостоятельно (CLAUDE.md, «Product Brief и применение навыков»), разрешений он не добавляет.
3. Выбрать процесс (CLAUDE.md, «Выбор процесса»): облегчённый — Issue с проверяемыми AC; SDD — Spec Kit, каталог `specs/ISSUE-<N>-<short-name>` (раздел 3a).
4. Обычная работа в пределах поручения PO отдельного Start Gate не требует (NR-04 v3.0 §4). Решение PO нужно для операций из CLAUDE.md, «Нужно решение PO». Если такая операция нужна — остановить только её, продолжать независимую работу и задать PO вопрос напрямую.
5. Merge, проверка Staging и закрытие Issue — по разделу 4a; Production — только по отдельному решению PO; ветки не удалять.

## 2. Входные материалы

Актуальный манифест определяется **только** по последнему комментарию Issue со строкой `Handoff-Status` от **уполномоченного автора** (skill `task-handoff`, раздел 6). Искать «последний файл в папке» или `manifest.json` нельзя. Все проверки ниже работают по принципу fail-closed: если что-то не подтверждено, результат — `Handoff Blocked`.

**Шаг 1. Уполномоченные авторы.**
- `LOGINS` — GitHub-логины, **явно названные** PO для передачи входных файлов этой Issue (в Issue, в поручении PO или в Notion).
- Не выводить логины из прав доступа, авторства комментариев или участия в Issue. Не задавать список в skill.
- Если PO логинов не назвал — `LOGINS` пуст, результат `Handoff Blocked`. Задать PO минимальный вопрос и остановить только приём передачи.
- Каждый логин дополнительно подтверждается API: право `admin`, `maintain` или `write`.

```bash
LOGINS="<логины, названные PO, через пробел>"
ALLOWED="["
for L in $LOGINS; do
  case $L in *[!A-Za-z0-9-]*) echo "AUTHOR REJECTED: '$L' (недопустимые символы)"; continue;; esac
  P=$(gh api "repos/opengov-kz/www-opengov-kz/collaborators/$L/permission" --jq .permission 2>/dev/null)
  case $P in
    admin|maintain|write) ALLOWED="$ALLOWED\"$L\","; echo "AUTHOR OK: $L ($P)";;
    *) echo "AUTHOR REJECTED: $L (permission='$P')";;
  esac
done
ALLOWED="${ALLOWED%,}]"
echo "ALLOWED=$ALLOWED"
```

**Шаг 2. Последний статус от уполномоченного автора.** Автор берётся из GitHub API (`author.login`). Комментарии остальных авторов игнорируются, их ссылки выводятся в `ignored` для отчёта. Поддельный `Ready` или `Blocked` не действует, чужая версия не поднимает планку.

```bash
F=$(cat <<'EOF'
($allowed | map(ascii_downcase)) as $al
| [.[] | select(.body | test("^Handoff-Status: (Ready|Blocked)([[:space:]]|$)"))] as $all
| [$all[] | select((.author.login // "" | ascii_downcase) as $a | any($al[]; . == $a))] as $h
| [$all[] | select((.author.login // "" | ascii_downcase) as $a | any($al[]; . == $a) | not) | .url] as $ign
| (if ($al | length) == 0 then {state: "blocked", reason: "уполномоченные авторы не подтверждены"}
  elif ($h | length) == 0 then {state: "none"}
  else ($h | last) as $c
  | ([$c.body | scan("(?m)^Handoff-Status:")] | length) as $ns
  | ([$c.body | scan("(?m)^Handoff-Manifest:")] | length) as $nm
  | [$c.body | scan("^Handoff-Status: Ready[[:space:]]+Handoff-Manifest: ([A-Za-z0-9_-]+) v([0-9]+) sha256:([0-9a-f]{64})([[:space:]]|$)")] as $m
  | [$h[] | .body | scan("^Handoff-Status: Ready[[:space:]]+Handoff-Manifest: [A-Za-z0-9_-]+ v([0-9]+) ")[0] | tonumber] as $vers
  | if $ns != 1 then {state: "blocked", reason: "статус в комментарии не один", url: $c.url}
    elif ($c.body | test("^Handoff-Status: Blocked")) then {state: "blocked", reason: "последний статус Blocked", url: $c.url}
    elif $nm != 1 or ($m | length) != 1 then {state: "blocked", reason: "нет единственной строки Handoff-Manifest сразу после статуса", url: $c.url}
    elif ($m[0][1] | tonumber) != ($vers | max) then {state: "blocked", reason: "версия ниже ранее объявленной", url: $c.url}
    else {state: "ready", url: $c.url, author: $c.author.login, drive_id: $m[0][0], version: ($m[0][1] | tonumber), sha256: $m[0][2]} end
  end) + {ignored: $ign}
EOF
)
gh issue view N --json comments --jq "$ALLOWED as \$allowed | .comments | $F"
```

Учитываются только комментарии, которые **начинаются** со строки `Handoff-Status`. Примеры формата внутри текста или блоков кода игнорируются. Фильтр использует `[[:space:]]`, а не `\s`: Git Bash схлопывает `\` в аргументах `gh`.

- `none` — передачи от уполномоченного автора не было. Если входные файлы нужны — применить skill `task-handoff`.
- `blocked` — блокер. Опубликовать промежуточный комментарий с причиной, `url` и `ignored`; входные файлы не использовать.
- Непустой `ignored` при любом исходе указать в отчёте как попытку неуполномоченного статуса.

**Шаг 3. Для `ready`.**
1. Определить каноническую папку: `search_files` с `parentId = '1aFgaXfk3VF17-tUpxOTgXJfhDHNZopel' and title = 'Issue-N' and trashed = false`. Найдена не ровно одна папка — `Handoff Blocked`.
2. Получить `get_file_metadata` по `drive_id` и сверить метаданные. `META` — JSON ответа инструмента; если инструмент вернул ошибку, `META` пустой.

```bash
META='<JSON get_file_metadata>'; DRIVE_ID=<drive_id>; FOLDER=<ID папки Issue-N>; K=<version>
node -e '
const [raw, id, folder, k] = process.argv.slice(1);
let m; try { m = JSON.parse(raw); } catch { console.log("MANIFEST META BLOCKED: метаданные недоступны или не разобраны"); process.exit(); }
const e = [];
if (!/^[0-9]+$/.test(k) || !folder) e.push("нет версии или папки для сверки");
if (m.id !== id) e.push("id не совпадает с Handoff-Manifest");
if (m.parentId !== folder) e.push("parentId не папка Evidence/Issue-N");
if (m.title !== `manifest-v${k}.json`) e.push(`title не manifest-v${k}.json`);
if (m.mimeType !== "application/json") e.push("mimeType не application/json");
if (m.trashed !== false) e.push("trashed не false");
console.log(e.length ? "MANIFEST META BLOCKED: " + e.join("; ") : "MANIFEST META OK");
' "$META" "$DRIVE_ID" "$FOLDER" "$K"
```

   `MANIFEST META OK` — продолжать; любой `BLOCKED` — `Handoff Blocked`.
3. Скачать манифест строго по `drive_id` (`download_file_content`). `sha256sum` должен совпасть с `sha256`, в JSON — `version` = K и `issue`.
4. Проверить папку (`title contains 'manifest-v'`): манифеста новее K быть не должно. Если он есть — передача не завершена или не подтверждена: `Handoff Blocked`.
5. Скачать критичные файлы по их `drive_id` из манифеста и сверить SHA-256 и размер.

Любое расхождение — `Handoff Blocked`: промежуточный комментарий с `Handoff-Status: Blocked` и причиной. Работа с этими входными данными останавливается.

## 3. Worktree

Worktree создаётся только при локальной работе с репозиторием (NR-04 v3.0 §5). Перед созданием:

```bash
git fetch origin
git worktree list
git branch -a --list '*ISSUE-N*'
```

- Ветки и каталога нет: `git worktree add -b ISSUE-N .worktrees/ISSUE-N origin/main`.
- Ветка или каталог уже есть: CLAUDE.md, «Git worktree, проверки и push», п. 2. Не перезаписывать и не сбрасывать.
- Все изменения — только в `.worktrees/ISSUE-N`. Чужие worktrees, ветки и stash не трогать, даже если они выглядят устаревшими.

## 3a. Spec Kit SDD (новая или существенно меняемая функциональность)

Skills `speckit-*` вызываются в чате Claude Code, запущенного в `.worktrees/ISSUE-N`; сессия, начатая до появления skills в checkout, их не видит — запустить новую.

1. `/speckit-specify` с явным каталогом `SPECIFY_FEATURE_DIRECTORY=specs/ISSUE-<N>-<short-name>`: что и зачем, ссылки на Issue и утверждённые страницы Notion. Ветку Spec Kit не создаёт — работа остаётся в `ISSUE-N`.
2. `/speckit-clarify` — при значимой неопределённости; продуктовые вопросы — PO напрямую. Не более трёх `[NEEDS CLARIFICATION]` в спецификации.
3. `/speckit-plan` — в существующей архитектуре; Constitution Check без нарушений или с обоснованием в Complexity Tracking.
4. `/speckit-tasks`, затем `/speckit-analyze` (read-only). Находки CRITICAL/HIGH исправить в артефакте-источнике и повторить analyze.
5. `/speckit-implement` по фазам, затем `/speckit-converge`; повторять до `Converged`.
6. Артефакты `specs/ISSUE-<N>-…` коммитятся вместе с реализацией. `tasks.md` не превращать в Issues.

Небольшое исправление — без этого раздела: Issue с проверяемыми AC.

## 4. Проверки, commit, push

- Проверки по AC; для кода — `npm run lint`, `npm run build` (включает `check:routes`), применимый Playwright: `npm run test:e2e:smoke` или `npm run test:e2e`. Скрипта `npm test` в проекте нет. Проверки не ослаблять.
- В сообщении каждого commit — маркер `#ISSUE-N`. Перед push — `node scripts/check-publish.mjs`, только при exit 0. Push: `git push -u origin ISSUE-N`. Force-push — только по явному решению PO.
- Обязательные бинарные evidence загрузить в Drive до отчёта (skill `task-handoff`, шаги 3–5).

## 4a. PR, merge, Staging и закрытие

1. PR: `gh pr create --base main --head ISSUE-N`, в описании — Issue (`Refs #N`), спецификация, проверки. Preview Vercel собирается автоматически.
2. Пользовательское изменение — показать PO Preview и кратко продемонстрировать; merge только после приёмки PO этого head SHA в Issue или PR.
3. Pre-merge: `gh pr view N --json headRefOid,baseRefOid,mergeable,statusCheckRollup`; head равен проверенному, нет конфликтов, CI `publish-check` успешен, diff в scope, `main` актуален.
4. Merge commit (как в истории проекта): `gh pr merge <PR> --merge --match-head-commit <SHA> --subject "Merge PR #<PR>: <тема> #ISSUE-N"`. Ветку не удалять.
5. После merge: commit в `main`, ожидаемый diff, deployment Staging (Vercel) завершён, его алиасы содержат `www-opengov-kz-git-main-qbs-kz.vercel.app`, AC проверены на https://www-opengov-kz-git-main-qbs-kz.vercel.app (критерии — Passed / Failed / Not Verified / N/A с причиной). Production не трогать; проверить, что `opengov.kz` и `www.opengov.kz` остались на прежней сборке (`list_deployment_aliases` новой сборки не содержит их).
5a. Выпуск на Production — только по решению PO, называющему deployment id и commit SHA: promotion этой сборки без пересборки, затем алиасы, ключевые URL RU/KK/EN и 404, `PW_BASE_URL=https://www.opengov.kz npm run test:e2e:smoke`; результат — комментарием в Issue. Автопривязку доменов не включать.
6. Закрыть Issue (`gh issue close N --reason completed`), только если все обязательные критерии Passed или обоснованно N/A; read-back `gh issue view N --json state,stateReason`.

## 5. Комментарии в Issue и read-back

Промежуточный комментарий — только при блокере, существенном отклонении или вопросе PO.

Краткая сдача (один комментарий): что сделано, ветка, base/head SHA, PR, спецификация, AC (Passed / Failed / Not Verified / N/A с обоснованием), проверки, evidence, ограничения, статус worktree. Результат merge, Staging, очистки и закрытия — отдельным коротким комментарием после них.

Публикация и read-back каждого обязательного комментария (одна команда Bash):

```bash
REPORT=/путь/к/report.md   # вне репозитория (scratchpad), в Git не коммитить
norm() { tr -d '\r' | sed -e 's/[[:space:]]*$//' | awk 'NF{p=1} p' | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}'; }
URL=$(gh issue comment N --body-file "$REPORT"); ID=${URL##*issuecomment-}
case $ID in ''|*[!0-9]*) echo "PUBLISH FAILED: '$URL'";; *)
  A=$(norm < "$REPORT" | sha256sum | cut -c1-64)
  B=$(gh api "repos/opengov-kz/www-opengov-kz/issues/comments/$ID" --jq .body | norm | sha256sum | cut -c1-64)
  [ "$A" = "$B" ] && echo "READ-BACK OK $URL" || echo "READ-BACK FAILED $URL";; esac
```

- Сравнение идёт без учёта CRLF, хвостовых пробелов и пустых строк в начале и конце.
- `READ-BACK OK` — публикация подтверждена.
- `PUBLISH FAILED` — комментарий не создан: не повторять вслепую, сначала `gh issue view N --comments`, чтобы не создать дубль.
- `READ-BACK FAILED` — текст в GitHub отличается: сообщить и не считать отчёт опубликованным.

## 6. Завершение ветки (`superpowers:finishing-a-development-branch`)

Skill применяется только так:

| Шаг skill | В OpenGov.kz |
|---|---|
| Step 1 (тесты) | Проверки из раздела 4, а не `npm test` |
| Option 1 (локальный merge) | Не применяется. Merge — только через PR по разделу 4a |
| Option 2 (push + PR) | Штатное завершение |
| Option 3 (оставить как есть) | Пауза, сдачей не считается |
| Discard | Только по решению PO. `git branch -d` и `git branch -D` не применять |
| Step 6 (очистка) | По разделу 7 этого skill |

Совместимость: зафиксированный SHA-256 активного `finishing-a-development-branch/SKILL.md` — `8db5a922b242dd4e1bf824cb91c13b3e8d8e8a86d6ceaf7f0774eb9cce909d65` (Issue #34). При другом SHA-256 перечитать skill и сверить поведение с этой таблицей. Изменение SHA само по себе не блокирует задачу. При конфликте остановить затронутую операцию, сообщить в Issue и провести Impact Review.

## 7. Очистка worktree

Когда выполнять:
- **PR создан** — worktree сохраняется до merge. Очистка — после успешной проверки после merge (раздел 4a, п. 5);
- **PR закрыт без merge** — очистка только после фиксации причины и решения PO;
- **PR не создаётся** — очистка до итогового отчёта.

Проверки перед удалением. `git worktree remove` без `--force` молча удаляет ignored-файлы, поэтому их проверка обязательна:

```bash
git -C .worktrees/ISSUE-N status --short                 # незакоммиченное
git -C .worktrees/ISSUE-N status --ignored --short       # ignored
git -C .worktrees/ISSUE-N log origin/ISSUE-N..ISSUE-N --oneline   # неотправленное
git -C .worktrees/ISSUE-N stash list
```

- `node_modules/` и `dist/` считать неуникальными только после проверки, что в них нет ручных изменений и секретов.
- `playwright-report/`, `test-results/`, скриншоты и логи — уникальные evidence, пока не доказано обратное. Обязательные загрузить в Drive с read-back до удаления.
- Остались уникальные данные, есть сомнения, push или загрузка не подтверждены — не удалять. Это блокер: опубликовать комментарий.

Удаление: из основной директории `git worktree remove .worktrees/ISSUE-N`, без `--force`. Ветку `ISSUE-N` (локальную и удалённую) не удалять. `git worktree prune` не запускать: он затрагивает чужие регистрации.

## 8. После закрытия Issue

Проверить `git worktree list`: `.worktrees/ISSUE-N` должна отсутствовать. Если она осталась — выполнить проверки раздела 7 и сообщить в Issue. Без проверки не удалять.
