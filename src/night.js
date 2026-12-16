import { alivePigs } from "./pigs.js";

export function eventForNight(day, events) {
  return events.find((event) => event.night === day) ?? null;
}

export function resolveEvent(state, event, choice) {
  if (choice !== "intervene" && choice !== "ignore") {
    throw new Error(`Невідомий вибір: ${choice}`);
  }
  if (state.phase !== "night") throw new Error(`Подія можлива лише вночі, фаза: ${state.phase}`);
  if (event.id in state.choices) throw new Error(`Подію ${event.id} уже розв'язано`);
  const next = structuredClone(state);
  next.choices[event.id] = choice;
  if (choice === "intervene") {
    next.knowledge += event.intervene.knowledge;
    next.tired = true;
    return next;
  }
  const victim = alivePigs(next).reduce((worst, pig) => (pig.hunger > worst.hunger ? pig : worst));
  victim.alive = false;
  const value = alivePigs(next).length;
  for (const entry of next.diary) {
    next.diaryEdits.push({
      appearsOnDay: state.day + 1,
      targetDay: entry.day,
      type: "set",
      field: "pigs",
      value,
    });
  }
  return next;
}
