import {
  CONFIG, CHASE_LINES, dist, heartOffset, isHit, holdStep, nextVitality, limpSpeed, meatAmount,
} from './logic.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const msgEl = document.getElementById('msg');
const hintEl = document.getElementById('hint');
const nextBtn = document.getElementById('next');
const endEl = document.getElementById('end');

const PEN = { x0: 70, y0: 100, x1: 730, y1: 420 };
const HOOK = { x: 620, y: 60 };
const BASIN = { x: 90, y: 380, w: 190, h: 80 };
const BUCKET = { x: 590, y: 400, w: 60, h: 70 };
const ORGAN_DEFS = [
  { name: 'Печінка', color: '#5a2424', w: 34, h: 20 },
  { name: 'Легені', color: '#6b4a4a', w: 30, h: 24 },
  { name: 'Нирка', color: '#4a2a2a', w: 18, h: 14 },
  { name: 'Кишки', color: '#7a5a52', w: 44, h: 16 },
  { name: 'Шлунок', color: '#665046', w: 32, h: 26 },
];

let s;

function newState() {
  return {
    phase: 'strike', t: 0, sceneT: 0, started: false, misses: 0, weak: false,
    pig: { x: 400, y: 260, tx: 400, ty: 260, stepT: 2, stepFrom: 400 },
    vitality: 1, limp: 0, hold: 0, dash: 0, lineT: 3, lineIdx: 0, lastFlash: 0,
    trail: [], trailT: 0, pointer: { x: 0, y: 0, down: false },
    carcass: { x: 400, y: 260, drag: null, hung: false },
    bleed: 0, wasBleeding: false, opened: false, organs: [], inBasin: [], dragOrgan: null,
  };
}

function say(text) { msgEl.textContent = text; }
function hint(text) { hintEl.textContent = text; }

function reset() {
  s = newState();
  endEl.hidden = true;
  nextBtn.hidden = true;
  say('Свиня стоїть у загоні. Вона дихає.');
  hint('Клікни там, де серце (слабке кільце). Воно зміщується.');
}

function pigHeart() {
  const o = heartOffset(s.t, s.weak);
  return { x: s.pig.x + 42 + o.x, y: s.pig.y + 8 + o.y };
}

function addBlood(x, y, r) {
  s.trail.push({ x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6, r });
  if (s.trail.length > 500) s.trail.shift();
}

function strike(x, y) {
  s.started = true;
  const h = pigHeart();
  if (isHit(x, y, h.x, h.y, s.weak)) {
    for (let i = 0; i < 8; i++) addBlood(h.x - 20 + i * 5, s.pig.y + 50, 5 + Math.random() * 4);
    s.phase = 'hook';
    s.carcass.x = s.pig.x;
    s.carcass.y = s.pig.y;
    say('Ніж увійшов. Вона осіла, потім упала на бік.');
    hint('Підтягни тушу до гака: затисни на ній мишу й тягни.');
  } else {
    s.misses += 1;
    s.weak = true;
    s.phase = 'chase';
    s.hold = 0;
    s.dash = 1;
    addBlood(x, y, 7);
    say('Мимо. Лезо розпороло бік. Вона рвонула геть.');
    hint('Затисни мишу на свині на секунду, поки вона поруч.');
  }
}

