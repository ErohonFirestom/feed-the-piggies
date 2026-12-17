import { SELLER_SEEDS, VILLAGE_COST } from "./config.js";

const refuse = (state) => ({ state, ok: false, outcome: null });

export function visitSeller(state) {
  if (state.phase !== "day" || state.energy < VILLAGE_COST) return refuse(state);
  const next = structuredClone(state);
  next.energy -= VILLAGE_COST;
  if (next.seller.package) return { state: next, ok: true, outcome: "waiting" };
  if (next.seller.owed) {
    next.seller.package = true;
    return { state: next, ok: true, outcome: "asks" };
  }
  next.seeds.strange += SELLER_SEEDS;
  next.seller.owed = true;
  return { state: next, ok: true, outcome: "gives" };
}

export function deliverPackage(state) {
  if (state.phase !== "day" || state.energy < 1 || !state.seller.package) return refuse(state);
  const next = structuredClone(state);
  next.energy -= 1;
  next.obedience += 1;
  next.seller = { owed: false, package: false };
  return { state: next, ok: true, outcome: "delivered" };
}
