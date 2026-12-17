import { HUNGER_MAX } from "./config.js";

export function alivePigs(state) {
  return state.pigs.filter((pig) => pig.alive);
}

export function feedPig(state, pigId) {
  const pig = state.pigs.find((p) => p.id === pigId);
  if (state.phase !== "day" || state.energy <= 0 || !pig || !pig.alive || pig.fedToday) {
    return { state, ok: false };
  }
  const type = state.food.clean > 0 ? "clean" : state.food.strange > 0 ? "strange" : null;
  if (!type) return { state, ok: false };
  const next = structuredClone(state);
  next.food[type] -= 1;
  const target = next.pigs.find((p) => p.id === pigId);
  target.fedToday = true;
  target.hunger = 0;
  if (type === "strange") target.odd = true;
  next.energy -= 1;
  return { state: next, ok: true };
}

export function applyHunger(state) {
  const next = structuredClone(state);
  for (const pig of next.pigs) {
    if (pig.alive && !pig.fedToday) pig.hunger = Math.min(pig.hunger + 1, HUNGER_MAX);
    pig.fedToday = false;
  }
  return next;
}