function updateChase(dt) {
  const p = s.pig;
  s.vitality = nextVitality(s.vitality, dt);
  s.limp += dt * 6;
  if (dist(p.x, p.y, p.tx, p.ty) < 12) {
    p.tx = PEN.x0 + Math.random() * (PEN.x1 - PEN.x0);
    p.ty = PEN.y0 + Math.random() * (PEN.y1 - PEN.y0);
  }
  const held = s.hold > 0;
  let sp = limpSpeed(150, s.limp, s.vitality) * (held ? 0.35 : 1);
  if (s.dash > 0) { s.dash -= dt; sp *= 1.8; }
  const d = dist(p.x, p.y, p.tx, p.ty) || 1;
  p.x += ((p.tx - p.x) / d) * sp * dt;
  p.y += ((p.ty - p.y) / d) * sp * dt;
  s.trailT -= dt;
  if (s.trailT <= 0) { addBlood(p.x, p.y + 44, 4 + (1 - s.vitality) * 4); s.trailT = 0.18; }
  const near = s.pointer.down && dist(s.pointer.x, s.pointer.y, p.x, p.y) < 70;
  const prev = s.hold;
  s.hold = holdStep(s.hold, dt, s.pointer.down, near);
  if (prev > 0 && s.hold === 0) { say('Хват зірвався.'); }
  if (s.hold >= CONFIG.catchSeconds * 0.6 && s.hold < CONFIG.catchSeconds && Math.random() < dt * CONFIG.tearChance * 3) {
    s.hold = 0; s.dash = 1.2; s.pointer.down = false;
    p.tx = PEN.x0 + Math.random() * (PEN.x1 - PEN.x0);
    p.ty = PEN.y0 + Math.random() * (PEN.y1 - PEN.y0);
    say('Вирвалась. Біжить далі.');
    return;
  }
  if (s.hold >= CONFIG.catchSeconds) {
    s.hold = 0;
    p.x = 400; p.y = 260; p.tx = 400; p.ty = 260; p.stepFrom = 400; p.stepT = 5;
    s.phase = 'strike';
    say('Ти притиснув її. Вона важко дихає. Знову ціль.');
    hint('Клікни там, де серце. Воно ще зміщується, але повільніше.');
    return;
  }
  s.lineT -= dt;
  if (s.lineT <= 0 && s.hold === 0) {
    say(CHASE_LINES[s.lineIdx % CHASE_LINES.length]);
    s.lineIdx += 1;
    s.lineT = 3.5;
  }
}

function updateStrike(dt) {
  const p = s.pig;
  s.stepT -= dt;
  if (s.stepT <= 0) {
    p.stepFrom = p.x;
    p.tx = 400 + (Math.random() - 0.5) * (s.weak ? 20 : 60);
    s.stepT = (s.weak ? 5 : 2.5) + Math.random() * 1.5;
  }
  p.x += (p.tx - p.x) * Math.min(1, dt * 4); // переступає плавно, не стрибком
}

function updateBleed(dt) {
  const throat = hungThroat();
  const on = s.pointer.down && dist(s.pointer.x, s.pointer.y, throat.x, throat.y) < 45;
  if (on && s.bleed < 1) {
    s.bleed = Math.min(1, s.bleed + dt / CONFIG.bleedSeconds);
    s.wasBleeding = true;
    if (s.bleed >= 1) {
      say('Більше не тече. Туша порожня.');
      hint('Розріж черево: клік по животу.');
    }
  } else if (!on && s.wasBleeding && s.bleed < 1) {
    s.wasBleeding = false;
    say('Ти відпустив. Кров іще крапає, але вона сама не витече.');
  }
}

function hungThroat() { return { x: HOOK.x, y: HOOK.y + 280 }; }

function openBelly() {
  s.opened = true;
  s.organs = ORGAN_DEFS.map((d, i) => ({
    ...d, hx: HOOK.x - 22 + (i % 2) * 40, hy: HOOK.y + 150 + i * 16, x: 0, y: 0,
  }));
  s.organs.forEach((o) => { o.x = o.hx; o.y = o.hy; });
  s.phase = 'gut';
  say('Тепле. Усе всередині ще на місці.');
  hint('Перетягни кожен орган у таз, по одному.');
}

function overOrgan(o, x, y) { return Math.abs(x - o.x) < o.w / 2 + 4 && Math.abs(y - o.y) < o.h / 2 + 4; }

function down(x, y) {
  s.pointer = { x, y, down: true };
  if (s.phase === 'strike') strike(x, y);
  else if (s.phase === 'hook' && !s.carcass.hung) {
    if (Math.abs(x - s.carcass.x) < 100 && Math.abs(y - s.carcass.y) < 50) {
      s.carcass.drag = { dx: s.carcass.x - x, dy: s.carcass.y - y };
    }
  } else if (s.phase === 'bleed' && s.bleed >= 1 && dist(x, y, HOOK.x, HOOK.y + 170) < 60) {
    openBelly();
  } else if (s.phase === 'gut') {
    const o = s.organs.find((a) => !a.done && overOrgan(a, x, y));
    if (o) s.dragOrgan = o;
  }
}

