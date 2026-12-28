import { COLS, ROWS, fitsBag, fitsHand, heldKinds, feedPig, workBed, cycleDone } from "./logic.js";

const CELL = 48;
const COLORS = { rake: "#c9a86a", shovel: "#a8b8c9", hoe: "#b89ac9", bucket: "#6aa0c9", feed: "#d9c25a", knife: "#c96a6a", seed: "#8fc96a", meat: "#d98a8a" };
const DEFS = {
  rake: { label: "Граблі", w: 1, h: 3 },
  shovel: { label: "Лопата", w: 1, h: 3 },
  hoe: { label: "Сапка", w: 1, h: 3 },
  bucket: { label: "Відро", w: 2, h: 2 },
  feed: { label: "Корм", w: 2, h: 2 },
  knife: { label: "Ніж", w: 1, h: 2 },
  seed: { label: "Нас.", w: 1, h: 1 },
  meat: { label: "М'ясо", w: 2, h: 1 },
};

let nextId = 1;
function make(kind, loc) {
  const d = DEFS[kind];
  return { id: nextId++, kind, label: d.label, w: d.w, h: d.h, loc };
}

const ground = () => ({ zone: "ground" });
const items = [
  make("rake", { zone: "bag", x: 0, y: 0 }),
  make("shovel", { zone: "bag", x: 1, y: 0 }),
  make("hoe", { zone: "bag", x: 2, y: 0 }),
  make("bucket", { zone: "bag", x: 3, y: 1 }),
  make("feed", ground()),
  make("knife", ground()),
  make("seed", ground()),
  make("seed", ground()),
  make("seed", ground()),
  make("meat", ground()),
];

const scene = { pigs: [{ fed: false }, { fed: false }, { fed: false }], beds: [{ stage: 0 }, { stage: 0 }] };
const run = { on: false, t0: 0, drags: 0, clicks: 0, rots: 0, results: [] };
let drag = null; // { item, orig:{w,h,loc}, ox, oy, el, x, y }

const $ = (id) => document.getElementById(id);
const bagEl = $("bag");
const cells = [];
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    const c = document.createElement("div");
    c.className = "cell";
    c.style.left = `${x * CELL}px`;
    c.style.top = `${y * CELL}px`;
    bagEl.appendChild(c);
    cells.push(c);
  }
}

function itemEl(item) {
  const el = document.createElement("div");
  el.className = "item";
  el.style.width = `${item.w * CELL}px`;
  el.style.height = `${item.h * CELL}px`;
  el.style.background = COLORS[item.kind];
  el.textContent = item.label;
  el.title = `${item.label} ${item.w}×${item.h}`;
  el.dataset.id = String(item.id);
  return el;
}

function setMsg(text) {
  $("msg").textContent = text;
}

function render() {
  for (const el of bagEl.querySelectorAll(".item")) el.remove();
  $("ground").textContent = "";
  for (const h of [$("handL"), $("handR")]) {
    h.textContent = "";
    h.classList.remove("blocked");
    const lab = document.createElement("span");
    lab.className = "label";
    lab.textContent = h.dataset.side === "L" ? "Ліва рука" : "Права рука";
    h.appendChild(lab);
  }
  for (const it of items) {
    const el = itemEl(it);
    if (drag && drag.item === it) el.classList.add("dragging");
    const l = it.loc;
    if (l.zone === "bag") {
      el.style.left = `${l.x * CELL}px`;
      el.style.top = `${l.y * CELL}px`;
      bagEl.appendChild(el);
    } else if (l.zone === "ground") {
      $("ground").appendChild(el);
    } else {
      const side = l.side === "R" ? "R" : "L";
      $(`hand${side}`).appendChild(el);
      if (l.side === "both") $("handR").classList.add("blocked");
    }
  }
  const blockedR = $("handR");
  if (blockedR.classList.contains("blocked")) {
    const t = document.createElement("span");
    t.textContent = "зайнята великим предметом";
    blockedR.appendChild(t);
  }
  renderScene();
  renderStats();
}

const PIG_NAMES = ["Свиня 1", "Свиня 2", "Свиня 3"];
const BED_TEXT = ["Грядка: цілина", "Грядка: скопана", "Грядка: розпушена", "Грядка: засіяна"];

function renderScene() {
  const root = $("scene");
  root.textContent = "";
  const pigRow = document.createElement("div");
  pigRow.className = "row";
  scene.pigs.forEach((p, i) => {
    const d = document.createElement("div");
    d.className = `target pig${p.fed ? " done" : ""}`;
    d.textContent = `${PIG_NAMES[i]}${p.fed ? ": сита" : ": голодна"}`;
    d.addEventListener("click", () => onScene(() => feedPig(p, heldKinds(items))));
    pigRow.appendChild(d);
  });
  const bedRow = document.createElement("div");
  bedRow.className = "row";
  scene.beds.forEach((b) => {
    const d = document.createElement("div");
    d.className = `target bed s${b.stage}`;
    d.textContent = BED_TEXT[b.stage];
    d.addEventListener("click", () => onScene(() => workBed(b, heldKinds(items))));
    bedRow.appendChild(d);
  });
  root.append(pigRow, bedRow);
}

function onScene(act) {
  if (drag) return;
  if (run.on) run.clicks += 1;
  const r = act();
  setMsg(r.msg);
  if (r.consumeSeed) {
    const i = items.findIndex((o) => o.kind === "seed" && o.loc.zone === "hand");
    if (i >= 0) items.splice(i, 1);
  }
  if (run.on && cycleDone(scene)) finishCycle();
  render();
}

function elapsed() {
  return (performance.now() - run.t0) / 1000;
}

