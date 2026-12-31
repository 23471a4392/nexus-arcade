/**
 * CRT and post-FX preset catalog used by Settings and CRTRenderer.
 */

export const SHADER_PRESETS = {
  off: {
    id: 'off',
    label: 'Clean Digital (Off)',
    scanlineAlpha: 0,
    scanlineStep: 4,
    vignetteStrength: 0,
    tintColor: null,
    flickerAmp: 0
  },
  scanlines: {
    id: 'scanlines',
    label: 'Crisp Scanlines',
    scanlineAlpha: 0.22,
    scanlineStep: 4,
    vignetteStrength: 0.15,
    tintColor: null,
    flickerAmp: 0.015
  },
  arcade_curved: {
    id: 'arcade_curved',
    label: 'Arcade Cabinet Curved',
    scanlineAlpha: 0.26,
    scanlineStep: 4,
    vignetteStrength: 0.62,
    tintColor: 'rgba(0, 12, 24, 0.06)',
    flickerAmp: 0.02
  },
  matrix_phosphor: {
    id: 'matrix_phosphor',
    label: 'Matrix Green Phosphor',
    scanlineAlpha: 0.3,
    scanlineStep: 3,
    vignetteStrength: 0.42,
    tintColor: 'rgba(0, 255, 65, 0.05)',
    flickerAmp: 0.025
  },
  amber_glitch: {
    id: 'amber_glitch',
    label: '80s Amber Monitor',
    scanlineAlpha: 0.25,
    scanlineStep: 3,
    vignetteStrength: 0.5,
    tintColor: 'rgba(255, 176, 0, 0.055)',
    flickerAmp: 0.03
  }
};

export function getShaderPreset(mode) {
  return SHADER_PRESETS[mode] || SHADER_PRESETS.scanlines;
}

export function listShaderPresets() {
  return Object.values(SHADER_PRESETS);
}

export function applyShaderPreset(ctx, width, height, mode, time = 0) {
  const preset = getShaderPreset(mode);
  if (preset.id === 'off') return;

  ctx.save();
  if (preset.tintColor) {
    ctx.fillStyle = preset.tintColor;
    ctx.fillRect(0, 0, width, height);
  }
  if (preset.scanlineAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${preset.scanlineAlpha})`;
    for (let y = 0; y < height; y += preset.scanlineStep) {
      ctx.fillRect(0, y, width, 1.5);
    }
  }
  if (preset.vignetteStrength > 0) {
    const grad = ctx.createRadialGradient(
      width / 2, height / 2, width * 0.34,
      width / 2, height / 2, width * 0.66
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${preset.vignetteStrength})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  if (preset.flickerAmp > 0) {
    const barY = (Math.sin(time * 0.6) * 0.5 + 0.5) * height;
    ctx.fillStyle = `rgba(255,255,255,${preset.flickerAmp})`;
    ctx.fillRect(0, barY, width, 20);
  }
  ctx.restore();
}