function move(x, y) {
  s.pointer.x = x; s.pointer.y = y;
  if (s.carcass.drag) { s.carcass.x = x + s.carcass.drag.dx; s.carcass.y = y + s.carcass.drag.dy; }
  if (s.dragOrgan) { s.dragOrgan.x = x; s.dragOrgan.y = y; }
}

function up() {
  s.pointer.down = false;
  if (s.carcass.drag) {
    s.carcass.drag = null;
    if (dist(s.carcass.x, s.carcass.y, HOOK.x, HOOK.y + 60) < 90) {
      s.carcass.hung = true;
      s.phase = 'bleed';
      say('Туша повисла на гаку. З горла капає.');
      hint('Затисни мишу на горлі. Відпустиш: потече повільніше, і продовжувати треба самому.');
    }
  }
  if (s.dragOrgan) {
    const o = s.dragOrgan;
    s.dragOrgan = null;
    if (o.x > BASIN.x && o.x < BASIN.x + BASIN.w && o.y > BASIN.y && o.y < BASIN.y + BASIN.h) {
      o.done = true;
      o.x = BASIN.x + 24 + s.inBasin.length * 32;
      o.y = BASIN.y + 44;
      s.inBasin.push(o);
      say(`${o.name} у тазі.`);
      if (s.inBasin.length === s.organs.length) {
        say('Порожньо. Лишилось те, що висить.');
        hint('');
        nextBtn.hidden = false;
      }
    } else { o.x = o.hx; o.y = o.hy; }
  }
}

function finish() {
  const secs = ((performance.now() - s.startedAt) / 1000).toFixed(1);
  nextBtn.hidden = true;
  s.phase = 'end';
  document.getElementById('endTime').textContent = secs;
  document.getElementById('endMiss').textContent = String(s.misses);
  document.getElementById('endMeat').textContent = String(meatAmount(s.misses));
  document.getElementById('endLine').textContent = 'Відро повне. Таз повний. Загін тихий.';
  endEl.hidden = false;
  say('');
  hint('');
}

// ---- Малювання ----

function pigBody(x, y, scale, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 90 * scale, 50 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 95 * scale, y + 10 * scale, 32 * scale, 28 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4d403b';
  ctx.beginPath(); ctx.moveTo(x + 82 * scale, y - 14 * scale); ctx.lineTo(x + 98 * scale, y - 44 * scale); ctx.lineTo(x + 108 * scale, y - 12 * scale); ctx.fill();
  ctx.fillStyle = color;
  [-60, -30, 40, 68].forEach((lx) => ctx.fillRect(x + lx * scale - 6, y + 40 * scale, 12 * scale, 30 * scale));
}

