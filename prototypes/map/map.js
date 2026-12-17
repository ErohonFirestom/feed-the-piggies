// Прототип мапи: без залежностей від src/ (ADR-004).
const W = 320;
const H = 180;
const SPEED = 60; // px/с у світових координатах, однакова в обох режимах
const SIZE = 6;
const NEAR = 22; // відстань до входу, на якій E/клік «входить» у режимі B

const PAL = { grass: '#1d2a1c', path: '#2b251d', roof: '#6b3a30', pig: '#d99aa8', bed: '#4a3624',
  crop: '#5f8a45', tree: '#13351f', fence: '#7a6648', shop: '#3d4f6b', player: '#e8e0c8', label: '#cfc6b4' };

// door — точка біля входу, куди йде персонаж; rect — тіло будівлі (суцільне).
const LOCATIONS = [
  { id: 'house', name: 'Дім', rect: [20, 16, 52, 40], door: [46, 66], color: PAL.roof, stub: 'Тут буде сон і щоденник.' },
  { id: 'pen', name: 'Загін', rect: [130, 14, 76, 46], door: [168, 70], color: PAL.fence, stub: 'Тут буде годування свиней.' },
  { id: 'garden', name: 'Город', rect: [20, 112, 66, 48], door: [53, 104], color: PAL.bed, stub: 'Тут будуть грядки.' },
  { id: 'shop', name: 'Крамниця насіння', rect: [262, 70, 50, 40], door: [250, 90], color: PAL.shop,
    stub: 'Продавець насіння мовчки дивиться. Тут буде закупівля насіння.' },
];
const OBSTACLES = [
  { rect: [112, 84, 6, 72], color: PAL.fence }, // паркан
  { rect: [196, 120, 14, 14], color: PAL.tree }, // дерево
];
const PIGS = [[140, 26], [158, 40], [180, 24], [190, 44], [150, 48]];

const solids = [...LOCATIONS.map((l) => l.rect), ...OBSTACLES.map((o) => o.rect)];

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
// Внутрішня роздільність = логічна × scale (ціле, мін. 3), щоб текст не милився.
const SCALE = Math.max(3, Math.round(3 * (window.devicePixelRatio || 1)));
canvas.width = W * SCALE;
canvas.height = H * SCALE;

const hits = (x, y, r) => x < r[0] + r[2] && x + SIZE > r[0] && y < r[1] + r[3] && y + SIZE > r[1];
const blocked = (x, y) => x < 0 || y < 0 || x + SIZE > W || y + SIZE > H || solids.some((r) => hits(x, y, r));

function newState() {
  return { x: 160, y: 120, target: null, enterOnArrive: null, inside: null, mode: 'click',
    keys: new Set(), started: null, elapsed: 0, visited: new Set(), finishedAt: null };
}
let s = newState();

function tryMove(dx, dy) {
  // Рух по осях окремо: простий «ковзаючий» обхід без pathfinding.
  let moved = false;
  if (dx && !blocked(s.x + dx, s.y)) { s.x += dx; moved = true; }
  if (dy && !blocked(s.x, s.y + dy)) { s.y += dy; moved = true; }
  return moved;
}

function markStarted(now) {
  if (s.started === null) s.started = now;
}

function enter(loc) {
  s.inside = loc;
  s.target = null;
  s.enterOnArrive = null;
  s.visited.add(loc.id);
  if (s.visited.size === LOCATIONS.length && s.finishedAt === null) s.finishedAt = s.elapsed;
  $('panel-text').textContent = `Ти в: ${loc.name}. ${loc.stub}`;
  $('panel').hidden = false;
}

function exitLoc() {
  s.inside = null;
  $('panel').hidden = true;
}

const doorDist = (loc) => Math.hypot(s.x + SIZE / 2 - loc.door[0], s.y + SIZE / 2 - loc.door[1]);
const nearLocation = () => LOCATIONS.find((l) => doorDist(l) <= NEAR);

