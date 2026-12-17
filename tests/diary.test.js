import { test } from "node:test";
import assert from "node:assert/strict";
import { writeEntry, readEntry, formatEntry } from "../src/diary.js";

function makeState(overrides = {}) {
  return {
    day: 1,
    phase: "write",
    energy: 0,
    tired: false,
    knowledge: 0,
    pigs: [
      { id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: true, odd: false },
      { id: "p2", name: "Свиня 2", hunger: 0, alive: true, fedToday: true, odd: false },
      { id: "p3", name: "Свиня 3", hunger: 1, alive: true, fedToday: false, odd: false },
    ],
    diary: [],
    diaryEdits: [],
    choices: {},
    food: { clean: 6, strange: 0 },
    seeds: { clean: 10, strange: 0 },
    beds: [
      { seed: null, plantedDay: null },
      { seed: null, plantedDay: null },
    ],
    obedience: 0,
    seller: { owed: false, package: false },
    ...overrides,
  };
}

const entry = (day, fed = 5, pigs = 5, note = "") => ({ day, fed, pigs, note });

test("writeEntry записує fed, pigs і note за поточний день", () => {
  const state = writeEntry(makeState(), "тихо");
  assert.deepEqual(state.diary, [{ day: 1, fed: 2, pigs: 3, note: "тихо" }]);
});

test("writeEntry рахує живих свиней, а не всіх", () => {
  const before = makeState();
  before.pigs[2].alive = false;
  assert.equal(writeEntry(before, "").diary[0].pigs, 2);
});

test("writeEntry не змінює переданий стан", () => {
  const before = makeState();
  const copy = structuredClone(before);
  writeEntry(before, "нотатка");
  assert.deepEqual(before, copy);
});

test("повторний writeEntry того ж дня нічого не змінює", () => {
  const once = writeEntry(makeState(), "перша");
  const twice = writeEntry(once, "друга");
  assert.deepEqual(twice, once);
  assert.equal(twice.diary.length, 1);
  assert.equal(twice.diary[0].note, "перша");
});

test("writeEntry наступного дня додає другий запис", () => {
  const once = writeEntry(makeState(), "а");
  const next = writeEntry({ ...once, day: 2 }, "б");
  assert.deepEqual(
    next.diary.map((e) => e.day),
    [1, 2],
  );
});

test("readEntry повертає null для відсутнього дня", () => {
  assert.equal(readEntry(makeState({ diary: [entry(1)] }), 2, []), null);
});

test("readEntry чесно повертає записане, якщо правок немає", () => {
  const state = makeState({ diary: [entry(1, 4, 5, "ок")] });
  assert.deepEqual(readEntry(state, 1, []), {
    day: 1,
    fed: 4,
    pigs: 5,
    note: "ок",
    torn: false,
  });
});

test("правка з appearsOnDay 3 не діє на дні 2", () => {
  const lies = [{ appearsOnDay: 3, targetDay: 1, type: "set", field: "pigs", value: 4 }];
  const state = makeState({ day: 2, diary: [entry(1)] });
  assert.equal(readEntry(state, 1, lies).pigs, 5);
});

test("правка з appearsOnDay 3 діє на дні 3", () => {
  const lies = [{ appearsOnDay: 3, targetDay: 1, type: "set", field: "pigs", value: 4 }];
  const state = makeState({ day: 3, diary: [entry(1)] });
  assert.equal(readEntry(state, 1, lies).pigs, 4);
});

test("правка торкається лише свого targetDay", () => {
  const lies = [{ appearsOnDay: 3, targetDay: 1, type: "set", field: "fed", value: 0 }];
  const state = makeState({ day: 3, diary: [entry(1), entry(2)] });
  assert.equal(readEntry(state, 2, lies).fed, 5);
});

test("правка delta зменшує fed на значення delta", () => {
  const lies = [{ appearsOnDay: 3, targetDay: 2, type: "delta", field: "fed", delta: -1 }];
  const state = makeState({ day: 3, diary: [entry(2, 5, 5)] });
  const shown = readEntry(state, 2, lies);
  assert.equal(shown.fed, 4);
  assert.equal(shown.pigs, 5);
});

test("правка torn ставить torn true", () => {
  const lies = [{ appearsOnDay: 3, targetDay: 1, type: "torn" }];
  const state = makeState({ day: 3, diary: [entry(1)] });
  assert.equal(readEntry(state, 1, lies).torn, true);
});

test("порядок правок: set, потім delta, незалежно від порядку в масиві", () => {
  const lies = [
    { appearsOnDay: 1, targetDay: 1, type: "delta", field: "fed", delta: -1 },
    { appearsOnDay: 1, targetDay: 1, type: "set", field: "fed", value: 3 },
  ];
  const state = makeState({ day: 1, diary: [entry(1, 5, 5)] });
  assert.equal(readEntry(state, 1, lies).fed, 2);
});

