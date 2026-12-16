# Свиноферма: веб-прототип

Point-and-click, ферма-рутина і психологічний хорор (газлайтнінг, культ). Прототип — статичний сайт на чистому HTML/JS (ADR-001 у `docs/decisions.md`). Мова спілкування — українська.

## Спершу прочитай
1. `docs/STATE.md`: фаза, що в роботі, що далі, блокери. Дизайн гри: `docs/gdd-core.md`.
2. Перед будь-якою задачею перевір `.claude/skills/`. Якщо скіл її покриває, спершу завантаж його і скажи, який саме. Оркестратор називає скіл у брифі.

## Хто що робить
- **Головна сесія — оркестратор.** Сама код не пише: планує, пише брифи (скіл `brief`), роздає ролі, перевіряє звіти, комітить.
- **Субагенти** діють за своїми файлами ролей:
  - `.claude/agents/explorer.md`: read-only дослідження, повертає висновок;
  - `.claude/agents/tester.md`: тести до коду;
  - `.claude/agents/developer.md`: код за брифом у власному worktree;
  - `.claude/agents/reviewer.md`: рев'ю готового диффу і мутаційна перевірка.
- Звичайний цикл: explorer (за потреби) → tester → developer → reviewer → коміт.

## Команди
| Що | Команда |
|---|---|
| Lint | `npm run lint` |
| Тести гри | `npm test` (`node --test`) |
| Тести guard-хука | `npm run test:hooks` |
| **Gate (єдине «зелене»)** | `sh scripts/gate.sh` |
| Застарілі документи | `sh scripts/docs-drift.sh` |
| Залежності | `npm install` |

Typecheck і build немає: чистий JS, сайт віддається як є.

## Заборонено
- Редагувати `scripts/gate.sh`, `.claude/hooks/*` чи `.claude/settings.json`, щоб червоний результат став зеленим. Виправ код або скажи власнику.
- Обходити Stop-gate (наприклад, пропускати його на чистому дереві) чи `pre-tool-guard.sh`.
- `git push` без дозволу власника. Force-push і `+refspec` заборонені завжди.
- Читати `.env*` (крім зразків), `secrets/` і ключі. Див. `.claude/rules/security.md`.
- Казати «тести проходять» чи «gate зелений» без справжнього виводу команди поруч.
- Додавати щось зі списку «Чого в грі НЕ буде» (`docs/gdd-core.md`).
- `git add -A`: стейдж лише за шляхами.

## Definition of Done
1. `sh scripts/gate.sh` дає exit 0, справжній вивід у звіті.
2. Нова поведінка має тест, який падав до зміни. Мутаційна перевірка (скіл `review`) пройдена.
3. Документи оновлені в тій самій зміні (скіл `docs-sync`), `scripts/docs-drift.sh` без `STALE`.
4. `docs/STATE.md` відображає новий стан.
5. Заглушки позначені `TODO:` з поясненням.
6. Коміт описує те, що він справді робить. Що не вдалося, іде у звіт і `docs/STATE.md`.

## Правила
- `.claude/rules/security.md`: секрети, встановлення, push (діє завжди).
- `.claude/rules/testing.md`: як писати тести.
- `.claude/rules/style.md`: стиль коду.

## Документи
- `docs/STATE.md`: де проєкт зараз.
- `docs/gdd-core.md`: дизайн гри (опори, «чого не буде», цикл дня, механіки).
- `docs/decisions.md`: рішення (ADR).
- `docs/errors.md`: симптом → причина → виправлення.
- `docs/patterns.md`: рішення, які варто копіювати.

## Хуки
- `.claude/hooks/pre-tool-guard.sh`: блокує небезпечні Bash-команди. Тести: `.claude/hooks/pre-tool-guard.test.sh`.
- `.claude/hooks/stop-gate.sh`: gate наприкінці кожного ходу. Червоний результат повертає агента двічі, втретє пропускає і пише лог у `.claude/snapshots/gate-red.txt`.
- `.claude/hooks/pre-compact.sh`: знімок `git status` і транскрипту в `.claude/snapshots/` перед компакцією.
- Після компакції спершу перечитай `docs/STATE.md`.