function finishCycle() {
  run.on = false;
  const res = { actions: run.drags + run.clicks, drags: run.drags, clicks: run.clicks, rots: run.rots, secs: elapsed() };
  run.results.unshift(res);
  run.results = run.results.slice(0, 5);
  setMsg(`Цикл завершено: ${res.actions} дій за ${res.secs.toFixed(1)} с.`);
}

function renderStats() {
  $("state").textContent = run.on ? "іде цикл" : run.results.length ? "завершено / не почато" : "не почато";
  $("actions").textContent = String(run.drags + run.clicks);
  $("drags").textContent = String(run.drags);
  $("clicks").textContent = String(run.clicks);
  $("rots").textContent = String(run.rots);
  const ol = $("results");
  ol.textContent = "";
  for (const r of run.results) {
    const li = document.createElement("li");
    li.textContent = `${r.actions} дій (перетяг. ${r.drags}, кліків ${r.clicks}, обертань ${r.rots}), ${r.secs.toFixed(1)} с, ${(r.actions / 9).toFixed(1)} дії на дію`;
    ol.appendChild(li);
  }
}

setInterval(() => {
  if (run.on) $("time").textContent = elapsed().toFixed(1);
}, 100);

$("start").addEventListener("click", () => {
  if (drag) return;
  scene.pigs.forEach((p) => { p.fed = false; });
  scene.beds.forEach((b) => { b.stage = 0; });
  let seeds = items.filter((o) => o.kind === "seed").length;
  while (seeds < 3) { items.push(make("seed", ground())); seeds += 1; }
  Object.assign(run, { on: true, t0: performance.now(), drags: 0, clicks: 0, rots: 0 });
  $("time").textContent = "0.0";
  setMsg("Цикл пішов. Нагодуй 3 свиней, скопай, розпушки й засій 2 грядки.");
  render();
});

// ---- перетягування ----
function targetAt(px, py) {
  const el = document.elementFromPoint(px, py);
  const z = el && el.closest("[data-zone]");
  return z || null;
}

function evalDrop(px, py) {
  const z = targetAt(px, py);
  if (!z) return null;
  const item = drag.item;
  const zone = z.dataset.zone;
  if (zone === "ground") return { el: z, loc: ground() };
  if (zone === "hand") {
    const loc = fitsHand(items, item, z.dataset.side);
    return { el: z, loc };
  }
  const r = bagEl.getBoundingClientRect();
  const x = Math.round((drag.x - r.left - 2) / CELL);
  const y = Math.round((drag.y - r.top - 2) / CELL);
  const ok = fitsBag(items, item, x, y);
  return { el: z, x, y, loc: ok ? { zone: "bag", x, y } : null };
}

function clearHints() {
  cells.forEach((c) => c.classList.remove("ok", "bad"));
  for (const id of ["handL", "handR", "ground"]) $(id).classList.remove("ok", "bad");
}

function showHints(px, py) {
  clearHints();
  const d = evalDrop(px, py);
  if (!d) return;
  const cls = d.loc ? "ok" : "bad";
  if (d.el === bagEl) {
    for (let yy = d.y; yy < d.y + drag.item.h; yy++) {
      for (let xx = d.x; xx < d.x + drag.item.w; xx++) {
        if (xx >= 0 && yy >= 0 && xx < COLS && yy < ROWS) cells[yy * COLS + xx].classList.add(cls);
      }
    }
  } else {
    d.el.classList.add(cls);
  }
}

function sizeGhost() {
  drag.el.style.width = `${drag.item.w * CELL}px`;
  drag.el.style.height = `${drag.item.h * CELL}px`;
}

function moveGhost(px, py) {
  drag.x = px - drag.ox;
  drag.y = py - drag.oy;
  drag.el.style.left = `${drag.x}px`;
  drag.el.style.top = `${drag.y}px`;
  showHints(px, py);
}

document.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || drag) return;
  const el = e.target.closest(".item");
  if (!el || el.classList.contains("ghost")) return;
  e.preventDefault();
  const item = items.find((o) => o.id === Number(el.dataset.id));
  if (!item) return;
  const r = el.getBoundingClientRect();
  const ghost = itemEl(item);
  ghost.classList.add("ghost");
  document.body.appendChild(ghost);
  drag = { item, orig: { w: item.w, h: item.h, loc: item.loc }, ox: e.clientX - r.left, oy: e.clientY - r.top, el: ghost, x: r.left, y: r.top, px: e.clientX, py: e.clientY };
  sizeGhost();
  moveGhost(e.clientX, e.clientY);
  render();
});

document.addEventListener("mousemove", (e) => {
  if (!drag) return;
  drag.px = e.clientX;
  drag.py = e.clientY;
  moveGhost(e.clientX, e.clientY);
});

document.addEventListener("keydown", (e) => {
  if (!drag || e.code !== "KeyR") return;
  const it = drag.item;
  [it.w, it.h] = [it.h, it.w];
  [drag.ox, drag.oy] = [Math.min(drag.oy, it.w * CELL - 1), Math.min(drag.ox, it.h * CELL - 1)];
  drag.el.style.background = COLORS[it.kind];
  run.rots += run.on ? 1 : 0;
  sizeGhost();
  moveGhost(drag.px, drag.py);
  renderStats();
});

document.addEventListener("mouseup", (e) => {
  if (!drag) return;
  const d = evalDrop(e.clientX, e.clientY);
  const { item, orig } = drag;
  drag.el.remove();
  clearHints();
  if (d && d.loc) {
    const moved = JSON.stringify(d.loc) !== JSON.stringify(orig.loc) || item.w !== orig.w;
    item.loc = d.loc;
    if (moved && run.on) run.drags += 1;
    setMsg("");
  } else {
    item.w = orig.w;
    item.h = orig.h;
    setMsg(d ? "Не влазить, повернуто назад." : "");
  }
  drag = null;
  render();
});

render();
