/**
 * ADSR gain/parameter envelope generator and preset curves for synthesized SFX.
 */

export const ENVELOPE_PRESETS = {
  blip: { attack: 0.004, decay: 0.04, sustain: 0.0, release: 0.03, peak: 0.28 },
  pluck: { attack: 0.005, decay: 0.12, sustain: 0.18, release: 0.08, peak: 0.34 },
  laser: { attack: 0.003, decay: 0.09, sustain: 0.05, release: 0.04, peak: 0.38 },
  impact: { attack: 0.002, decay: 0.16, sustain: 0.0, release: 0.12, peak: 0.55 },
  pad: { attack: 0.18, decay: 0.25, sustain: 0.55, release: 0.4, peak: 0.22 },
  powerup: { attack: 0.01, decay: 0.08, sustain: 0.4, release: 0.15, peak: 0.32 },
  alarm: { attack: 0.02, decay: 0.15, sustain: 0.65, release: 0.1, peak: 0.28 },
  bass: { attack: 0.006, decay: 0.1, sustain: 0.32, release: 0.06, peak: 0.3 },
  kick: { attack: 0.001, decay: 0.09, sustain: 0.0, release: 0.04, peak: 0.5 },
  snare: { attack: 0.001, decay: 0.07, sustain: 0.0, release: 0.04, peak: 0.3 }
};

export function getEnvelopePreset(name) {
  return { ...(ENVELOPE_PRESETS[name] || ENVELOPE_PRESETS.blip) };
}

export function evaluateADSR(env, timeSec, holdSec = 0.1) {
  const a = Math.max(0.001, env.attack ?? 0.01);
  const d = Math.max(0.001, env.decay ?? 0.05);
  const s = Math.max(0, Math.min(1, env.sustain ?? 0.5));
  const r = Math.max(0.001, env.release ?? 0.05);
  const peak = Math.max(0, env.peak ?? 1);
  const t = Math.max(0, timeSec);

  if (t < a) return (t / a) * peak;
  if (t < a + d) {
    const dt = (t - a) / d;
    return peak * (1 - dt * (1 - s));
  }
  if (t < a + d + holdSec) return peak * s;
  if (t < a + d + holdSec + r) {
    const rt = (t - (a + d + holdSec)) / r;
    return peak * s * Math.max(0, 1 - rt);
  }
  return 0;
}

export function totalEnvelopeDuration(env, holdSec = 0.1) {
  return (
    Math.max(0.001, env.attack ?? 0.01) +
    Math.max(0.001, env.decay ?? 0.05) +
    Math.max(0, holdSec) +
    Math.max(0.001, env.release ?? 0.05)
  );
}

export function applyADSRToParam(param, startTime, env, holdSec = 0.08, velocity = 1.0) {
  if (!param || typeof param.setValueAtTime !== 'function') return 0;
  const scale = Math.max(0, Math.min(1.5, velocity));
  const a = Math.max(0.001, env.attack ?? 0.005);
  const d = Math.max(0.001, env.decay ?? 0.08);
  const r = Math.max(0.002, env.release ?? 0.06);
  const peak = Math.max(0.0002, (env.peak ?? 0.3) * scale);
  const sustain = Math.max(0.0002, peak * Math.max(0.0001, env.sustain ?? 0.01));

  param.cancelScheduledValues?.(startTime);
  param.setValueAtTime(0.0001, startTime);
  param.linearRampToValueAtTime(peak, startTime + a);
  param.exponentialRampToValueAtTime(sustain, startTime + a + d);
  const releaseStart = startTime + a + d + Math.max(0, holdSec);
  param.setValueAtTime(sustain, releaseStart);
  param.exponentialRampToValueAtTime(0.0001, releaseStart + r);
  return releaseStart + r - startTime;
}

export function applyPitchDrop(param, startTime, startFreq, endFreq, durationSec) {
  if (!param) return;
  const safeStart = Math.max(20, startFreq);
  const safeEnd = Math.max(20, endFreq);
  const safeDur = Math.max(0.01, durationSec);
  param.setValueAtTime(safeStart, startTime);
  param.exponentialRampToValueAtTime(safeEnd, startTime + safeDur);
}

export function applyArpeggio(param, startTime, freqs, stepSec = 0.05) {
  if (!param || !Array.isArray(freqs)) return 0;
  freqs.forEach((f, idx) => {
    if (f > 0) param.setValueAtTime(f, startTime + idx * stepSec);
  });
  return freqs.length * stepSec;
}

export function scaleVelocity(baseGain, velocity, curve = 1.6) {
  const v = Math.max(0, Math.min(1, velocity));
  return baseGain * Math.pow(v, curve);
}

export function sampleEnvelopeCurve(env, sampleCount = 32, holdSec = 0.08) {
  const total = totalEnvelopeDuration(env, holdSec);
  const out = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = (i / Math.max(1, sampleCount - 1)) * total;
    out.push(Math.round(evaluateADSR(env, t, holdSec) * 1000) / 1000);
  }
  return out;
}
