/**
 * Neon Cyber Snake — grid arcade snake with a 2-slot buffered turn queue,
 * cloned Time Rewind history (no Vec2 aliasing), safe food placement, and swipe support.
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2 } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

export const GRID_COLS = 28;
export const GRID_ROWS = 21;
export const CELL_SIZE = 28;

const DIR_VECTORS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

function isOpposite(a, b) {
  return a.x === -b.x && a.y === -b.y;
}

export class CyberSnake extends BaseGame {
  constructor(canvas, options = {}) {
    super('cyber-snake', canvas, { bgmTheme: 'cyberpunk', comboWindowSec: 3.5, ...options });

    this.cols = options.cols || GRID_COLS;
    this.rows = options.rows || GRID_ROWS;
    this.cellSize = options.cellSize || CELL_SIZE;
    this.wrapWalls = Boolean(options.wrapWalls);
    this.obstacles = Array.isArray(options.obstacles) ? options.obstacles : [];
    this.portals = Array.isArray(options.portals) ? options.portals : [];

    this.snake = [];
    this.dir = new Vec2(1, 0);
    this.turnQueue = [];
    this.food = new Vec2(14, 10);
    this.goldenFood = null;
    this.goldenTimer = 0;
    this.goldenEatenThisRun = 0;
    this.rewindTokens = 2;
    this.rewindCooldown = 0;
    this.rewindFlashTimer = 0;

    this.moveTimer = 0;
    this.baseMoveInterval = this.difficulty === 'easy' ? 0.135 : this.difficulty === 'hard' ? 0.088 : 0.11;
    this.moveInterval = this.baseMoveInterval;
    this.historyStates = [];
    this.foodsEatenThisRun = 0;
  }

  start() {
    super.start();
    this.score = 0;
    this.setLevel(1);
    this.rewindTokens = 2;
    this.rewindCooldown = 0;
    this.rewindFlashTimer = 0;
    this.dir.set(1, 0);
    this.turnQueue = [];
    this.historyStates = [];
    this.foodsEatenThisRun = 0;
    this.goldenEatenThisRun = 0;
    this.goldenFood = null;
    this.goldenTimer = 0;
    this.moveTimer = 0;
    this.moveInterval = this.baseMoveInterval;

    this.snake = [
      new Vec2(8, 10),
      new Vec2(7, 10),
      new Vec2(6, 10),
      new Vec2(5, 10)
    ];

    this._spawnFood();
    this._emitHudUpdates();
  }

  queueDirection(dirName) {
    const candidate = DIR_VECTORS[dirName];
    if (!candidate) return false;
    const reference = this.turnQueue.length > 0 ? this.turnQueue[this.turnQueue.length - 1] : this.dir;
    if (isOpposite(candidate, reference)) return false;
    if (candidate.x === reference.x && candidate.y === reference.y) return false;
    if (this.turnQueue.length < 2) {
      this.turnQueue.push(new Vec2(candidate.x, candidate.y));
      return true;
    }
    return false;
  }

  _isCellOccupied(x, y) {
    if (this.snake.some(seg => seg.x === x && seg.y === y)) return true;
    if (this.obstacles.some(o => o.x === x && o.y === y)) return true;
    if (this.food && this.food.x === x && this.food.y === y) return true;
    if (this.goldenFood && this.goldenFood.x === x && this.goldenFood.y === y) return true;
    return false;
  }

  _pickFreeCell() {
    const free = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this._isCellOccupied(x, y)) free.push({ x, y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  _spawnFood() {
    const cell = this._pickFreeCell();
    if (!cell) {
      storage.recordRun(this.buildSummary(), true);
      this.setVictory();
      return;
    }
    this.food.set(cell.x, cell.y);

    if (Math.random() < 0.3 && !this.goldenFood) {
      const goldCell = this._pickFreeCell();
      if (goldCell) {
        this.goldenFood = new Vec2(goldCell.x, goldCell.y);
        this.goldenTimer = 8.0;
      }
    }
  }

  update(dt) {
    if (this.rewindCooldown > 0) this.rewindCooldown = Math.max(0, this.rewindCooldown - dt);
    if (this.rewindFlashTimer > 0) this.rewindFlashTimer = Math.max(0, this.rewindFlashTimer - dt);

    // Queue inputs so quick UP->LEFT corners execute cleanly on consecutive ticks.
    if (input.isActionJustPressed('up')) this.queueDirection('up');
    else if (input.isActionJustPressed('down')) this.queueDirection('down');
    else if (input.isActionJustPressed('left')) this.queueDirection('left');
    else if (input.isActionJustPressed('right')) this.queueDirection('right');

    const swipe = input.consumeSwipe();
    if (swipe) this.queueDirection(swipe);

    // Manual rewind trigger on R / Q
    if (input.isActionJustPressed('action4') && this.rewindTokens > 0 && this.historyStates.length >= 3 && this.rewindCooldown <= 0) {
      this._performRewind();
      return;
    }

    const boosting = input.isActionDown('action1') || input.isActionDown('action2');
    const currentInterval = boosting ? Math.max(0.042, this.moveInterval * 0.55) : this.moveInterval;

    if (this.goldenFood) {
      this.goldenTimer -= dt;
      if (this.goldenTimer <= 0) this.goldenFood = null;
    }

    this.moveTimer += dt;
    if (this.moveTimer >= currentInterval) {
      this.moveTimer = 0;
      this._stepSnake(boosting);
    }
  }

  _stepSnake(boosting = false) {
    if (this.turnQueue.length > 0) {
      const next = this.turnQueue.shift();
      if (!isOpposite(next, this.dir)) this.dir.copy(next);
    }

    // Clone every Vec2 so rewind snapshots stay isolated from later mutations.
    this.historyStates.push({
      snake: this.snake.map(s => s.clone()),
      dir: this.dir.clone(),
      score: this.score
    });
    if (this.historyStates.length > 35) this.historyStates.shift();

    const head = this.snake[0];
    let nx = head.x + this.dir.x;
    let ny = head.y + this.dir.y;

    if (this.wrapWalls) {
      nx = (nx + this.cols) % this.cols;
      ny = (ny + this.rows) % this.rows;
    } else if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) {
      this._handleCrash();
      return;
    }

    // Portal warp
    const portal = this.portals.find(p => p.x === nx && p.y === ny);
    if (portal) {
      nx = portal.toX;
      ny = portal.toY;
      sound.playPowerup();
      progression.unlockAchievement('cs_portal_jumper');
      particles.emit(nx * this.cellSize + this.cellSize / 2, ny * this.cellSize + this.cellSize / 2, 10, { color: '#a855f7', shape: 'ring' });
    }

    if (this.obstacles.some(o => o.x === nx && o.y === ny)) {
      this._handleCrash();
      return;
    }

    // Exclude current tail tip if not growing on this tick
    const willEatNormal = nx === this.food.x && ny === this.food.y;
    const willEatGolden = Boolean(this.goldenFood && nx === this.goldenFood.x && ny === this.goldenFood.y);
    const bodyToCheck = willEatNormal || willEatGolden ? this.snake : this.snake.slice(0, -1);
    if (bodyToCheck.some(seg => seg.x === nx && seg.y === ny)) {
      this._handleCrash();
      return;
    }

    this.snake.unshift(new Vec2(nx, ny));

    if (boosting) {
      particles.emit(
        nx * this.cellSize + this.cellSize / 2,
        ny * this.cellSize + this.cellSize / 2,
        2,
        { color: '#00ffff', shape: 'spark' }
      );
    }

    if (willEatNormal) {
      sound.playCoin();
      this.foodsEatenThisRun++;
      this.runMetrics.foodsEaten++;
      this.incrementCombo(1);
      this.addScore(100);
      storage.incrementStat('foodsEaten', 1);
      progression.updateQuestProgress('q_cs_orbs', 1);
      progression.updateQuestProgress('q_cs_score', 100);
      // Gradually speed up every 5 orbs eaten
      this.moveInterval = Math.max(0.068, this.baseMoveInterval - Math.floor(this.foodsEatenThisRun / 5) * 0.006);
      this.setLevel(1 + Math.floor(this.foodsEatenThisRun / 8));
      particles.createExplosion(nx * this.cellSize + this.cellSize / 2, ny * this.cellSize + this.cellSize / 2, 16, '#00ffff');
      if (this.snake.length >= 20) progression.unlockAchievement('cs_length_20');
      if (this.snake.length >= 50) progression.unlockAchievement('cs_length_50');
      if (this.score >= 10000) progression.unlockAchievement('cs_score_10k');
      this._spawnFood();
    } else if (willEatGolden) {
      sound.playPowerup();
      this.goldenEatenThisRun++;
      this.runMetrics.foodsEaten++;
      this.incrementCombo(2);
      this.addScore(450);
      this.rewindTokens = Math.min(5, this.rewindTokens + 1);
      progression.updateQuestProgress('q_cs_orbs', 1);
      progression.updateQuestProgress('q_cs_score', 450);
      if (this.goldenEatenThisRun >= 5) progression.unlockAchievement('cs_golden_feast');
      if (this.score >= 10000) progression.unlockAchievement('cs_score_10k');
      particles.createExplosion(nx * this.cellSize + this.cellSize / 2, ny * this.cellSize + this.cellSize / 2, 26, '#facc15');
      particles.createFloatingText(nx * this.cellSize + 14, ny * this.cellSize, '+450 & REWIND!', '#facc15', 14);
      this.goldenFood = null;
    } else {
      this.snake.pop();
    }
  }

  _performRewind() {
    const stepsBack = Math.min(this.historyStates.length, 15);
    const rewindState = this.historyStates[this.historyStates.length - stepsBack];
    if (!rewindState) return false;

    this.rewindTokens--;
    this.rewindCooldown = 0.8;
    this.rewindFlashTimer = 0.5;
    this.runMetrics.rewindsUsed++;
    storage.incrementStat('rewindsUsed', 1);
    progression.unlockAchievement('cs_first_rewind');

    this.snake = rewindState.snake.map(s => s.clone());
    this.dir = rewindState.dir.clone();
    this.turnQueue = [];
    this.score = rewindState.score;
    this.historyStates = [];

    sound.playLaser(220, 860, 0.25);
    this.camera.addTrauma(0.35);
    particles.createFloatingText(this.width / 2, this.height / 2, 'TIME REWIND!', '#00ffff', 22);
    return true;
  }

  _handleCrash() {
    if (this.rewindTokens > 0 && this.historyStates.length >= 3) {
      this._performRewind();
      return;
    }

    sound.playHit();
    this.camera.addTrauma(0.5);
    const head = this.snake[0];
    if (head) {
      particles.createExplosion(head.x * this.cellSize + 14, head.y * this.cellSize + 14, 34, '#ff0055');
    }
    storage.recordRun(this.buildSummary(), false);
    progression.evaluateGlobalMilestones();
    this.setGameOver();
  }

  draw(ctx) {
    ctx.fillStyle = this.rewindFlashTimer > 0 ? '#0d1b2a' : '#060813';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.strokeStyle = 'rgba(0, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.cols * this.cellSize; x += this.cellSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.rows * this.cellSize); ctx.stroke();
    }
    for (let y = 0; y <= this.rows * this.cellSize; y += this.cellSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.cols * this.cellSize, y); ctx.stroke();
    }

    // Obstacles
    for (const o of this.obstacles) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#ff0055';
      ctx.lineWidth = 1.5;
      ctx.fillRect(o.x * this.cellSize + 1, o.y * this.cellSize + 1, this.cellSize - 2, this.cellSize - 2);
      ctx.strokeRect(o.x * this.cellSize + 1, o.y * this.cellSize + 1, this.cellSize - 2, this.cellSize - 2);
    }

    // Portals
    for (const p of this.portals) {
      ctx.save();
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#a855f7';
      ctx.beginPath();
      ctx.arc(p.x * this.cellSize + this.cellSize / 2, p.y * this.cellSize + this.cellSize / 2, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Normal food orb
    const fx = this.food.x * this.cellSize + this.cellSize / 2;
    const fy = this.food.y * this.cellSize + this.cellSize / 2;
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = '#00ffff';
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Golden bonus apple
    if (this.goldenFood) {
      const gx = this.goldenFood.x * this.cellSize + this.cellSize / 2;
      const gy = this.goldenFood.y * this.cellSize + this.cellSize / 2;
      ctx.save();
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#facc15';
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Snake segments
    this.snake.forEach((seg, idx) => {
      const sx = seg.x * this.cellSize + 2;
      const sy = seg.y * this.cellSize + 2;
      const sz = this.cellSize - 4;
      ctx.save();
      if (idx === 0) {
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#39ff14';
        ctx.fillStyle = '#39ff14';
        ctx.fillRect(sx, sy, sz, sz);
        ctx.fillStyle = '#050810';
        const eyeOffsetX = this.dir.x > 0 ? 14 : this.dir.x < 0 ? 4 : 6;
        const eyeOffsetY = this.dir.y > 0 ? 14 : this.dir.y < 0 ? 4 : 6;
        ctx.fillRect(sx + eyeOffsetX, sy + eyeOffsetY, 4, 4);
      } else {
        const fade = Math.max(0.32, 1 - (idx / this.snake.length) * 0.65);
        ctx.fillStyle = `rgba(0, 255, 170, ${fade})`;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.restore();
    });

    // HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`LENGTH ${this.snake.length}`, 20, 24);
    ctx.fillText(`REWINDS: ${this.rewindTokens} (R)`, 140, 24);
    ctx.fillText(`LVL ${this.level}`, 290, 24);
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 24);
  }
}
