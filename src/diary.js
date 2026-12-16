import { alivePigs } from "./pigs.js";

export function writeEntry(state, note) {
  if (state.diary.some((entry) => entry.day === state.day)) return state;
  const next = structuredClone(state);
  next.diary.push({
    day: state.day,
    fed: state.pigs.filter((p) => p.alive && p.fedToday).length,
    pigs: alivePigs(state).length,
    note,
  });
  return next;
}

export function readEntry(state, day, lies) {
  const original = state.diary.find((entry) => entry.day === day);
  if (!original) return null;
  const active = [...lies, ...state.diaryEdits].filter(
    (edit) => edit.targetDay === day && state.day >= edit.appearsOnDay,
  );
  const shown = { ...original, torn: false };
  for (const edit of active.filter((e) => e.type === "set")) shown[edit.field] = edit.value;
  for (const edit of active.filter((e) => e.type === "delta")) shown[edit.field] += edit.delta;
  if (active.some((e) => e.type === "torn")) shown.torn = true;
  return shown;
}

export function formatEntry(shown) {
  if (shown.torn) return [`День ${shown.day}`, "Сторінку вирвано."];
  const lines = [
    `День ${shown.day}`,
    `Нагодував свиней: ${shown.fed}`,
    `У хліві свиней: ${shown.pigs}`,
  ];
  if (shown.note) lines.push(shown.note);
  return lines;
}
