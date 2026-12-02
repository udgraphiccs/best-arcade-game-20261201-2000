// Prism Drift entry point: wires input, world, renderer and sound into one
// loop, and runs the screen state machine (title, play, pause, game over).
// With ?shot=<name> it stages a screenshot scene instead of playing.

import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createParticles } from './particles.js';
import { createWorld } from './world.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const fx = createParticles();
const world = createWorld(createRandom(seed), fx);
const renderer = createRenderer(canvas, fx);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

// Screen readers hear the moments that matter: waves, lives, the end.
function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world, fx);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.isNewBest, false);
    painted++;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let isNewBest = false;
  let last = performance.now();

  // Behind the title, the arena idles: shapes drift so the first thing a
  // player sees is the game already alive.
  world.reset();
  world.stageShape('drifter', 320, 320);
  world.stageShape('weaver', 940, 300);
  world.stageShape('chaser', 860, 580);
  world.state.bannerText = '';

  function startRun() {
    audio.unlock();
    audio.sfx.start();
    audio.startMusic();
    world.reset();
    isNewBest = false;
    screen = SCREEN_PLAY;
    announce('Playing. Wave 1. Three lives.');
  }

  function endRun() {
    screen = SCREEN_OVER;
    audio.stopMusic();
    audio.sfx.gameOver();
    if (world.state.score > best) {
      best = world.state.score;
      isNewBest = true;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Wave ${world.state.wave} reached.`);
  }

  function playEvents(events) {
    for (const e of events) {
      switch (e.type) {
        case 'shoot': audio.sfx.shoot(); break;
        case 'hit': audio.sfx.hit(); break;
        case 'boom': audio.sfx.boom(e.big); break;
        case 'shard': audio.sfx.shard(e.chain); break;
        case 'hurt':
          audio.sfx.hurt();
          announce(world.state.lives > 0 ? `Hit. ${world.state.lives} lives left.` : 'Hit.');
          break;
        case 'nova': audio.sfx.nova(); break;
        case 'waveClear':
          audio.sfx.waveClear();
          announce(`Wave ${world.state.wave} clear.`);
          break;
        case 'extraLife': audio.sfx.extraLife(); break;
        case 'gameOver': endRun(); break;
        default: break;
      }
    }
  }

  function handleEvents() {
    for (const name of input.takeEvents()) {
      audio.unlock();
      if (name === 'mute') {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else if (name === 'start') {
        if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startRun();
        else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      } else if (name === 'restart') {
        if (screen === SCREEN_OVER || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) startRun();
      } else if (name === 'pause') {
        if (screen === SCREEN_PLAY) {
          screen = SCREEN_PAUSED;
          audio.stopMusic();
        } else if (screen === SCREEN_PAUSED) {
          screen = SCREEN_PLAY;
          audio.startMusic();
        }
      } else if (name === 'nova') {
        if (screen === SCREEN_PLAY) world.fireNova();
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleEvents();
    if (screen === SCREEN_PLAY) {
      playEvents(world.update(dt, input.state));
    } else if (screen === SCREEN_TITLE) {
      // Idle drift behind the title: shapes wander, nothing can hurt anyone.
      world.state.time += dt;
      for (const s of world.shapes) {
        s.x += Math.cos(s.angle) * 26 * dt;
        s.y += Math.sin(s.angle) * 26 * dt;
        s.angle += s.spin * dt;
        if (s.x < 80 || s.x > 1200) s.angle = Math.PI - s.angle;
        if (s.y < 160 || s.y > 720) s.angle = -s.angle;
      }
      fx.update(dt);
    } else {
      fx.update(dt);
    }
    renderer.draw(world, screen, best, isNewBest, audio.muted);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
