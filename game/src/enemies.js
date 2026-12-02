// Prism Drift shapes: the five kinds of drifting trouble, each with its own
// way of hunting the ship. A shape is plain data; this module moves it.

import { SHAPES } from './config.js';

let nextId = 1;

/** A fresh shape of the given kind at (x, y), with a little personal jitter. */
export function spawnShape(kind, x, y, random, speedScale) {
  const base = SHAPES[kind];
  return {
    id: nextId++,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: base.hp,
    maxHp: base.hp,
    radius: base.radius,
    speed: base.speed * speedScale * random.range(0.9, 1.1),
    points: base.points,
    shards: base.shards,
    color: base.color,
    angle: random.range(0, Math.PI * 2),
    spin: random.range(-1.6, 1.6),
    age: 0,
    phase: random.range(0, Math.PI * 2),
    lungeTimer: random.range(0.8, 1.6),
    flash: 0,
  };
}

/** Steer a velocity toward a target heading without snapping to it. */
function steer(shape, wantVx, wantVy, turnRate, dt) {
  const blend = Math.min(1, turnRate * dt);
  shape.vx += (wantVx - shape.vx) * blend;
  shape.vy += (wantVy - shape.vy) * blend;
}

/** Move one shape for dt seconds, hunting the player at (px, py). */
export function moveShape(shape, px, py, dt) {
  shape.age += dt;
  shape.angle += shape.spin * dt;
  if (shape.flash > 0) shape.flash -= dt;
  const dx = px - shape.x;
  const dy = py - shape.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  switch (shape.kind) {
    case 'drifter': {
      // Ambles at the ship, wobbling as it comes.
      const wobble = Math.sin(shape.age * 2.2 + shape.phase) * 0.45;
      steer(shape, (ux - uy * wobble) * shape.speed, (uy + ux * wobble) * shape.speed, 1.6, dt);
      break;
    }
    case 'chaser': {
      // Stalks, then lunges: the wind-up pause is the tell to dodge on.
      shape.lungeTimer -= dt;
      if (shape.lungeTimer <= 0) {
        shape.vx = ux * shape.speed * 2.6;
        shape.vy = uy * shape.speed * 2.6;
        shape.lungeTimer = 1.5 + (shape.phase % 0.7);
      } else if (shape.lungeTimer < 0.35) {
        steer(shape, ux * shape.speed * 0.25, uy * shape.speed * 0.25, 3, dt);
      } else {
        steer(shape, ux * shape.speed, uy * shape.speed, 2.2, dt);
      }
      break;
    }
    case 'weaver': {
      // Sweeps in on a sine path, hard to lead with a straight shot.
      const sway = Math.sin(shape.age * 3.4 + shape.phase) * 1.15;
      steer(shape, (ux - uy * sway) * shape.speed, (uy + ux * sway) * shape.speed, 2.6, dt);
      break;
    }
    case 'splitter': {
      // Plods straight in; its bulk is the threat, not its pace.
      steer(shape, ux * shape.speed, uy * shape.speed, 1.2, dt);
      break;
    }
    case 'bulwark': {
      // A slow wall of a shape that shrugs off hits and keeps coming.
      steer(shape, ux * shape.speed, uy * shape.speed, 0.9, dt);
      break;
    }
    default:
      steer(shape, ux * shape.speed, uy * shape.speed, 2, dt);
  }

  shape.x += shape.vx * dt;
  shape.y += shape.vy * dt;
}

/** The two drifters a dying splitter bursts into, already flying apart. */
export function splitterChildren(shape, random, speedScale) {
  const children = [];
  for (let i = 0; i < 2; i++) {
    const child = spawnShape('drifter', shape.x, shape.y, random, speedScale);
    const a = shape.angle + i * Math.PI + random.range(-0.4, 0.4);
    child.vx = Math.cos(a) * 190;
    child.vy = Math.sin(a) * 190;
    children.push(child);
  }
  return children;
}

/** True while a chaser is in its brief wind-up before the lunge. */
export function isWindingUp(shape) {
  return shape.kind === 'chaser' && shape.lungeTimer < 0.35;
}
