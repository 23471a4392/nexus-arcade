/**
 * Equal-temperament note table, chord builders, waveform generators,
 * and safe Web Audio oscillator helpers (no-op in headless Node).
 */

const NOTE_OFFSETS = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11
};

export const NOTE_TABLE = Object.freeze((() => {
  const table = {};
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let octave = 1; octave <= 8; octave++) {
    for (let i = 0; i < names.length; i++) {
      const midi = (octave + 1) * 12 + i;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      table[`${names[i]}${octave}`] = Math.round(freq * 100) / 100;
    }
  }
  return table;
})());

export function noteToFreq(note) {
  if (typeof note === 'number' && Number.isFinite(note)) return note;
  if (typeof note !== 'string') return 0;
  const trimmed = note.trim();
  if (!trimmed || trimmed === '-' || trimmed === 'R') return 0;
  if (NOTE_TABLE[trimmed] !== undefined) return NOTE_TABLE[trimmed];
  const match = /^([A-G][#b]?)(\d)$/.exec(trimmed);
  if (!match) return 0;
  const semitone = NOTE_OFFSETS[match[1]];
  if (semitone === undefined) return 0;
  const octave = Number(match[2]);
  const midi = (octave + 1) * 12 + semitone;
  return Math.round(440 * Math.pow(2, (midi - 69) / 12) * 100) / 100;
}

export function freqToMidi(freq) {
  if (!Number.isFinite(freq) || freq <= 0) return 0;
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

export function transposeNote(note, semitones) {
  const baseFreq = noteToFreq(note);
  if (baseFreq <= 0) return 0;
  return Math.round(baseFreq * Math.pow(2, semitones / 12) * 100) / 100;
}

export function buildScale(rootNote, intervals, octaves = 1) {
  const rootFreq = noteToFreq(rootNote);
  if (rootFreq <= 0) return [];
  const freqs = [];
  for (let o = 0; o < octaves; o++) {
    for (const semi of intervals) {
      freqs.push(Math.round(rootFreq * Math.pow(2, (semi + o * 12) / 12) * 100) / 100);
    }
  }
  return freqs;
}

export const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  pentatonicMinor: [0, 3, 5, 7, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  synthwave: [0, 2, 3, 7, 8, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
};

export function buildChord(rootNote, quality = 'minor') {
  const root = noteToFreq(rootNote);
  if (root <= 0) return [];
  const formulas = {
    major: [0, 4, 7],
    minor: [0, 3, 7],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    power: [0, 7, 12],
    maj7: [0, 4, 7, 11],
    min7: [0, 3, 7, 10],
    dim: [0, 3, 6],
    aug: [0, 4, 8]
  };
  const steps = formulas[quality] || formulas.minor;
  return steps.map(s => Math.round(root * Math.pow(2, s / 12) * 100) / 100);
}

export function createWaveSample(type, phase) {
  const p = ((phase % 1) + 1) % 1;
  if (type === 'sine') return Math.sin(p * Math.PI * 2);
  if (type === 'square') return p < 0.5 ? 1 : -1;
  if (type === 'sawtooth') return p * 2 - 1;
  if (type === 'triangle') return p < 0.5 ? p * 4 - 1 : 3 - p * 4;
  if (type === 'pulse25') return p < 0.25 ? 1 : -1;
  return 0;
}

export function createWhiteNoiseBuffer(ctx, durationSec = 0.5) {
  if (!ctx) return null;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function createDecayingNoiseBuffer(ctx, durationSec = 0.5, exponent = 3.2) {
  if (!ctx) return null;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = (Math.random() * 2 - 1) * Math.exp(-exponent * (i / sampleCount));
  }
  return buffer;
}

export function spawnTone(ctx, destination, config = {}) {
  if (!ctx || !destination) return null;
  const startTime = config.startTime ?? ctx.currentTime;
  const duration = Math.max(0.01, config.duration ?? 0.15);
  const freqStart = Math.max(20, config.freq ?? 440);
  const freqEnd = config.freqEnd !== undefined ? Math.max(20, config.freqEnd) : freqStart;
  const gainLevel = Math.max(0.0001, config.gain ?? 0.25);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = config.type || 'square';
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== freqStart) {
    if (config.linearSweep) {
      osc.frequency.linearRampToValueAtTime(freqEnd, startTime + duration);
    } else {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + duration);
    }
  }
  if (config.detuneCents) {
    osc.detune.setValueAtTime(config.detuneCents, startTime);
  }

  gain.gain.setValueAtTime(gainLevel, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
  return { osc, gain };
}

export function spawnUnisonTone(ctx, destination, config = {}) {
  if (!ctx || !destination) return [];
  const voices = Math.max(2, Math.min(5, config.voices ?? 3));
  const spread = config.detuneSpread ?? 12;
  const perGain = (config.gain ?? 0.2) / voices;
  const spawned = [];
  for (let i = 0; i < voices; i++) {
    const ratio = voices === 1 ? 0 : (i / (voices - 1)) * 2 - 1;
    spawned.push(
      spawnTone(ctx, destination, {
        ...config,
        gain: perGain,
        detuneCents: (config.detuneCents || 0) + ratio * spread
      })
    );
  }
  return spawned;
}

export function spawnVibratoTone(ctx, destination, config = {}) {
  if (!ctx || !destination) return null;
  const startTime = config.startTime ?? ctx.currentTime;
  const duration = Math.max(0.04, config.duration ?? 0.35);
  const base = spawnTone(ctx, destination, config);
  if (!base) return null;

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(config.vibratoRate ?? 6, startTime);
  lfoGain.gain.setValueAtTime(config.vibratoDepth ?? 14, startTime);
  lfo.connect(lfoGain);
  lfoGain.connect(base.osc.frequency);
  lfo.start(startTime);
  lfo.stop(startTime + duration + 0.02);
  return { ...base, lfo, lfoGain };
}
