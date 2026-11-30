// Tumbleworks — the game itself: canvas, toolbar, mouse tools,
// demo scene, wrecking ball, TNT, and the score. Physics lives in
// physics.js; this file owns the loop, the input and the drawing.

import {
  createWorld, addBody, removeBody, stepWorld,
  makeBox, makeBall, boxCorners,
} from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 960;
const H = 600;
canvas.width = W;
canvas.height = H;

const world = createWorld(900);
const GROUND_H = 40;

let tool = 'box'; // box | metal | ball | plank | wheel | tnt | wreck | drag | erase
let dragged = null;
let dragOffset = { x: 0, y: 0 };
let score = 0;
let bestHeight = 0;
let partsBuilt = 0;
let collapses = 0;
let wreckBall = null;
let wreckAnchor = null;
let shake = 0;

const TOOLS = [
  { id: 'box', label: 'Wood Box', color: '#c98f4e' },
  { id: 'metal', label: 'Metal Box', color: '#7d8aa5' },
  { id: 'ball', label: 'Ball', color: '#e05252' },
  { id: 'plank', label: 'Plank', color: '#a06b2f' },
  { id: 'wheel', label: 'Wheel', color: '#3e7d5b' },
  { id: 'tnt', label: 'TNT', color: '#d63c2f' },
  { id: 'wreck', label: 'Wrecking Ball', color: '#333333' },
  { id: 'drag', label: 'Drag / Move', color: '#4a90d9' },
  { id: 'erase', label: 'Erase', color: '#999999' },
];

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  bar.innerHTML = '';
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool' + (t.id === tool ? ' active' : '');
    btn.dataset.tool = t.id;
    btn.innerHTML = `<span class="swatch" style="background:${t.color}"></span>${t.label}`;
    btn.onclick = () => {
      tool = t.id;
      buildToolbar();
    };
    bar.appendChild(btn);
  }
  const actions = document.getElementById('actions');
  actions.innerHTML = '';
  const mk = (label, fn) => {
    const b = document.createElement('button');
    b.className = 'action';
    b.textContent = label;
    b.onclick = fn;
    actions.appendChild(b);
  };
  mk('Demo Tower', () => { buildDemoScene(); });
  mk('Collapse!', () => { triggerCollapse(); });
  mk('Clear All', () => { clearAll(); });
  mk('Gravity: ON', (e) => {
    world.gravity = world.gravity === 0 ? 900 : 0;
    e.target.textContent = world.gravity === 0 ? 'Gravity: OFF' : 'Gravity: ON';
  });
}

function ground() {
  return addBody(world, makeBox(W / 2, H - GROUND_H / 2 + 20, W + 40, GROUND_H + 40, {
    fixed: true, color: '#5b4a35', label: 'ground',
  }));
}

function spawnAt(kind, x, y) {
  let b = null;
  if (kind === 'box') b = makeBox(x, y, 56, 56, { color: '#c98f4e' });
  if (kind === 'metal') b = makeBox(x, y, 56, 56, { color: '#7d8aa5', density: 2.2, restitution: 0.05 });
  if (kind === 'ball') b = makeBall(x, y, 26, { color: '#e05252' });
  if (kind === 'plank') b = makeBox(x, y, 120, 18, { color: '#a06b2f' });
  if (kind === 'wheel') b = makeBall(x, y, 30, { color: '#3e7d5b', restitution: 0.3, friction: 0.8 });
  if (kind === 'tnt') b = makeBox(x, y, 44, 44, { color: '#d63c2f', label: 'tnt' });
  if (kind === 'wreck') {
    if (wreckBall) removeBody(world, wreckBall);
    wreckAnchor = { x, y: 60 };
    wreckBall = makeBall(x, y + 180, 42, { color: '#2b2b2b', density: 3, restitution: 0.2 });
    addBody(world, wreckBall);
    partsBuilt++;
    return wreckBall;
  }
  if (b) {
    addBody(world, b);
    partsBuilt++;
  }
  return b;
}

