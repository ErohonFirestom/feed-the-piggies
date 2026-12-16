import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, serialize, deserialize, save, load } from "../src/state.js";
import { DAY_ENERGY, SAVE_KEY } from "../src/config.js";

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
    { id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: false },
    { id: "p2", name: "Свиня 2", hunger: 0, alive: true, fedToday: false },
  ]);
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
  for (const key of ["phase", "energy", "tired", "knowledge", "diaryEdits", "choices"]) {
    const broken = createState(pigsData);
    delete broken[key];
    assert.equal(deserialize(JSON.stringify(broken)), null, key);
  }
});
