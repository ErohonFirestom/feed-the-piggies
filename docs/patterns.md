# Патерни: рішення, які варто копіювати

<!-- verified-against: 2026-12-18; describes: src/ data/ -->

Сюди додається патерн, коли він уже працює в коді: з посиланням на файл, без теорії.

## Шаблон

```
## <назва>
Де: src/<file>.js
Коли використовувати: ...
Як: короткий приклад або опис.
```

## Стан світу в одному місці
Де: src/state.js (`createState`, `save`, `load`), src/garden.js, src/seller.js, src/main.js
Коли використовувати: будь-яка зміна гри.
Як: увесь стан один JSON-об'єкт. Дії в `pigs.js`, `diary.js`, `night.js`, `day.js`, `garden.js`, `seller.js` — чисті функції: `structuredClone`, повернення нового стану. `main.js` після кожної дії зберігає стан у localStorage і перемальовує екран. Зіпсоване збереження дає нову гру.

## Контент як дані
Де: data/events.json, data/lies.json, data/pigs.json, data/seller.json
Коли використовувати: події, брехня, свині, тексти продавця.
Як: `main.js` робить `fetch` JSON, а логіка отримує дані параметрами (`eventForNight(day, events)`, `readEntry(state, day, lies)`). Тести читають ті самі файли через `fs`. Нова подія чи брехня — новий запис у JSON.

## Щоденник із правками
Де: src/diary.js (`readEntry`), data/lies.json, src/night.js (`resolveEvent`)
Коли використовувати: усе, що гра «виправляє» заднім числом.
Як: `state.diary` зберігає оригінали гравця і ніколи не змінюється. Правки (`set`, `delta`, `torn`) лежать у `lies.json` і `state.diaryEdits` і накладаються лише під час читання, коли настав `appearsOnDay`.
