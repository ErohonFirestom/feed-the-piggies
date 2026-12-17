import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, serialize, deserialize, save, load } from "../src/state.js";
import * as config from "../src/config.js";

const { DAY_ENERGY, SAVE_KEY, BEDS, START_FOOD, UNCLE_SEEDS } = config;

const pigsData = [
  { id: "p1", name: "Свиня 1" },
  { id: "p2", name: "Свиня 2" },
];

function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
  };
}

test("createState дає стан дня 1 у фазі morning", () => {
  const state = createState(pigsData);
  assert.equal(state.day, 1);
  assert.equal(state.phase, "morning");
  assert.equal(state.energy, DAY_ENERGY);
  assert.equal(state.tired, false);
  assert.equal(state.knowledge, 0);
  assert.deepEqual(state.diary, []);
  assert.deepEqual(state.diaryEdits, []);
  assert.deepEqual(state.choices, {});
});

test("createState робить свиней живими, ситими і негодованими", () => {
  const state = createState(pigsData);
  assert.deepEqual(state.pigs, [
    { id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: false, odd: false },
    { id: "p2", name: "Свиня 2", hunger: 0, alive: true, fedToday: false, odd: false },
  ]);
});

test("createState дає їжу, насіння, порожні грядки, покору і продавця зі специфікації", () => {
  const state = createState(pigsData);
  assert.deepEqual(state.food, { clean: START_FOOD, strange: 0 });
  assert.deepEqual(state.seeds, { clean: UNCLE_SEEDS, strange: 0 });
  assert.equal(state.beds.length, BEDS);
  assert.deepEqual(
    state.beds,
    Array.from({ length: BEDS }, () => ({ seed: null, plantedDay: null })),
  );
  assert.equal(state.obedience, 0);
  assert.deepEqual(state.seller, { owed: false, package: false });
});

test("createState не змінює переданий масив pigsData", () => {
  const copy = structuredClone(pigsData);
  createState(pigsData);
  assert.deepEqual(pigsData, copy);
});

test("serialize повертає рядок JSON", () => {
  const text = serialize(createState(pigsData));
  assert.equal(typeof text, "string");
  assert.doesNotThrow(() => JSON.parse(text));
});

test("deserialize повертає той самий стан після serialize", () => {
  const state = createState(pigsData);
  state.day = 2;
  state.diary.push({ day: 1, fed: 2, pigs: 2, note: "ок" });
  assert.deepEqual(deserialize(serialize(state)), state);
});

test("deserialize повертає null для тексту, що не є JSON", () => {
  assert.equal(deserialize("не json"), null);
});

test("deserialize повертає null для об'єкта без pigs", () => {
  assert.equal(deserialize(JSON.stringify({ day: 1, diary: [] })), null);
});

test("deserialize повертає null для об'єкта без day", () => {
  assert.equal(deserialize(JSON.stringify({ pigs: [], diary: [] })), null);
});

test("deserialize повертає null для об'єкта без diary", () => {
  assert.equal(deserialize(JSON.stringify({ day: 1, pigs: [] })), null);
});

test("deserialize повертає null для стану v1 без нових ключів", () => {
  const v1 = createState(pigsData);
  for (const key of ["food", "seeds", "beds", "obedience", "seller"]) delete v1[key];
  assert.equal(deserialize(JSON.stringify(v1)), null);
});

test("load повертає null, якщо під SAVE_KEY лежить стан без нових ключів", () => {
  const storage = fakeStorage();
  const old = createState(pigsData);
  delete old.seller;
  storage.setItem(SAVE_KEY, JSON.stringify(old));
  assert.equal(load(storage), null);
});

test("збереження й завантаження зберігає насіння, грядки, покору і продавця", () => {
  const storage = fakeStorage();
  const state = createState(pigsData);
  state.seeds = { clean: 3, strange: 4 };
  state.beds[1] = { seed: "strange", plantedDay: 2 };
  state.food = { clean: 0, strange: 5 };
  state.obedience = 2;
  state.seller = { owed: true, package: true };
  state.pigs[0].odd = true;
  save(state, storage);
  assert.deepEqual(load(storage), state);
});

test("save пише серіалізований стан під SAVE_KEY", () => {
  const storage = fakeStorage();
  const state = createState(pigsData);
  save(state, storage);
  assert.equal(storage.map.get(SAVE_KEY), serialize(state));
});

test("load повертає стан, збережений через save", () => {
  const storage = fakeStorage();
  const state = createState(pigsData);
  state.knowledge = 1;
  save(state, storage);
  assert.deepEqual(load(storage), state);
});

test("load без запису повертає null", () => {
  assert.equal(load(fakeStorage()), null);
});

test("load зіпсованого запису повертає null", () => {
  const storage = fakeStorage();
  storage.setItem(SAVE_KEY, "{зламано");
  assert.equal(load(storage), null);
});

test("deserialize повертає null, якщо бракує будь-якого ключа стану", () => {
  for (const key of [
    "phase", "energy", "tired", "knowledge", "diaryEdits", "choices",
    "food", "seeds", "beds", "obedience", "seller",
  ]) {
    const broken = createState(pigsData);
    delete broken[key];
    assert.equal(deserialize(JSON.stringify(broken)), null, key);
  }
});
