import { test } from "node:test";
import assert from "node:assert/strict";
import { plantBed, bedReady, harvestBed } from "../src/garden.js";
import { DAY_ENERGY, YIELD } from "../src/config.js";

const EMPTY = { seed: null, plantedDay: null };

function makeState(overrides = {}) {
  return {
    day: 2,
    phase: "day",
    energy: DAY_ENERGY,
    tired: false,
    knowledge: 0,
    pigs: [{ id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: false, odd: false }],
    diary: [],
    diaryEdits: [],
    choices: {},
    food: { clean: 0, strange: 0 },
    seeds: { clean: 4, strange: 2 },
    beds: [{ ...EMPTY }, { ...EMPTY }],
    obedience: 0,
    seller: { owed: false, package: false },
    ...overrides,
  };
}

const planted = (seed, plantedDay) => ({ seed, plantedDay });

// plantBed

test("plantBed садить чисте насіння: грядка заповнена, насіння мінус 1, енергія мінус 1", () => {
  const { state, ok } = plantBed(makeState(), 0, "clean");
  assert.equal(ok, true);
  assert.deepEqual(state.beds[0], planted("clean", 2));
  assert.deepEqual(state.beds[1], EMPTY);
  assert.deepEqual(state.seeds, { clean: 3, strange: 2 });
  assert.equal(state.energy, DAY_ENERGY - 1);
});

test("plantBed садить дивне насіння і списує саме strange", () => {
  const { state, ok } = plantBed(makeState(), 1, "strange");
  assert.equal(ok, true);
  assert.deepEqual(state.beds[1], planted("strange", 2));
  assert.deepEqual(state.seeds, { clean: 4, strange: 1 });
});

test("plantBed не змінює переданий стан", () => {
  const before = makeState();
  const copy = structuredClone(before);
  const { state } = plantBed(before, 0, "clean");
  assert.deepEqual(before, copy);
  assert.notEqual(state, before);
});

test("plantBed не у фазі day дає ok false і той самий об'єкт", () => {
  for (const phase of ["morning", "write", "night", "end"]) {
    const before = makeState({ phase });
    const result = plantBed(before, 0, "clean");
    assert.equal(result.ok, false, phase);
    assert.equal(result.state, before, phase);
  }
});

