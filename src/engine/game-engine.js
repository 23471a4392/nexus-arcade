/**
 * Core game loop, 2D camera with trauma shake, and BaseGame lifecycle.
 *
 * Keeps keyboard/mouse edge triggers inside the fixed physics step so fast
 * monitors (120Hz/144Hz+) don't swallow taps on frames with zero substeps.
 */

import { Vec2 } from './math.js';
import { input } from './input.js';
import { sound } from './audio.js';
import { particles } from './particles.js';
import { crt } from './crt-renderer.js';
import { storage } from './storage.js';
import { progression } from './progression.js';

export const GameState = {
  MENU: 'MENU',
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  STAGE_CLEAR: 'STAGE_CLEAR',
  GAMEOVER: 'GAMEOVER',
  VICTORY: 'VICTORY'
};

export class Camera2D {
  constructor(width = 800, height = 600) {
    this.pos = new Vec2(0, 0);
    this.target = null;
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.smoothness = 0.1;
    this.zoom = 1.0;

    // Trauma decays linearly while shake power scales quadratically for snappy impacts.
    this.trauma = 0;
    this.traumaDecay = 1.4;
    this.maxShakeOffset = 14;
    this.maxShakeAngle = 0.025;
    this.shakeOffset = new Vec2(0, 0);
    this.shakeAngle = 0;
    this.reducedMotion = false;
  }

  resize(width, height) {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
  }

  follow(targetVec) {
    this.target = targetVec;
  }

  setReducedMotion(enabled) {
    this.reducedMotion = Boolean(enabled);
    if (this.reducedMotion) {
      this.trauma = 0;
      this.shakeOffset.set(0, 0);
      this.shakeAngle = 0;
    }
  }

  addTrauma(amount) {
    if (this.reducedMotion || !Number.isFinite(amount)) return;
    this.trauma = Math.min(1.0, Math.max(0, this.trauma + amount));
  }

  resetShake() {
    this.trauma = 0;
    this.shakeOffset.set(0, 0);
    this.shakeAngle = 0;
  }

  update(dt = 1 / 60) {
    if (this.target) {
      const targetX = this.target.x - this.viewportWidth / (2 * this.zoom);
      const targetY = this.target.y - this.viewportHeight / (2 * this.zoom);
      const factor = Math.min(1, this.smoothness * 60 * dt);
      this.pos.x += (targetX - this.pos.x) * factor;
      this.pos.y += (targetY - this.pos.y) * factor;
    }

    if (this.trauma > 0 && !this.reducedMotion) {
      const power = this.trauma * this.trauma;
      this.shakeOffset.set(
        (Math.random() * 2 - 1) * this.maxShakeOffset * power,
        (Math.random() * 2 - 1) * this.maxShakeOffset * power
      );
      this.shakeAngle = (Math.random() * 2 - 1) * this.maxShakeAngle * power;
      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
    } else {
      this.shakeOffset.set(0, 0);
      this.shakeAngle = 0;
    }
  }

  applyTransform(ctx) {
    ctx.save();
    const halfW = this.viewportWidth * 0.5;
    const halfH = this.viewportHeight * 0.5;
    ctx.translate(halfW + this.shakeOffset.x, halfH + this.shakeOffset.y);
    if (this.shakeAngle !== 0) ctx.rotate(this.shakeAngle);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-halfW - this.pos.x, -halfH - this.pos.y);
  }

  restoreTransform(ctx) {
    ctx.restore();
  }

  screenToWorld(screenX, screenY) {
    const halfW = this.viewportWidth * 0.5;
    const halfH = this.viewportHeight * 0.5;
    return new Vec2(
      (screenX - halfW) / this.zoom + halfW + this.pos.x,
      (screenY - halfH) / this.zoom + halfH + this.pos.y
    );
  }
}