function buildDemoScene() {
  clearAll(true);
  // A wooden tower, left of centre.
  const tx = 300;
  for (let row = 0; row < 5; row++) {
    const y = H - GROUND_H - 28 - row * 56;
    const n = row % 2 === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = tx + (i - (n - 1) / 2) * 58;
      addBody(world, makeBox(x, y, 56, 56, { color: row % 2 ? '#c98f4e' : '#b57a3a' }));
    }
    if (row % 2 === 0) {
      addBody(world, makeBox(tx, y - 34, 180, 16, { color: '#a06b2f' }));
    }
  }
  // A plank bridge over two pillars, right side.
  addBody(world, makeBox(640, H - GROUND_H - 50, 50, 100, { color: '#7d8aa5', fixed: false }));
  addBody(world, makeBox(820, H - GROUND_H - 50, 50, 100, { color: '#7d8aa5' }));
  for (let i = 0; i < 3; i++) {
    addBody(world, makeBox(660 + i * 60, H - GROUND_H - 112, 62, 14, { color: '#a06b2f' }));
  }
  // A little car (two wheels + a body) ready to roll.
  const car = makeBox(560, H - GROUND_H - 60, 110, 34, { color: '#4a90d9' });
  addBody(world, car);
  addBody(world, makeBall(525, H - GROUND_H - 18, 20, { color: '#222222', friction: 0.9 }));
  addBody(world, makeBall(595, H - GROUND_H - 18, 20, { color: '#222222', friction: 0.9 }));
  // A few loose balls on top of the tower so the scene is mid-motion.
  addBody(world, makeBall(300, 120, 24, { color: '#e05252' }));
  addBody(world, makeBall(340, 60, 20, { color: '#f2b134' }));
  partsBuilt += 20;
}

function clearAll(keepGround) {
  for (const b of [...world.bodies]) removeBody(world, b);
  wreckBall = null;
  wreckAnchor = null;
  ground();
  score = 0;
  bestHeight = 0;
  collapses = 0;
}

function explode(tnt) {
  const cx = tnt.x;
  const cy = tnt.y;
  removeBody(world, tnt);
  shake = 14;
  for (const b of world.bodies) {
    if (b.fixed || b.dead) continue;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 260) {
      const force = (1 - d / 260) * 900;
      b.vx += (dx / d) * force;
      b.vy += (dy / d) * force - 200;
      b.angVel += (Math.random() - 0.5) * 8;
    }
  }
  collapses++;
}

function triggerCollapse() {
  // Swing the wrecking ball through the tower, or drop one if none exists.
  if (!wreckBall) {
    wreckAnchor = { x: 120, y: 60 };
    wreckBall = makeBall(120, 240, 42, { color: '#2b2b2b', density: 3, restitution: 0.2 });
    addBody(world, wreckBall);
  }
  wreckBall.vx = 520;
  wreckBall.vy = 60;
  collapses++;
  shake = 8;
}

function pointInBody(b, x, y) {
  if (b.kind === 'ball') return Math.hypot(x - b.x, y - b.y) <= b.r;
  const local = { x: x - b.x, y: y - b.y };
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const lx = local.x * c - local.y * s;
  const ly = local.x * s + local.y * c;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

function bodyAt(x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (!b.fixed && pointInBody(b, x, y)) return b;
  }
  return null;
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}

canvas.addEventListener('mousedown', (e) => {
  const p = canvasPos(e);
  if (tool === 'drag') {
    dragged = bodyAt(p.x, p.y);
    if (dragged) dragOffset = { x: p.x - dragged.x, y: p.y - dragged.y };
    return;
  }
  if (tool === 'erase') {
    const b = bodyAt(p.x, p.y);
    if (b) {
      if (b.label === 'tnt') explode(b);
      else removeBody(world, b);
    }
    return;
  }
  const b = spawnAt(tool, p.x, p.y);
  if (b && b.label === 'tnt') {
    // TNT arms after a short fuse when clicked again; keep it simple: it explodes on double-click.
    b.fuse = 0;
  }
  if (b) {
    dragged = b;
    dragOffset = { x: 0, y: 0 };
  }
});

