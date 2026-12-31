/**
 * Nexus Arcade - Web Audio Synthesizer & Procedural Music Engine
 * Zero external audio files needed - all SFX and BGM are synthesized in real-time
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.analyser = null;

    this.masterVolume = 0.8;
    this.sfxVolume = 0.7;
    this.musicVolume = 0.5;
    this.muted = false;

    this.currentBgmTrack = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
    this.bgmPattern = null;

    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master Gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime);

      // SFX Gain
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      // Music Gain
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      // Spectrum Analyser for Live Visualizers
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.initialized = true;
    } catch (e) {
      console.warn('AudioContext failed to initialize:', e);
    }
  }

  ensureContext() {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMasterVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  setSfxVolume(val) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  setMusicVolume(val) {
    this.musicVolume = Math.max(0, Math.min(1, val));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  // --- Sound Effects Generation ---

  playLaser(freq = 880, endFreq = 110, duration = 0.15) {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';

    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration);
  }

  playExplosion(intensity = 1.0, duration = 0.5) {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-3.5 * (i / bufferSize));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const now = this.ctx.currentTime;
    filter.frequency.setValueAtTime(600 * intensity, now);
    filter.frequency.exponentialRampToValueAtTime(40, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(1.0, 0.6 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
  }

  playJump() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';

    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.14);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.14);
  }

  playCoin() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';

    osc1.frequency.setValueAtTime(987.77, now); // B5
    osc2.frequency.setValueAtTime(1318.51, now + 0.08); // E6

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc1.stop(now + 0.08);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.28);
  }

  playPowerup() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const notes = [330, 440, 554.37, 659.25, 880];
    const stepDuration = 0.06;
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * stepDuration);

      gain.gain.setValueAtTime(0.25, now + idx * stepDuration);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (idx + 1) * stepDuration);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now + idx * stepDuration);
      osc.stop(now + (idx + 1) * stepDuration);
    });
  }

  playHit() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';

    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  playDash() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const duration = 0.18;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const now = this.ctx.currentTime;
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
  }

  playClick() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(1200, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.03);
  }

  playGameOver() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const notes = [440, 415.3, 392, 349.23]; // A4 -> G#4 -> G4 -> F4
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.25, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (idx + 1) * 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now + idx * 0.22);
      osc.stop(now + (idx + 1) * 0.22);
    });
  }

  playVictory() {
    this.ensureContext();
    if (!this.ctx || this.muted) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.15);
      gain.gain.setValueAtTime(0.3, now + idx * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (idx + 1) * 0.25);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now + idx * 0.15);
      osc.stop(now + (idx + 1) * 0.25);
    });
  }

  // --- Procedural BGM Synthesizer ---

  startBGM(theme = 'arcade') {
    this.stopBGM();
    this.ensureContext();
    if (!this.ctx) return;

    this.currentBgmTrack = theme;
    this.bgmPlaying = true;
    this.bgmStep = 0;

    // Preset Musical Scales and Beats for different game moods
    const tracks = {
      'space': {
        bpm: 125,
        bass: [110, 110, 130.81, 110, 146.83, 130.81, 110, 98],
        lead: [440, 0, 523.25, 659.25, 0, 587.33, 440, 523.25, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 440, 0],
        drum: [1, 0, 2, 0, 1, 0, 2, 1]
      },
      'cyberpunk': {
        bpm: 132,
        bass: [73.42, 73.42, 87.31, 73.42, 98, 87.31, 73.42, 65.41],
        lead: [293.66, 349.23, 440, 392, 293.66, 349.23, 587.33, 523.25],
        drum: [1, 2, 1, 2, 1, 1, 2, 2]
      },
      'dungeon': {
        bpm: 90,
        bass: [65.41, 0, 65.41, 0, 77.78, 0, 58.27, 0],
        lead: [261.63, 0, 311.13, 0, 392, 0, 370, 0],
        drum: [1, 0, 0, 0, 2, 0, 0, 0]
      },
      'puzzle': {
        bpm: 140,
        bass: [130.81, 146.83, 164.81, 174.61, 196.0, 174.61, 164.81, 146.83],
        lead: [523.25, 587.33, 659.25, 698.46, 783.99, 698.46, 659.25, 587.33],
        drum: [1, 0, 2, 0, 1, 0, 2, 0]
      },
      'racer': {
        bpm: 135,
        bass: [82.41, 82.41, 98.0, 110.0, 82.41, 82.41, 123.47, 110.0],
        lead: [329.63, 392.0, 440.0, 493.88, 587.33, 493.88, 440.0, 392.0],
        drum: [1, 2, 1, 2, 1, 2, 1, 3]
      },
      'arcade': {
        bpm: 120,
        bass: [98, 98, 123.47, 130.81, 146.83, 130.81, 123.47, 98],
        lead: [392, 493.88, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88],
        drum: [1, 0, 2, 0, 1, 0, 2, 0]
      }
    };

    this.bgmPattern = tracks[theme] || tracks['arcade'];
    const intervalMs = (60 / this.bgmPattern.bpm / 2) * 1000;

    this.bgmTimer = setInterval(() => {
      if (!this.bgmPlaying || this.muted) return;
      this._playBgmStep();
    }, intervalMs);
  }

  _playBgmStep() {
    if (!this.ctx || !this.bgmPattern) return;
    const now = this.ctx.currentTime;
    const step = this.bgmStep;

    // Bass note
    const bassNote = this.bgmPattern.bass[step % this.bgmPattern.bass.length];
    if (bassNote > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassNote, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    // Lead melody note
    const leadNote = this.bgmPattern.lead[step % this.bgmPattern.lead.length];
    if (leadNote > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(leadNote, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Drums
    const drumHit = this.bgmPattern.drum[step % this.bgmPattern.drum.length];
    if (drumHit === 1) {
      // Kick drum
      const kick = this.ctx.createOscillator();
      const kickGain = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(130, now);
      kick.frequency.exponentialRampToValueAtTime(30, now + 0.1);
      kickGain.gain.setValueAtTime(0.3, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      kick.connect(kickGain);
      kickGain.connect(this.musicGain);
      kick.start(now);
      kick.stop(now + 0.1);
    } else if (drumHit === 2) {
      // Snare / HiHat
      const noise = this._createShortNoise(0.05);
      if (noise) {
        const snareGain = this.ctx.createGain();
        snareGain.gain.setValueAtTime(0.15, now);
        snareGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        noise.connect(snareGain);
        snareGain.connect(this.musicGain);
        noise.start(now);
      }
    }

    this.bgmStep = (this.bgmStep + 1) % 64;
  }

  _createShortNoise(duration) {
    if (!this.ctx) return null;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    return noise;
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  getFrequencyData() {
    if (!this.analyser) return new Uint8Array(32);
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    return data;
  }
}

export const sound = new SoundEngine();
