// Prism Drift input: keyboard, mouse and touch folded into one small state
// the world reads each frame. One-shot presses (start, pause, nova) are
// queued as events so a tap between frames is never lost.

import { VIEW_W, VIEW_H } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    aimX: VIEW_W / 2,
    aimY: VIEW_H / 3,
    firing: false,
    touchMove: null, // {x, y} in view coords while a thumb is down
    events: [], // 'start' | 'pause' | 'nova' | 'restart' | 'mute'
  };

  function toView(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function refreshMove() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    if (state.touchMove) {
      // Touch steers toward the thumb: direction only, speed from distance.
      state.moveX = state.touchMove.x;
      state.moveY = state.touchMove.y;
      return;
    }
    const len = Math.hypot(x, y) || 1;
    state.moveX = x / len;
    state.moveY = y / len;
  }

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      keys.add(KEYMAP[e.code]);
      refreshMove();
      e.preventDefault();
    } else if (e.code === 'Space') {
      state.firing = true;
      e.preventDefault();
    } else if (e.code === 'Enter') {
      state.events.push('start');
    } else if (e.code === 'KeyR') {
      state.events.push('restart');
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      state.events.push('pause');
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      state.events.push('nova');
    } else if (e.code === 'KeyM') {
      state.events.push('mute');
    }
  });

  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) {
      keys.delete(KEYMAP[e.code]);
      refreshMove();
    } else if (e.code === 'Space') {
      state.firing = false;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toView(e.clientX, e.clientY);
    state.aimX = p.x;
    state.aimY = p.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    const p = toView(e.clientX, e.clientY);
    state.aimX = p.x;
    state.aimY = p.y;
    if (e.button === 2) state.events.push('nova');
    else {
      state.firing = true;
      state.events.push('start');
    }
  });

  window.addEventListener('mouseup', () => {
    state.firing = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    state.events.push('start');
    const t = e.touches[0];
    const p = toView(t.clientX, t.clientY);
    state.touchMove = { x: 0, y: 0, originX: p.x, originY: p.y };
    state.aimX = p.x;
    state.aimY = p.y;
    state.firing = true; // touch auto-fires; the world aims at the nearest shape
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!state.touchMove) return;
    const t = e.touches[0];
    const p = toView(t.clientX, t.clientY);
    const dx = p.x - state.touchMove.originX;
    const dy = p.y - state.touchMove.originY;
    const len = Math.hypot(dx, dy);
    const dead = 12;
    if (len < dead) {
      state.touchMove.x = 0;
      state.touchMove.y = 0;
    } else {
      const scale = Math.min(1, (len - dead) / 60) / len;
      state.touchMove.x = dx * scale;
      state.touchMove.y = dy * scale;
    }
    refreshMove();
  }, { passive: false });

  const endTouch = (e) => {
    e.preventDefault();
    state.touchMove = null;
    state.firing = false;
    refreshMove();
  };
  canvas.addEventListener('touchend', endTouch, { passive: false });
  canvas.addEventListener('touchcancel', endTouch, { passive: false });

  return {
    state,
    /** Take the queued one-shot events, leaving the queue empty. */
    takeEvents() {
      const taken = state.events;
      state.events = [];
      return taken;
    },
  };
}