canvas.addEventListener('dblclick', (e) => {
  const p = canvasPos(e);
  const b = bodyAt(p.x, p.y);
  if (b && b.label === 'tnt') explode(b);
});

canvas.addEventListener('mousemove', (e) => {
  if (!dragged) return;
  const p = canvasPos(e);
  dragged.x = p.x - dragOffset.x;
  dragged.y = p.y - dragOffset.y;
  dragged.vx = 0;
  dragged.vy = 0;
  dragged.angVel = 0;
});

window.addEventListener('mouseup', () => { dragged = null; });

function drawBody(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = b.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  if (b.kind === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spoke so rotation is visible.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.r, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
  } else {
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    if (b.label === 'tnt') {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 0);
    }
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#aee2ff');
  sky.addColorStop(1, '#e8f6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Sun + clouds.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(880, 70, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy] of [[150, 80], [420, 55], [700, 100]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Height goal line.
  ctx.strokeStyle = 'rgba(62,125,91,0.7)';
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.lineTo(W, 180);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#3e7d5b';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GOAL LINE — build above this!', 12, 172);
  // Wrecking-ball chain.
  if (wreckBall && wreckAnchor) {
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wreckAnchor.x, wreckAnchor.y);
    ctx.lineTo(wreckBall.x, wreckBall.y);
    ctx.stroke();
    ctx.fillStyle = '#666';
    ctx.beginPath(); ctx.arc(wreckAnchor.x, wreckAnchor.y, 7, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of world.bodies) drawBody(b);
  // Ground strip.
  ctx.fillStyle = '#5b4a35';
  ctx.fillRect(0, H - GROUND_H, W, GROUND_H);
  ctx.fillStyle = '#6f9e4f';
  ctx.fillRect(0, H - GROUND_H, W, 8);
}

function updateHud() {
  let top = H;
  for (const b of world.bodies) {
    if (b.fixed) continue;
    const topY = b.kind === 'ball' ? b.y - b.r : b.y - b.h / 2;
    if (topY < top) top = topY;
  }
  const heightPx = Math.max(0, (H - GROUND_H) - top);
  const heightM = (heightPx / 40).toFixed(1);
  if (heightPx > bestHeight) bestHeight = heightPx;
  score = Math.round(bestHeight / 4) + partsBuilt * 2 + collapses * 5;
  document.getElementById('hud').textContent =
    `Parts: ${world.bodies.length - 1}  •  Built: ${partsBuilt}  •  Tallest: ${heightM} m  •  Collapses: ${collapses}  •  Score: ${score}`;
}

let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += dt;
  const step = 1 / 60;
  while (acc >= step) {
    stepWorld(world, step, { w: W, h: H });
    acc -= step;
    // Wrecking ball pendulum: pull it toward its anchor.
    if (wreckBall && wreckAnchor && !wreckBall.dead) {
      const dx = wreckAnchor.x - wreckBall.x;
      const dy = wreckAnchor.y - wreckBall.y;
      const d = Math.hypot(dx, dy) || 1;
      const rest = 180;
      const stretch = d - rest;
      if (stretch > 0) {
        const k = 0.02 * stretch;
        wreckBall.vx += (dx / d) * k * 60;
        wreckBall.vy += (dy / d) * k * 60;
      }
    }
  }
  if (shake > 0) {
    ctx.save();
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    draw();
    ctx.restore();
    shake *= 0.85;
    if (shake < 0.5) shake = 0;
  } else {
    draw();
  }
  updateHud();
  requestAnimationFrame(loop);
}

// Hooks for scripted screenshots: window.__tumbleworks.demo(),
// .collapse(), .clear() and .state().
window.__tumbleworks = {
  demo: () => buildDemoScene(),
  collapse: () => triggerCollapse(),
  clear: () => clearAll(),
  spawn: (kind, x, y) => spawnAt(kind, x, y),
  detonate: () => {
    const tnt = world.bodies.find((b) => b.label === 'tnt' && !b.dead);
    if (tnt) explode(tnt);
  },
  state: () => ({ bodies: world.bodies.length, score, collapses, partsBuilt }),
};

buildToolbar();
ground();
buildDemoScene();
requestAnimationFrame(loop);
