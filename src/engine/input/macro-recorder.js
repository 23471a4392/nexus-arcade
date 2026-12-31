/**
 * Run-length encoded frame-accurate input macro recorder & playback engine.
 * Works deterministically with BaseGame fixed 60Hz ticks.
 */

export const INPUT_BITS = {
  LEFT: 1 << 0,
  RIGHT: 1 << 1,
  UP: 1 << 2,
  DOWN: 1 << 3,
  ACTION1: 1 << 4,
  ACTION2: 1 << 5,
  ACTION3: 1 << 6,
  ACTION4: 1 << 7
};

export function encodeInputMask(state = {}) {
  let mask = 0;
  if (state.left) mask |= INPUT_BITS.LEFT;
  if (state.right) mask |= INPUT_BITS.RIGHT;
  if (state.up) mask |= INPUT_BITS.UP;
  if (state.down) mask |= INPUT_BITS.DOWN;
  if (state.action1) mask |= INPUT_BITS.ACTION1;
  if (state.action2) mask |= INPUT_BITS.ACTION2;
  if (state.action3) mask |= INPUT_BITS.ACTION3;
  if (state.action4) mask |= INPUT_BITS.ACTION4;
  return mask;
}

export function decodeInputMask(mask) {
  return {
    left: Boolean(mask & INPUT_BITS.LEFT),
    right: Boolean(mask & INPUT_BITS.RIGHT),
    up: Boolean(mask & INPUT_BITS.UP),
    down: Boolean(mask & INPUT_BITS.DOWN),
    action1: Boolean(mask & INPUT_BITS.ACTION1),
    action2: Boolean(mask & INPUT_BITS.ACTION2),
    action3: Boolean(mask & INPUT_BITS.ACTION3),
    action4: Boolean(mask & INPUT_BITS.ACTION4)
  };
}

export function computeMaskChecksum(runs) {
  let hash = 0x811c9dc5;
  for (const [mask, count] of runs) {
    hash ^= mask & 0xff;
    hash = Math.imul(hash, 0x01000193);
    hash ^= count & 0xffff;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export class MacroRecorder {
  constructor(options = {}) {
    this.maxFrames = Math.max(60, options.maxFrames ?? 60 * 60 * 10);
    this.runs = []; // Array<[mask, count]>
    this.totalFrames = 0;
    this.recording = false;
    this.playing = false;
    this.cursorFrame = 0;
    this.cursorRunIdx = 0;
    this.cursorRunOffset = 0;
    this.mouseSamples = [];
    this.mouseSampleInterval = Math.max(1, options.mouseSampleInterval ?? 3);
  }

  startRecording() {
    this.runs = [];
    this.mouseSamples = [];
    this.totalFrames = 0;
    this.recording = true;
    this.playing = false;
    this.cursorFrame = 0;
  }

  stopRecording() {
    this.recording = false;
    return this.exportData();
  }

  recordFrame(inputState, pointerX = null) {
    if (!this.recording || this.totalFrames >= this.maxFrames) return false;
    const mask = typeof inputState === 'number' ? inputState : encodeInputMask(inputState);
    const last = this.runs[this.runs.length - 1];
    if (last && last[0] === mask && last[1] < 65535) {
      last[1]++;
    } else {
      this.runs.push([mask, 1]);
    }
    if (pointerX !== null && Number.isFinite(pointerX) && this.totalFrames % this.mouseSampleInterval === 0) {
      this.mouseSamples.push([this.totalFrames, Math.round(pointerX)]);
    }
    this.totalFrames++;
    return true;
  }

  startPlayback(data = null) {
    if (data && !this.importData(data)) return false;
    this.recording = false;
    this.playing = this.runs.length > 0;
    this.cursorFrame = 0;
    this.cursorRunIdx = 0;
    this.cursorRunOffset = 0;
    return this.playing;
  }

  stopPlayback() {
    this.playing = false;
  }

  nextPlaybackFrame() {
    if (!this.playing || this.cursorRunIdx >= this.runs.length) {
      this.playing = false;
      return null;
    }
    const [mask, count] = this.runs[this.cursorRunIdx];
    const frame = this.cursorFrame;
    this.cursorFrame++;
    this.cursorRunOffset++;
    if (this.cursorRunOffset >= count) {
      this.cursorRunIdx++;
      this.cursorRunOffset = 0;
    }
    if (this.cursorRunIdx >= this.runs.length) {
      this.playing = false;
    }
    return {
      frame,
      mask,
      inputs: decodeInputMask(mask),
      pointerX: this.getPointerAtFrame(frame)
    };
  }

  getPointerAtFrame(frame) {
    if (this.mouseSamples.length === 0) return null;
    let lo = 0;
    let hi = this.mouseSamples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.mouseSamples[mid][0] <= frame) lo = mid;
      else hi = mid - 1;
    }
    const sample = this.mouseSamples[lo];
    if (sample[0] > frame) return null;
    const next = this.mouseSamples[lo + 1];
    if (!next || next[0] === sample[0]) return sample[1];
    const t = (frame - sample[0]) / (next[0] - sample[0]);
    return Math.round(sample[1] + (next[1] - sample[1]) * t);
  }

  seek(targetFrame) {
    const clamped = Math.max(0, Math.min(this.totalFrames, Math.floor(targetFrame)));
    let remaining = clamped;
    this.cursorRunIdx = 0;
    this.cursorRunOffset = 0;
    while (this.cursorRunIdx < this.runs.length) {
      const count = this.runs[this.cursorRunIdx][1];
      if (remaining < count) {
        this.cursorRunOffset = remaining;
        break;
      }
      remaining -= count;
      this.cursorRunIdx++;
    }
    this.cursorFrame = clamped;
    this.playing = this.cursorRunIdx < this.runs.length;
    return this.cursorFrame;
  }

  exportData() {
    return {
      version: 1,
      totalFrames: this.totalFrames,
      runs: this.runs.map(([m, c]) => [m, c]),
      mouseSamples: this.mouseSamples.map(([f, x]) => [f, x]),
      checksum: computeMaskChecksum(this.runs)
    };
  }

  importData(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.runs)) return false;
    const validRuns = [];
    let total = 0;
    for (const entry of data.runs) {
      if (!Array.isArray(entry) || entry.length !== 2) return false;
      const mask = Number(entry[0]);
      const count = Number(entry[1]);
      if (!Number.isInteger(mask) || !Number.isInteger(count) || count < 1 || count > 65535) {
        return false;
      }
      validRuns.push([mask & 0xff, count]);
      total += count;
    }
    if (data.checksum && data.checksum !== computeMaskChecksum(validRuns)) {
      return false;
    }
    this.runs = validRuns;
    this.totalFrames = total;
    this.mouseSamples = Array.isArray(data.mouseSamples)
      ? data.mouseSamples.filter(s => Array.isArray(s) && s.length === 2 && Number.isFinite(s[0]) && Number.isFinite(s[1]))
      : [];
    return true;
  }
}