export class BaseGame {
  constructor(gameId, canvas, options = {}) {
    this.gameId = gameId;
    this.canvas = canvas;
    this.ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    this.width = canvas?.width || 800;
    this.height = canvas?.height || 600;

    this.state = GameState.MENU;
    this.score = 0;
    this.highScore = storage.getHighScore(gameId);
    this.lives = 3;
    this.level = 1;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.comboWindowSec = options.comboWindowSec || 2.5;
    this.elapsedSec = 0;
    this.difficulty = options.difficulty || 'normal';
    this.terminalNotified = false;

    this.camera = new Camera2D(this.width, this.height);
    if (options.reducedMotion) this.camera.setReducedMotion(true);

    this.running = false;
    this.lastTime = 0;
    this.accumulator = 0;
    this.timestep = 1 / 60;
    this.maxSubstepsPerFrame = 8;

    this.bgmTheme = options.bgmTheme || 'arcade';
    this.boundLoop = this.loop.bind(this);
    this.animationFrameId = null;

    this.uiCallbacks = options.uiCallbacks || {};
    this.runMetrics = {
      bricksDestroyed: 0,
      aliensDestroyed: 0,
      foodsEaten: 0,
      powerupsCollected: 0,
      rewindsUsed: 0,
      shotsFired: 0,
      shotsHit: 0
    };
  }

  init() {
    input.init(this.canvas);
    this.highScore = storage.getHighScore(this.gameId);
    storage.incrementStat('gamesPlayed', 1);
    if (storage.recordGamePlayed) {
      storage.recordGamePlayed(this.gameId);
    }
    progression.unlockAchievement('first_blood');
  }

  start() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    particles.clear();
    input.resetTransient();
    this.camera.resetShake();
    this.terminalNotified = false;
    this.elapsedSec = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.accumulator = 0;

    this.runMetrics = {
      bricksDestroyed: 0,
      aliensDestroyed: 0,
      foodsEaten: 0,
      powerupsCollected: 0,
      rewindsUsed: 0,
      shotsFired: 0,
      shotsHit: 0
    };

    this.running = true;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.state = GameState.PLAYING;
    sound.startBGM(this.bgmTheme);

