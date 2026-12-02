// Prism Drift juice: sparks, shockwave rings, floating score words and the
// screen shake that makes a hit land. Pure decoration; nothing here scores.

export function createParticles() {
  const sparks = [];
  const rings = [];
  const words = [];
  let shake = 0;

  function burst(x, y, color, count, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      sparks.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.35 + Math.random() * 0.45,
        age: 0,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function ring(x, y, color, maxRadius = 160) {
    rings.push({ x, y, color, radius: 6, maxRadius, age: 0, life: 0.45 });
  }

  function word(x, y, text, color = '#ffffff', size = 20) {
    words.push({ x, y, text, color, size, age: 0, life: 0.9 });
  }

  function addShake(amount) {
    shake = Math.min(14, shake + amount);
  }

  function update(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age >= s.life) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 3.2 * dt;
      s.vy *= 1 - 3.2 * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        rings.splice(i, 1);
        continue;
      }
      r.radius = 6 + (r.maxRadius - 6) * (r.age / r.life);
    }
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      w.age += dt;
      if (w.age >= w.life) words.splice(i, 1);
      else w.y -= 46 * dt;
    }
    shake = Math.max(0, shake - 30 * dt);
  }

  function draw(ctx) {
    for (const r of rings) {
      const fade = 1 - r.age / r.life;
      ctx.globalAlpha = fade * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const s of sparks) {
      const fade = 1 - s.age / s.life;
      ctx.globalAlpha = fade;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const w of words) {
      const fade = 1 - w.age / w.life;
      ctx.globalAlpha = fade;
      ctx.font = `700 ${w.size}px Arial, sans-serif`;
      ctx.fillStyle = w.color;
      ctx.fillText(w.text, w.x, w.y);
    }
    ctx.globalAlpha = 1;
  }

  return {
    burst,
    ring,
    word,
    addShake,
    update,
    draw,
    /** The current shake offset, applied by the renderer around the arena. */
    shakeOffset() {
      if (shake <= 0) return { x: 0, y: 0 };
      return {
        x: (Math.random() * 2 - 1) * shake,
        y: (Math.random() * 2 - 1) * shake,
      };
    },
    clear() {
      sparks.length = 0;
      rings.length = 0;
      words.length = 0;
      shake = 0;
    },
  };
}
