import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DAY_ENERGY,
  TIRED_ENERGY,
  HUNGER_MAX,
  SLICE_DAYS,
  SAVE_KEY,
} from "../src/config.js";

test("DAY_ENERGY дорівнює 5", () => {
  assert.equal(DAY_ENERGY, 5);
});

test("TIRED_ENERGY дорівнює 3 і менша за DAY_ENERGY", () => {
  assert.equal(TIRED_ENERGY, 3);
  assert.ok(TIRED_ENERGY < DAY_ENERGY);
});

test("HUNGER_MAX дорівнює 3", () => {
  assert.equal(HUNGER_MAX, 3);
});

test("SLICE_DAYS дорівнює 3", () => {
  assert.equal(SLICE_DAYS, 3);
});

test("SAVE_KEY дорівнює piggies-save-v1", () => {
  assert.equal(SAVE_KEY, "piggies-save-v1");
});
