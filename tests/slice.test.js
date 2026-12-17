import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createState } from "../src/state.js";
import { feedPig, alivePigs } from "../src/pigs.js";
import { writeEntry, readEntry, formatEntry } from "../src/diary.js";
import { eventForNight, resolveEvent } from "../src/night.js";
import { beginDay, endDay, goToSleep, nextDay } from "../src/day.js";
import { visitSeller, deliverPackage } from "../src/seller.js";
import * as config from "../src/config.js";

const { DAY_ENERGY, TIRED_ENERGY, SLICE_DAYS, BEDS, UNCLE_SEEDS } = config;

const readJson = (name) =>
  JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8"));
const pigsData = readJson("pigs.json");
const lies = readJson("lies.json");
const events = readJson("events.json");

// Старі перевірки газлайтнінгу не про їжу: даємо корму з запасом.
function richState() {
  const state = createState(pigsData);
  state.food = { clean: 100, strange: 0 };
  return state;
}

// Грає один день: годує feedCount свиней, ввечері пише запис, лягає спати,
// вночі застосовує подію (якщо є), потім nextDay.
function playDay(start, { feedCount, choice, note = "" }) {
  let state = beginDay(start);
  for (const pig of alivePigs(state).slice(0, feedCount)) {
    state = feedPig(state, pig.id).state;
  }
  state = endDay(state);
  state = writeEntry(state, note);
  state = goToSleep(state);
  const event = eventForNight(state.day, events);
  if (event) state = resolveEvent(state, event, choice);
  return nextDay(state);
}

test("дані зрізу: 5 свиней, 2 брехні дня 3, одна подія barn-sound у ніч 2", () => {
  assert.equal(pigsData.length, 5);
  assert.deepEqual(
    pigsData.map((p) => p.id),
    ["p1", "p2", "p3", "p4", "p5"],
  );
  assert.equal(lies.length, 2);
  assert.ok(lies.every((l) => l.appearsOnDay === 3));
  assert.equal(events.length, 1);
  assert.equal(events[0].id, "barn-sound");
  assert.equal(events[0].night, 2);
});

test("дні 1 і 2 читаються чесно: рівно те, що записав гравець", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5, note: "день один" });
  assert.equal(state.day, 2);
  assert.deepEqual(readEntry(state, 1, lies), {
    day: 1,
    fed: 5,
    pigs: 5,
    note: "день один",
    torn: false,
  });
  // День 2 перевіряємо у фазі night, до nextDay: брехня дня 3 ще не діє.
  state = beginDay(state);
  for (const pig of alivePigs(state).slice(0, 4)) {
    state = feedPig(state, pig.id).state;
  }
  state = writeEntry(goToSleep(endDay(state)), "день два");
  assert.equal(state.phase, "night");
  assert.equal(state.day, 2);
  assert.deepEqual(readEntry(state, 2, lies), {
    day: 2,
    fed: 4,
    pigs: 5,
    note: "день два",
    torn: false,
  });
});

test("чесний день 2 перед ніччю: запис дня 1 ще не торн", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  assert.equal(readEntry(state, 1, lies).torn, false);
  assert.deepEqual(formatEntry(readEntry(state, 1, lies)).slice(0, 3), [
    "День 1",
    "Нагодував свиней: 5",
    "У хліві свиней: 5",
  ]);
});

test("вранці дня 3 запис дня 1 вирваний, а день 2 показує fed на 1 менше", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5, note: "один" });
  state = playDay(state, { feedCount: 5, choice: "intervene", note: "два" });
  assert.equal(state.day, 3);
  assert.equal(state.phase, "morning");

  const first = readEntry(state, 1, lies);
  assert.equal(first.torn, true);
  assert.deepEqual(formatEntry(first), ["День 1", "Сторінку вирвано."]);

  const second = readEntry(state, 2, lies);
  assert.equal(second.fed, 4);
  assert.equal(second.torn, false);
});

test("оригінали гравця в state.diary цілі після брехні дня 3", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5, note: "один" });
  state = playDay(state, { feedCount: 5, choice: "intervene", note: "два" });
  assert.deepEqual(state.diary, [
    { day: 1, fed: 5, pigs: 5, note: "один" },
    { day: 2, fed: 5, pigs: 5, note: "два" },
  ]);
});

