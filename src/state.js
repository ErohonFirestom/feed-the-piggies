import { DAY_ENERGY, SAVE_KEY } from "./config.js";

const STATE_KEYS = [
  "day", "phase", "energy", "tired", "knowledge", "pigs", "diary", "diaryEdits", "choices",
];

export function createState(pigsData) {
  return {
    day: 1,
    phase: "morning",
    energy: DAY_ENERGY,
    tired: false,
    knowledge: 0,
    pigs: pigsData.map(({ id, name }) => ({
      id,
      name,
      hunger: 0,
      alive: true,
      fedToday: false,
    })),
    diary: [],
    diaryEdits: [],
    choices: {},
  };
}

export function serialize(state) {
  return JSON.stringify(state);
}

export function deserialize(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object") return null;
  if (!STATE_KEYS.every((key) => key in parsed)) return null;
  return parsed;
}

export function save(state, storage) {
  storage.setItem(SAVE_KEY, serialize(state));
}

export function load(storage) {
  const text = storage.getItem(SAVE_KEY);
  if (text === null || text === undefined) return null;
  return deserialize(text);
}
