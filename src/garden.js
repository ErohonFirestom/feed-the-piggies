import { YIELD } from "./config.js";

const SEED_TYPES = ["clean", "strange"];

function canAct(state) {
  return state.phase === "day" && state.energy > 0;
}

function bedAt(state, bedIndex) {
  return Number.isInteger(bedIndex) ? state.beds[bedIndex] : undefined;
}

export function bedReady(state, bedIndex) {
  const bed = bedAt(state, bedIndex);
  return Boolean(bed && bed.seed && state.day > bed.plantedDay);
}

export function plantBed(state, bedIndex, seedType) {
  const bed = bedAt(state, bedIndex);
  if (!canAct(state) || !bed || bed.seed || !SEED_TYPES.includes(seedType) || state.seeds[seedType] <= 0) {
    return { state, ok: false };
  }
  const next = structuredClone(state);
  next.seeds[seedType] -= 1;
  next.beds[bedIndex] = { seed: seedType, plantedDay: state.day };
  next.energy -= 1;
  return { state: next, ok: true };
}

export function harvestBed(state, bedIndex, keepSeed) {
  if (!canAct(state) || !bedReady(state, bedIndex)) return { state, ok: false };
  const next = structuredClone(state);
  const type = next.beds[bedIndex].seed;
  if (keepSeed === true) {
    next.seeds[type] += 2; // вся грядка йде на насіння, їжі нема
  } else {
    next.food[type] += YIELD;
  }
  next.beds[bedIndex] = { seed: null, plantedDay: null };
  next.energy -= 1;
  return { state: next, ok: true };
}
