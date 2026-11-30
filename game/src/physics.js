// Tumbleworks — tiny 2D rigid-body engine (circles + rectangles).
// Written for the make.fun physics-sandbox bounty. No dependencies:
// gravity, velocity, rotation, SAT collision, impulse + friction.
// Bodies are plain objects; the world steps them at a fixed dt.

export function vec(x, y) {
  return { x, y };
}

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(a, s) {
  return { x: a.x * s, y: a.y * s };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y;
}

export function len(a) {
  return Math.hypot(a.x, a.y);
}

export function norm(a) {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
}

export function rot(a, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}

// A body: { kind: 'box'|'ball', x, y, angle, vx, vy, angVel,
//   w, h (box) or r (ball), mass, invMass, inertia, invInertia,
//   restitution, friction, color, fixed, label, dead }
export function makeBox(x, y, w, h, opts = {}) {
  const mass = opts.fixed ? 0 : (opts.density ?? 1) * w * h / 1000;
  const inertia = mass === 0 ? 0 : (mass * (w * w + h * h)) / 12;
  return {
    kind: 'box', x, y, angle: opts.angle ?? 0,
    vx: 0, vy: 0, angVel: 0,
    w, h, mass, invMass: mass === 0 ? 0 : 1 / mass,
    inertia, invInertia: inertia === 0 ? 0 : 1 / inertia,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.5,
    color: opts.color ?? '#c98f4e',
    fixed: !!opts.fixed, label: opts.label ?? '',
    dead: false, id: opts.id ?? 0,
  };
}

export function makeBall(x, y, r, opts = {}) {
  const mass = opts.fixed ? 0 : (opts.density ?? 1) * Math.PI * r * r / 1000;
  const inertia = mass === 0 ? 0 : 0.5 * mass * r * r;
  return {
    kind: 'ball', x, y, angle: 0,
    vx: 0, vy: 0, angVel: 0,
    r, mass, invMass: mass === 0 ? 0 : 1 / mass,
    inertia, invInertia: inertia === 0 ? 0 : 1 / inertia,
    restitution: opts.restitution ?? 0.45,
    friction: opts.friction ?? 0.4,
    color: opts.color ?? '#e05252',
    fixed: !!opts.fixed, label: opts.label ?? '',
    dead: false, id: opts.id ?? 0,
  };
}

// Corners of a box in world space.
export function boxCorners(b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [
    { x: -hw, y: -hh }, { x: hw, y: -hh },
    { x: hw, y: hh }, { x: -hw, y: hh },
  ];
  return pts.map((p) => add(rot(p, b.angle), { x: b.x, y: b.y }));
}

function project(pts, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    const d = dot(p, axis);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function axesOfBox(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

// SAT overlap between two boxes. Returns { overlap, normal } or null.
function boxBox(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [...axesOfBox(a), ...axesOfBox(b)];
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const ax of axes) {
    const pa = project(ca, ax);
    const pb = project(cb, ax);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = ax;
    }
  }
  // Normal must point from a to b.
  const dir = sub({ x: b.x, y: b.y }, { x: a.x, y: a.y });
  if (dot(dir, bestAxis) < 0) bestAxis = scale(bestAxis, -1);
  return { overlap: minOverlap, normal: bestAxis };
}

// Closest point on a box to a point (world space).
function closestOnBox(b, p) {
  const local = rot(sub(p, { x: b.x, y: b.y }), -b.angle);
  const cx = Math.max(-b.w / 2, Math.min(b.w / 2, local.x));
  const cy = Math.max(-b.h / 2, Math.min(b.h / 2, local.y));
  return add(rot({ x: cx, y: cy }, b.angle), { x: b.x, y: b.y });
}

function ballBox(ball, box) {
  const closest = closestOnBox(box, { x: ball.x, y: ball.y });
  const d = sub({ x: ball.x, y: ball.y }, closest);
  const dist = len(d);
  if (dist >= ball.r) return null;
  const normal = dist > 0.001 ? scale(d, 1 / dist) : { x: 0, y: -1 };
  return { overlap: ball.r - dist, normal };
}

function ballBall(a, b) {
  const d = sub({ x: b.x, y: b.y }, { x: a.x, y: a.y });
  const dist = len(d);
  const minDist = a.r + b.r;
  if (dist >= minDist) return null;
  const normal = dist > 0.001 ? scale(d, 1 / dist) : { x: 0, y: -1 };
  return { overlap: minDist - dist, normal };
}

function collide(a, b) {
  if (a.kind === 'box' && b.kind === 'box') return boxBox(a, b);
  if (a.kind === 'ball' && b.kind === 'ball') return ballBall(a, b);
  if (a.kind === 'ball' && b.kind === 'box') {
    const hit = ballBox(a, b);
    return hit ? { overlap: hit.overlap, normal: scale(hit.normal, -1) } : null;
  }
  const hit = ballBox(b, a);
  return hit ? { overlap: hit.overlap, normal: hit.normal } : null;
}

