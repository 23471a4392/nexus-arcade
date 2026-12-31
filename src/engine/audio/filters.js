/**
 * Web Audio biquad filters, waveshaper distortion curves, and filter sweeps.
 */

export function createFilterNode(ctx, options = {}) {
  if (!ctx || typeof ctx.createBiquadFilter !== 'function') return null;
  const filter = ctx.createBiquadFilter();
  filter.type = options.type || 'lowpass';
  filter.frequency.setValueAtTime(Math.max(40, options.frequency ?? 1200), ctx.currentTime);
  filter.Q.setValueAtTime(Math.max(0.1, options.q ?? 1.0), ctx.currentTime);
  if (options.gain !== undefined && filter.gain) {
    filter.gain.setValueAtTime(options.gain, ctx.currentTime);
  }
  return filter;
}

export function sweepFilter(filter, startTime, fromFreq, toFreq, durationSec) {
  if (!filter) return;
  const a = Math.max(30, fromFreq);
  const b = Math.max(30, toFreq);
  filter.frequency.setValueAtTime(a, startTime);
  filter.frequency.exponentialRampToValueAtTime(b, startTime + Math.max(0.01, durationSec));
}

export function createDistortionCurve(amount = 18, samples = 256) {
  const curve = new Float32Array(samples);
  const k = Math.max(0, amount);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export function createBitcrushCurve(bits = 4, samples = 256) {
  const levels = Math.pow(2, Math.max(1, Math.min(16, bits)));
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.round(x * levels) / levels;
  }
  return curve;
}

export function createThreeBandEQ(ctx, settings = {}) {
  if (!ctx) return null;
  const low = createFilterNode(ctx, { type: 'lowshelf', frequency: 220, gain: settings.lowDb ?? 0 });
  const mid = createFilterNode(ctx, { type: 'peaking', frequency: 1100, q: 1.1, gain: settings.midDb ?? 0 });
  const high = createFilterNode(ctx, { type: 'highshelf', frequency: 4200, gain: settings.highDb ?? 0 });
  low.connect(mid);
  mid.connect(high);
  return {
    input: low,
    output: high,
    low,
    mid,
    high,
    setBands(lowDb = 0, midDb = 0, highDb = 0) {
      const now = ctx.currentTime;
      low.gain.setTargetAtTime(lowDb, now, 0.04);
      mid.gain.setTargetAtTime(midDb, now, 0.04);
      high.gain.setTargetAtTime(highDb, now, 0.04);
    }
  };
}

export const FILTER_PRESETS = {
  arcadeWarm: { lowDb: 2, midDb: -1, highDb: -2 },
  retroTinny: { lowDb: -6, midDb: 4, highDb: 1 },
  cyberPunch: { lowDb: 4, midDb: 0, highDb: 3 },
  flat: { lowDb: 0, midDb: 0, highDb: 0 }
};

export function createWaveshaper(ctx, amount = 16) {
  if (!ctx || typeof ctx.createWaveShaper !== 'function') return null;
  const shaper = ctx.createWaveShaper();
  shaper.curve = createDistortionCurve(amount);
  shaper.oversample = '2x';
  return shaper;
}
