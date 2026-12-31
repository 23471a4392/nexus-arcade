/**
 * Replay storage, ghost scrubber, checksum verification, and share-code encoder
 * for Cyber Brick Breaker, Galaxy Defender, and Neon Cyber Snake runs.
 */

import { MacroRecorder, computeMaskChecksum } from './input/macro-recorder.js';

const MAX_SAVED_REPLAYS = 20;
const ALLOWED_GAMES = new Set(['brick-breaker', 'galaxy-defender', 'cyber-snake']);

export function computeReplayDigest(replay) {
  const payload = JSON.stringify({
    g: replay.gameId,
    s: replay.score,
    d: replay.seed,
    f: replay.macro?.totalFrames || 0,
    c: replay.macro?.checksum || ''
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export class ReplaySystem {
  constructor() {
    this.replays = [];
    this.activeRecorder = new MacroRecorder();
    this.activeMetadata = null;
    this.keyframes = [];
    this.playbackSpeed = 1.0;
    this.paused = false;
  }

  beginRun(metadata = {}) {
    if (!ALLOWED_GAMES.has(metadata.gameId)) {
      throw new Error(`Unsupported gameId for replay: ${metadata.gameId}`);
    }
    this.activeMetadata = {
      id: metadata.id || `rep_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      gameId: metadata.gameId,
      player: String(metadata.player || 'CyberPilot').slice(0, 24),
      difficulty: metadata.difficulty || 'normal',
      seed: Number.isFinite(metadata.seed) ? metadata.seed : 20260904,
      stage: metadata.stage || 1,
      startedAt: new Date().toISOString()
    };
    this.keyframes = [];
    this.activeRecorder.startRecording();
    return this.activeMetadata.id;
  }

  captureFrame(inputState, pointerX = null, keyframeData = null) {
    if (!this.activeRecorder.recording) return;
    const frame = this.activeRecorder.totalFrames;
    this.activeRecorder.recordFrame(inputState, pointerX);
    if (keyframeData && frame % 120 === 0) {
      this.keyframes.push({ frame, state: JSON.parse(JSON.stringify(keyframeData)) });
    }
  }

  finishRun(summary = {}) {
    if (!this.activeMetadata) return null;
    const macro = this.activeRecorder.stopRecording();
    const record = {
      ...this.activeMetadata,
      score: Math.max(0, Math.round(Number(summary.score) || 0)),
      level: Math.max(1, Math.round(Number(summary.level) || 1)),
      maxCombo: Math.max(0, Math.round(Number(summary.maxCombo) || 0)),
      durationSec: Math.round((macro.totalFrames / 60) * 10) / 10,
      victory: Boolean(summary.victory),
      finishedAt: new Date().toISOString(),
      keyframes: this.keyframes.slice(0, 60),
      macro
    };
    record.digest = computeReplayDigest(record);

    this.replays.unshift(record);
    this.replays.sort((a, b) => b.score - a.score);
    if (this.replays.length > MAX_SAVED_REPLAYS) {
      this.replays.length = MAX_SAVED_REPLAYS;
    }
    this.activeMetadata = null;
    this.keyframes = [];
    return record;
  }

  validateReplay(record) {
    if (!record || typeof record !== 'object') return { valid: false, reason: 'Missing object' };
    if (!ALLOWED_GAMES.has(record.gameId)) return { valid: false, reason: 'Unknown gameId' };
    if (!record.macro || !Array.isArray(record.macro.runs)) return { valid: false, reason: 'Missing input stream' };
    if (record.macro.checksum !== computeMaskChecksum(record.macro.runs)) {
      return { valid: false, reason: 'Input checksum mismatch' };
    }
    if (record.digest && record.digest !== computeReplayDigest(record)) {
      return { valid: false, reason: 'Replay digest mismatch' };
    }
    return { valid: true };
  }

  encodeShareCode(record) {
    const check = this.validateReplay(record);
    if (!check.valid) throw new Error(check.reason);
    const compact = {
      v: 1,
      id: record.id,
      gameId: record.gameId,
      player: record.player,
      difficulty: record.difficulty,
      seed: record.seed,
      score: record.score,
      level: record.level,
      maxCombo: record.maxCombo,
      durationSec: record.durationSec,
      victory: record.victory,
      macro: record.macro,
      digest: record.digest
    };
    return btoa(JSON.stringify(compact));
  }

  decodeShareCode(code) {
    try {
      const parsed = JSON.parse(atob(String(code || '').trim()));
      const check = this.validateReplay(parsed);
      if (!check.valid) return { ok: false, reason: check.reason };
      return { ok: true, replay: parsed };
    } catch {
      return { ok: false, reason: 'Malformed replay share code' };
    }
  }

  listByGame(gameId = null) {
    if (!gameId) return [...this.replays];
    return this.replays.filter(r => r.gameId === gameId);
  }

  getBestReplay(gameId) {
    const filtered = this.listByGame(gameId);
    if (filtered.length === 0) return null;
    return filtered.reduce((best, cur) => (cur.score > best.score ? cur : best), filtered[0]);
  }

  getNearestKeyframe(record, targetFrame) {
    if (!record || !Array.isArray(record.keyframes) || record.keyframes.length === 0) return null;
    let best = record.keyframes[0];
    for (const kf of record.keyframes) {
      if (kf.frame <= targetFrame && kf.frame >= best.frame) best = kf;
    }
    return best;
  }

  deleteReplay(id) {
    const before = this.replays.length;
    this.replays = this.replays.filter(r => r.id !== id);
    return this.replays.length !== before;
  }

  setPlaybackSpeed(speed) {
    const allowed = [0.25, 0.5, 1, 1.5, 2, 4];
    this.playbackSpeed = allowed.includes(speed) ? speed : 1;
    return this.playbackSpeed;
  }

  clear() {
    this.replays = [];
    this.keyframes = [];
    this.activeMetadata = null;
  }
}