    this._emitHudUpdates();
    if (typeof requestAnimationFrame === 'function') {
      this.animationFrameId = requestAnimationFrame(this.boundLoop);
    }
  }

  pause() {
    if (this.state === GameState.PLAYING) {
      this.state = GameState.PAUSED;
      sound.playClick();
      if (this.uiCallbacks.onPauseChange) this.uiCallbacks.onPauseChange(true);
      if (this.uiCallbacks.onStateChange) this.uiCallbacks.onStateChange(this.state);
    }
  }

  resume() {
    if (this.state === GameState.PAUSED) {
      this.state = GameState.PLAYING;
      this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.accumulator = 0;
      input.resetTransient();
      sound.playClick();
      if (this.uiCallbacks.onPauseChange) this.uiCallbacks.onPauseChange(false);
      if (this.uiCallbacks.onStateChange) this.uiCallbacks.onStateChange(this.state);
    }
  }

  togglePause() {
    if (this.state === GameState.PLAYING) this.pause();
    else if (this.state === GameState.PAUSED) this.resume();
  }

  incrementCombo(step = 1) {
    this.combo += step;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = this.comboWindowSec;
  }

  resetCombo() {
    this.combo = 0;
    this.comboTimer = 0;
  }

  addScore(points) {
    if (!Number.isFinite(points) || points <= 0) return;
    const multiplier = 1 + Math.min(this.combo, 20) * 0.1;
    const finalPoints = Math.round(points * multiplier);
    this.score += finalPoints;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      storage.recordHighScore(this.gameId, this.score);
    }
    if (this.uiCallbacks.onScoreUpdate) {
      this.uiCallbacks.onScoreUpdate(this.score, this.highScore);
    }
  }

  setLives(lives) {
    this.lives = Math.max(0, lives);
    if (this.uiCallbacks.onLivesUpdate) {
      this.uiCallbacks.onLivesUpdate(this.lives);
    }
  }

  setLevel(level) {
    this.level = Math.max(1, level);
    if (this.uiCallbacks.onLevelUpdate) {
      this.uiCallbacks.onLevelUpdate(this.level);
    }
  }

  _emitHudUpdates() {
    if (this.uiCallbacks.onScoreUpdate) this.uiCallbacks.onScoreUpdate(this.score, this.highScore);
    if (this.uiCallbacks.onLivesUpdate) this.uiCallbacks.onLivesUpdate(this.lives);
    if (this.uiCallbacks.onLevelUpdate) this.uiCallbacks.onLevelUpdate(this.level);
    if (this.uiCallbacks.onStateChange) this.uiCallbacks.onStateChange(this.state);
  }

  buildSummary() {
    const accuracy = this.runMetrics.shotsFired > 0
      ? Math.round((this.runMetrics.shotsHit / this.runMetrics.shotsFired) * 100)
      : 0;
    return {
      gameId: this.gameId,
      score: this.score,
      highScore: this.highScore,
      level: this.level,
      maxCombo: this.maxCombo,
      elapsedSec: Math.round(this.elapsedSec * 10) / 10,
      accuracy,
      metrics: { ...this.runMetrics }
    };
  }

  setGameOver() {
    // Guard against multiple lethal hits within the same physics frame.
    if (this.terminalNotified || this.state === GameState.GAMEOVER || this.state === GameState.VICTORY) {
      return;
    }
    this.terminalNotified = true;
    this.state = GameState.GAMEOVER;
    sound.stopBGM();
    sound.playGameOver();
    storage.incrementStat('totalDeaths', 1);
    const isNewBest = storage.recordHighScore(this.gameId, this.score);

    const coinsEarned = Math.max(10, Math.floor(this.score / 100));
    const xpEarned = Math.max(20, Math.floor(this.score / 50));
    storage.addCurrency(coinsEarned);
    progression.addXP(xpEarned);

    const payload = {
      ...this.buildSummary(),
      isNewBest,
      coinsEarned,
      xpEarned
    };
    if (this.uiCallbacks.onGameOver) this.uiCallbacks.onGameOver(payload);
    if (this.uiCallbacks.onStateChange) this.uiCallbacks.onStateChange(this.state);
  }

  setVictory() {
    if (this.terminalNotified || this.state === GameState.VICTORY || this.state === GameState.GAMEOVER) {
      return;
    }
    this.terminalNotified = true;
    this.state = GameState.VICTORY;
    sound.stopBGM();
    sound.playVictory();
    particles.createConfetti(this.width / 2, this.height / 2, 80);
    storage.incrementStat('totalWins', 1);
    const isNewBest = storage.recordHighScore(this.gameId, this.score);

    const coinsEarned = Math.max(100, Math.floor(this.score / 50));
    const xpEarned = Math.max(150, Math.floor(this.score / 30));
    storage.addCurrency(coinsEarned);
    progression.addXP(xpEarned);

    const payload = {
      ...this.buildSummary(),
      isNewBest,
      coinsEarned,
      xpEarned
    };
    if (this.uiCallbacks.onVictory) this.uiCallbacks.onVictory(payload);
    if (this.uiCallbacks.onStateChange) this.uiCallbacks.onStateChange(this.state);
  }

  stepFrame(deltaSec) {
    const safeDelta = Math.max(0, Math.min(0.25, Number.isFinite(deltaSec) ? deltaSec : 0));
    this.accumulator += safeDelta;

    // Poll hardware gamepad once per frame before substeps.
    input.pollGamepad();

    // Pause toggle should work even when paused (no physics substeps run).
    if (input.consumeActionJustPressed('pause')) {
      this.togglePause();
    }

    let steps = 0;
    while (this.accumulator >= this.timestep && steps < this.maxSubstepsPerFrame) {
      if (this.state === GameState.PLAYING) {
        this.elapsedSec += this.timestep;
        if (this.comboTimer > 0) {
          this.comboTimer -= this.timestep;
          if (this.comboTimer <= 0) this.resetCombo();
        }
        this.update(this.timestep);
        this.camera.update(this.timestep);
        particles.update(1);
        // Only clear edge-triggered inputs after a physics step actually consumed them.
        input.endTick();
      } else {
        // Keep particle bursts alive on Game Over / Victory overlays.
        particles.update(1);
        if (this.state !== GameState.PAUSED) {
          this.camera.update(this.timestep);
        }
      }
      this.accumulator -= this.timestep;
      steps++;
    }

    if (steps === this.maxSubstepsPerFrame) {
      this.accumulator = 0;
    }
  }

  loop(timestamp) {
    if (!this.running) return;

    const delta = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;

    this.stepFrame(delta);

    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.camera.applyTransform(this.ctx);
      this.draw(this.ctx);
      particles.draw(this.ctx);
      this.camera.restoreTransform(this.ctx);
      crt.applyPostFX(this.ctx, this.width, this.height);
    }

    this.animationFrameId = requestAnimationFrame(this.boundLoop);
  }

  update() {
    // Implemented by subclasses
  }

  draw() {
    // Implemented by subclasses
  }

  destroy() {
    this.running = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    sound.stopBGM();
    particles.clear();
    input.resetTransient();
  }
}
