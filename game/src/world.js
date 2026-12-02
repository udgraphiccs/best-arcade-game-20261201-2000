// Prism Drift world: the run itself — ship, bullets, shapes, shards, waves
// and score. The world advances in fixed small steps and reports what
// happened as events, so sound and juice stay out of the simulation.

import { ARENA, PLAYER, CHAIN, SHARD, NOVA, EXTRA_LIFE_EVERY, waveMix, waveSpeedScale, waveClearBonus } from './config.js';
import { spawnShape, moveShape, splitterChildren } from './enemies.js';

const STEP = 1 / 120;

export function createWorld(random, fx) {
  const state = {
    score: 0,
    lives: PLAYER.startLives,
    wave: 1,
    chain: 0,
    chainTimer: 0,
    novaCharges: NOVA.startCharges,
    nextExtraLife: EXTRA_LIFE_EVERY,
    time: 0,
    waveState: 'spawning', // spawning | clearing | banner
    bannerTimer: 0,
    bannerText: '',
    over: false,
  };

  const player = {
    x: (ARENA.left + ARENA.right) / 2,
    y: (ARENA.top + ARENA.bottom) / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fireTimer: 0,
    invulnerable: 0,
    alive: true,
  };

  let bullets = [];
  let shapes = [];
  let shards = [];
  let spawnQueue = [];
  let spawnTimer = 0;
  let events = [];
  let accumulator = 0;

  function multiplier() {
    return Math.min(CHAIN.maxMultiplier, 1 + Math.floor(state.chain / CHAIN.shardsPerStep));
  }

  function emit(type, data = {}) {
    events.push({ type, ...data });
  }

  function queueWave(wave) {
    const mix = waveMix(wave);
    const kinds = [];
    for (const [kind, count] of Object.entries(mix)) {
      for (let i = 0; i < count; i++) kinds.push(kind);
    }
    // Heavier shapes arrive through the wave, never all in the first second.
    spawnQueue = random.shuffled(kinds);
    spawnTimer = 0.4;
    state.waveState = 'spawning';
  }

  function spawnPoint() {
    // On an arena edge, kept a fair distance from the ship.
    for (let tries = 0; tries < 12; tries++) {
      const side = random.int(0, 3);
      let x;
      let y;
      if (side === 0) { x = random.range(ARENA.left, ARENA.right); y = ARENA.top + 6; }
      else if (side === 1) { x = random.range(ARENA.left, ARENA.right); y = ARENA.bottom - 6; }
      else if (side === 2) { x = ARENA.left + 6; y = random.range(ARENA.top, ARENA.bottom); }
      else { x = ARENA.right - 6; y = random.range(ARENA.top, ARENA.bottom); }
      if (Math.hypot(x - player.x, y - player.y) > 240) return { x, y };
    }
    return { x: ARENA.left + 20, y: ARENA.top + 20 };
  }

  function dropShards(shape) {
    for (let i = 0; i < shape.shards; i++) {
      const a = random.range(0, Math.PI * 2);
      shards.push({
        x: shape.x + Math.cos(a) * 8,
        y: shape.y + Math.sin(a) * 8,
        vx: Math.cos(a) * random.range(40, 130),
        vy: Math.sin(a) * random.range(40, 130),
        age: 0,
      });
    }
  }

  function addScore(points, x, y, label) {
    state.score += points;
    if (label) fx.word(x, y, label, '#ffe066', points >= 300 ? 26 : 19);
    if (state.score >= state.nextExtraLife) {
      state.nextExtraLife += EXTRA_LIFE_EVERY;
      state.lives++;
      emit('extraLife');
      fx.word(player.x, player.y - 34, 'EXTRA LIFE', '#7CFC98', 24);
    }
  }

  function killShape(shape, byNova) {
    const points = byNova ? shape.points : shape.points * multiplier();
    addScore(points, shape.x, shape.y - shape.radius - 6, `+${points}`);
    fx.burst(shape.x, shape.y, shape.color, shape.kind === 'bulwark' ? 42 : 18, shape.kind === 'bulwark' ? 380 : 270);
    fx.ring(shape.x, shape.y, shape.color, shape.radius * 3.2);
    if (shape.kind === 'bulwark') fx.addShake(5);
    emit('boom', { big: shape.kind === 'bulwark' });
    if (!byNova) {
      dropShards(shape);
      if (shape.kind === 'splitter') {
        for (const child of splitterChildren(shape, random, waveSpeedScale(state.wave))) shapes.push(child);
      }
    }
  }

  function hurtPlayer() {
    if (player.invulnerable > 0 || state.over) return;
    state.lives--;
    state.chain = 0;
    state.chainTimer = 0;
    fx.burst(player.x, player.y, '#6ee7ff', 30, 340);
    fx.addShake(9);
    emit('hurt');
    if (state.lives <= 0) {
      player.alive = false;
      state.over = true;
      emit('gameOver');
      return;
    }
    player.invulnerable = PLAYER.invulnerableSeconds;
    // Breathing room: shapes near the ship are shoved back, none are killed.
    for (const s of shapes) {
      const dx = s.x - player.x;
      const dy = s.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 170) {
        s.vx += (dx / d) * 260;
        s.vy += (dy / d) * 260;
      }
    }
  }

  function fireNova() {
    if (state.novaCharges <= 0 || state.over) return false;
    state.novaCharges--;
    const victims = shapes;
    shapes = [];
    for (const s of victims) killShape(s, true);
    state.chain = 0;
    state.chainTimer = 0;
    fx.ring(player.x, player.y, '#ffffff', 620);
    fx.ring(player.x, player.y, '#6ee7ff', 420);
    fx.addShake(7);
    emit('nova');
    return true;
  }

  function stepPlayer(dt, input) {
    if (!player.alive) return;
    player.vx += input.moveX * PLAYER.accel * dt;
    player.vy += input.moveY * PLAYER.accel * dt;
    const damp = Math.max(0, 1 - PLAYER.damping * dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(ARENA.left + PLAYER.radius, Math.min(ARENA.right - PLAYER.radius, player.x));
    player.y = Math.max(ARENA.top + PLAYER.radius, Math.min(ARENA.bottom - PLAYER.radius, player.y));
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // Aim: the mouse normally; on touch, the nearest shape.
    let aimX = input.aimX;
    let aimY = input.aimY;
    if (input.touchMove && shapes.length > 0) {
      let best = null;
      let bestDist = Infinity;
      for (const s of shapes) {
        const d = Math.hypot(s.x - player.x, s.y - player.y);
        if (d < bestDist) { bestDist = d; best = s; }
      }
      if (best) { aimX = best.x; aimY = best.y; }
    }
    player.angle = Math.atan2(aimY - player.y, aimX - player.x);

    player.fireTimer -= dt;
    if (input.firing && player.fireTimer <= 0) {
      player.fireTimer = PLAYER.fireInterval;
      const spread = random.range(-0.018, 0.018);
      const a = player.angle + spread;
      bullets.push({
        x: player.x + Math.cos(player.angle) * (PLAYER.radius + 6),
        y: player.y + Math.sin(player.angle) * (PLAYER.radius + 6),
        vx: Math.cos(a) * PLAYER.bulletSpeed + player.vx * 0.25,
        vy: Math.sin(a) * PLAYER.bulletSpeed + player.vy * 0.25,
        age: 0,
      });
      emit('shoot');
    }
  }

  function stepBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.age += dt;
      if (b.x < ARENA.left - 12 || b.x > ARENA.right + 12 || b.y < ARENA.top - 12 || b.y > ARENA.bottom + 12) {
        bullets.splice(i, 1);
        continue;
      }
      for (let j = shapes.length - 1; j >= 0; j--) {
        const s = shapes[j];
        if (Math.hypot(b.x - s.x, b.y - s.y) <= s.radius + PLAYER.bulletRadius) {
          bullets.splice(i, 1);
          s.hp--;
          s.flash = 0.09;
          s.vx += b.vx * 0.045;
          s.vy += b.vy * 0.045;
          fx.burst(b.x, b.y, s.color, 4, 160);
          if (s.hp <= 0) {
            shapes.splice(j, 1);
            killShape(s, false);
          } else {
            emit('hit');
          }
          break;
        }
      }
    }
  }

  function stepShards(dt) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const sh = shards[i];
      sh.age += dt;
      if (sh.age >= SHARD.lifeSeconds) {
        shards.splice(i, 1);
        continue;
      }
      const dx = player.x - sh.x;
      const dy = player.y - sh.y;
      const d = Math.hypot(dx, dy) || 1;
      if (player.alive && d < SHARD.magnetRadius) {
        sh.vx += (dx / d) * SHARD.magnetSpeed * dt * 6;
        sh.vy += (dy / d) * SHARD.magnetSpeed * dt * 6;
      } else {
        sh.vx *= 1 - 2.4 * dt;
        sh.vy *= 1 - 2.4 * dt;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      if (player.alive && d < SHARD.collectRadius) {
        shards.splice(i, 1);
        state.chain++;
        state.chainTimer = CHAIN.windowSeconds;
        addScore(CHAIN.shardPoints * multiplier(), sh.x, sh.y - 12, null);
        fx.burst(sh.x, sh.y, '#ffe066', 5, 130);
        emit('shard', { chain: state.chain });
      }
    }
  }

  function stepWave(dt) {
    if (state.waveState === 'spawning') {
      spawnTimer -= dt;
      if (spawnQueue.length > 0 && spawnTimer <= 0) {
        const kind = spawnQueue.shift();
        const p = spawnPoint();
        const shape = spawnShape(kind, p.x, p.y, random, waveSpeedScale(state.wave));
        fx.ring(p.x, p.y, shape.color, 44);
        shapes.push(shape);
        spawnTimer = Math.max(0.32, 0.75 - state.wave * 0.04);
      }
      if (spawnQueue.length === 0) state.waveState = 'clearing';
    } else if (state.waveState === 'clearing') {
      if (shapes.length === 0 && !state.over) {
        const bonus = waveClearBonus(state.wave, state.lives);
        addScore(bonus, (ARENA.left + ARENA.right) / 2, ARENA.top + 120, null);
        state.bannerText = `WAVE ${state.wave} CLEAR  +${bonus}`;
        state.bannerTimer = 2.1;
        state.waveState = 'banner';
        if (state.novaCharges < NOVA.maxCharges) state.novaCharges++;
        emit('waveClear');
      }
    } else if (state.waveState === 'banner') {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) {
        state.wave++;
        state.bannerText = `WAVE ${state.wave}`;
        state.bannerTimer = 1.1;
        state.waveState = 'announce';
      }
    } else if (state.waveState === 'announce') {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) {
        state.bannerText = '';
        queueWave(state.wave);
      }
    }
  }

  function step(dt, input) {
    state.time += dt;
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) state.chain = 0;
    }
    stepPlayer(dt, input);
    stepWave(dt);
    for (const s of shapes) moveShape(s, player.x, player.y, dt);
    // Shapes stay in the arena; the walls are part of the game.
    for (const s of shapes) {
      s.x = Math.max(ARENA.left + s.radius, Math.min(ARENA.right - s.radius, s.x));
      s.y = Math.max(ARENA.top + s.radius, Math.min(ARENA.bottom - s.radius, s.y));
    }
    stepBullets(dt);
    stepShards(dt);
    if (player.alive) {
      for (const s of shapes) {
        if (Math.hypot(s.x - player.x, s.y - player.y) < s.radius + PLAYER.radius - 3) {
          hurtPlayer();
          break;
        }
      }
    }
  }

  return {
    state,
    player,
    multiplier,
    get bullets() { return bullets; },
    get shapes() { return shapes; },
    get shards() { return shards; },
    get queued() { return spawnQueue.length; },

    reset() {
      state.score = 0;
      state.lives = PLAYER.startLives;
      state.wave = 1;
      state.chain = 0;
      state.chainTimer = 0;
      state.novaCharges = NOVA.startCharges;
      state.nextExtraLife = EXTRA_LIFE_EVERY;
      state.time = 0;
      state.over = false;
      state.bannerText = 'WAVE 1';
      state.bannerTimer = 1.1;
      state.waveState = 'announce';
      player.x = (ARENA.left + ARENA.right) / 2;
      player.y = (ARENA.top + ARENA.bottom) / 2;
      player.vx = 0;
      player.vy = 0;
      player.invulnerable = 0;
      player.alive = true;
      bullets = [];
      shapes = [];
      shards = [];
      spawnQueue = [];
      accumulator = 0;
      fx.clear();
    },

    /** Advance by a frame's worth of time in fixed steps; returns events. */
    update(frameDt, input) {
      events = [];
      accumulator += Math.min(frameDt, 0.1);
      while (accumulator >= STEP) {
        step(STEP, input);
        accumulator -= STEP;
        if (state.over) break;
      }
      fx.update(frameDt);
      return events;
    },

    fireNova,

    /** Staging hooks for the screenshot scenes: place real state directly. */
    stage({ score, lives, wave, chain, novaCharges }) {
      if (score !== undefined) state.score = score;
      if (lives !== undefined) state.lives = lives;
      if (wave !== undefined) state.wave = wave;
      if (chain !== undefined) {
        state.chain = chain;
        state.chainTimer = CHAIN.windowSeconds * 0.7;
      }
      if (novaCharges !== undefined) state.novaCharges = novaCharges;
      state.nextExtraLife = (Math.floor(state.score / EXTRA_LIFE_EVERY) + 1) * EXTRA_LIFE_EVERY;
    },
    stageShape(kind, x, y, hp) {
      const s = spawnShape(kind, x, y, random, waveSpeedScale(state.wave));
      if (hp !== undefined) s.hp = hp;
      shapes.push(s);
      return s;
    },
    stageShard(x, y) {
      shards.push({ x, y, vx: 0, vy: 0, age: 1 });
    },
    stageBullet(x, y, angle) {
      bullets.push({ x, y, vx: Math.cos(angle) * PLAYER.bulletSpeed, vy: Math.sin(angle) * PLAYER.bulletSpeed, age: 0 });
    },
    stagePlayer(x, y, angle) {
      player.x = x;
      player.y = y;
      player.angle = angle;
      player.alive = true;
    },
    endRun() {
      state.lives = 0;
      player.alive = false;
      state.over = true;
    },
    setBanner(text) {
      state.bannerText = text;
      state.bannerTimer = 999;
      state.waveState = 'announce';
    },
  };
}