test("ignore у ніч 2: вранці дня 3 живих 4, а записи днів 1 і 2 показують pigs 4", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 5, choice: "ignore" });
  assert.equal(state.day, 3);
  assert.equal(alivePigs(state).length, 4);
  assert.equal(readEntry(state, 1, lies).pigs, 4);
  assert.equal(readEntry(state, 2, lies).pigs, 4);
  assert.deepEqual(
    state.diary.map((e) => e.pigs),
    [5, 5],
  );
});

test("intervene у ніч 2: energy дня 3 дорівнює TIRED_ENERGY, а день 4 - знову DAY_ENERGY", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  assert.equal(state.energy, DAY_ENERGY);
  state = playDay(state, { feedCount: 5, choice: "intervene" });
  assert.equal(state.day, 3);
  assert.equal(state.energy, TIRED_ENERGY);
  assert.equal(state.knowledge, 1);
});

test("після дня 3 зріз ще триває: день 4, фаза morning", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 5, choice: "intervene" });
  state = playDay(state, { feedCount: 3 });
  assert.equal(state.day, 4);
  assert.equal(state.phase, "morning");
});

test("після дня 8 зріз закінчується: день SLICE_DAYS + 1, фаза end", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 5, choice: "intervene" });
  for (let i = 3; i <= SLICE_DAYS; i += 1) {
    assert.equal(state.phase, "morning", `день ${i}`);
    state = playDay(state, { feedCount: 3 });
  }
  assert.equal(SLICE_DAYS, 8);
  assert.equal(state.day, SLICE_DAYS + 1);
  assert.equal(state.phase, "end");
});

test("вранці дня 8 брехня дня 3 досі діє, а оригінали гравця цілі", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5, note: "один" });
  state = playDay(state, { feedCount: 5, choice: "intervene", note: "два" });
  for (let i = 3; i < 8; i += 1) state = playDay(state, { feedCount: 3 });
  assert.equal(state.day, 8);
  assert.equal(readEntry(state, 1, lies).torn, true);
  assert.equal(readEntry(state, 2, lies).fed, 4);
  assert.deepEqual(state.diary.slice(0, 2), [
    { day: 1, fed: 5, pigs: 5, note: "один" },
    { day: 2, fed: 5, pigs: 5, note: "два" },
  ]);
});

test("день 2 без жодної нагодованої свині: вранці дня 3 щоденник не показує мінус", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 0, choice: "intervene" });
  assert.equal(state.day, 3);
  const lines = formatEntry(readEntry(state, 2, lies));
  assert.ok(!lines.some((line) => line.includes("-")), lines.join(" | "));
  assert.ok(lines.includes("Нагодував свиней: 1"), lines.join(" | "));
  assert.equal(state.diary[1].fed, 0);
});

// Грає день городника: збирає готові грядки, садить чисте насіння в порожні
// (якщо воно є), годує всіх живих свиней. Повертає стан наприкінці фази day.
async function gardenerDay(start, { keepSeed }) {
  // keepSeed: boolean для всіх грядок або масив по грядках.
  // Динамічний імпорт: старі перевірки газлайтнінгу не залежать від наявності garden.js.
  const { plantBed, bedReady, harvestBed } = await import("../src/garden.js");
  let state = beginDay(start);
  for (let i = 0; i < BEDS; i += 1) {
    if (bedReady(state, i)) state = harvestBed(state, i, Array.isArray(keepSeed) ? keepSeed[i] : keepSeed).state;
  }
  for (let i = 0; i < BEDS; i += 1) {
    state = plantBed(state, i, "clean").state;
  }
  for (const pig of alivePigs(state)) {
    state = feedPig(state, pig.id).state;
  }
  return state;
}

function finishDay(dayState, choice) {
  let state = goToSleep(writeEntry(endDay(dayState), ""));
  const event = eventForNight(state.day, events);
  if (event) state = resolveEvent(state, event, choice);
  return nextDay(state);
}

