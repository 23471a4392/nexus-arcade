/**
 * Game-specific synthesized SFX bank for Cyber Brick Breaker, Galaxy Defender,
 * and Neon Cyber Snake. Every sound falls back safely in headless environments.
 */

import { spawnTone, spawnVibratoTone, createDecayingNoiseBuffer } from './oscillators.js';
import { createFilterNode, sweepFilter } from './filters.js';

export const SFX_IDS = [
  'bb_paddle', 'bb_brick', 'bb_solid', 'bb_tnt', 'bb_laser', 'bb_shield', 'bb_stage_clear',
  'gd_pulse', 'gd_plasma', 'gd_hit', 'gd_ufo', 'gd_emp', 'gd_bunker', 'gd_wave_clear',
  'cs_orb', 'cs_golden', 'cs_boost', 'cs_portal', 'cs_rewind', 'cs_turn', 'cs_crash'
];

export class SoundBank {
  constructor(soundEngine) {
    this.engine = soundEngine;
  }

  _ready() {
    if (!this.engine) return null;
    this.engine.ensureContext?.();
    if (!this.engine.ctx || this.engine.muted || !this.engine.sfxGain) return null;
    return { ctx: this.engine.ctx, dest: this.engine.sfxGain };
  }

  play(sfxId, params = {}) {
    const fn = this[sfxId];
    if (typeof fn === 'function') {
      fn.call(this, params);
      return true;
    }
    return false;
  }

  // --- Cyber Brick Breaker ---

  bb_paddle({ offset = 0 } = {}) {
    const env = this._ready();
    if (!env) return;
    const base = 240 + Math.abs(offset) * 140;
    spawnTone(env.ctx, env.dest, { type: 'triangle', freq: base, freqEnd: base * 1.4, duration: 0.08, gain: 0.28 });
  }

  bb_brick({ combo = 1, hpLeft = 0 } = {}) {
    const env = this._ready();
    if (!env) return;
    const semitones = Math.min(18, combo);
    const freq = (hpLeft > 0 ? 320 : 480) * Math.pow(2, semitones / 12);
    spawnTone(env.ctx, env.dest, { type: 'square', freq, freqEnd: freq * 1.15, duration: 0.075, gain: 0.2 });
  }

  bb_solid() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'triangle', freq: 180, freqEnd: 110, duration: 0.07, gain: 0.24 });
  }

  bb_tnt() {
    const env = this._ready();
    if (!env) return;
    const noiseBuf = createDecayingNoiseBuffer(env.ctx, 0.42, 2.8);
    if (!noiseBuf) return;
    const src = env.ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = createFilterNode(env.ctx, { type: 'lowpass', frequency: 900, q: 1.4 });
    const gain = env.ctx.createGain();
    const now = env.ctx.currentTime;
    sweepFilter(filter, now, 900, 65, 0.42);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(env.dest);
    src.start(now);
  }

  bb_laser() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'sawtooth', freq: 1280, freqEnd: 520, duration: 0.055, gain: 0.16 });
  }

  bb_shield() {
    const env = this._ready();
    if (!env) return;
    spawnVibratoTone(env.ctx, env.dest, {
      type: 'sine',
      freq: 520,
      freqEnd: 780,
      duration: 0.22,
      gain: 0.24,
      vibratoRate: 18,
      vibratoDepth: 35
    });
  }

  bb_stage_clear() {
    const env = this._ready();
    if (!env) return;
    const now = env.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      spawnTone(env.ctx, env.dest, { type: 'triangle', freq: f, startTime: now + idx * 0.09, duration: 0.22, gain: 0.25 });
    });
  }

  // --- Galaxy Defender ---

  gd_pulse() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'sawtooth', freq: 980, freqEnd: 340, duration: 0.075, gain: 0.18 });
  }

  gd_plasma() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'square', freq: 720, freqEnd: 140, duration: 0.14, gain: 0.22 });
    spawnTone(env.ctx, env.dest, { type: 'sine', freq: 1440, freqEnd: 380, duration: 0.12, gain: 0.14 });
  }

  gd_hit({ armor = false } = {}) {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, {
      type: armor ? 'triangle' : 'sawtooth',
      freq: armor ? 260 : 190,
      freqEnd: armor ? 160 : 65,
      duration: 0.1,
      gain: 0.26
    });
  }

  gd_ufo() {
    const env = this._ready();
    if (!env) return;
    spawnVibratoTone(env.ctx, env.dest, {
      type: 'sine',
      freq: 520,
      freqEnd: 520,
      duration: 0.32,
      gain: 0.14,
      vibratoRate: 11,
      vibratoDepth: 90
    });
  }

  gd_emp() {
    const env = this._ready();
    if (!env) return;
    const now = env.ctx.currentTime;
    spawnTone(env.ctx, env.dest, { type: 'sawtooth', freq: 1200, freqEnd: 45, duration: 0.55, gain: 0.35 });
    spawnTone(env.ctx, env.dest, { type: 'sine', freq: 180, freqEnd: 32, startTime: now + 0.05, duration: 0.5, gain: 0.4 });
  }

  gd_bunker() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'square', freq: 160, freqEnd: 85, duration: 0.05, gain: 0.16 });
  }

  gd_wave_clear() {
    const env = this._ready();
    if (!env) return;
    const now = env.ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      spawnTone(env.ctx, env.dest, { type: 'square', freq: f, startTime: now + idx * 0.08, duration: 0.18, gain: 0.18 });
    });
  }

  // --- Neon Cyber Snake ---

  cs_orb({ combo = 1 } = {}) {
    const env = this._ready();
    if (!env) return;
    const base = 587.33 * Math.pow(2, Math.min(12, combo - 1) / 12);
    const now = env.ctx.currentTime;
    spawnTone(env.ctx, env.dest, { type: 'sine', freq: base, startTime: now, duration: 0.08, gain: 0.24 });
    spawnTone(env.ctx, env.dest, { type: 'sine', freq: base * 1.25, startTime: now + 0.05, duration: 0.12, gain: 0.2 });
  }

  cs_golden() {
    const env = this._ready();
    if (!env) return;
    const now = env.ctx.currentTime;
    [659.25, 830.61, 987.77, 1318.51].forEach((f, idx) => {
      spawnTone(env.ctx, env.dest, { type: 'triangle', freq: f, startTime: now + idx * 0.06, duration: 0.18, gain: 0.25 });
    });
  }

  cs_boost() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'sawtooth', freq: 140, freqEnd: 280, duration: 0.09, gain: 0.1 });
  }

  cs_portal() {
    const env = this._ready();
    if (!env) return;
    spawnVibratoTone(env.ctx, env.dest, {
      type: 'triangle',
      freq: 360,
      freqEnd: 920,
      duration: 0.25,
      gain: 0.22,
      vibratoRate: 22,
      vibratoDepth: 65
    });
  }

  cs_rewind() {
    const env = this._ready();
    if (!env) return;
    const now = env.ctx.currentTime;
    spawnTone(env.ctx, env.dest, { type: 'sawtooth', freq: 180, freqEnd: 880, duration: 0.28, gain: 0.22 });
    spawnTone(env.ctx, env.dest, { type: 'square', freq: 360, freqEnd: 120, startTime: now + 0.1, duration: 0.18, gain: 0.16 });
  }

  cs_turn() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'sine', freq: 720, freqEnd: 720, duration: 0.02, gain: 0.06 });
  }

  cs_crash() {
    const env = this._ready();
    if (!env) return;
    spawnTone(env.ctx, env.dest, { type: 'sawtooth', freq: 220, freqEnd: 40, duration: 0.35, gain: 0.32 });
  }
}
