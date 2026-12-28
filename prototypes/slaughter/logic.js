// Чиста логіка сцени без DOM: числа й правила, які легко крутити.

export const CONFIG = {
  heartRadius: 13,
  heartRadiusWeak: 16,
  catchSeconds: 1,
  tearChance: 0.45, // шанс вирватись, коли хват уже майже готовий
  bleedSeconds: 6,
  vitalityDrain: 0.04, // за секунду
  vitalityMin: 0.25,
};

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Серце зміщується від дихання; слабка свиня дихає повільніше й рідше.
export function heartOffset(t, weak) {
  const amp = weak ? 7 : 14;
  const speed = weak ? 0.9 : 1.6;
  return { x: Math.sin(t * speed) * amp, y: Math.sin(t * speed * 2.1 + 1) * amp * 0.5 };
}

export function isHit(clickX, clickY, heartX, heartY, weak) {
  const r = weak ? CONFIG.heartRadiusWeak : CONFIG.heartRadius;
  return dist(clickX, clickY, heartX, heartY) <= r;
}

// Прогрес хвату: росте, лише поки миша затиснута і свиня поруч; інакше скидається.
export function holdStep(hold, dt, pressed, near) {
  if (!pressed || !near) return 0;
  return Math.min(CONFIG.catchSeconds, hold + dt);
}

export function nextVitality(v, dt) {
  return Math.max(CONFIG.vitalityMin, v - CONFIG.vitalityDrain * dt);
}

// Кульгання: швидкість «пульсує», а не рівна.
export function limpSpeed(base, phase, vitality) {
  return base * (0.35 + 0.65 * Math.abs(Math.sin(phase))) * (0.3 + 0.7 * vitality);
}

export function meatAmount(misses) {
  // TODO: реальну вагу м'яса дасть спека економіки (ADR-007). Зараз число-заглушка.
  return Math.max(10, 18 - misses * 2);
}

export const CHASE_LINES = [
  'Вона кульгає.',
  'Слід стає густішим.',
  'Вона дихає уривчасто.',
  'Вона тягне задню ногу.',
  'Вона повільніша.',
  'Земля під нею темна.',
];
