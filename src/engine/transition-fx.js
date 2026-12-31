/**
 * Screen transitions (fade, scanline wipe, iris reveal) between stages and waves.
 */

export class TransitionFX {
  constructor() {
    this.active = false;
    this.mode = 'fade'; // 'fade' | 'wipe' | 'iris'
    this.direction = 'in'; // 'in' | 'out'
    this.duration = 0.45;
    this.elapsed = 0;
    this.color = '#060813';
    this.onComplete = null;
  }

  start(mode = 'fade', direction = 'in', duration = 0.45, color = '#060813', onComplete = null) {
    this.active = true;
    this.mode = mode;
    this.direction = direction;
    this.duration = Math.max(0.05, duration);
    this.elapsed = 0;
    this.color = color;
    this.onComplete = onComplete;
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += Math.max(0, dt);
    if (this.elapsed >= this.duration) {
      this.active = false;
      const done = this.onComplete;
      this.onComplete = null;
      done?.();
    }
  }

  get progress() {
    if (!this.active) return 1;
    const t = Math.min(1, this.elapsed / this.duration);
    return this.direction === 'in' ? 1 - t : t;
  }

  draw(ctx, width, height) {
    if (!this.active) return;
    const p = this.progress;
    ctx.save();
    ctx.fillStyle = this.color;

    if (this.mode === 'fade') {
      ctx.globalAlpha = Math.max(0, Math.min(1, p));
      ctx.fillRect(0, 0, width, height);
    } else if (this.mode === 'wipe') {
      const bands = 12;
      const bandH = Math.ceil(height / bands);
      for (let i = 0; i < bands; i++) {
        const w = width * Math.max(0, Math.min(1, p * 1.15 - (i / bands) * 0.15));
        ctx.fillRect(0, i * bandH, w, bandH + 1);
      }
    } else if (this.mode === 'iris') {
      const maxR = Math.hypot(width / 2, height / 2);
      const r = maxR * Math.max(0, 1 - p);
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.arc(width / 2, height / 2, r, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
    }

    ctx.restore();
  }
}