test("правка torn лишає torn true навіть разом із set і delta", () => {
  const lies = [
    { appearsOnDay: 1, targetDay: 1, type: "torn" },
    { appearsOnDay: 1, targetDay: 1, type: "set", field: "pigs", value: 1 },
  ];
  const state = makeState({ day: 1, diary: [entry(1)] });
  assert.equal(readEntry(state, 1, lies).torn, true);
});

test("readEntry застосовує правки з state.diaryEdits", () => {
  const edit = { appearsOnDay: 2, targetDay: 1, type: "set", field: "pigs", value: 4 };
  const state = makeState({ day: 2, diary: [entry(1)], diaryEdits: [edit] });
  assert.equal(readEntry(state, 1, []).pigs, 4);
});

test("readEntry об'єднує правки з lies і diaryEdits", () => {
  const lie = { appearsOnDay: 2, targetDay: 1, type: "delta", field: "fed", delta: -1 };
  const edit = { appearsOnDay: 2, targetDay: 1, type: "set", field: "pigs", value: 4 };
  const state = makeState({ day: 2, diary: [entry(1, 5, 5)], diaryEdits: [edit] });
  const shown = readEntry(state, 1, [lie]);
  assert.equal(shown.fed, 4);
  assert.equal(shown.pigs, 4);
});

test("оригінал у state.diary не змінюється після readEntry з правками", () => {
  const lies = [
    { appearsOnDay: 3, targetDay: 1, type: "torn" },
    { appearsOnDay: 3, targetDay: 1, type: "set", field: "pigs", value: 1 },
    { appearsOnDay: 3, targetDay: 1, type: "delta", field: "fed", delta: -1 },
  ];
  const state = makeState({ day: 3, diary: [entry(1, 5, 5, "нотатка")] });
  const copy = structuredClone(state);
  readEntry(state, 1, lies);
  assert.deepEqual(state, copy);
  assert.deepEqual(state.diary[0], entry(1, 5, 5, "нотатка"));
});

test("formatEntry звичайного запису дає день, fed, pigs і нотатку", () => {
  const lines = formatEntry({ day: 2, fed: 5, pigs: 5, note: "тихо", torn: false });
  assert.deepEqual(lines, ["День 2", "Нагодував свиней: 5", "У хліві свиней: 5", "тихо"]);
});

test("formatEntry пропускає порожню нотатку", () => {
  const lines = formatEntry({ day: 2, fed: 5, pigs: 5, note: "", torn: false });
  assert.deepEqual(lines, ["День 2", "Нагодував свиней: 5", "У хліві свиней: 5"]);
});

test("formatEntry вирваної сторінки без цифр і нотатки", () => {
  const lines = formatEntry({ day: 1, fed: 5, pigs: 5, note: "секрет", torn: true });
  assert.deepEqual(lines, ["День 1", "Сторінку вирвано."]);
});

const deltaFed = (delta) => [{ appearsOnDay: 1, targetDay: 1, type: "delta", field: "fed", delta }];
const deltaPigs = (delta) => [
  { appearsOnDay: 1, targetDay: 1, type: "delta", field: "pigs", delta },
];

test("delta fed -1 при записаному fed 0 показує 1, а не -1", () => {
  const state = makeState({ diary: [entry(1, 0, 5)] });
  assert.equal(readEntry(state, 1, deltaFed(-1)).fed, 1);
});

test("delta fed +1 при fed рівному pigs показує pigs - 1", () => {
  const state = makeState({ diary: [entry(1, 5, 5)] });
  assert.equal(readEntry(state, 1, deltaFed(1)).fed, 4);
});

test("delta pigs -1 при pigs 0 показує 1", () => {
  const state = makeState({ diary: [entry(1, 0, 0)] });
  assert.equal(readEntry(state, 1, deltaPigs(-1)).pigs, 1);
});

test("delta fed -1 при fed 1 показує 0: нуль допустима межа", () => {
  const state = makeState({ diary: [entry(1, 1, 5)] });
  assert.equal(readEntry(state, 1, deltaFed(-1)).fed, 0);
});

test("delta pigs застосовується раніше за delta fed, навіть якщо fed-правка перша в масиві", () => {
  const lies = [...deltaFed(-1), ...deltaPigs(-2)];
  const state = makeState({ diary: [entry(1, 5, 5)] });
  const shown = readEntry(state, 1, lies);
  assert.equal(shown.pigs, 3);
  assert.equal(shown.fed, 3);
});

test("delta fed +1 при pigs 0 і fed 0: обидва варіанти поза межами, показує 0", () => {
  const state = makeState({ diary: [entry(1, 0, 0)] });
  assert.equal(readEntry(state, 1, deltaFed(1)).fed, 0);
});

test("delta fed +1 при показаному fed 7 і pigs 5: обидва варіанти поза межами, обмежує до 5", () => {
  const lies = [
    { appearsOnDay: 1, targetDay: 1, type: "set", field: "fed", value: 7 },
    ...deltaFed(1),
  ];
  const state = makeState({ diary: [entry(1, 5, 5)] });
  assert.equal(readEntry(state, 1, lies).fed, 5);
});
