/**
 * Retro CRT Post-Processing Renderer backed by SHADER_PRESETS.
 */

import { applyShaderPreset, listShaderPresets } from './shader-presets.js';

export class CRTRenderer {
  constructor() {
    this.mode = 'scanlines';
    this.time = 0;
  }

  setMode(mode) {
    const valid = listShaderPresets().some(p => p.id === mode);
    this.mode = valid ? mode : 'scanlines';
  }

  getMode() {
    return this.mode;
  }

  applyPostFX(ctx, width, height) {
    if (this.mode === 'off') return;
    this.time += 0.05;
    applyShaderPreset(ctx, width, height, this.mode, this.time);
  }
}

export const crt = new CRTRenderer();
