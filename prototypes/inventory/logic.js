// Чиста логіка прототипу інвентарю (без DOM). Не імпортується з src/.
export const COLS = 6;
export const ROWS = 4;

export function isBig(item) {
  return item.w * item.h >= 4;
}

// Чи влазить предмет у рюкзак з лівим верхнім кутом (x, y); сам предмет ігнорується.
export function fitsBag(items, item, x, y) {
  if (x < 0 || y < 0 || x + item.w > COLS || y + item.h > ROWS) return false;
  for (const o of items) {
    if (o === item || o.loc.zone !== "bag") continue;
    const sepX = x + item.w <= o.loc.x || o.loc.x + o.w <= x;
    const sepY = y + item.h <= o.loc.y || o.loc.y + o.h <= y;
    if (!sepX && !sepY) return false;
  }
  return true;
}

// Повертає loc руки для предмета або null. side: "L" | "R" (куди кинули).
export function fitsHand(items, item, side) {
  const others = items.filter((o) => o !== item && o.loc.zone === "hand");
  if (isBig(item)) return others.length === 0 ? { zone: "hand", side: "both" } : null;
  if (others.some((o) => o.loc.side === "both" || o.loc.side === side)) return null;
  return { zone: "hand", side };
}

export function heldKinds(items) {
  return new Set(items.filter((o) => o.loc.zone === "hand").map((o) => o.kind));
}

// Дія на свині: повертає { ok, msg }.
export function feedPig(pig, held) {
  if (pig.fed) return { ok: false, msg: "Ця свиня вже нагодована." };
  if (!held.has("feed")) return { ok: false, msg: "Бракує: мішок корму в руці." };
  pig.fed = true;
  return { ok: true, msg: "Свиню нагодовано." };
}

const BED_STEPS = [
  { need: "shovel", label: "лопата", next: "Грядку скопано." },
  { need: "rake", label: "граблі", next: "Грядку розпушено." },
  { need: "seed", label: "насіння", next: "Посаджено." },
];

// stage: 0 цілина, 1 скопана, 2 розпушена, 3 засіяна.
export function workBed(bed, held) {
  if (bed.stage >= 3) return { ok: false, msg: "Ця грядка вже засіяна.", consumeSeed: false };
  const step = BED_STEPS[bed.stage];
  if (!held.has(step.need)) {
    return { ok: false, msg: `Бракує: ${step.label} в руці.`, consumeSeed: false };
  }
  bed.stage += 1;
  return { ok: true, msg: step.next, consumeSeed: step.need === "seed" };
}

export function cycleDone(scene) {
  return scene.pigs.every((p) => p.fed) && scene.beds.every((b) => b.stage >= 3);
}
