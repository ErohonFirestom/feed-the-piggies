import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createState } from "../src/state.js";
import { feedPig, alivePigs } from "../src/pigs.js";
import { writeEntry, readEntry, formatEntry } from "../src/diary.js";
import { eventForNight, resolveEvent } from "../src/night.js";
import { beginDay, endDay, goToSleep, nextDay } from "../src/day.js";
import { DAY_ENERGY, TIRED_ENERGY, SLICE_DAYS } from "../src/config.js";

const readJson = (name) =>
  JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8"));
const pigsData = readJson("pigs.json");
const lies = readJson("lies.json");
const events = readJson("events.json");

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
  let state = createState(pigsData);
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
  let state = createState(pigsData);
  state = playDay(state, { feedCount: 5 });
  assert.equal(readEntry(state, 1, lies).torn, false);
  assert.deepEqual(formatEntry(readEntry(state, 1, lies)).slice(0, 3), [
    "День 1",
    "Нагодував свиней: 5",
    "У хліві свиней: 5",
  ]);
});

test("вранці дня 3 запис дня 1 вирваний, а день 2 показує fed на 1 менше", () => {
  let state = createState(pigsData);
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
  let state = createState(pigsData);
  state = playDay(state, { feedCount: 5, note: "один" });
  state = playDay(state, { feedCount: 5, choice: "intervene", note: "два" });
  assert.deepEqual(state.diary, [
    { day: 1, fed: 5, pigs: 5, note: "один" },
    { day: 2, fed: 5, pigs: 5, note: "два" },
  ]);
});

test("ignore у ніч 2: вранці дня 3 живих 4, а записи днів 1 і 2 показують pigs 4", () => {
  let state = createState(pigsData);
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
  let state = createState(pigsData);
  state = playDay(state, { feedCount: 5 });
  assert.equal(state.energy, DAY_ENERGY);
  state = playDay(state, { feedCount: 5, choice: "intervene" });
  assert.equal(state.day, 3);
  assert.equal(state.energy, TIRED_ENERGY);
  assert.equal(state.knowledge, 1);
});

test("після дня 3 зріз закінчується: день SLICE_DAYS + 1, фаза end", () => {
  let state = createState(pigsData);
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 5, choice: "intervene" });
  state = playDay(state, { feedCount: 3 });
  assert.equal(state.day, SLICE_DAYS + 1);
  assert.equal(state.phase, "end");
});

test("день 2 без жодної нагодованої свині: вранці дня 3 щоденник не показує мінус", () => {
  let state = createState(pigsData);
  state = playDay(state, { feedCount: 5 });
  state = playDay(state, { feedCount: 0, choice: "intervene" });
  assert.equal(state.day, 3);
  const lines = formatEntry(readEntry(state, 2, lies));
  assert.ok(!lines.some((line) => line.includes("-")), lines.join(" | "));
  assert.ok(lines.includes("Нагодував свиней: 1"), lines.join(" | "));
  assert.equal(state.diary[1].fed, 0);
});
