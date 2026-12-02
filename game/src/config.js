// Prism Drift tuning: every number the game balances on lives here, so the
// other modules read like rules instead of arithmetic.

export const VIEW_W = 1280;
export const VIEW_H = 800;

/** The arena the ship and shapes fight in; the strip above it carries the HUD. */
export const ARENA = { left: 36, top: 118, right: VIEW_W - 36, bottom: VIEW_H - 36 };

export const PLAYER = {
  radius: 14,
  accel: 2400,
  damping: 6.5,
  maxSpeed: 430,
  fireInterval: 0.125,
  bulletSpeed: 780,
  bulletRadius: 4,
  invulnerableSeconds: 1.6,
  startLives: 3,
};

export const CHAIN = {
  /** Seconds a gathered shard keeps the chain alive. */
  windowSeconds: 3,
  /** Shards per multiplier step, and the highest multiplier. */
  shardsPerStep: 4,
  maxMultiplier: 8,
  shardPoints: 10,
};

export const SHARD = {
  radius: 7,
  magnetRadius: 110,
  magnetSpeed: 520,
  collectRadius: 24,
  lifeSeconds: 6,
};

export const NOVA = {
  startCharges: 1,
  maxCharges: 3,
  /** A nova pays flat points and spends the chain: safety costs score. */
  spendsChain: true,
};

export const EXTRA_LIFE_EVERY = 15000;
export const BEST_KEY = 'prism-drift-best';

/** One row per shape kind: body, toughness, pace and what it pays. */
export const SHAPES = {
  drifter: { hp: 1, radius: 16, speed: 88, points: 50, shards: 1, color: '#ff4fd8' },
  chaser: { hp: 1, radius: 13, speed: 205, points: 100, shards: 1, color: '#ff9f2e' },
  weaver: { hp: 2, radius: 15, speed: 128, points: 120, shards: 1, color: '#9d6bff' },
  splitter: { hp: 3, radius: 21, speed: 72, points: 150, shards: 2, color: '#3fe08a' },
  bulwark: { hp: 9, radius: 34, speed: 44, points: 300, shards: 3, color: '#ff4655' },
};

/**
 * The wave table: how many of each shape a wave sends, in the order they
 * trickle in. Past the last row the table grows the final mix instead.
 */
export const WAVES = [
  { drifter: 6 },
  { drifter: 8, chaser: 2 },
  { drifter: 8, chaser: 4, weaver: 2 },
  { drifter: 6, chaser: 4, splitter: 2, weaver: 2 },
  { drifter: 8, chaser: 5, splitter: 2, weaver: 3, bulwark: 1 },
  { drifter: 10, chaser: 6, splitter: 3, weaver: 4, bulwark: 1 },
  { drifter: 10, chaser: 8, splitter: 4, weaver: 5, bulwark: 2 },
  { drifter: 12, chaser: 9, splitter: 5, weaver: 6, bulwark: 2 },
];

/** The mix for wave n (1-based), growing gently once the table runs out. */
export function waveMix(wave) {
  if (wave <= WAVES.length) return { ...WAVES[wave - 1] };
  const over = wave - WAVES.length;
  const mix = { ...WAVES[WAVES.length - 1] };
  mix.drifter += over;
  mix.chaser += over;
  if (over % 2 === 0) mix.bulwark += 1;
  return mix;
}

/** Shapes get a little quicker every wave, so late waves press harder. */
export function waveSpeedScale(wave) {
  return 1 + Math.min(0.45, (wave - 1) * 0.045);
}

/** Points for clearing a wave: the wave itself plus a life kept bonus. */
export function waveClearBonus(wave, livesLeft) {
  return 100 * wave + 50 * livesLeft;
}
