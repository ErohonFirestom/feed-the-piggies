import { test } from "node:test";
import assert from "node:assert/strict";
import { beginDay, endDay, finishNight, nextDay } from "../src/day.js";
import { DAY_ENERGY, TIRED_ENERGY, HUNGER_MAX, SLICE_DAYS } from "../src/config.js";

function makeState(overrides = {}) {
  return {
    day: 1,
    phase: "morning",
    energy: DAY_ENERGY,
    tired: false,
    knowledge: 0,
    pigs: [
      { id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: true },
      { id: "p2", name: "Свиня 2", hunger: 0, alive: true, fedToday: false },
    ],
    diary: [],
    diaryEdits: [],
    choices: {},
    ...overrides,
  };
}

test("beginDay переводить morning у day", () => {
  assert.equal(beginDay(makeState({ phase: "morning" })).phase, "day");
});

test("endDay переводить day у night", () => {
  assert.equal(endDay(makeState({ phase: "day" })).phase, "night");
});

test("finishNight переводить night у write", () => {
  assert.equal(finishNight(makeState({ phase: "night" })).phase, "write");
});

test("nextDay переводить write у morning наступного дня", () => {
  const state = nextDay(makeState({ phase: "write", day: 1 }));
  assert.equal(state.phase, "morning");
  assert.equal(state.day, 2);
});

test("переходи не змінюють переданий стан", () => {
  const cases = [
    [beginDay, "morning"],
    [endDay, "day"],
    [finishNight, "night"],
    [nextDay, "write"],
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
  for (const phase of ["morning", "night", "write", "end"]) {
    assert.throws(() => endDay(makeState({ phase })), phase);
  }
});

test("finishNight з неправильної фази кидає помилку", () => {
  for (const phase of ["morning", "day", "write", "end"]) {
    assert.throws(() => finishNight(makeState({ phase })), phase);
  }
});

test("nextDay з неправильної фази кидає помилку", () => {
  for (const phase of ["morning", "day", "night", "end"]) {
    assert.throws(() => nextDay(makeState({ phase })), phase);
  }
});

test("nextDay ставить energy DAY_ENERGY, коли не втомлений", () => {
  const state = nextDay(makeState({ phase: "write", energy: 0, tired: false }));
  assert.equal(state.energy, DAY_ENERGY);
});

test("nextDay ставить TIRED_ENERGY, коли tired, і скидає tired", () => {
  const state = nextDay(makeState({ phase: "write", energy: 0, tired: true }));
  assert.equal(state.energy, TIRED_ENERGY);
  assert.equal(state.tired, false);
});

test("nextDay застосовує голод: негодована свиня голодніша, fedToday скинуто", () => {
  const state = nextDay(makeState({ phase: "write" }));
  assert.equal(state.pigs[0].hunger, 0);
  assert.equal(state.pigs[1].hunger, 1);
  assert.ok(state.pigs.every((p) => p.fedToday === false));
});

test("nextDay не піднімає голод вище HUNGER_MAX", () => {
  const before = makeState({ phase: "write" });
  before.pigs[1].hunger = HUNGER_MAX;
  assert.equal(nextDay(before).pigs[1].hunger, HUNGER_MAX);
});

test("nextDay з останнього дня SLICE_DAYS дає фазу end і день SLICE_DAYS + 1", () => {
  const state = nextDay(makeState({ phase: "write", day: SLICE_DAYS }));
  assert.equal(state.day, SLICE_DAYS + 1);
  assert.equal(state.phase, "end");
});

test("nextDay з дня SLICE_DAYS - 1 ще дає morning", () => {
  const state = nextDay(makeState({ phase: "write", day: SLICE_DAYS - 1 }));
  assert.equal(state.day, SLICE_DAYS);
  assert.equal(state.phase, "morning");
});
