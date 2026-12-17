# Специфікація вертикального зрізу

<!-- verified-against: 2026-12-17; describes: src/ data/ index.html -->

Контракт для tester, developer і reviewer. Дизайн: `docs/gdd-core.md`, розділ «Вертикальний зріз».
Мета зрізу: 6 днів, 1 нічна подія, город і насіння (ADR-005), квадратики замість графіки. Питання: чи стає гравцю моторошно, коли щоденник змінюється, і чи відчуває він, як потрапляє в залежність від продавця?

## Відхилення від GDD (рішення оркестратора)
- Перша брехня з'являється **вранці дня 3**, як у плані зрізу. Тому чесні дні 1 і 2, а не 1–3.
- Нічна подія «Звук із хліва» стається в ніч дня 2. У GDD вона йде з пулу з 5-го дня; у зрізі вона ключова.
- Зріз триває 6 днів, бо насіння дядька вистачає на 5 днів (рішення власника, ADR-005): на днях 5–6 гравець стикається з продавцем.
- Канібалізму, села й NPC окрім продавця в зрізі немає. Продавець — квадрат «Дорога в село» на сцені ферми.
- Імена свиней і тексти — заглушки з `TODO:`. Власник ще не вирішив.
- Порядок дня: щоденник пишеться **ввечері, перед ніччю** (у GDD — після ночі). Інакше гравець, який проігнорував вереск, записав би загибель свині ще до ранку. Так запис чесний, а вранці щоденник «каже, що так і було».

## Файли
```
index.html        сторінка гри (корінь репо, для GitHub Pages)
style.css         прості стилі: квадратики, панелі
src/config.js     константи
src/state.js      стан світу, серіалізація, збереження
src/pigs.js       свині: годування, голод
src/diary.js      щоденник: запис, правки, читання, текст
src/night.js      нічні події
src/garden.js     город: посадити, зібрати, лишити на насіння
src/seller.js     продавець насіння і послуга «пакунок»
src/day.js        перехід дня, кінець зрізу
src/main.js       єдиний модуль з DOM: рендер і кліки; без тестів
data/pigs.json    свині-заглушки
data/events.json  нічні події
data/lies.json    заскриптовані правки щоденника
```
Логічні модулі (усі в `src/`, крім `main.js`) **не чіпають DOM, `window`, `localStorage`, `Math.random`, `Date`**.
Дані приходять параметрами: `main.js` читає JSON через `fetch`, тести — через `fs`.

Усі дії — **чисті функції**: повертають новий стан і не змінюють переданий (`structuredClone` всередині).

## src/config.js
```js
export const DAY_ENERGY = 9;      // дій за день
export const TIRED_ENERGY = 6;    // дій після втручання вночі
export const HUNGER_MAX = 3;      // голод не росте вище
export const SLICE_DAYS = 6;
export const SAVE_KEY = "piggies-save-v2";
export const BEDS = 2;            // грядок
export const YIELD = 3;           // їжі з однієї грядки
export const START_FOOD = 6;      // запас корму на старті
export const UNCLE_SEEDS = 10;    // чисте насіння дядька: 2 грядки × 5 днів
export const SELLER_SEEDS = 4;    // скільки дивного насіння дає продавець
export const VILLAGE_COST = 2;    // енергії на дорогу в село
```

## Стан
```js
{
  day: 1,                 // 1..SLICE_DAYS, після кінця зрізу SLICE_DAYS + 1
  phase: "morning",       // "morning" | "day" | "write" | "night" | "end"
  energy: DAY_ENERGY,
  tired: false,           // true → наступного дня energy = TIRED_ENERGY
  knowledge: 0,
  pigs: [{ id, name, hunger: 0, alive: true, fedToday: false, odd: false }],
  diary: [],              // оригінальні записи гравця, ніколи не змінюються
  diaryEdits: [],         // динамічні правки (див. щоденник)
  choices: {},            // { [eventId]: "intervene" | "ignore" }
  food:  { clean: START_FOOD, strange: 0 },
  seeds: { clean: UNCLE_SEEDS, strange: 0 },
  beds:  [{ seed: null, plantedDay: null }, …],   // BEDS штук; seed: null | "clean" | "strange"
  obedience: 0,           // Покора культу
  seller: { owed: false, package: false }       // винен за насіння; несе пакунок
}
```
Тип насіння й урожаю завжди `"clean"` (дядькове) або `"strange"` (від продавця).

## src/state.js
- `createState(pigsData)`: стан дня 1 у фазі `"morning"`. `pigsData` — масив `{id, name}`.
- `serialize(state)` → рядок JSON. `deserialize(text)` → стан або `null`, якщо текст не JSON або в ньому бракує будь-якого ключа стану (`day`, `phase`, `energy`, `tired`, `knowledge`, `pigs`, `diary`, `diaryEdits`, `choices`, `food`, `seeds`, `beds`, `obedience`, `seller`).
- `save(state, storage)`: `storage.setItem(SAVE_KEY, serialize(state))`.
- `load(storage)` → стан або `null`, якщо запису немає чи він зіпсований. `storage` — будь-що з `getItem` і `setItem`.