function update(dt, now) {
  if (s.inside) return;
  const step = SPEED * dt;
  if (s.mode === 'wasd') {
    const k = s.keys;
    const dx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    const dy = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
    if (dx || dy) {
      markStarted(now);
      const len = Math.hypot(dx, dy);
      tryMove((dx / len) * step, (dy / len) * step);
    }
  } else if (s.target) {
    markStarted(now);
    const tx = s.target[0] - (s.x + SIZE / 2);
    const ty = s.target[1] - (s.y + SIZE / 2);
    const dist = Math.hypot(tx, ty);
    if (dist <= step) {
      tryMove(tx, ty);
      s.target = null;
      if (s.enterOnArrive) enter(s.enterOnArrive);
    } else if (!tryMove((tx / dist) * step, (ty / dist) * step)) {
      s.target = null; // впертись у перешкоду: зупиняємось
      s.enterOnArrive = null;
    }
  }
  if (s.started !== null && s.finishedAt === null) s.elapsed = (now - s.started) / 1000;
}

function rect(r, color) {
  ctx.fillStyle = color;
  ctx.fillRect(r[0], r[1], r[2], r[3]);
}

function draw() {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  rect([0, 0, W, H], PAL.grass);
  rect([0, 66, W, 8], PAL.path); // дорога в село
  for (const l of LOCATIONS) rect(l.rect, l.color);
  for (let i = 0; i < 4; i++) rect([24 + i * 15, 118, 10, 36], PAL.crop);
  for (const o of OBSTACLES) rect(o.rect, o.color);
  for (const p of PIGS) rect([p[0], p[1], 6, 6], PAL.pig);
  rect([Math.round(s.x), Math.round(s.y), SIZE, SIZE], PAL.player);
  // Текст у повній роздільності: без трансформу, координати × SCALE.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${Math.round(8 * SCALE)}px monospace`;
  ctx.fillStyle = PAL.label;
  for (const l of LOCATIONS) {
    ctx.fillText(l.name, (l.rect[0] + 2) * SCALE, (l.rect[1] + l.rect[3] + (l.id === 'garden' ? -2 : 9)) * SCALE);
  }
  ctx.fillText('→ село', 270 * SCALE, 62 * SCALE);
}

function renderUi() {
  $('mode').textContent = s.mode === 'click' ? 'A: клік по мапі' : 'B: WASD / стрілки';
  $('timer').textContent = `${s.elapsed.toFixed(1)} с`;
  $('visited').textContent = `${s.visited.size}/${LOCATIONS.length}`;
  $('done').textContent = s.finishedAt === null ? '' : 'готово!';
  const near = s.mode === 'wasd' && !s.inside ? nearLocation() : null;
  $('hint').textContent = near ? `Натисни E або клікни: ${near.name}` : '';
}

function setMode(mode) {
  s.mode = mode;
  s.target = null;
  s.enterOnArrive = null;
  s.keys.clear();
}

function onCanvasClick(e) {
  if (s.inside) return;
  const b = canvas.getBoundingClientRect();
  const px = ((e.clientX - b.left) / b.width) * W;
  const py = ((e.clientY - b.top) / b.height) * H;
  const loc = LOCATIONS.find((l) => px >= l.rect[0] && px <= l.rect[0] + l.rect[2] && py >= l.rect[1] && py <= l.rect[1] + l.rect[3]);
  if (s.mode === 'click') {
    s.target = loc ? loc.door : [px, py];
    s.enterOnArrive = loc || null;
  } else if (loc && doorDist(loc) <= NEAR) {
    enter(loc);
  }
}

// e.code: фізична клавіша, не залежить від розкладки (кирилиця тощо).
const MOVE = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Tab') { e.preventDefault(); setMode(s.mode === 'click' ? 'wasd' : 'click'); return; }
  if (code === 'Digit1' || code === 'Numpad1') return setMode('click');
  if (code === 'Digit2' || code === 'Numpad2') return setMode('wasd');
  if (code === 'Escape') return exitLoc();
  if (code === 'KeyE' && s.mode === 'wasd' && !s.inside) {
    const loc = nearLocation();
    if (loc) enter(loc);
    return;
  }
  if (code.startsWith('Arrow')) e.preventDefault();
  if (MOVE[code]) s.keys.add(MOVE[code]);
});
window.addEventListener('keyup', (e) => { if (MOVE[e.code]) s.keys.delete(MOVE[e.code]); });
window.addEventListener('blur', () => s.keys.clear());
canvas.addEventListener('click', onCanvasClick);
$('toggle').addEventListener('click', () => setMode(s.mode === 'click' ? 'wasd' : 'click'));
$('exit').addEventListener('click', exitLoc);
$('reset').addEventListener('click', () => {
  const mode = s.mode;
  s = newState();
  s.mode = mode;
  $('panel').hidden = true;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt, now);
  draw();
  renderUi();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
