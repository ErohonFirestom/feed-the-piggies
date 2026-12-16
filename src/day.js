import { DAY_ENERGY, TIRED_ENERGY, SLICE_DAYS } from "./config.js";
import { applyHunger } from "./pigs.js";

function transition(state, from, to) {
  if (state.phase !== from) {
    throw new Error(`Перехід з фази "${state.phase}" неможливий, очікувалась "${from}"`);
  }
  const next = structuredClone(state);
  next.phase = to;
  return next;
}

export const beginDay = (state) => transition(state, "morning", "day");
export const endDay = (state) => transition(state, "day", "write");
export const goToSleep = (state) => transition(state, "write", "night");

export function nextDay(state) {
  const next = applyHunger(transition(state, "night", "morning"));
  next.day += 1;
  next.energy = state.tired ? TIRED_ENERGY : DAY_ENERGY;
  next.tired = false;
  if (next.day > SLICE_DAYS) next.phase = "end";
  return next;
}