## src/pigs.js
- `alivePigs(state)` → масив живих свиней.
- `feedPig(state, pigId)` → `{ state, ok }`. Годувати можна лише у фазі `"day"` живу свиню, яку сьогодні ще не годували, і лише при `energy > 0` та наявній їжі (`food.clean + food.strange > 0`). Годування: `fedToday = true`, `hunger = 0`, `energy - 1`, мінус одна одиниця їжі: спершу `clean`, а якщо її нема, то `strange`. Свиня, яку нагодували `strange`, отримує `odd = true` назавжди. Якщо годувати не можна (зокрема при невідомому `pigId`): `ok: false`, повертається той самий об'єкт стану.
- `applyHunger(state)` → новий стан: кожна жива негодована свиня `hunger + 1` (не вище `HUNGER_MAX`), у всіх `fedToday = false`.

## src/diary.js
Запис: `{ day, fed, pigs, note }`, де `fed` — скільки свиней нагодовано сьогодні, `pigs` — скільки живих, `note` — текст гравця (можна `""`).

Правка (однакова форма в `data/lies.json` і в `state.diaryEdits`):
```js
{ appearsOnDay, targetDay, type: "torn" }
{ appearsOnDay, targetDay, type: "set",   field: "fed" | "pigs", value }
{ appearsOnDay, targetDay, type: "delta", field: "fed" | "pigs", delta }
```
Правка діє, коли `state.day >= appearsOnDay`.

**Брехня завжди правдоподібна:** `delta` дає `value + delta`. Якщо це виходить за межі (для `fed`: від 0 до показаного `pigs` того запису; для `pigs`: не менше 0), береться `value - delta`. Приклад: записано `fed: 0`, правка `-1` → показується `1`. Якщо поза межами обидва варіанти, значення обмежується найближчою межею. Delta-правки `pigs` застосовуються раніше за `fed`, бо межа `fed` залежить від показаного `pigs`. Неможливих чисел («-1») щоденник не показує ніколи.

- `writeEntry(state, note)` → новий стан з записом за `state.day`, якщо його ще немає. Повторний виклик того ж дня нічого не змінює.
- `readEntry(state, day, lies)` → показаний запис `{ day, fed, pigs, note, torn }` або `null`, якщо запису немає. Застосовує діючі правки з `lies` і `state.diaryEdits` у такому порядку: `set`, потім `delta`, потім `torn`. Оригінал у `state.diary` не змінюється.
- `formatEntry(shown)` → масив рядків українською:
  - звичайний запис: `"День 2"`, `"Нагодував свиней: 5"`, `"У хліві свиней: 5"`, далі нотатка, якщо вона не порожня;
  - вирвана сторінка: `"День 1"`, `"Сторінку вирвано."`, без цифр і нотатки.

