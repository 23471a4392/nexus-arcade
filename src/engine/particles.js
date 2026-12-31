/**
 * Nexus Arcade - High Performance 2D Canvas Particle Engine
 * Includes Particle Pooling, Custom Emitters, Shockwaves, and Floating FX
 */

import { Vec2 } from './math.js';

class Particle {
  constructor() {
    this.pos = new Vec2();
    this.vel = new Vec2();
    this.acc = new Vec2();
    this.color = '#00ffff';
    this.size = 3;
    this.initialSize = 3;
    this.alpha = 1.0;
    this.life = 1.0;
    this.maxLife = 1.0;
    this.decay = 0.02;
    this.drag = 0.98;
    this.shape = 'circle'; // 'circle', 'square', 'spark', 'ring', 'text'
    this.text = '';
    this.active = false;
    this.glow = true;
  }

  reset(x, y, vx, vy, color, size, life, decay, shape = 'circle', options = {}) {
    this.pos.set(x, y);
    this.vel.set(vx, vy);
    this.acc.set(options.ax || 0, options.ay || 0);
    this.color = color || '#00ffff';
    this.size = size || 3;
    this.initialSize = this.size;
    this.life = life || 1.0;
    this.maxLife = this.life;
    this.decay = decay || 0.02;
    this.drag = options.drag !== undefined ? options.drag : 0.98;
    this.shape = shape;
    this.text = options.text || '';
    this.glow = options.glow !== undefined ? options.glow : true;
    this.alpha = 1.0;
    this.active = true;
  }

  update(dt = 1) {
    if (!this.active) return;
    this.vel.add(Vec2.scale(this.acc, dt));
    this.vel.scale(Math.pow(this.drag, dt));
    this.pos.add(Vec2.scale(this.vel, dt));

    this.life -= this.decay * dt;
    this.alpha = Math.max(0, this.life / this.maxLife);

    if (this.shape === 'ring') {
      this.size += 2.5 * dt;
    } else if (this.shape !== 'text') {
      this.size = this.initialSize * (this.life / this.maxLife);
    }

    if (this.life <= 0) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active || this.alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = this.alpha;

    if (this.glow) {
      ctx.shadowBlur = 8;
      ctx.shadowColor = this.color;
    }

    ctx.fillStyle = this.color;
    ctx.strokeStyle = this.color;

    if (this.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, Math.max(0.5, this.size), 0, Math.PI * 2);
      ctx.fill();
    } else if (this.shape === 'square') {
      ctx.fillRect(this.pos.x - this.size / 2, this.pos.y - this.size / 2, this.size, this.size);
    } else if (this.shape === 'spark') {
      const angle = this.vel.heading();
      const speed = this.vel.mag() * 1.5;
      ctx.beginPath();
      ctx.moveTo(this.pos.x, this.pos.y);
      ctx.lineTo(
        this.pos.x - Math.cos(angle) * (this.size + speed),
        this.pos.y - Math.sin(angle) * (this.size + speed)
      );
      ctx.lineWidth = Math.max(1, this.size * 0.6);
      ctx.stroke();
    } else if (this.shape === 'ring') {
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, this.size, 0, Math.PI * 2);
      ctx.lineWidth = 2 * this.alpha;
      ctx.stroke();
    } else if (this.shape === 'text') {
      ctx.font = `bold ${Math.round(this.size)}px "Courier New", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.text, this.pos.x, this.pos.y);
    }

    ctx.restore();
  }
}

export class ParticleSystem {
  constructor(maxParticles = 1200) {
    this.maxParticles = maxParticles;
    this.pool = [];
    for (let i = 0; i < maxParticles; i++) {
      this.pool.push(new Particle());
    }
  }

  _getParticle() {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) {
        return this.pool[i];
      }
    }
    // Recycle oldest particle if all active
    return this.pool[0];
  }

  emit(x, y, count, config = {}) {
    const {
      color = '#00ffff',
      colors = null,
      minSpeed = 1,
      maxSpeed = 5,
      minSize = 2,
      maxSize = 6,
      minLife = 0.5,
      maxLife = 1.0,
      decay = 0.02,
      shape = 'circle',
      drag = 0.96,
      gravity = 0,
      spreadAngle = Math.PI * 2,
      baseAngle = 0,
      glow = true
    } = config;

    for (let i = 0; i < count; i++) {
      const p = this._getParticle();
      const angle = baseAngle + (Math.random() - 0.5) * spreadAngle;
      const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const size = minSize + Math.random() * (maxSize - minSize);
      const life = minLife + Math.random() * (maxLife - minLife);
      const chosenColor = colors ? colors[Math.floor(Math.random() * colors.length)] : color;

      p.reset(x, y, vx, vy, chosenColor, size, life, decay, shape, {
        ay: gravity,
        drag: drag,
        glow: glow
      });
    }
  }

  // Presets
  createExplosion(x, y, radius = 25, color = '#ff0055') {
    // Sparks
    this.emit(x, y, 30, {
      colors: [color, '#ffaa00', '#ffffff', '#ff0077'],
      minSpeed: 3,
      maxSpeed: 8,
      minSize: 2,
      maxSize: 6,
      decay: 0.025,
      shape: 'spark',
      drag: 0.94
    });

    // Shockwave ring
    const ring = this._getParticle();
    ring.reset(x, y, 0, 0, color, 4, 0.4, 0.03, 'ring', { glow: true });
  }

  createLaserSparks(x, y, normalX, normalY, color = '#00ffff') {
    const baseAngle = Math.atan2(normalY, normalX);
    this.emit(x, y, 8, {
      color: color,
      baseAngle: baseAngle,
      spreadAngle: Math.PI * 0.8,
      minSpeed: 2,
      maxSpeed: 6,
      minSize: 1.5,
      maxSize: 3.5,
      decay: 0.05,
      shape: 'spark'
    });
  }

  createFloatingText(x, y, text, color = '#ffff00', size = 16) {
    const p = this._getParticle();
    p.reset(x, y, 0, -1.2, color, size, 1.0, 0.02, 'text', {
      text: text,
      drag: 0.99,
      glow: true
    });
  }

  createConfetti(x, y, count = 40) {
    const rainbow = ['#ff0055', '#00ffff', '#ffff00', '#39ff14', '#bf00ff', '#ff8800'];
    this.emit(x, y, count, {
      colors: rainbow,
      minSpeed: 3,
      maxSpeed: 9,
      minSize: 4,
      maxSize: 8,
      decay: 0.012,
      shape: 'square',
      gravity: 0.15,
      drag: 0.97
    });
  }

  update(dt = 1) {
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) {
        this.pool[i].update(dt);
      }
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) {
        this.pool[i].draw(ctx);
      }
    }
  }

  clear() {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }
}

export const particles = new ParticleSystem();
