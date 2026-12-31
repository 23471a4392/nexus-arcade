/**
 * Lightweight 2D additive glow lights and transient impact flashes.
 */

export class Lighting2D {
  constructor(maxLights = 48) {
    this.lights = [];
    this.maxLights = maxLights;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
  }

  addLight(x, y, radius, color = '#00ffff', intensity = 0.6, decay = 0) {
    if (this.lights.length >= this.maxLights) {
      this.lights.shift();
    }
    this.lights.push({ x, y, radius, color, intensity, decay, life: decay > 0 ? 1 : Infinity });
  }

  pulseFlash(color = '#ffffff', alpha = 0.32) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, Math.min(0.8, alpha));
  }

  update(dt) {
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      if (l.decay > 0) {
        l.life -= l.decay * dt;
        l.intensity = Math.max(0, l.intensity - l.decay * dt);
        if (l.life <= 0 || l.intensity <= 0.01) {
          this.lights.splice(i, 1);
        }
      }
    }
  }

  render(ctx, width, height) {
    if (this.lights.length === 0 && this.flashAlpha <= 0.005) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of this.lights) {
      const grad = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.radius);
      grad.addColorStop(0, l.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.max(0, Math.min(1, l.intensity));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  clear() {
    this.lights = [];
    this.flashAlpha = 0;
  }
}