## src/night.js
Подія з `data/events.json`:
```json
{ "id": "barn-sound", "night": 2, "title": "...", "text": "...",
  "intervene": { "text": "...", "knowledge": 1 },
  "ignore":    { "text": "..." } }
```
- `eventForNight(day, events)` → подія з `night === day` або `null`.
- `resolveEvent(state, event, choice)` → новий стан; `choice` — `"intervene"` або `"ignore"`, інше дає `throw`. Також `throw`, якщо фаза не `"night"` або `choices[event.id]` уже записано (подію не можна розв'язати двічі). Записує `choices[event.id]`.
  - `intervene`: `knowledge + event.intervene.knowledge`, `tired = true`.
  - `ignore`: гине одна свиня (`alive = false`): жива з найбільшим `hunger`, при рівності перша у списку. Для **кожного** вже наявного запису щоденника додається правка `{ appearsOnDay: state.day + 1, targetDay: d, type: "set", field: "pigs", value: <живих після> }`. Щоденник «каже, що так і було».

## src/garden.js
Усі дії — лише у фазі `"day"`, коштують 1 енергії, повертають `{ state, ok }`. Якщо дію виконати не можна, `ok: false` і той самий об'єкт стану.
- `plantBed(state, bedIndex, seedType)`: грядка порожня, `seeds[seedType] > 0` → `seeds[seedType] - 1`, грядка `{ seed: seedType, plantedDay: state.day }`.
- `bedReady(state, bedIndex)` → `true`, якщо на грядці щось росте і `state.day > plantedDay` (посадив сьогодні, збираєш з наступного дня).
- `harvestBed(state, bedIndex, keepSeed)`: грядка готова → `food[type] + YIELD`, або при `keepSeed === true` `food[type] + (YIELD - 1)` і `seeds[type] + 1`; грядка знову `{ seed: null, plantedDay: null }`. `type` — те, що було посаджено: чисте дає чисте, дивне дає лише дивне.

## src/seller.js
Усі дії — лише у фазі `"day"`, повертають `{ state, ok, outcome }`. Якщо дію виконати не можна (не та фаза, бракує енергії), `ok: false`, `outcome: null` і той самий об'єкт стану.
- `visitSeller(state)`: коштує `VILLAGE_COST` енергії. Результат залежить від `seller`:
  - `package === true` (пакунок ще не віднесено) → `outcome: "waiting"`, більше нічого не змінюється, крім енергії;
  - інакше `owed === true` (насіння взято, послугу ще не просили) → `seller.package = true`, `outcome: "asks"` (продавець дає пакунок: «Залиш у хліві, за свинями»);
  - інакше → `seeds.strange + SELLER_SEEDS`, `seller.owed = true`, `outcome: "gives"` («Потім розрахуєшся»).
- `deliverPackage(state)`: потрібен `seller.package === true`, коштує 1 енергії → `obedience + 1`, `seller = { owed: false, package: false }`, `outcome: "delivered"`.
Відмова — просто не відносити пакунок: тоді продавець більше не дає насіння (`"waiting"`).

## src/day.js
- `beginDay(state)` → фаза `"morning"` → `"day"`.
- `endDay(state)` → фаза `"day"` → `"write"` (вечір, запис у щоденник).
- `goToSleep(state)` → фаза `"write"` → `"night"`.
- `nextDay(state)` → з фази `"night"`: `applyHunger`, `day + 1`, `energy = tired ? TIRED_ENERGY : DAY_ENERGY`, `tired = false`, фаза `"morning"`. Якщо новий `day > SLICE_DAYS`, фаза `"end"`.
- Кожен перехід з неправильної фази дає `throw`.

## Дані
- `data/pigs.json`: 5 свиней, `id` від `"p1"` до `"p5"`, імена-заглушки `"Свиня 1"`…`"Свиня 5"` (TODO: справжні імена від власника).
- `data/lies.json`, перша брехня дня 3:
  - `{ "appearsOnDay": 3, "targetDay": 1, "type": "torn" }`: вирвана сторінка, явна й навмисна;
  - `{ "appearsOnDay": 3, "targetDay": 2, "type": "delta", "field": "fed", "delta": -1 }`: тонша правка.
- `data/events.json`: одна подія `barn-sound`, `night: 2`, тексти-заглушки за GDD (вереск о 3-й ночі; втрутився — бачить укус; проігнорував — вранці свиней на одну менше).

## UI (src/main.js, index.html, style.css)
- Одна сцена ферми з квадратиками, по яких клікають: 5 свиней (рожеві, з ім'ям; що голодніша, то темніша; мертвої немає), щоденник (коричневий; вдень клік відкриває перечитування старих записів через `readEntry`, без запису), ліжко (сіре, «завершити день»).
- Над сценою: день, енергія, їжа («Корм: N»), насіння («Насіння дядька: N», «Насіння продавця: N»), «Пакунок» (якщо несеш). Покора на екрані **не** показується.
- Город: `BEDS` квадратиків-грядок. Порожня → клік: «Посадити» з вибором типу насіння (кнопки лише для наявних типів). Росте → підпис «росте». Готова → клік: «Зібрати» або «Лишити на насіння».
- Різниця між насінням тонка (рішення власника): дивне насіння й урожай мають трохи інший відтінок, а текст «Насіння продавця» замість «Насіння дядька». Свиня з `odd` має ледь помітний інший відтінок. Нічого не пояснюється словами.
- Квадрат «Дорога в село» (край сцени) → `visitSeller`, панель з текстом за `outcome`. Поки несеш пакунок, клік по загону свиней пропонує «Залишити пакунок» → `deliverPackage`.
- Якщо насіння й корму обмаль, підказка у верхній панелі: «Насіння на N днів» (N = усе насіння ÷ BEDS, округлено вниз), щоб ціну відмови було видно заздалегідь.
- Ранок: панель щоденника з учорашнім записом і кнопками «попередні записи», щоб перечитати будь-який старий. На день 1 замість запису текст «Щоденник порожній». Кнопка «До роботи» викликає `beginDay`.
- День: клік по свині годує її. Клік по ліжку викликає `endDay`.
- Вечір (фаза `"write"`): поле нотатки, кнопка «Записати і спати» робить `writeEntry`, потім `goToSleep`.
- Ніч: якщо є подія, панель з текстом і двома кнопками (`resolveEvent`); результат вибору показується текстом. Якщо події немає, «Тиха ніч». Кнопка «Ранок» викликає `nextDay`.
- Кінець: «Кінець зрізу. Що ви помітили?» і кнопка «Нова гра».
- Збереження в `localStorage` після кожної зміни стану. При старті гра завантажує збереження. Кнопка «Нова гра» є завжди, поруч у footer посилання «Прототипи» (./prototypes/).
- Модулі через `<script type="module">`. Локально: `npm run dev` (`python3 -m http.server 8000`), бо `fetch` не працює з `file://`.