test("DAY_ENERGY = 9 вистачає на 2 збори, 2 посадки і годування 5 свиней", async () => {
  let state = createState(pigsData);
  state = finishDay(await gardenerDay(state, { keepSeed: false }), "intervene");
  // день 2: усі 5 свиней живі, грядки з дня 1 готові
  assert.equal(state.day, 2);
  assert.equal(alivePigs(state).length, 5);
  state = await gardenerDay(state, { keepSeed: false });
  assert.equal(state.energy, 0);
  assert.ok(alivePigs(state).every((p) => p.fedToday));
  assert.deepEqual(state.beds.map((b) => b.plantedDay), [2, 2]);
});

test("прохід без насіння на запас: UNCLE_SEEDS вистачає рівно на 5 днів посадки", async () => {
  let state = createState(pigsData);
  assert.equal(state.seeds.clean, UNCLE_SEEDS);
  for (let day = 1; day <= 5; day += 1) {
    assert.equal(state.day, day);
    state = await gardenerDay(state, { keepSeed: false });
    assert.deepEqual(
      state.beds.map((b) => b.plantedDay),
      [day, day],
      `день ${day}: обидві грядки засаджені`,
    );
    state = finishDay(state, "ignore");
  }
  assert.equal(state.day, 6);
  assert.equal(state.seeds.clean, 0);
  // день 6: чистого насіння нема, садити нічого
  state = beginDay(state);
  const { plantBed } = await import("../src/garden.js");
  const planted = plantBed(state, 0, "clean");
  assert.equal(planted.ok, false);
});

test("прохід «одна грядка з двох на насіння»: чисте насіння не закінчується до кінця зрізу", async () => {
  let state = createState(pigsData);
  for (let day = 1; day < SLICE_DAYS; day += 1) {
    state = finishDay(await gardenerDay(state, { keepSeed: [true, false] }), "intervene");
    // сталий запас: щодня +2 з грядки на насіння, -2 на посадку
    assert.equal(state.seeds.clean, UNCLE_SEEDS - BEDS, `ранок дня ${state.day}`);
  }
  assert.equal(state.day, SLICE_DAYS);
  assert.equal(state.seeds.strange, 0);
});

test("прохід «одна грядка з двох на насіння»: корму 3 на день не вистачає на 5 свиней, тиск є", async () => {
  let state = createState(pigsData);
  state = finishDay(await gardenerDay(state, { keepSeed: [true, false] }), "intervene");
  assert.equal(state.day, 2);
  assert.equal(alivePigs(state).length, 5);
  assert.equal(state.food.clean, 1, "стартові 6 - 5 нагодованих свиней дня 1");
  state = await gardenerDay(state, { keepSeed: [true, false] });
  // день 2: 1 залишок + YIELD з однієї грядки = 4 порції на 5 свиней
  assert.equal(state.food.clean, 0);
  assert.equal(alivePigs(state).filter((p) => p.fedToday).length, 4);
  assert.equal(alivePigs(state).every((p) => p.fedToday), false);
});

test("гравець іде до продавця на день 6: gives, потім asks, потім deliverPackage дає покору 1", () => {
  let state = richState();
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 5, choice: "intervene" });
  for (let i = 3; i < 6; i += 1) state = playDay(state, { feedCount: 3 });
  assert.equal(state.day, 6);
  state = beginDay(state);
  const first = visitSeller(state);
  assert.equal(first.outcome, "gives");
  assert.equal(first.state.seeds.strange, 4);
  const second = visitSeller(first.state);
  assert.equal(second.outcome, "asks");
  assert.equal(second.state.seller.package, true);
  const delivered = deliverPackage(second.state);
  assert.equal(delivered.outcome, "delivered");
  assert.equal(delivered.state.obedience, 1);
});

test("корм від городу тримає свиней ситими: після збору їжа не від'ємна, свині годовані щодня", async () => {
  let state = createState(pigsData);
  for (let day = 1; day <= 2; day += 1) {
    state = await gardenerDay(state, { keepSeed: false });
    assert.ok(alivePigs(state).every((p) => p.fedToday), `день ${day}`);
    state = finishDay(state, "intervene");
    if (day === 2) assert.equal(state.energy, TIRED_ENERGY);
  }
});
