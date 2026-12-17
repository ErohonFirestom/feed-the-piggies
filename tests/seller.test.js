import { test } from "node:test";
import assert from "node:assert/strict";
import { visitSeller, deliverPackage } from "../src/seller.js";
import { DAY_ENERGY, VILLAGE_COST, SELLER_SEEDS } from "../src/config.js";

function makeState(overrides = {}) {
  return {
    day: 5,
    phase: "day",
    energy: DAY_ENERGY,
    tired: false,
    knowledge: 0,
    pigs: [{ id: "p1", name: "Свиня 1", hunger: 0, alive: true, fedToday: false, odd: false }],
    diary: [],
    diaryEdits: [],
    choices: {},
    food: { clean: 0, strange: 0 },
    seeds: { clean: 0, strange: 0 },
    beds: [
      { seed: null, plantedDay: null },
      { seed: null, plantedDay: null },
    ],
    obedience: 0,
    seller: { owed: false, package: false },
    ...overrides,
  };
}

// visitSeller

test("перший візит: gives, дивне насіння +SELLER_SEEDS, owed true, енергія мінус VILLAGE_COST", () => {
  const { state, ok, outcome } = visitSeller(makeState());
  assert.equal(ok, true);
  assert.equal(outcome, "gives");
  assert.deepEqual(state.seeds, { clean: 0, strange: SELLER_SEEDS });
  assert.deepEqual(state.seller, { owed: true, package: false });
  assert.equal(state.energy, DAY_ENERGY - VILLAGE_COST);
});

test("gives додає до наявного дивного насіння і не чіпає чисте", () => {
  const { state } = visitSeller(makeState({ seeds: { clean: 3, strange: 1 } }));
  assert.deepEqual(state.seeds, { clean: 3, strange: 1 + SELLER_SEEDS });
});

test("другий візит при owed: asks, пакунок у руках, насіння не додається", () => {
  const before = makeState({
    seeds: { clean: 0, strange: SELLER_SEEDS },
    seller: { owed: true, package: false },
  });
  const { state, ok, outcome } = visitSeller(before);
  assert.equal(ok, true);
  assert.equal(outcome, "asks");
  assert.deepEqual(state.seller, { owed: true, package: true });
  assert.deepEqual(state.seeds, before.seeds);
  assert.equal(state.energy, DAY_ENERGY - VILLAGE_COST);
});

test("візит з пакунком: waiting, змінюється лише енергія", () => {
  const before = makeState({ seller: { owed: true, package: true } });
  const { state, ok, outcome } = visitSeller(before);
  assert.equal(ok, true);
  assert.equal(outcome, "waiting");
  assert.deepEqual(state, { ...before, energy: DAY_ENERGY - VILLAGE_COST });
});

test("візит при нестачі енергії дає ok false, outcome null і той самий об'єкт", () => {
  const before = makeState({ energy: VILLAGE_COST - 1 });
  const result = visitSeller(before);
  assert.equal(result.ok, false);
  assert.equal(result.outcome, null);
  assert.equal(result.state, before);
});

test("візит при енергії рівно VILLAGE_COST проходить і лишає 0", () => {
  const { state, ok } = visitSeller(makeState({ energy: VILLAGE_COST }));
  assert.equal(ok, true);
  assert.equal(state.energy, 0);
});

test("візит не у фазі day дає ok false, outcome null і той самий об'єкт", () => {
  for (const phase of ["morning", "write", "night", "end"]) {
    const before = makeState({ phase });
    const result = visitSeller(before);
    assert.equal(result.ok, false, phase);
    assert.equal(result.outcome, null, phase);
    assert.equal(result.state, before, phase);
  }
});

test("visitSeller не змінює переданий стан", () => {
  const before = makeState();
  const copy = structuredClone(before);
  const { state } = visitSeller(before);
  assert.deepEqual(before, copy);
  assert.notEqual(state, before);
});

test("послідовність: gives, asks, waiting, а після deliverPackage знову gives", () => {
  let state = makeState({ energy: 20 });
  const outcomes = [];
  let r = visitSeller(state);
  outcomes.push(r.outcome);
  r = visitSeller(r.state);
  outcomes.push(r.outcome);
  r = visitSeller(r.state);
  outcomes.push(r.outcome);
  assert.deepEqual(outcomes, ["gives", "asks", "waiting"]);
  assert.equal(r.state.seeds.strange, SELLER_SEEDS);

  r = deliverPackage(r.state);
  assert.equal(r.ok, true);
  r = visitSeller(r.state);
  assert.equal(r.outcome, "gives");
  assert.equal(r.state.seeds.strange, 2 * SELLER_SEEDS);
  state = r.state;
  assert.deepEqual(state.seller, { owed: true, package: false });
});

test("відмова не відносити пакунок: waiting не дає нового насіння", () => {
  let r = visitSeller(makeState({ energy: 20 }));
  r = visitSeller(r.state);
  const strangeBefore = r.state.seeds.strange;
  r = visitSeller(r.state);
  r = visitSeller(r.state);
  assert.equal(r.outcome, "waiting");
  assert.equal(r.state.seeds.strange, strangeBefore);
});

// deliverPackage

test("deliverPackage: покора +1, seller скинуто, енергія мінус 1, outcome delivered", () => {
  const before = makeState({ seller: { owed: true, package: true }, obedience: 1 });
  const { state, ok, outcome } = deliverPackage(before);
  assert.equal(ok, true);
  assert.equal(outcome, "delivered");
  assert.equal(state.obedience, 2);
  assert.deepEqual(state.seller, { owed: false, package: false });
  assert.equal(state.energy, DAY_ENERGY - 1);
});

test("deliverPackage без пакунка дає ok false, outcome null і той самий об'єкт", () => {
  for (const seller of [
    { owed: false, package: false },
    { owed: true, package: false },
  ]) {
    const before = makeState({ seller });
    const result = deliverPackage(before);
    assert.equal(result.ok, false);
    assert.equal(result.outcome, null);
    assert.equal(result.state, before);
  }
});

test("deliverPackage без енергії дає ok false і той самий об'єкт", () => {
  const before = makeState({ energy: 0, seller: { owed: true, package: true } });
  const result = deliverPackage(before);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("deliverPackage не у фазі day дає ok false і той самий об'єкт", () => {
  const before = makeState({ phase: "night", seller: { owed: true, package: true } });
  const result = deliverPackage(before);
  assert.equal(result.ok, false);
  assert.equal(result.state, before);
});

test("deliverPackage не змінює переданий стан і не чіпає насіння", () => {
  const before = makeState({
    seeds: { clean: 1, strange: 4 },
    seller: { owed: true, package: true },
  });
  const copy = structuredClone(before);
  const { state } = deliverPackage(before);
  assert.deepEqual(before, copy);
  assert.deepEqual(state.seeds, before.seeds);
});

test("data/seller.json: тексти gives, asks, waiting, delivered - непорожні рядки", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  const url = new URL("../data/seller.json", import.meta.url);
  assert.equal(existsSync(url), true, "data/seller.json відсутній");
  const data = JSON.parse(readFileSync(url, "utf8"));
  assert.deepEqual(Object.keys(data).sort(), ["asks", "delivered", "gives", "waiting"]);
  for (const key of Object.keys(data)) {
    assert.equal(typeof data[key], "string", key);
    assert.ok(data[key].trim().length > 0, key);
  }
});
