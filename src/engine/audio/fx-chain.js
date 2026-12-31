/**
 * Web Audio master effects chain: compressor, feedback echo delay,
 * procedural synthetic reverb impulse, stereo panner, and smooth gain ramps.
 */

import { createThreeBandEQ, FILTER_PRESETS } from './filters.js';

export function buildImpulseResponse(ctx, seconds = 1.1, decay = 2.4) {
  if (!ctx) return null;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

export class AudioFXChain {
  constructor(ctx = null) {
    this.ctx = ctx;
    this.input = null;
    this.output = null;
    this.compressor = null;
    this.eq = null;
    this.delayNode = null;
    this.delayFeedback = null;
    this.delayWet = null;
    this.reverbNode = null;
    this.reverbWet = null;
    this.initialized = false;
    this.settings = {
      delayMix: 0.14,
      delayTime: 0.18,
      reverbMix: 0.12,
      eqPreset: 'cyberPunch'
    };
  }

  init(ctx = this.ctx, destination = null) {
    if (!ctx || this.initialized) return false;
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.output = ctx.createGain();

    this.eq = createThreeBandEQ(ctx, FILTER_PRESETS[this.settings.eqPreset]);
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    this.compressor.knee.setValueAtTime(12, ctx.currentTime);
    this.compressor.ratio.setValueAtTime(4, ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    this.compressor.release.setValueAtTime(0.18, ctx.currentTime);

    // Dry path
    this.input.connect(this.eq.input);
    this.eq.output.connect(this.compressor);
    this.compressor.connect(this.output);

    // Parallel delay send
    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.setValueAtTime(this.settings.delayTime, ctx.currentTime);
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.setValueAtTime(0.32, ctx.currentTime);
    this.delayWet = ctx.createGain();
    this.delayWet.gain.setValueAtTime(this.settings.delayMix, ctx.currentTime);
    this.eq.output.connect(this.delayNode);
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayNode.connect(this.delayWet);
    this.delayWet.connect(this.compressor);

    // Parallel reverb send
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = buildImpulseResponse(ctx, 1.0, 2.5);
    this.reverbWet = ctx.createGain();
    this.reverbWet.gain.setValueAtTime(this.settings.reverbMix, ctx.currentTime);
    this.eq.output.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbWet);
    this.reverbWet.connect(this.compressor);

    if (destination) this.output.connect(destination);
    this.initialized = true;
    return true;
  }

  setDelayMix(mix) {
    const safe = Math.max(0, Math.min(0.8, mix));
    this.settings.delayMix = safe;
    if (this.delayWet && this.ctx) {
      this.delayWet.gain.setTargetAtTime(safe, this.ctx.currentTime, 0.04);
    }
  }

  setDelayTime(seconds) {
    const safe = Math.max(0.03, Math.min(0.8, seconds));
    this.settings.delayTime = safe;
    if (this.delayNode && this.ctx) {
      this.delayNode.delayTime.setTargetAtTime(safe, this.ctx.currentTime, 0.04);
    }
  }

  setReverbMix(mix) {
    const safe = Math.max(0, Math.min(0.8, mix));
    this.settings.reverbMix = safe;
    if (this.reverbWet && this.ctx) {
      this.reverbWet.gain.setTargetAtTime(safe, this.ctx.currentTime, 0.04);
    }
  }

  setEQPreset(presetName) {
    const preset = FILTER_PRESETS[presetName] || FILTER_PRESETS.flat;
    this.settings.eqPreset = FILTER_PRESETS[presetName] ? presetName : 'flat';
    if (this.eq) {
      this.eq.setBands(preset.lowDb, preset.midDb, preset.highDb);
    }
  }

  createPanner(pan = 0) {
    if (!this.ctx || typeof this.ctx.createStereoPanner !== 'function') return null;
    const node = this.ctx.createStereoPanner();
    node.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime);
    return node;
  }

  getSettings() {
    return { ...this.settings };
  }
}