function drawGround() {
  ctx.fillStyle = '#211b17'; ctx.fillRect(PEN.x0 - 20, PEN.y0 - 30, PEN.x1 - PEN.x0 + 40, PEN.y1 - PEN.y0 + 70);
  ctx.strokeStyle = '#3a2f27'; ctx.lineWidth = 4;
  ctx.strokeRect(PEN.x0 - 20, PEN.y0 - 30, PEN.x1 - PEN.x0 + 40, PEN.y1 - PEN.y0 + 70);
  s.trail.forEach((b) => {
    ctx.fillStyle = 'rgba(80, 14, 14, 0.75)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  });
}

function drawHung() {
  const hx = HOOK.x;
  ctx.strokeStyle = '#6a6a6a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx, 0); ctx.lineTo(hx, HOOK.y); ctx.arc(hx + 10, HOOK.y, 10, Math.PI, Math.PI * 0.4, true); ctx.stroke();
  ctx.fillStyle = '#6b5a55';
  ctx.beginPath(); ctx.ellipse(hx, HOOK.y + 170, 46, 100, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, HOOK.y + 285, 24, 30, 0, 0, Math.PI * 2); ctx.fill();
  if (s.opened) {
    ctx.fillStyle = '#3a1212';
    ctx.beginPath(); ctx.ellipse(hx, HOOK.y + 170, 26, 78, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBucket() {
  ctx.fillStyle = '#4a0e0e';
  const h = BUCKET.h * s.bleed;
  ctx.fillRect(BUCKET.x, BUCKET.y + BUCKET.h - h, BUCKET.w, h);
  ctx.strokeStyle = '#7a7a7a'; ctx.lineWidth = 3;
  ctx.strokeRect(BUCKET.x, BUCKET.y, BUCKET.w, BUCKET.h);
  if (s.pointer.down && s.wasBleeding && s.bleed < 1) {
    ctx.fillStyle = '#5a1010';
    const ty = HOOK.y + 315 + ((s.t * 120) % 80);
    ctx.fillRect(HOOK.x - 2, Math.min(ty, BUCKET.y), 4, 8);
  }
}

function drawBasin() {
  ctx.fillStyle = '#2a2623'; ctx.fillRect(BASIN.x, BASIN.y, BASIN.w, BASIN.h);
  ctx.strokeStyle = '#7a7a7a'; ctx.lineWidth = 3; ctx.strokeRect(BASIN.x, BASIN.y, BASIN.w, BASIN.h);
}

function drawOrgans() {
  s.organs.forEach((o) => {
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.w / 2, o.h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b8ab9a'; ctx.font = '12px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center';
    ctx.fillText(o.name, o.x, o.y - o.h / 2 - 4);
  });
}

function render() {
  ctx.clearRect(0, 0, 800, 480);
  const ph = s.phase;
  if (ph === 'strike' || ph === 'chase') {
    drawGround();
    const limpY = ph === 'chase' ? Math.sin(s.limp) * 4 : Math.sin(s.t * 1.6) * 1.5;
    const breath = 1 + Math.sin(s.t * (s.weak ? 1.2 : 2)) * 0.02;
    pigBody(s.pig.x, s.pig.y + limpY, breath, ph === 'chase' ? '#5e4d49' : '#6b5a55');
    if (ph === 'strike') {
      const h = pigHeart();
      ctx.strokeStyle = `rgba(150, 40, 40, ${0.25 + 0.15 * Math.sin(s.t * 3)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(h.x, h.y, s.weak ? CONFIG.heartRadiusWeak : CONFIG.heartRadius, 0, Math.PI * 2); ctx.stroke();
    } else if (s.hold > 0) {
      ctx.strokeStyle = '#9a8f80'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(s.pig.x, s.pig.y, 70, -Math.PI / 2, -Math.PI / 2 + (s.hold / CONFIG.catchSeconds) * Math.PI * 2); ctx.stroke();
    }
  } else if (ph === 'hook') {
    drawGround();
    ctx.strokeStyle = '#6a6a6a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(HOOK.x, 0); ctx.lineTo(HOOK.x, HOOK.y); ctx.arc(HOOK.x + 10, HOOK.y, 10, Math.PI, Math.PI * 0.4, true); ctx.stroke();
    ctx.save(); ctx.translate(s.carcass.x, s.carcass.y); ctx.rotate(0.15);
    pigBody(0, 0, 1, '#5a4a46');
    ctx.restore();
  } else {
    drawGround();
    drawHung();
    drawBucket();
    if (ph === 'gut' || ph === 'end') drawBasin();
    drawOrgans();
  }
}

// ---- Цикл ----

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  s.t += dt;
  if (s.phase === 'strike') updateStrike(dt);
  else if (s.phase === 'chase') updateChase(dt);
  else if (s.phase === 'bleed') updateBleed(dt);
  render();
  requestAnimationFrame(frame);
}

function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * 800, y: ((e.clientY - r.top) / r.height) * 480 };
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const p = toCanvas(e);
  if (!s.started && s.phase === 'strike') s.startedAt = performance.now();
  down(p.x, p.y);
});
canvas.addEventListener('pointermove', (e) => { const p = toCanvas(e); move(p.x, p.y); });
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
nextBtn.addEventListener('click', finish);
document.getElementById('again').addEventListener('click', reset);

reset();
requestAnimationFrame(frame);
