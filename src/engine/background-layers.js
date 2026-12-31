/**
 * Layered animated canvas backgrounds shared across the 3 arcade games:
 * parallax starfields, perspective cyber grids, drifting nebulae, and motes.
 */

import { SeededRNG } from './rng.js';

export class BackgroundLayers {
  constructor(width = 800, height = 600, options = {}) {
    this.width = width;
    this.height = height;
    this.rng = new SeededRNG(options.seed ?? 90210);
    this.time = 0;
    this.stars = [];
    this.motes = [];
    this.nebulae = [];
    this.gridScroll = 0;
    this._initLayers();
  }

  _initLayers() {
    this.stars = Array.from({ length: 90 }, (_, idx) => {
      const layer = idx % 3;
      return {
        x: this.rng.range(0, this.width),
        y: this.rng.range(0, this.height),
        size: layer === 2 ? 2.1 : layer === 1 ? 1.4 : 0.9,
        speed: layer === 2 ? 55 : layer === 1 ? 28 : 12,
        alpha: layer === 2 ? 0.9 : layer === 1 ? 0.55 : 0.3,
        twinklePhase: this.rng.range(0, Math.PI * 2)
      };
    });

    this.motes = Array.from({ length: 24 }, () => ({
      x: this.rng.range(0, this.width),
      y: this.rng.range(0, this.height),
      vx: this.rng.range(-10, 10),
      vy: this.rng.range(-18, -6),
      radius: this.rng.range(1.5, 4),
      alpha: this.rng.range(0.08, 0.25)
    }));

    this.nebulae = [
      { x: this.width * 0.22, y: this.height * 0.26, r: 220, color: 'rgba(0, 255, 255, 0.06)' },
      { x: this.width * 0.78, y: this.height * 0.34, r: 250, color: 'rgba(255, 0, 127, 0.055)' },
      { x: this.width * 0.5, y: this.height * 0.78, r: 260, color: 'rgba(57, 255, 20, 0.04)' }
    ];
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this._initLayers();
  }

  update(dt, speedMultiplier = 1.0) {
    this.time += dt;
    this.gridScroll = (this.gridScroll + dt * 42 * speedMultiplier) % 40;

    for (const s of this.stars) {
      s.y += s.speed * dt * speedMultiplier;
      if (s.y > this.height) {
        s.y = -2;
        s.x = this.rng.range(0, this.width);
      }
    }

    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt * speedMultiplier;
      if (m.y < -10) {
        m.y = this.height + 10;
        m.x = this.rng.range(0, this.width);
      }
      if (m.x < -10) m.x = this.width + 10;
      if (m.x > this.width + 10) m.x = -10;
    }
  }

  drawStarfield(ctx, bgColor = '#050611', tint = '210, 235, 255') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, this.width, this.height);
    for (const n of this.nebulae) {
      const grad = ctx.createRadialGradient(n.x, n.y, 12, n.x, n.y, n.r);
      grad.addColorStop(0, n.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    for (const s of this.stars) {
      const pulse = 0.78 + 0.22 * Math.sin(this.time * 2.5 + s.twinklePhase);
      ctx.fillStyle = `rgba(${tint}, ${(s.alpha * pulse).toFixed(3)})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
  }

  drawCyberGrid(ctx, lineColor = 'rgba(0, 255, 255, 0.065)', cellSize = 40) {
    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.width; x += cellSize) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, this.height);
      ctx.stroke();
    }
    const offset = this.gridScroll % cellSize;
    for (let y = offset; y <= this.height; y += cellSize) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(this.width, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawMotes(ctx, color = '#00ffff') {
    ctx.save();
    for (const m of this.motes) {
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
