// Єдиний модуль з DOM: рендер, кліки, fetch і localStorage. Логіка живе в інших модулях.
import { createState, load, save } from "./state.js";
import { alivePigs, feedPig } from "./pigs.js";
import { readEntry, formatEntry, writeEntry } from "./diary.js";
import { eventForNight, resolveEvent } from "./night.js";
import { beginDay, endDay, goToSleep, nextDay } from "./day.js";
import { plantBed, bedReady, harvestBed } from "./garden.js";
import { visitSeller, deliverPackage } from "./seller.js";
import { HUNGER_MAX, BEDS } from "./config.js";

const $ = (id) => document.getElementById(id);
let data = null;
let state = null;
let diaryOpen = false; // перечитування щоденника вдень
let viewedDay = null; // який запис щоденника відкрито на ранку
let notice = null; // коротке повідомлення про відмову дії
let dayPanel = null; // панель дня: { kind: "bed", index } | { kind: "seller", outcome }

async function fetchJson(name) {
  const response = await fetch(`./data/${name}`);
  if (!response.ok) throw new Error(`Не вдалося завантажити ${name}`);
  return response.json();
}

function update(next) {
  if (!state || next.phase !== state.phase) {
    viewedDay = null; // кожна зміна фази закриває відкритий запис
    notice = null;
    dayPanel = null;
  }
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

// Пакетик без тексту: тип видно лише ледь помітним відтінком (ADR-006).
function seedPacket(type) {
  return el("span", { className: `packet ${type}`, role: "img", ariaLabel: "пакетик насіння" });
}

function seedDays() {
  return Math.floor((state.seeds.clean + state.seeds.strange) / BEDS);
}

function foodShort() {
  if (state.phase !== "day") return false;
  const hungry = alivePigs(state).filter((pig) => !pig.fedToday).length;
  return state.food.clean + state.food.strange < hungry;
}

// Чому дія не вдалася: порожня відповідь, якщо причина не в ресурсах.
function refusalNotice(kind) {
  if (state.energy <= 0) return "Немає сил.";
  if (kind === "feed" && state.food.clean + state.food.strange <= 0) return "Немає корму.";
  if (kind === "plant" && state.seeds.clean + state.seeds.strange <= 0) return "Немає насіння.";
  return null;
}

function renderStatus() {
  const status = $("status");
  if (state.phase === "end") {
    status.textContent = "Кінець";
    return;
  }
  const parts = [
    `День ${state.day}`,
    `Енергія ${state.energy}`,
    `Корм: ${state.food.clean + state.food.strange}`,
    `Насіння: ${state.seeds.clean + state.seeds.strange}`,
  ];
  if (state.seller.package) parts.push("Пакунок");
  if (seedDays() <= 2) parts.push(`Насіння на ${seedDays()} дн.`);
  if (foodShort()) parts.push("Корму не вистачить на всіх");
  const packets = ["clean", "strange"].filter((type) => state.seeds[type] >= 1).map(seedPacket);
  status.replaceChildren(parts.join("  ·  ") + " ", ...packets);
}

function act(result, kind) {
  notice = result.ok ? null : refusalNotice(kind);
  update(result.state);
}

function renderBed(index) {
  const bed = state.beds[index];
  const ready = bedReady(state, index);
  let label = "Грядка";
  if (bed.seed) label = ready ? "Готово" : "росте";
  const square = el("button", { type: "button", className: "sq bed-plot", textContent: label });
  if (bed.seed) square.classList.add(bed.seed, ready ? "ready" : "growing");
  square.disabled = state.phase !== "day";
  square.onclick = () => { dayPanel = { kind: "bed", index }; render(); };
  return square;
}

function renderFarm() {
  const farm = $("farm");
  farm.replaceChildren();
  const canFeed = state.phase === "day";
  const pen = el("div", { className: "pen" });
  for (const pig of alivePigs(state)) {
    const square = el("button", { type: "button", className: "sq pig", textContent: pig.name });
    square.style.filter = `brightness(${1 - (0.5 * pig.hunger) / HUNGER_MAX})`;
    if (pig.odd) square.classList.add("odd");
    if (pig.fedToday) square.classList.add("fed");
    square.disabled = !canFeed || pig.fedToday; // ненагодована свиня клікабельна: при відмові показуємо причину
    square.onclick = (event) => { event.stopPropagation(); act(feedPig(state, pig.id), "feed"); };
    pen.append(square);
  }
  farm.append(pen);
  if (canFeed && state.seller.package) {
    const barn = button("Хлів: залишити пакунок", () => {
      const result = deliverPackage(state);
      dayPanel = result.ok ? { kind: "seller", outcome: result.outcome } : null;
      act(result, "deliver");
    });
    barn.className = "sq road";
    farm.append(barn);
  }
  const garden = el("div", { className: "garden" });
  state.beds.forEach((_, index) => garden.append(renderBed(index)));
  farm.append(garden);
  const road = el("button", { type: "button", className: "sq road", textContent: "Дорога в село" });
  road.disabled = state.phase !== "day";
  road.onclick = () => {
    const result = visitSeller(state);
    if (!result.ok) {
      dayPanel = { kind: "seller", outcome: null };
      render();
      return;
    }
    dayPanel = { kind: "seller", outcome: result.outcome };
    act(result, "road");
  };
  farm.append(road);
  const diary = el("button", { type: "button", className: "sq diary", textContent: "Щоденник" });
  diary.disabled = state.phase !== "day" || state.diary.length === 0;
  diary.onclick = () => { diaryOpen = true; render(); };
  farm.append(diary);
  const bed = el("button", { type: "button", className: "sq bed", textContent: "Ліжко" });
  bed.disabled = state.phase !== "day";
  bed.onclick = () => update(endDay(state));
  farm.append(bed);
}

function renderDayPanel(panel) {
  if (diaryOpen) return renderDiaryBrowser(panel);
  const view = dayPanel;
  if (view?.kind === "bed") {
    const bed = state.beds[view.index];
    if (!bed.seed) {
      panel.append(el("p", { textContent: "Порожня грядка." }));
      for (const type of ["clean", "strange"]) {
        if (state.seeds[type] <= 0) continue;
        const plant = button("Посадити ", () => {
          const result = plantBed(state, view.index, type);
          if (result.ok) dayPanel = null;
          act(result, "plant");
        });
        plant.append(seedPacket(type));
        panel.append(plant);
      }
      if (state.seeds.clean + state.seeds.strange <= 0) panel.append(el("p", { textContent: "Насіння нема." }));
    } else if (!bedReady(state, view.index)) {
      panel.append(el("p", { textContent: "Тут ще росте." }));
    } else {
      const harvest = (keep) => () => {
        const result = harvestBed(state, view.index, keep);
        if (result.ok) dayPanel = null;
        act(result, "harvest");
      };
      panel.append(button("Зібрати", harvest(false)), button("Лишити на насіння", harvest(true)));
    }
    return;
  }
  if (view?.kind === "seller") {
    const lines = view.outcome ? data.seller[view.outcome].split("\n") : ["Сил на дорогу в село не лишилось."];
    panel.append(...paragraphs(lines));
    return;
  }
  panel.append(el("p", { textContent: "Нагодуйте свиней. Коли закінчите, лягайте спати." }));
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
  renderStatus();
  renderFarm();
  const panel = $("panel");
  panel.replaceChildren();
  if (state.phase === "morning") renderMorning(panel);
  else if (state.phase === "day") {
    if (notice) panel.append(el("p", { className: "notice", textContent: notice }));
    renderDayPanel(panel);
  }
  else if (state.phase === "write") renderWrite(panel);
  else if (state.phase === "night") renderNight(panel);
  else panel.append(el("p", { textContent: "Кінець зрізу. Що ви помітили?" }), button("Нова гра", newGame));
}

function newGame() {
  diaryOpen = false;
  viewedDay = null;
  dayPanel = null;
  update(createState(data.pigs));
}

async function start() {
  const [pigs, lies, events, seller] = await Promise.all([
    fetchJson("pigs.json"),
    fetchJson("lies.json"),
    fetchJson("events.json"),
    fetchJson("seller.json"),
  ]);
  data = { pigs, lies, events, seller };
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
