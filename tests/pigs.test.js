import { test } from "node:test";
import assert from "node:assert/strict";
import { alivePigs, feedPig, applyHunger } from "../src/pigs.js";
import { DAY_ENERGY, HUNGER_MAX } from "../src/config.js";

function makeState(overrides = {}) {
  return {
    day: 1,
    phase: "day",
    energy: DAY_ENERGY,
    tired: false,
    knowledge: 0,
    pigs: [
      { id: "p1", name: "Свиня 1", hunger: 1, alive: true, fedToday: false, odd: false },
      { id: "p2", name: "Свиня 2", hunger: 0, alive: true, fedToday: false, odd: false },
      { id: "p3", name: "Свиня 3", hunger: 2, alive: false, fedToday: false, odd: false },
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

const find = (state, id) => state.pigs.find((p) => p.id === id);

test("alivePigs повертає лише живих свиней", () => {
  assert.deepEqual(
    alivePigs(makeState()).map((p) => p.id),
    ["p1", "p2"],
  );
});

test("alivePigs повертає порожній масив, коли живих немає", () => {
  const state = makeState();
  state.pigs.forEach((p) => {
    p.alive = false;
  });
  assert.deepEqual(alivePigs(state), []);
});

test("feedPig годує свиню: fedToday, hunger 0, energy мінус 1", () => {
  const { state, ok } = feedPig(makeState(), "p1");
  assert.equal(ok, true);
  assert.equal(find(state, "p1").fedToday, true);
  assert.equal(find(state, "p1").hunger, 0);
  assert.equal(state.energy, DAY_ENERGY - 1);
});

test("feedPig споживає чисту їжу і не чіпає strange, поки є clean", () => {
  const { state } = feedPig(makeState({ food: { clean: 2, strange: 3 } }), "p1");
  assert.deepEqual(state.food, { clean: 1, strange: 3 });
  assert.equal(find(state, "p1").odd, false);
});

test("feedPig споживає strange, коли clean нема, і ставить odd = true", () => {
  const { state, ok } = feedPig(makeState({ food: { clean: 0, strange: 2 } }), "p1");
  assert.equal(ok, true);
  assert.deepEqual(state.food, { clean: 0, strange: 1 });
  assert.equal(find(state, "p1").odd, true);
});

test("odd лишається true назавжди, навіть коли свиню потім годують чистим", () => {
  let state = makeState({ food: { clean: 0, strange: 1 } });
  state = feedPig(state, "p1").state;
  state = applyHunger(state);
  state.food = { clean: 5, strange: 0 };
  state.phase = "day";
  state = feedPig(state, "p1").state;
  assert.equal(find(state, "p1").odd, true);
});

test("feedPig без їжі дає ok false і той самий об'єкт", () => {
  const before = makeState({ food: { clean: 0, strange: 0 } });
  const result = feedPig(before, "p1");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("feedPig з останньою одиницею їжі годує і лишає food 0", () => {
  const { state, ok } = feedPig(makeState({ food: { clean: 1, strange: 0 } }), "p1");
  assert.equal(ok, true);
  assert.deepEqual(state.food, { clean: 0, strange: 0 });
});

test("feedPig не змінює переданий стан", () => {
  const before = makeState();
  const copy = structuredClone(before);
  const { state } = feedPig(before, "p1");
  assert.deepEqual(before, copy);
  assert.notEqual(state, before);
});

test("feedPig не чіпає інших свиней", () => {
  const { state } = feedPig(makeState(), "p1");
  assert.deepEqual(find(state, "p2"), makeState().pigs[1]);
});

test("feedPig мертвої свині дає ok false і той самий об'єкт", () => {
  const before = makeState();
  const result = feedPig(before, "p3");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("feedPig уже нагодованої свині дає ok false і той самий об'єкт", () => {
  const before = feedPig(makeState(), "p1").state;
  const result = feedPig(before, "p1");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("feedPig при energy 0 дає ok false і той самий об'єкт", () => {
  const before = makeState({ energy: 0 });
  const result = feedPig(before, "p1");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("feedPig не у фазі day дає ok false і той самий об'єкт", () => {
  for (const phase of ["morning", "night", "write", "end"]) {
    const before = makeState({ phase });
    const result = feedPig(before, "p1");
    assert.equal(result.ok, false, phase);
    assert.equal(result.state, before, phase);
  }
});

test("feedPig при energy 1 годує і лишає energy 0", () => {
  const { state, ok } = feedPig(makeState({ energy: 1 }), "p1");
  assert.equal(ok, true);
  assert.equal(state.energy, 0);
});

test("feedPig невідомого id дає ok false і той самий об'єкт", () => {
  const before = makeState();
  const result = feedPig(before, "p99");
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("applyHunger додає 1 голоду негодованій живій свині", () => {
  const state = applyHunger(makeState());
  assert.equal(find(state, "p1").hunger, 2);
  assert.equal(find(state, "p2").hunger, 1);
});

test("applyHunger не збільшує голод нагодованої свині", () => {
  const fed = feedPig(makeState(), "p1").state;
  assert.equal(find(applyHunger(fed), "p1").hunger, 0);
});

test("applyHunger не піднімає голод вище HUNGER_MAX", () => {
  const before = makeState();
  find(before, "p1").hunger = HUNGER_MAX;
  assert.equal(find(applyHunger(before), "p1").hunger, HUNGER_MAX);
});

test("applyHunger скидає fedToday у всіх свиней", () => {
  const fed = feedPig(makeState(), "p1").state;
  assert.ok(applyHunger(fed).pigs.every((p) => p.fedToday === false));
});

test("applyHunger не чіпає голод мертвої свині", () => {
  assert.equal(find(applyHunger(makeState()), "p3").hunger, 2);
});

test("applyHunger не змінює переданий стан", () => {
  const before = makeState();
  const copy = structuredClone(before);
  applyHunger(before);
  assert.deepEqual(before, copy);
});
