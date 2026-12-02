// Sistema de partículas con mezcla aditiva y sprites precalculados (rápido).

import { CONFIG } from '../config.js';

export class Particles {
  constructor() {
    this.list = [];
    this.sprites = new Map();
  }

  #sprite(color) {
    let s = this.sprites.get(color);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 32;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
    this.sprites.set(color, s);
    return s;
  }

  burst(x, y, width, color, count) {
    const max = CONFIG.effects.maxParticles;
    for (let i = 0; i < count && this.list.length < max; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const sp = 120 + Math.random() * 320;
      this.list.push({
        x: x + (Math.random() - 0.5) * width,
        y,
        vx: Math.cos(a) * sp * 0.6,
        vy: Math.sin(a) * sp,
        life: 1,
        decay: 0.9 + Math.random() * 1.4,
        size: 4 + Math.random() * 10,
        sprite: this.#sprite(color),
      });
    }
  }

  update(dt, floorY) {
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt; // gravedad
      p.vx *= Math.pow(0.985, dt * 60);
      p.life -= p.decay * dt;
      if (p.y > floorY) {
        p.y = floorY;
        p.vy *= -0.3;
      }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      ctx.globalAlpha = p.life;
      const s = p.size * (0.4 + p.life * 0.6);
      ctx.drawImage(p.sprite, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.restore();
  }
}