function applyImpulse(a, b, hit) {
  const n = hit.normal;
  const rv = sub({ x: b.vx, y: b.vy }, { x: a.vx, y: a.vy });
  const velAlong = dot(rv, n);
  if (velAlong > 0) return;
  const e = Math.min(a.restitution, b.restitution);
  const invMassSum = a.invMass + b.invMass;
  if (invMassSum === 0) return;
  const j = (-(1 + e) * velAlong) / invMassSum;
  const impulse = scale(n, j);
  if (!a.fixed) {
    a.vx -= impulse.x * a.invMass;
    a.vy -= impulse.y * a.invMass;
  }
  if (!b.fixed) {
    b.vx += impulse.x * b.invMass;
    b.vy += impulse.y * b.invMass;
  }
  // Simple Coulomb friction at the contact.
  const tangent = norm({ x: -n.y, y: n.x });
  const rv2 = sub({ x: b.vx, y: b.vy }, { x: a.vx, y: a.vy });
  const jt = (-dot(rv2, tangent) / invMassSum) * 0.4;
  const mu = Math.min(a.friction, b.friction);
  const jtClamped = Math.max(-j * mu, Math.min(j * mu, jt));
  if (!a.fixed) {
    a.vx -= tangent.x * jtClamped * a.invMass;
    a.vy -= tangent.y * jtClamped * a.invMass;
  }
  if (!b.fixed) {
    b.vx += tangent.x * jtClamped * b.invMass;
    b.vy += tangent.y * jtClamped * b.invMass;
  }
}

export function createWorld(gravity = 900) {
  return { bodies: [], gravity, nextId: 1 };
}

export function addBody(world, body) {
  body.id = world.nextId++;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
  world.bodies = world.bodies.filter((b) => b !== body);
}

export function stepWorld(world, dt, bounds) {
  const g = world.gravity;
  for (const b of world.bodies) {
    if (b.fixed || b.dead) continue;
    b.vy += g * dt;
    // Mild air drag so towers settle instead of jittering forever.
    b.vx *= 0.999;
    b.vy *= 0.999;
    b.angVel *= 0.995;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
  }
  // Pairwise collision: positional correction + impulse.
  const list = world.bodies;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.dead || b.dead) continue;
      if (a.fixed && b.fixed) continue;
      const hit = collide(a, b);
      if (!hit) continue;
      const totalInv = a.invMass + b.invMass;
      if (totalInv > 0) {
        const correction = hit.overlap * 0.6;
        if (!a.fixed) {
          a.x -= hit.normal.x * correction * (a.invMass / totalInv);
          a.y -= hit.normal.y * correction * (a.invMass / totalInv);
        }
        if (!b.fixed) {
          b.x += hit.normal.x * correction * (b.invMass / totalInv);
          b.y += hit.normal.y * correction * (b.invMass / totalInv);
        }
      }
      applyImpulse(a, b, hit);
      // A rough torque kick so boxes tumble instead of sliding flat.
      if (a.kind === 'box' && !a.fixed) a.angVel += hit.normal.x * 0.15;
      if (b.kind === 'box' && !b.fixed) b.angVel -= hit.normal.x * 0.15;
    }
  }
  // Bounds: floor + walls. Bodies that fall out the bottom are removed.
  if (bounds) {
    for (const b of [...list]) {
      if (b.fixed || b.dead) continue;
      const r = b.kind === 'ball' ? b.r : Math.max(b.w, b.h) / 2;
      if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * 0.3; }
      if (b.x > bounds.w - r) { b.x = bounds.w - r; b.vx = -Math.abs(b.vx) * 0.3; }
      if (b.y > bounds.h + 200) removeBody(world, b);
      // Floor.
      const floorY = bounds.h - (b.kind === 'ball' ? b.r : 0);
      if (b.kind === 'ball' && b.y > floorY) {
        b.y = floorY;
        b.vy = -Math.abs(b.vy) * b.restitution;
        if (Math.abs(b.vy) < 20) b.vy = 0;
        b.vx *= 0.98;
      }
      if (b.kind === 'box') {
        const corners = boxCorners(b);
        const lowest = Math.max(...corners.map((p) => p.y));
        if (lowest > bounds.h) {
          b.y -= lowest - bounds.h;
          if (b.vy > 0) b.vy = -b.vy * b.restitution;
          if (Math.abs(b.vy) < 20) b.vy = 0;
          b.angVel *= 0.9;
        }
      }
    }
  }
}
