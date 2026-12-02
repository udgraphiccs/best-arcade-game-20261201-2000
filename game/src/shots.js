// Prism Drift screenshot scenes: ?shot=<name> stages a real moment of the
// game — live shapes, shards and HUD state — so the maker can photograph it.
// Nothing here draws; it only sets the world up and lets the renderer run.

import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

/** Stage one named scene in the world and say which screen it belongs on. */
export function stageShot(name, world, fx) {
  world.reset();
  const s = world.state;

  if (name === 'title') {
    // The title screen over a living arena: shapes drifting, shards waiting.
    world.stage({ score: 0, lives: 3, wave: 1, chain: 0, novaCharges: 1 });
    world.stagePlayer(640, 470, -0.5);
    world.stageShape('drifter', 300, 300);
    world.stageShape('chaser', 960, 260);
    world.stageShape('weaver', 840, 560);
    world.stageShape('splitter', 380, 600);
    world.stageShard(560, 380);
    world.stageShard(720, 520);
    s.bannerText = '';
    return { screen: SCREEN_TITLE, best: 18450, isNewBest: false };
  }

  if (name === 'wave') {
    // Deep in a run: wave 6, a bulwark closing in, the chain at full burn.
    world.stage({ score: 38920, lives: 2, wave: 6, chain: 26, novaCharges: 2 });
    world.stagePlayer(600, 500, -0.35);
    world.stageShape('bulwark', 920, 320, 6);
    world.stageShape('weaver', 350, 280);
    world.stageShape('chaser', 1010, 520);
    world.stageShape('splitter', 300, 560, 2);
    world.stageShape('drifter', 760, 620);
    world.stageShape('drifter', 480, 240);
    world.stageShard(660, 430);
    world.stageShard(700, 470);
    world.stageShard(540, 560);
    world.stageBullet(700, 462, -0.35);
    world.stageBullet(770, 438, -0.35);
    world.stageBullet(840, 414, -0.35);
    fx.burst(880, 350, '#ff4655', 16, 240);
    fx.word(880, 300, '+2100', '#ffe066', 26);
    s.bannerText = '';
    return { screen: SCREEN_PLAY, best: 51200, isNewBest: false };
  }

  if (name === 'over') {
    // The run has ended: final score, wave reached, the arena cooling down.
    world.stage({ score: 41250, lives: 0, wave: 6, chain: 0, novaCharges: 1 });
    world.stagePlayer(640, 470, -0.5);
    world.stageShape('bulwark', 880, 330, 4);
    world.stageShape('drifter', 360, 320);
    world.stageShape('weaver', 980, 560);
    world.stageShard(580, 420);
    world.endRun();
    fx.burst(640, 470, '#6ee7ff', 26, 300);
    s.bannerText = '';
    return { screen: SCREEN_OVER, best: 41250, isNewBest: true };
  }

  // Default scene 'action': the cover moment — wave 3, mid-fight, every
  // part of the HUD alive and the multiplier climbing.
  world.stage({ score: 12480, lives: 2, wave: 3, chain: 14, novaCharges: 1 });
  world.stagePlayer(600, 500, -0.55);
  world.stageShape('drifter', 880, 300);
  world.stageShape('chaser', 980, 430);
  world.stageShape('weaver', 420, 260);
  world.stageShape('splitter', 340, 560);
  world.stageShape('drifter', 1080, 620);
  world.stageShape('chaser', 240, 380);
  world.stageShape('drifter', 760, 640);
  world.stageShape('weaver', 1060, 240);
  world.stageShard(680, 430);
  world.stageShard(640, 460);
  world.stageShard(740, 400);
  world.stageShard(520, 560);
  world.stageShard(820, 350);
  world.stageBullet(680, 450, -0.55);
  world.stageBullet(755, 404, -0.55);
  world.stageBullet(830, 358, -0.55);
  fx.burst(880, 300, '#ff4fd8', 22, 260);
  fx.ring(880, 300, '#ff4fd8', 60);
  fx.burst(420, 260, '#9d6bff', 10, 190);
  fx.word(880, 262, '+200', '#ffe066', 22);
  fx.word(680, 412, '+40', '#ffe066', 17);
  s.bannerText = '';
  return { screen: SCREEN_PLAY, best: 18450, isNewBest: false };
}
