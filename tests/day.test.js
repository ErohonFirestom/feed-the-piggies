import { test } from "node:test";
import assert from "node:assert/strict";
import { beginDay, endDay, goToSleep, nextDay } from "../src/day.js";
import { DAY_ENERGY, TIRED_ENERGY, HUNGER_MAX, SLICE_DAYS } from "../src/config.js";

function makeState(overrides = {}) {
  return {
    day: 1,
    phase: "morning",
    energy: DAY_ENERGY,
    tired: false,
    knowledge: 0,
    pigs: [
      { id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: true, odd: false },
      { id: "p2", name: "Свиня 2", hunger: 0, alive: true, fedToday: false, odd: false },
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

test("beginDay переводить morning у day", () => {
  assert.equal(beginDay(makeState({ phase: "morning" })).phase, "day");
});

test("endDay переводить day у write", () => {
  assert.equal(endDay(makeState({ phase: "day" })).phase, "write");
});

test("goToSleep переводить write у night", () => {
  assert.equal(goToSleep(makeState({ phase: "write" })).phase, "night");
});

test("nextDay переводить night у morning наступного дня", () => {
  const state = nextDay(makeState({ phase: "night", day: 1 }));
  assert.equal(state.phase, "morning");
  assert.equal(state.day, 2);
});

test("переходи не змінюють переданий стан", () => {
  const cases = [
    [beginDay, "morning"],
    [endDay, "day"],
    [goToSleep, "write"],
    [nextDay, "night"],
  ];
  for (const [fn, phase] of cases) {
    const before = makeState({ phase });
    const copy = structuredClone(before);
    fn(before);
    assert.deepEqual(before, copy, fn.name);
  }
});

test("beginDay з неправильної фази кидає помилку", () => {
  for (const phase of ["day", "night", "write", "end"]) {
    assert.throws(() => beginDay(makeState({ phase })), phase);
  }
});

test("endDay з неправильної фази кидає помилку", () => {
  for (const phase of ["morning", "write", "night", "end"]) {
    assert.throws(() => endDay(makeState({ phase })), phase);
  }
});

test("goToSleep з неправильної фази кидає помилку", () => {
  for (const phase of ["morning", "day", "night", "end"]) {
    assert.throws(() => goToSleep(makeState({ phase })), phase);
  }
});

test("nextDay з неправильної фази кидає помилку", () => {
  for (const phase of ["morning", "day", "write", "end"]) {
    assert.throws(() => nextDay(makeState({ phase })), phase);
  }
});

test("nextDay ставить energy DAY_ENERGY, коли не втомлений", () => {
  const state = nextDay(makeState({ phase: "night", energy: 0, tired: false }));
  assert.equal(state.energy, DAY_ENERGY);
});

test("nextDay ставить TIRED_ENERGY, коли tired, і скидає tired", () => {
  const state = nextDay(makeState({ phase: "night", energy: 0, tired: true }));
  assert.equal(state.energy, TIRED_ENERGY);
  assert.equal(state.tired, false);
});

test("nextDay застосовує голод: негодована свиня голодніша, fedToday скинуто", () => {
  const state = nextDay(makeState({ phase: "night" }));
  assert.equal(state.pigs[0].hunger, 0);
  assert.equal(state.pigs[1].hunger, 1);
  assert.ok(state.pigs.every((p) => p.fedToday === false));
});

test("nextDay не піднімає голод вище HUNGER_MAX", () => {
  const before = makeState({ phase: "night" });
  before.pigs[1].hunger = HUNGER_MAX;
  assert.equal(nextDay(before).pigs[1].hunger, HUNGER_MAX);
});

test("nextDay з останнього дня SLICE_DAYS дає фазу end і день SLICE_DAYS + 1", () => {
  const state = nextDay(makeState({ phase: "night", day: SLICE_DAYS }));
  assert.equal(state.day, SLICE_DAYS + 1);
  assert.equal(state.phase, "end");
});

test("nextDay з дня SLICE_DAYS - 1 ще дає morning", () => {
  const state = nextDay(makeState({ phase: "night", day: SLICE_DAYS - 1 }));
  assert.equal(state.day, SLICE_DAYS);
  assert.equal(state.phase, "morning");
});

test("межі зрізу: дні 3-8 ще не кінець", () => {
  for (const day of [3, 4, 5, 6, 7, 8]) {
    const state = nextDay(makeState({ phase: "night", day: day - 1 }));
    assert.equal(state.day, day);
    assert.equal(state.phase, "morning", `день ${day}`);
  }
});

test("межі зрізу: після ночі дня 7 ще morning, а після ночі дня 8 фаза end, день 9", () => {
  const day7 = nextDay(makeState({ phase: "night", day: 7 }));
  assert.equal(day7.day, 8);
  assert.equal(day7.phase, "morning");
  const state = nextDay(makeState({ phase: "night", day: 8 }));
  assert.equal(state.day, 9);
  assert.equal(state.phase, "end");
});

test("nextDay не чіпає їжу, насіння, грядки, покору і продавця", () => {
  const before = makeState({ phase: "night" });
  before.beds[0] = { seed: "clean", plantedDay: 1 };
  before.seller = { owed: true, package: false };
  before.obedience = 1;
  const after = nextDay(before);
  for (const key of ["food", "seeds", "beds", "obedience", "seller"]) {
    assert.deepEqual(after[key], before[key], key);
  }
});
