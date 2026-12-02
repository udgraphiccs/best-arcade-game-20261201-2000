// Prism Drift rendering: the neon arena, the shapes, the ship and every
// screen. Bold silhouettes and high contrast keep the nearest threat the
// brightest thing on screen.

import { VIEW_W, VIEW_H, ARENA, PLAYER, CHAIN, SHARD } from './config.js';
import { isWindingUp } from './enemies.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'Arial, sans-serif';
const DISPLAY = '"Arial Black", Arial, sans-serif';

function polygon(ctx, x, y, radius, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas, fx) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // A fixed starfield, placed once, drifting a touch against the ship.
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, r: Math.random() * 1.6 + 0.4, depth: Math.random() * 0.5 + 0.2 });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    offsetX = (canvas.width - VIEW_W * scale) / 2;
    offsetY = (canvas.height - VIEW_H * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBackdrop(player) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#0a1026');
    grad.addColorStop(0.55, '#070b1a');
    grad.addColorStop(1, '#04060f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.fillStyle = '#cfe8ff';
    for (const star of stars) {
      const px = star.x - (player.x - VIEW_W / 2) * star.depth * 0.04;
      const py = star.y - (player.y - VIEW_H / 2) * star.depth * 0.04;
      ctx.globalAlpha = 0.35 + star.depth * 0.5;
      ctx.fillRect(px, py, star.r, star.r);
    }
    ctx.globalAlpha = 1;

    // Arena floor: a faint grid inside a glowing wall.
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
    ctx.clip();
    ctx.strokeStyle = 'rgba(80,140,255,0.09)';
    ctx.lineWidth = 1;
    for (let x = ARENA.left; x <= ARENA.right; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.top);
      ctx.lineTo(x, ARENA.bottom);
      ctx.stroke();
    }
    for (let y = ARENA.top; y <= ARENA.bottom; y += 48) {
      ctx.beginPath();
      ctx.moveTo(ARENA.left, y);
      ctx.lineTo(ARENA.right, y);
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 80, VIEW_W / 2, VIEW_H / 2, 640);
    glow.addColorStop(0, 'rgba(40,90,220,0.10)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
    ctx.restore();

    ctx.strokeStyle = '#3d7bff';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#3d7bff';
    ctx.shadowBlur = 12;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
    ctx.shadowBlur = 0;
  }

  function drawShard(shard, time) {
    const left = SHARD.lifeSeconds - shard.age;
    if (left < 1.5 && Math.floor(time * 8) % 2 === 0) return; // blink before fading
    const pulse = 1 + Math.sin(time * 6 + shard.x * 0.05) * 0.18;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(time * 2.4 + shard.x * 0.02);
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffe066';
    polygon(ctx, 0, 0, SHARD.radius * pulse, 4, 0);
    ctx.fill();
    ctx.fillStyle = '#fff6c9';
    polygon(ctx, 0, 0, SHARD.radius * 0.45 * pulse, 4, 0);
    ctx.fill();
    ctx.restore();
  }

  function drawShape(shape, time) {
    ctx.save();
    ctx.translate(shape.x, shape.y);
    const flash = shape.flash > 0;
    const body = flash ? '#ffffff' : shape.color;
    ctx.shadowColor = shape.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = body;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;

    switch (shape.kind) {
      case 'drifter':
        polygon(ctx, 0, 0, shape.radius, 4, shape.angle);
        ctx.fill();
        ctx.stroke();
        break;
      case 'chaser': {
        const windup = isWindingUp(shape);
        const squash = windup ? 0.78 : 1;
        ctx.rotate(Math.atan2(shape.vy, shape.vx));
        ctx.scale(squash, 1 / squash);
        ctx.beginPath();
        ctx.moveTo(shape.radius + 4, 0);
        ctx.lineTo(-shape.radius, -shape.radius * 0.8);
        ctx.lineTo(-shape.radius * 0.4, 0);
        ctx.lineTo(-shape.radius, shape.radius * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'weaver': {
        const wob = Math.sin(shape.age * 5 + shape.phase) * 3;
        ctx.beginPath();
        ctx.arc(0, 0, shape.radius, 0.4, Math.PI * 2 - 0.4);
        ctx.arc(wob, 0, shape.radius * 0.62, Math.PI * 2 - 0.4, 0.4, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'splitter': {
        polygon(ctx, 0, 0, shape.radius, 6, shape.angle);
        ctx.fill();
        ctx.stroke();
        // Cracks spread as it weakens: damage you can read at a glance.
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(4,30,16,0.8)';
        ctx.lineWidth = 2;
        const cracks = shape.maxHp - shape.hp;
        for (let i = 0; i < cracks; i++) {
          const a = shape.phase + i * 2.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * shape.radius * 0.85, Math.sin(a) * shape.radius * 0.85);
          ctx.stroke();
        }
        break;
      }
      case 'bulwark': {
        polygon(ctx, 0, 0, shape.radius, 8, shape.angle * 0.4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        polygon(ctx, 0, 0, shape.radius * 0.62, 8, -shape.angle * 0.4);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.stroke();
        // Hit pips across the top: its remaining toughness, always visible.
        const pipW = 7;
        const totalW = shape.maxHp * (pipW + 3) - 3;
        for (let i = 0; i < shape.maxHp; i++) {
          ctx.fillStyle = i < shape.hp ? '#ffffff' : 'rgba(255,255,255,0.22)';
          ctx.fillRect(-totalW / 2 + i * (pipW + 3), -shape.radius - 16, pipW, 5);
        }
        break;
      }
      default:
        polygon(ctx, 0, 0, shape.radius, 5, shape.angle);
        ctx.fill();
    }

    // A bright core marks the middle of every shape: aim here.
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, shape.radius * 0.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(player, time) {
    if (!player.alive) return;
    // Blink while invulnerable, so a fresh hit reads instantly.
    if (player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.scale(1.2, 1.2); // drawn a touch larger than its hitbox: presence first

    // Engine flame, longer the faster the ship flies.
    const speed = Math.hypot(player.vx, player.vy);
    const flame = 10 + speed * 0.05 + Math.sin(time * 40) * 3;
    ctx.fillStyle = '#ffb02e';
    ctx.shadowColor = '#ffb02e';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(-PLAYER.radius + 2, -5);
    ctx.lineTo(-PLAYER.radius - flame, 0);
    ctx.lineTo(-PLAYER.radius + 2, 5);
    ctx.closePath();
    ctx.fill();

    // The prism: a bright hull with a refracted stripe down its spine.
    ctx.shadowColor = '#6ee7ff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.moveTo(PLAYER.radius + 7, 0);
    ctx.lineTo(-PLAYER.radius, -PLAYER.radius * 0.82);
    ctx.lineTo(-PLAYER.radius * 0.45, 0);
    ctx.lineTo(-PLAYER.radius, PLAYER.radius * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22b8f0';
    ctx.beginPath();
    ctx.moveTo(PLAYER.radius + 7, 0);
    ctx.lineTo(-PLAYER.radius * 0.45, 0);
    ctx.lineTo(-PLAYER.radius, PLAYER.radius * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff4fd8';
    ctx.fillRect(-PLAYER.radius * 0.45, -2, PLAYER.radius * 0.9, 4);
    ctx.restore();
  }

  function drawBullets(bullets) {
    ctx.save();
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fff3b0';
    for (const b of bullets) {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function text(str, x, y, size, color, align = 'center', font = DISPLAY) {
    ctx.font = `${font === DISPLAY ? '' : '700 '}${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, x, y);
  }

  function drawHud(world, best, muted) {
    const s = world.state;
    // Wave, top-left.
    text('WAVE', ARENA.left + 4, 40, 17, '#8fb7ff', 'left', FONT);
    text(String(s.wave), ARENA.left + 4, 86, 46, '#ffffff', 'left');
    const left = world.shapes.length + world.queued;
    text(left > 0 ? `${left} SHAPES LEFT` : 'ARENA CLEAR', ARENA.left + 4, 108, 14, '#8fb7ff', 'left', FONT);

    // Score, top-centre, with the chain multiplier burning beneath it.
    text('SCORE', VIEW_W / 2, 36, 17, '#8fb7ff', 'center', FONT);
    text(String(s.score).padStart(6, '0'), VIEW_W / 2, 82, 48, '#ffffff');
    const mult = world.multiplier();
    if (s.chain > 0) {
      text(`x${mult} CHAIN ${s.chain}`, VIEW_W / 2, 108, 19, mult >= 5 ? '#ffe066' : '#ffd166');
      const w = 190;
      const frac = Math.max(0, s.chainTimer / CHAIN.windowSeconds);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(VIEW_W / 2 - w / 2, 116, w, 5);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(VIEW_W / 2 - w / 2, 116, w * frac, 5);
    } else {
      text('GATHER SHARDS TO RAISE THE MULTIPLIER', VIEW_W / 2, 108, 13, 'rgba(180,205,255,0.65)', 'center', FONT);
    }

    // Lives, top-right corner: one little prism per ship in reserve.
    text('LIVES', ARENA.right - 4, 40, 17, '#8fb7ff', 'right', FONT);
    for (let i = 0; i < Math.max(0, s.lives); i++) {
      const x = ARENA.right - 16 - i * 34;
      ctx.save();
      ctx.translate(x, 70);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#eafcff';
      ctx.shadowColor = '#6ee7ff';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Nova charges and the best score, along the bottom edge.
    text('NOVA', ARENA.left + 4, VIEW_H - 52, 14, '#8fb7ff', 'left', FONT);
    for (let i = 0; i < 3; i++) {
      const x = ARENA.left + 18 + i * 30;
      const y = VIEW_H - 30;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = i < s.novaCharges ? '#6ee7ff' : 'rgba(255,255,255,0.14)';
      if (i < s.novaCharges) {
        ctx.shadowColor = '#6ee7ff';
        ctx.shadowBlur = 10;
      }
      ctx.fillRect(-8, -8, 16, 16);
      ctx.restore();
    }
    text('SHIFT / RIGHT-CLICK', ARENA.left + 104, VIEW_H - 24, 12, 'rgba(180,205,255,0.6)', 'left', FONT);
    text(`BEST ${best}`, ARENA.right - 4, VIEW_H - 24, 16, '#8fb7ff', 'right', FONT);
    if (muted) text('MUTED (M)', ARENA.right - 4, VIEW_H - 48, 13, '#ffb02e', 'right', FONT);

    if (s.bannerText) {
      ctx.save();
      ctx.shadowColor = '#3d7bff';
      ctx.shadowBlur = 22;
      text(s.bannerText, VIEW_W / 2, VIEW_H / 2 - 130, 52, '#ffffff');
      ctx.restore();
    }
  }

  function drawTitle(world, best, time) {
    ctx.fillStyle = 'rgba(3,5,12,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.shadowColor = '#22b8f0';
    ctx.shadowBlur = 30;
    text('PRISM DRIFT', VIEW_W / 2, 240, 96, '#ffffff');
    ctx.restore();
    text('BLAST THE SHAPES. GATHER THEIR LIGHT. DO NOT LET THE CHAIN DIE.', VIEW_W / 2, 292, 19, '#ffe066', 'center', FONT);

    const lines = [
      'MOVE  WASD / ARROWS        AIM  MOUSE        FIRE  HOLD CLICK / SPACE',
      'NOVA  SHIFT / RIGHT-CLICK — clears the arena, spends your chain',
      'Shards fade fast: dive for them to raise the multiplier to x8',
      'Three lives. A new wave every time the arena empties. How deep can you drift?',
    ];
    lines.forEach((line, i) => text(line, VIEW_W / 2, 372 + i * 34, 18, '#cfe4ff', 'center', FONT));

    const pulse = 0.72 + Math.sin(time * 3.2) * 0.28;
    ctx.globalAlpha = pulse;
    text('CLICK OR PRESS ENTER TO START', VIEW_W / 2, 560, 30, '#7CFC98');
    ctx.globalAlpha = 1;
    if (best > 0) text(`BEST ${best}`, VIEW_W / 2, 612, 20, '#8fb7ff', 'center', FONT);
    text('P PAUSE   ·   M MUTE   ·   R RESTART', VIEW_W / 2, 742, 15, 'rgba(180,205,255,0.6)', 'center', FONT);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3,5,12,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10, 64, '#ffffff');
    text('PRESS P TO KEEP DRIFTING', VIEW_W / 2, VIEW_H / 2 + 42, 20, '#cfe4ff', 'center', FONT);
  }

  function drawGameOver(world, best, isNewBest, time) {
    const s = world.state;
    ctx.fillStyle = 'rgba(3,5,12,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.shadowColor = '#ff4655';
    ctx.shadowBlur = 26;
    text('GAME OVER', VIEW_W / 2, 252, 84, '#ffffff');
    ctx.restore();
    text('FINAL SCORE', VIEW_W / 2, 330, 20, '#8fb7ff', 'center', FONT);
    text(String(s.score), VIEW_W / 2, 404, 76, '#ffe066');
    text(`WAVE ${s.wave} REACHED`, VIEW_W / 2, 456, 24, '#cfe4ff', 'center', FONT);
    if (isNewBest) text('NEW BEST!', VIEW_W / 2, 500, 26, '#7CFC98');
    else if (best > 0) text(`BEST ${best}`, VIEW_W / 2, 500, 20, '#8fb7ff', 'center', FONT);
    const pulse = 0.72 + Math.sin(time * 3.2) * 0.28;
    ctx.globalAlpha = pulse;
    text('PRESS R OR CLICK TO DRIFT AGAIN', VIEW_W / 2, 584, 28, '#7CFC98');
    ctx.globalAlpha = 1;
  }

  return {
    /** Paint one frame: world, screen and the stored best score. */
    draw(world, screen, best, isNewBest, muted) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#05070f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      const shake = fx.shakeOffset();
      ctx.translate(shake.x, shake.y);

      const time = world.state.time;
      drawBackdrop(world.player);
      for (const shard of world.shards) drawShard(shard, time);
      for (const shape of world.shapes) drawShape(shape, time);
      drawBullets(world.bullets);
      drawShip(world.player, time);
      fx.draw(ctx);

      ctx.translate(-shake.x, -shake.y);
      if (screen !== SCREEN_TITLE) drawHud(world, best, muted);
      if (screen === SCREEN_TITLE) drawTitle(world, best, time);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawGameOver(world, best, isNewBest, time);
    },
  };
}
