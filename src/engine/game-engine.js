/**
 * Nexus Arcade - Core Game Engine Framework & 2D Camera
 * Standardized Game Loop with Fixed Timestep, Screen Shake, State Management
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
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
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

    // Screen Shake Trauma System
    this.trauma = 0; // 0 to 1
    this.traumaDecay = 1.2;
    this.shakeOffset = new Vec2(0, 0);
  }

  resize(w, h) {
    this.viewportWidth = w;
    this.viewportHeight = h;
  }

  follow(targetVec) {
    this.target = targetVec;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  update(dt = 1 / 60) {
    // Follow target
    if (this.target) {
      const targetX = this.target.x - this.viewportWidth / (2 * this.zoom);
      const targetY = this.target.y - this.viewportHeight / (2 * this.zoom);
      this.pos.x += (targetX - this.pos.x) * (this.smoothness * 60 * dt);
      this.pos.y += (targetY - this.pos.y) * (this.smoothness * 60 * dt);
    }

    // Shake trauma decay
    if (this.trauma > 0) {
      const shakePower = Math.pow(this.trauma, 2);
      const maxAngle = 0.05 * shakePower;
      const maxOffset = 18 * shakePower;

      this.shakeOffset.set(
        (Math.random() * 2 - 1) * maxOffset,
        (Math.random() * 2 - 1) * maxOffset
      );

      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
    } else {
      this.shakeOffset.set(0, 0);
    }
  }

  applyTransform(ctx) {
    ctx.save();
    ctx.translate(
      -this.pos.x + this.shakeOffset.x + (this.viewportWidth * (1 - this.zoom)) / 2,
      -this.pos.y + this.shakeOffset.y + (this.viewportHeight * (1 - this.zoom)) / 2
    );
    ctx.scale(this.zoom, this.zoom);
  }

  restoreTransform(ctx) {
    ctx.restore();
  }

  screenToWorld(screenX, screenY) {
    return new Vec2(
      (screenX - (this.viewportWidth * (1 - this.zoom)) / 2) / this.zoom + this.pos.x,
      (screenY - (this.viewportHeight * (1 - this.zoom)) / 2) / this.zoom + this.pos.y
    );
  }
}

export class BaseGame {
  constructor(gameId, canvas, options = {}) {
    this.gameId = gameId;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;

    this.state = GameState.MENU;
    this.score = 0;
    this.highScore = storage.getHighScore(gameId);
    this.lives = 3;
    this.level = 1;
    this.combo = 0;
    this.comboTimer = 0;

    this.camera = new Camera2D(this.width, this.height);
    this.running = false;
    this.lastTime = 0;
    this.accumulator = 0;
    this.timestep = 1 / 60; // 60hz fixed physics step

    this.bgmTheme = options.bgmTheme || 'arcade';
    this.boundLoop = this.loop.bind(this);
    this.animationFrameId = null;

    this.uiCallbacks = options.uiCallbacks || {};
  }

  init() {
    input.init(this.canvas);
    this.highScore = storage.getHighScore(this.gameId);
    storage.incrementStat('gamesPlayed', 1);
    progression.unlockAchievement('first_blood');
  }

  start() {
    this.running = true;
    this.lastTime = performance.now();
    this.state = GameState.PLAYING;
    sound.startBGM(this.bgmTheme);
    this.animationFrameId = requestAnimationFrame(this.boundLoop);
  }

  pause() {
    if (this.state === GameState.PLAYING) {
      this.state = GameState.PAUSED;
      sound.playClick();
      if (this.uiCallbacks.onPauseChange) this.uiCallbacks.onPauseChange(true);
    }
  }

  resume() {
    if (this.state === GameState.PAUSED) {
      this.state = GameState.PLAYING;
      this.lastTime = performance.now();
      sound.playClick();
      if (this.uiCallbacks.onPauseChange) this.uiCallbacks.onPauseChange(false);
    }
  }

  togglePause() {
    if (this.state === GameState.PLAYING) this.pause();
    else if (this.state === GameState.PAUSED) this.resume();
  }

  addScore(points) {
    const finalPoints = points * (1 + this.combo * 0.1);
    this.score += Math.round(finalPoints);
    if (this.score > this.highScore) {
      this.highScore = this.score;
      storage.recordHighScore(this.gameId, this.score);
    }
    if (this.uiCallbacks.onScoreUpdate) {
      this.uiCallbacks.onScoreUpdate(this.score, this.highScore);
    }
  }

  setGameOver() {
    this.state = GameState.GAMEOVER;
    sound.stopBGM();
    sound.playGameOver();
    storage.incrementStat('totalDeaths', 1);
    storage.recordHighScore(this.gameId, this.score);

    // Give participation coins & XP
    const coinsEarned = Math.max(10, Math.floor(this.score / 100));
    const xpEarned = Math.max(20, Math.floor(this.score / 50));
    storage.addCurrency(coinsEarned);
    progression.addXP(xpEarned);

    if (this.uiCallbacks.onGameOver) {
      this.uiCallbacks.onGameOver({
        score: this.score,
        highScore: this.highScore,
        coinsEarned,
        xpEarned
      });
    }
  }

  setVictory() {
    this.state = GameState.VICTORY;
    sound.stopBGM();
    sound.playVictory();
    particles.createConfetti(this.width / 2, this.height / 2, 80);
    storage.incrementStat('totalWins', 1);
    storage.recordHighScore(this.gameId, this.score);

    const coinsEarned = Math.max(100, Math.floor(this.score / 50));
    const xpEarned = Math.max(150, Math.floor(this.score / 30));
    storage.addCurrency(coinsEarned);
    progression.addXP(xpEarned);

    if (this.uiCallbacks.onVictory) {
      this.uiCallbacks.onVictory({
        score: this.score,
        highScore: this.highScore,
        coinsEarned,
        xpEarned
      });
    }
  }

  loop(timestamp) {
    if (!this.running) return;

    let delta = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;

    // Cap excessive delta (e.g. background tab)
    if (delta > 0.25) delta = 0.25;
    this.accumulator += delta;

    // Check Pause Key
    if (input.isActionJustPressed('pause')) {
      this.togglePause();
    }

    // Fixed timestep update for deterministic physics
    while (this.accumulator >= this.timestep) {
      if (this.state === GameState.PLAYING) {
        this.update(this.timestep);
        this.camera.update(this.timestep);
        particles.update(1);
      }
      this.accumulator -= this.timestep;
    }

    input.update();

    // Render pass
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.draw(this.ctx);
    particles.draw(this.ctx);

    // Apply retro post-fx overlay (scanlines/glow)
    crt.applyPostFX(this.ctx, this.width, this.height);

    this.animationFrameId = requestAnimationFrame(this.boundLoop);
  }

  update(dt) {
    // Override in game implementation
  }

  draw(ctx) {
    // Override in game implementation
  }

  destroy() {
    this.running = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    sound.stopBGM();
    particles.clear();
  }
}
