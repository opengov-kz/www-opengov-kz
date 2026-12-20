# Контракт команды `check:speckit`

## Вызов

```bash
npm run check:speckit            # из корня рабочей копии
node scripts/check-speckit.mjs   # то же без npm
```

Параметров и переменных окружения нет. Команда не пишет файлы, не обращается к сети и не запускает другие процессы.

## Коды выхода

| Код | Значение |
|---|---|
| 0 | Все проверки выполнены и пройдены |
| 1 | Все проверки выполнены, есть расхождения |
| 2 | Хотя бы одну проверку выполнить не удалось; расхождения, если есть, тоже перечислены |

## Вывод

Успех — в stdout, с числом файлов, манифестов и версией:

```text
check-speckit: files: OK: 22 files in 2 manifests
check-speckit: events: OK: disabled for claude
check-speckit: settings: OK: no .claude/settings.json
check-speckit: version: OK: 1.5.1 in 4 files
check-speckit: OK
```

Расхождения и невыполненные проверки — в stderr, по строке на каждое. Пройденные проверки остаются в stdout:

```text
check-speckit: files: FAIL: .specify/templates/plan-template.md: modified (.specify/integrations/speckit.manifest.json)
check-speckit: files: FAIL: .specify/scripts/bash/common.sh: missing (.specify/integrations/speckit.manifest.json)
check-speckit: events: FAIL: .specify/integration.json: runtime events are not explicitly disabled for claude
check-speckit: settings: FAIL: .claude/settings.json: exists; it changes the configuration of Taste guard sessions
check-speckit: version: FAIL: versions differ or are not set: .specify/init-options.json=1.5.1, .specify/integration.json=1.5.2, …
check-speckit: files: CANNOT CHECK: .specify/integrations/claude.manifest.json: invalid JSON
check-speckit: version: CANNOT CHECK: .specify/integrations/claude.manifest.json: invalid JSON
check-speckit: FAILED: 5 finding(s), 2 check(s) not done
```

Стабильны коды выхода, имена проверок (`files`, `events`, `settings`, `version`), метки `OK`, `FAIL`, `CANNOT CHECK`, слова `modified` и `missing`, а также наличие пути в строке. Остальные формулировки могут меняться.
