// Єдиний модуль з DOM: рендер, кліки, fetch і localStorage. Логіка живе в інших модулях.
import { createState, load, save } from "./state.js";
import { alivePigs, feedPig } from "./pigs.js";
import { readEntry, formatEntry, writeEntry } from "./diary.js";
import { eventForNight, resolveEvent } from "./night.js";
import { beginDay, endDay, goToSleep, nextDay } from "./day.js";
import { HUNGER_MAX } from "./config.js";

const $ = (id) => document.getElementById(id);
let data = null;
let state = null;
let diaryOpen = false; // перечитування щоденника вдень
let viewedDay = null; // який запис щоденника відкрито на ранку

async function fetchJson(name) {
  const response = await fetch(`./data/${name}`);
  if (!response.ok) throw new Error(`Не вдалося завантажити ${name}`);
  return response.json();
}

function update(next) {
  if (!state || next.phase !== state.phase) viewedDay = null; // кожна зміна фази закриває відкритий запис
  state = next;
  save(state, window.localStorage);
  render();
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(text, onClick) {
  return el("button", { type: "button", textContent: text, onclick: onClick });
}

function paragraphs(lines) {
  return lines.map((line) => el("p", { textContent: line }));
}

function renderFarm() {
  const farm = $("farm");
  farm.replaceChildren();
  const canFeed = state.phase === "day";
  for (const pig of alivePigs(state)) {
    const square = el("button", { type: "button", className: "sq pig", textContent: pig.name });
    square.style.filter = `brightness(${1 - (0.5 * pig.hunger) / HUNGER_MAX})`;
    if (pig.fedToday) square.classList.add("fed");
    square.disabled = !canFeed || pig.fedToday || state.energy <= 0;
    square.onclick = () => update(feedPig(state, pig.id).state);
    farm.append(square);
  }
  const diary = el("button", { type: "button", className: "sq diary", textContent: "Щоденник" });
  diary.disabled = state.phase !== "day" || state.diary.length === 0;
  diary.onclick = () => { diaryOpen = true; render(); };
  farm.append(diary);
  const bed = el("button", { type: "button", className: "sq bed", textContent: "Ліжко" });
  bed.disabled = state.phase !== "day";
  bed.onclick = () => update(endDay(state));
  farm.append(bed);
}

function renderDiaryBrowser(panel) {
  const days = state.diary.map((entry) => entry.day);
  const shownDay = viewedDay ?? days[days.length - 1];
  panel.append(...paragraphs(formatEntry(readEntry(state, shownDay, data.lies))));
  for (const day of days) {
    panel.append(button(`День ${day}`, () => { viewedDay = day; render(); }));
  }
  panel.append(el("p"), button("Закрити", () => { diaryOpen = false; viewedDay = null; render(); }));
}

function renderMorning(panel) {
  const days = state.diary.map((entry) => entry.day);
  if (days.length === 0) {
    panel.append(el("p", { textContent: "Щоденник порожній." }));
  } else {
    const shownDay = viewedDay ?? days[days.length - 1];
    panel.append(...paragraphs(formatEntry(readEntry(state, shownDay, data.lies))));
    for (const day of days) {
      panel.append(button(`День ${day}`, () => { viewedDay = day; render(); }));
    }
  }
  panel.append(el("p"), button("До роботи", () => { viewedDay = null; update(beginDay(state)); }));
}

function renderWrite(panel) {
  const note = el("textarea", { placeholder: "Що сьогодні сталося?", maxLength: 500 });
  panel.append(
    el("p", { textContent: "Вечір. Час записати день." }),
    note,
    button("Записати і спати", () => update(goToSleep(writeEntry(state, note.value.trim())))),
  );
}

function choose(event, choice) {
  if (event.id in state.choices) {
    render(); // подія вже розв'язана: просто перемальовуємо
    return;
  }
  update(resolveEvent(state, event, choice));
}

function renderNight(panel) {
  const event = eventForNight(state.day, data.events);
  const next = button("Ранок", () => update(nextDay(state)));
  if (!event) {
    panel.append(el("p", { textContent: "Тиха ніч." }), next);
    return;
  }
  const choice = state.choices[event.id];
  panel.append(el("p", { textContent: event.title }), el("p", { textContent: event.text }));
  if (!choice) {
    panel.append(
      button("Піти подивитися", () => choose(event, "intervene")),
      button("Не вставати", () => choose(event, "ignore")),
    );
    return;
  }
  panel.append(el("p", { textContent: event[choice].text }), next);
}

function render() {
  if (state.phase !== "day") diaryOpen = false;
  $("status").textContent =
    state.phase === "end" ? "Кінець" : `День ${state.day}  ·  Енергія ${state.energy}`;
  renderFarm();
  const panel = $("panel");
  panel.replaceChildren();
  if (state.phase === "morning") renderMorning(panel);
  else if (state.phase === "day" && diaryOpen) renderDiaryBrowser(panel);
  else if (state.phase === "day") panel.append(el("p", { textContent: "Нагодуйте свиней. Коли закінчите, лягайте спати." }));
  else if (state.phase === "write") renderWrite(panel);
  else if (state.phase === "night") renderNight(panel);
  else panel.append(el("p", { textContent: "Кінець зрізу. Що ви помітили?" }));
}

function newGame() {
  diaryOpen = false;
  viewedDay = null;
  update(createState(data.pigs));
}

async function start() {
  const [pigs, lies, events] = await Promise.all([
    fetchJson("pigs.json"),
    fetchJson("lies.json"),
    fetchJson("events.json"),
  ]);
  data = { pigs, lies, events };
  $("new-game").onclick = newGame;
  const saved = load(window.localStorage);
  if (saved) {
    state = saved;
    try {
      render();
    } catch {
      newGame(); // зіпсоване збереження: починаємо заново
    }
  } else {
    newGame();
  }
}

start().catch((error) => {
  $("panel").textContent = `Помилка завантаження: ${error.message}`;
});