test("plantBed у зайняту грядку дає ok false і той самий об'єкт", () => {
  const before = makeState({ beds: [planted("clean", 1), { ...EMPTY }] });
  const result = plantBed(before, 0, "strange");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("plantBed без насіння цього типу дає ok false і той самий об'єкт", () => {
  const before = makeState({ seeds: { clean: 0, strange: 3 } });
  const result = plantBed(before, 0, "clean");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("plantBed з останнім насінням садить і лишає 0", () => {
  const { state, ok } = plantBed(makeState({ seeds: { clean: 1, strange: 0 } }), 0, "clean");
  assert.equal(ok, true);
  assert.deepEqual(state.seeds, { clean: 0, strange: 0 });
});

test("plantBed при energy 0 дає ok false і той самий об'єкт", () => {
  const before = makeState({ energy: 0 });
  const result = plantBed(before, 0, "clean");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("plantBed при energy 1 садить і лишає energy 0", () => {
  const { state, ok } = plantBed(makeState({ energy: 1 }), 0, "clean");
  assert.equal(ok, true);
  assert.equal(state.energy, 0);
});

test("plantBed з невідомим bedIndex дає ok false і той самий об'єкт", () => {
  for (const index of [2, 99, -1]) {
    const before = makeState();
    const result = plantBed(before, index, "clean");
    assert.equal(result.ok, false, String(index));
    assert.equal(result.state, before, String(index));
  }
});

// bedReady

test("bedReady: посаджене сьогодні ще не готове", () => {
  const state = makeState({ day: 2, beds: [planted("clean", 2), { ...EMPTY }] });
  assert.equal(bedReady(state, 0), false);
});

test("bedReady: посаджене вчора готове", () => {
  const state = makeState({ day: 3, beds: [planted("clean", 2), { ...EMPTY }] });
  assert.equal(bedReady(state, 0), true);
});

test("bedReady: посаджене давно теж готове", () => {
  const state = makeState({ day: 5, beds: [planted("strange", 2), { ...EMPTY }] });
  assert.equal(bedReady(state, 0), true);
});

test("bedReady: порожня грядка не готова", () => {
  assert.equal(bedReady(makeState({ day: 4 }), 1), false);
});

test("bedReady після plantBed: того ж дня false", () => {
  const { state } = plantBed(makeState(), 0, "clean");
  assert.equal(bedReady(state, 0), false);
});

// harvestBed

test("harvestBed збирає YIELD чистої їжі і звільняє грядку", () => {
  const before = makeState({ day: 3, beds: [planted("clean", 2), { ...EMPTY }] });
  const { state, ok } = harvestBed(before, 0, false);
  assert.equal(ok, true);
  assert.deepEqual(state.food, { clean: YIELD, strange: 0 });
  assert.deepEqual(state.beds[0], EMPTY);
  assert.deepEqual(state.seeds, before.seeds);
  assert.equal(state.energy, DAY_ENERGY - 1);
});

test("harvestBed додає до наявної їжі, а не замінює її", () => {
  const before = makeState({
    day: 3,
    food: { clean: 2, strange: 1 },
    beds: [planted("clean", 2), { ...EMPTY }],
  });
  const { state } = harvestBed(before, 0, false);
  assert.deepEqual(state.food, { clean: 2 + YIELD, strange: 1 });
});

test("harvestBed з keepSeed === true: уся грядка йде на насіння (+2), корму 0", () => {
  const before = makeState({ day: 3, beds: [planted("clean", 2), { ...EMPTY }] });
  const { state, ok } = harvestBed(before, 0, true);
  assert.equal(ok, true);
  assert.deepEqual(state.food, { clean: 0, strange: 0 });
  assert.deepEqual(state.seeds, { clean: before.seeds.clean + 2, strange: before.seeds.strange });
  assert.deepEqual(state.beds[0], EMPTY);
  assert.equal(state.energy, DAY_ENERGY - 1);
});

test("harvestBed: дивне насіння дає лише дивну їжу", () => {
  const before = makeState({ day: 3, beds: [{ ...EMPTY }, planted("strange", 1)] });
  const { state } = harvestBed(before, 1, false);
  assert.deepEqual(state.food, { clean: 0, strange: YIELD });
});

test("harvestBed з keepSeed на дивній грядці повертає лише дивне насіння", () => {
  const before = makeState({ day: 3, beds: [{ ...EMPTY }, planted("strange", 1)] });
  const { state } = harvestBed(before, 1, true);
  assert.deepEqual(state.food, { clean: 0, strange: 0 });
  assert.deepEqual(state.seeds, { clean: before.seeds.clean, strange: before.seeds.strange + 2 });
});

for (const value of ["false", "true", 1, undefined, null]) {
  test(`harvestBed з keepSeed ${JSON.stringify(value) ?? "undefined"} (не строго true) - звичайний збір YIELD у корм`, () => {
    const before = makeState({ day: 3, beds: [planted("clean", 2), { ...EMPTY }] });
    const { state, ok } = harvestBed(before, 0, value);
    assert.equal(ok, true);
    assert.deepEqual(state.food, { clean: YIELD, strange: 0 });
    assert.deepEqual(state.seeds, before.seeds);
  });
}

test("harvestBed неготової грядки (посаджено сьогодні) дає ok false і той самий об'єкт", () => {
  const before = makeState({ day: 2, beds: [planted("clean", 2), { ...EMPTY }] });
  const result = harvestBed(before, 0, false);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("harvestBed порожньої грядки дає ok false і той самий об'єкт", () => {
  const before = makeState({ day: 4 });
  const result = harvestBed(before, 0, false);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("harvestBed не у фазі day дає ok false і той самий об'єкт", () => {
  const before = makeState({ phase: "write", day: 3, beds: [planted("clean", 2), { ...EMPTY }] });
  const result = harvestBed(before, 0, false);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("harvestBed при energy 0 дає ok false і той самий об'єкт", () => {
  const before = makeState({ energy: 0, day: 3, beds: [planted("clean", 2), { ...EMPTY }] });
  const result = harvestBed(before, 0, false);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("harvestBed з невідомим bedIndex дає ok false і той самий об'єкт", () => {
  const before = makeState({ day: 3, beds: [planted("clean", 2), planted("clean", 2)] });
  const result = harvestBed(before, 5, false);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("harvestBed не змінює переданий стан і не чіпає сусідню грядку", () => {
  const before = makeState({ day: 3, beds: [planted("clean", 2), planted("strange", 2)] });
  const copy = structuredClone(before);
  const { state } = harvestBed(before, 0, true);
  assert.deepEqual(before, copy);
  assert.deepEqual(state.beds[1], planted("strange", 2));
});
