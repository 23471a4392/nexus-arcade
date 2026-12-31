/**
 * Multi-channel step sequencer supporting swing, channel mutes, bar markers,
 * live BPM changes, and deterministic step playback in tests.
 */

import { noteToFreq } from './oscillators.js';

export class StepSequencer {
  constructor(options = {}) {
    this.bpm = options.bpm ?? 128;
    this.stepsPerBeat = options.stepsPerBeat ?? 2; // eighth notes by default
    this.swing = Math.max(0, Math.min(0.35, options.swing ?? 0));
    this.pattern = null;
    this.stepIndex = 0;
    this.running = false;
    this.mutedChannels = new Set();
    this.onStep = typeof options.onStep === 'function' ? options.onStep : null;
    this._timerId = null;
  }

  loadPattern(pattern) {
    if (!pattern || typeof pattern !== 'object') {
      throw new TypeError('Sequencer pattern must be an object');
    }
    this.pattern = pattern;
    if (Number.isFinite(pattern.bpm)) this.bpm = Math.max(40, Math.min(260, pattern.bpm));
    if (Number.isFinite(pattern.stepsPerBeat)) this.stepsPerBeat = Math.max(1, Math.min(8, pattern.stepsPerBeat));
    if (Number.isFinite(pattern.swing)) this.swing = Math.max(0, Math.min(0.35, pattern.swing));
    this.stepIndex = 0;
  }

  getStepCount() {
    if (!this.pattern) return 16;
    const lengths = ['bass', 'lead', 'arp', 'drums']
      .map(ch => (Array.isArray(this.pattern[ch]) ? this.pattern[ch].length : 0))
      .filter(n => n > 0);
    return lengths.length > 0 ? Math.max(...lengths) : 16;
  }

  getBaseIntervalMs() {
    return (60000 / Math.max(40, this.bpm)) / this.stepsPerBeat;
  }

  getStepIntervalMs(stepIdx = this.stepIndex) {
    const base = this.getBaseIntervalMs();
    if (this.swing === 0) return base;
    return stepIdx % 2 === 0 ? base * (1 + this.swing) : base * (1 - this.swing);
  }

  setBpm(bpm) {
    this.bpm = Math.max(40, Math.min(260, bpm));
  }

  muteChannel(channelName, muted = true) {
    if (muted) this.mutedChannels.add(channelName);
    else this.mutedChannels.delete(channelName);
  }

  isChannelMuted(channelName) {
    return this.mutedChannels.has(channelName);
  }

  buildStepEvents(stepIdx = this.stepIndex) {
    if (!this.pattern) return null;
    const events = {
      step: stepIdx,
      bass: 0,
      lead: 0,
      arp: 0,
      drum: 0
    };

    if (!this.mutedChannels.has('bass') && Array.isArray(this.pattern.bass) && this.pattern.bass.length > 0) {
      events.bass = noteToFreq(this.pattern.bass[stepIdx % this.pattern.bass.length]);
    }
    if (!this.mutedChannels.has('lead') && Array.isArray(this.pattern.lead) && this.pattern.lead.length > 0) {
      events.lead = noteToFreq(this.pattern.lead[stepIdx % this.pattern.lead.length]);
    }
    if (!this.mutedChannels.has('arp') && Array.isArray(this.pattern.arp) && this.pattern.arp.length > 0) {
      events.arp = noteToFreq(this.pattern.arp[stepIdx % this.pattern.arp.length]);
    }
    if (!this.mutedChannels.has('drums') && Array.isArray(this.pattern.drums) && this.pattern.drums.length > 0) {
      events.drum = this.pattern.drums[stepIdx % this.pattern.drums.length] || 0;
    }
    return events;
  }

  advanceOneStep() {
    const events = this.buildStepEvents(this.stepIndex);
    if (events && this.onStep) this.onStep(events);
    this.stepIndex = (this.stepIndex + 1) % this.getStepCount();
    return events;
  }

  _scheduleNext() {
    if (!this.running) return;
    const delay = this.getStepIntervalMs(this.stepIndex);
    this._timerId = setTimeout(() => {
      if (!this.running) return;
      this.advanceOneStep();
      this._scheduleNext();
    }, delay);
  }

  start(pattern = null) {
    this.stop();
    if (pattern) this.loadPattern(pattern);
    if (!this.pattern) return false;
    this.running = true;
    this._scheduleNext();
    return true;
  }

  stop() {
    this.running = false;
    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }
  }
}
