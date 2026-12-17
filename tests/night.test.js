import { test } from "node:test";
import assert from "node:assert/strict";
import { eventForNight, resolveEvent } from "../src/night.js";

const event = {
  id: "barn-sound",
  night: 2,
  title: "Звук",
  text: "Вереск",
  intervene: { text: "Укус", knowledge: 1 },
  ignore: { text: "Тиша" },
};

function makeState(overrides = {}) {
  return {
    day: 2,
    phase: "night",
    energy: 0,
    tired: false,
    knowledge: 0,
    pigs: [
      { id: "p1", name: "Свиня 1", hunger: 1, alive: true, fedToday: false, odd: false },
      { id: "p2", name: "Свиня 2", hunger: 2, alive: true, fedToday: false, odd: false },
      { id: "p3", name: "Свиня 3", hunger: 2, alive: true, fedToday: false, odd: false },
      { id: "p4", name: "Свиня 4", hunger: 0, alive: true, fedToday: false, odd: false },
      { id: "p5", name: "Свиня 5", hunger: 0, alive: true, fedToday: false, odd: false },
    ],
    diary: [
      { day: 1, fed: 5, pigs: 5, note: "" },
      { day: 2, fed: 5, pigs: 5, note: "" },
    ],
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

const aliveIds = (state) => state.pigs.filter((p) => p.alive).map((p) => p.id);

test("eventForNight повертає подію з night, що дорівнює дню", () => {
  assert.equal(eventForNight(2, [event]), event);
});

test("eventForNight повертає null на тиху ніч", () => {
  assert.equal(eventForNight(1, [event]), null);
});

test("eventForNight повертає null для порожнього списку подій", () => {
  assert.equal(eventForNight(2, []), null);
});

test("resolveEvent intervene додає knowledge з події", () => {
  assert.equal(resolveEvent(makeState(), event, "intervene").knowledge, 1);
});

test("resolveEvent intervene ставить tired true", () => {
  assert.equal(resolveEvent(makeState(), event, "intervene").tired, true);
});

test("resolveEvent intervene не вбиває свиней і не додає правок", () => {
  const state = resolveEvent(makeState(), event, "intervene");
  assert.equal(aliveIds(state).length, 5);
  assert.deepEqual(state.diaryEdits, []);
});

test("resolveEvent записує choices для обох виборів", () => {
  assert.equal(resolveEvent(makeState(), event, "intervene").choices["barn-sound"], "intervene");
  assert.equal(resolveEvent(makeState(), event, "ignore").choices["barn-sound"], "ignore");
});

test("resolveEvent ignore вбиває найголоднішу свиню, рівність дає першу зі списку", () => {
  const state = resolveEvent(makeState(), event, "ignore");
  assert.deepEqual(aliveIds(state), ["p1", "p3", "p4", "p5"]);
});

test("resolveEvent ignore не вбиває вже мертву свиню", () => {
  const before = makeState();
  before.pigs[1].alive = false;
  const state = resolveEvent(before, event, "ignore");
  assert.deepEqual(aliveIds(state), ["p1", "p4", "p5"]);
});

test("resolveEvent ignore не додає knowledge і tired", () => {
  const state = resolveEvent(makeState(), event, "ignore");
  assert.equal(state.knowledge, 0);
  assert.equal(state.tired, false);
});

test("resolveEvent ignore додає set-правку pigs для кожного запису з appearsOnDay day+1", () => {
  const state = resolveEvent(makeState(), event, "ignore");
  assert.deepEqual(state.diaryEdits, [
    { appearsOnDay: 3, targetDay: 1, type: "set", field: "pigs", value: 4 },
    { appearsOnDay: 3, targetDay: 2, type: "set", field: "pigs", value: 4 },
  ]);
});

test("resolveEvent ignore без записів не додає правок", () => {
  const state = resolveEvent(makeState({ diary: [] }), event, "ignore");
  assert.deepEqual(state.diaryEdits, []);
});

test("resolveEvent ignore не змінює оригінальні записи щоденника", () => {
  const before = makeState();
  const state = resolveEvent(before, event, "ignore");
  assert.deepEqual(state.diary, before.diary);
});

test("resolveEvent не змінює переданий стан", () => {
  for (const choice of ["intervene", "ignore"]) {
    const before = makeState();
    const copy = structuredClone(before);
    resolveEvent(before, event, choice);
    assert.deepEqual(before, copy, choice);
  }
});

test("resolveEvent з невідомим choice кидає помилку", () => {
  assert.throws(() => resolveEvent(makeState(), event, "run"));
});

test("resolveEvent поза фазою night кидає помилку і не змінює стан", () => {
  for (const phase of ["day", "write", "morning"]) {
    const before = makeState({ phase });
    const copy = structuredClone(before);
    assert.throws(() => resolveEvent(before, event, "ignore"), undefined, phase);
    assert.deepEqual(before, copy, phase);
  }
});

test("повторний resolveEvent тієї ж події кидає помилку і не вбиває другу свиню", () => {
  const once = resolveEvent(makeState(), event, "ignore");
  const copy = structuredClone(once);
  assert.throws(() => resolveEvent(once, event, "ignore"));
  assert.deepEqual(once, copy);
  assert.equal(aliveIds(once).length, 4);
});
