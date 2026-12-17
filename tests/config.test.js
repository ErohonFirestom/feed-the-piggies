import { test } from "node:test";
import assert from "node:assert/strict";
import * as config from "../src/config.js";

const {
  DAY_ENERGY,
  TIRED_ENERGY,
  HUNGER_MAX,
  SLICE_DAYS,
  SAVE_KEY,
  BEDS,
  YIELD,
  START_FOOD,
  UNCLE_SEEDS,
  SELLER_SEEDS,
  VILLAGE_COST,
} = config;

test("DAY_ENERGY дорівнює 9", () => {
  assert.equal(DAY_ENERGY, 9);
});

test("TIRED_ENERGY дорівнює 6 і менша за DAY_ENERGY", () => {
  assert.equal(TIRED_ENERGY, 6);
  assert.ok(TIRED_ENERGY < DAY_ENERGY);
});

test("HUNGER_MAX дорівнює 3", () => {
  assert.equal(HUNGER_MAX, 3);
});

test("SLICE_DAYS дорівнює 6", () => {
  assert.equal(SLICE_DAYS, 6);
});

test("SAVE_KEY дорівнює piggies-save-v2", () => {
  assert.equal(SAVE_KEY, "piggies-save-v2");
});

test("константи городу і села мають значення зі специфікації", () => {
  assert.equal(BEDS, 2);
  assert.equal(YIELD, 3);
  assert.equal(START_FOOD, 6);
  assert.equal(UNCLE_SEEDS, 10);
  assert.equal(SELLER_SEEDS, 4);
  assert.equal(VILLAGE_COST, 2);
});

test("UNCLE_SEEDS дорівнює BEDS помножене на 5 днів посадки", () => {
  assert.equal(UNCLE_SEEDS, BEDS * 5);
});
