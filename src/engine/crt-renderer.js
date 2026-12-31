/**
 * Nexus Arcade - Retro CRT Post-Processing & Screen FX Engine
 */

export class CRTRenderer {
  constructor() {
    this.mode = 'scanlines'; // 'off', 'scanlines', 'arcade_curved', 'matrix_phosphor', 'amber_glitch'
    this.scanlineAlpha = 0.18;
    this.flicker = 0.02;
    this.time = 0;
  }

  setMode(mode) {
    this.mode = mode;
  }

  applyPostFX(ctx, width, height) {
    if (this.mode === 'off') return;

    this.time += 0.05;
    ctx.save();

    // 1. Scanlines overlay
    if (this.mode === 'scanlines' || this.mode === 'arcade_curved') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      const step = 4;
      for (let y = 0; y < height; y += step) {
        ctx.fillRect(0, y, width, 1.5);
      }
    }

    // 2. Matrix phosphor tint
    if (this.mode === 'matrix_phosphor') {
      ctx.fillStyle = 'rgba(0, 255, 65, 0.04)';
      ctx.fillRect(0, 0, width, height);

      // Fine scanlines
      ctx.fillStyle = 'rgba(0, 40, 10, 0.3)';
      for (let y = 0; y < height; y += 3) {
        ctx.fillRect(0, y, width, 1);
      }
    }

    // 3. Vignette & Screen Curvature Darkness
    if (this.mode === 'arcade_curved') {
      const gradient = ctx.createRadialGradient(
        width / 2, height / 2, width * 0.35,
        width / 2, height / 2, width * 0.65
      );
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0.65)');

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }

    // 4. Subtle subtle CRT flicker / rolling bar
    const barY = (Math.sin(this.time * 0.5) * 0.5 + 0.5) * height;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(0, barY, width, 24);

    ctx.restore();
  }
}

export const crt = new CRTRenderer();
