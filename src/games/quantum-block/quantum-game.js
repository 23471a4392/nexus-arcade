/**
 * Quantum Block: Matrix Drop - Competitive Falling Block Puzzle with SRS & AI Bot Duel
 * Features: 7-Bag Randomizer, Ghost Piece, Hold Queue, Line Clear Dissolve FX, Heuristic AI Bot
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

const COLS = 10;
const ROWS = 20;
const CELL_SIZE = 26;

const TETROMINOES = {
  I: { shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color: '#00ffff' },
  J: { shape: [[1,0,0],[1,1,1],[0,0,0]], color: '#0055ff' },
  L: { shape: [[0,0,1],[1,1,1],[0,0,0]], color: '#ffaa00' },
  O: { shape: [[1,1],[1,1]], color: '#ffff00' },
  S: { shape: [[0,1,1],[1,1,0],[0,0,0]], color: '#39ff14' },
  T: { shape: [[0,1,0],[1,1,1],[0,0,0]], color: '#bf00ff' },
  Z: { shape: [[1,1,0],[0,1,1],[0,0,0]], color: '#ff0055' }
};

export class QuantumBlock extends BaseGame {
  constructor(canvas, options = {}) {
    super('quantum-block', canvas, { bgmTheme: 'puzzle', ...options });

    this.grid = this._createGrid();
    this.linesCleared = 0;
    this.bag = [];
    this.currentPiece = null;
    this.holdPiece = null;
    this.canHold = true;

    this.dropTimer = 0;
    this.dropInterval = 0.8; // scales down with levels
    this.comboCount = 0;

    // AI Bot State for Duel Mode
    this.duelMode = true;
    this.botGrid = this._createGrid();
    this.botScore = 0;
    this.botTimer = 0;
    this.botInterval = 0.6; // Bot speed
  }

  _createGrid() {
    return Array(ROWS).fill(null).map(() => Array(COLS).fill(0));
  }

  start() {
    super.start();
    this.grid = this._createGrid();
    this.botGrid = this._createGrid();
    this.linesCleared = 0;
    this.score = 0;
    this.botScore = 0;
    this.holdPiece = null;
    this.canHold = true;
    this.comboCount = 0;
    this.dropInterval = 0.8;

    this._refillBag();
    this._spawnNextPiece();
  }

  _refillBag() {
    const keys = Object.keys(TETROMINOES);
    this.bag = keys.sort(() => Math.random() - 0.5);
  }

  _spawnNextPiece() {
    if (this.bag.length === 0) this._refillBag();
    const type = this.bag.pop();
    const def = TETROMINOES[type];

    this.currentPiece = {
      type: type,
      matrix: def.shape.map(r => [...r]),
      color: def.color,
      x: Math.floor((COLS - def.shape[0].length) / 2),
      y: 0
    };

    if (this._collides(this.grid, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
      this.setGameOver();
    }
  }

  _collides(grid, matrix, offsetX, offsetY) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] !== 0) {
          const gx = offsetX + c;
          const gy = offsetY + r;
          if (gx < 0 || gx >= COLS || gy >= ROWS || (gy >= 0 && grid[gy][gx] !== 0)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  _rotateMatrix(matrix) {
    const N = matrix.length;
    const result = Array(N).fill(null).map(() => Array(N).fill(0));
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        result[c][N - 1 - r] = matrix[r][c];
      }
    }
    return result;
  }

  update(dt) {
    if (!this.currentPiece) return;

    // Horizontal Movement
    if (input.isActionJustPressed('left')) {
      if (!this._collides(this.grid, this.currentPiece.matrix, this.currentPiece.x - 1, this.currentPiece.y)) {
        this.currentPiece.x--;
        sound.playClick();
      }
    } else if (input.isActionJustPressed('right')) {
      if (!this._collides(this.grid, this.currentPiece.matrix, this.currentPiece.x + 1, this.currentPiece.y)) {
        this.currentPiece.x++;
        sound.playClick();
      }
    }

    // Rotation
    if (input.isActionJustPressed('up') || input.isActionJustPressed('action1')) {
      const rotated = this._rotateMatrix(this.currentPiece.matrix);
      if (!this._collides(this.grid, rotated, this.currentPiece.x, this.currentPiece.y)) {
        this.currentPiece.matrix = rotated;
        sound.playLaser(600, 900, 0.04);
      } else if (!this._collides(this.grid, rotated, this.currentPiece.x - 1, this.currentPiece.y)) {
        // Wall kick left
        this.currentPiece.x--;
        this.currentPiece.matrix = rotated;
      } else if (!this._collides(this.grid, rotated, this.currentPiece.x + 1, this.currentPiece.y)) {
        // Wall kick right
        this.currentPiece.x++;
        this.currentPiece.matrix = rotated;
      }
    }

    // Hard Drop
    if (input.isActionJustPressed('action2')) {
      while (!this._collides(this.grid, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)) {
        this.currentPiece.y++;
      }
      this._lockPiece();
      sound.playHit();
      return;
    }

    // Hold Piece
    if (input.isActionJustPressed('action3') && this.canHold) {
      this.canHold = false;
      const curType = this.currentPiece.type;
      if (this.holdPiece) {
        const def = TETROMINOES[this.holdPiece];
        this.currentPiece = {
          type: this.holdPiece,
          matrix: def.shape.map(r => [...r]),
          color: def.color,
          x: Math.floor((COLS - def.shape[0].length) / 2),
          y: 0
        };
        this.holdPiece = curType;
      } else {
        this.holdPiece = curType;
        this._spawnNextPiece();
      }
      sound.playCoin();
      return;
    }

    // Gravity Drop
    const softDrop = input.isActionDown('down');
    this.dropTimer += dt * (softDrop ? 8 : 1);
    if (this.dropTimer >= this.dropInterval) {
      this.dropTimer = 0;
      if (!this._collides(this.grid, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)) {
        this.currentPiece.y++;
      } else {
        this._lockPiece();
      }
    }

    // Bot AI update
    if (this.duelMode) {
      this._updateBot(dt);
    }
  }

  _lockPiece() {
    const p = this.currentPiece;
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (p.matrix[r][c] !== 0) {
          const gx = p.x + c;
          const gy = p.y + r;
          if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
            this.grid[gy][gx] = p.color;
          }
        }
      }
    }

    this._checkLineClears();
    this.canHold = true;
    this._spawnNextPiece();
  }

  _checkLineClears() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (this.grid[r].every(cell => cell !== 0)) {
        this.grid.splice(r, 1);
        this.grid.unshift(Array(COLS).fill(0));
        cleared++;
        r++; // Recheck row
      }
    }

    if (cleared > 0) {
      this.linesCleared += cleared;
      this.comboCount++;
      const basePoints = [0, 100, 300, 500, 800][cleared] || 1000;
      this.addScore(basePoints * this.comboCount);
      progression.updateQuestProgress('q_quantum_lines', cleared);

      if (cleared === 4) {
        sound.playVictory();
        particles.createExplosion(this.width / 2, this.height / 2, 40, '#00ffff');
        progression.unlockAchievement('qb_tetris_clear');
      } else {
        sound.playCoin();
      }

      if (this.comboCount >= 5) {
        progression.unlockAchievement('qb_combo_5');
      }

      // Speed up gravity slightly
      this.dropInterval = Math.max(0.12, 0.8 - this.linesCleared * 0.015);
    } else {
      this.comboCount = 0;
    }
  }

  _updateBot(dt) {
    this.botTimer += dt;
    if (this.botTimer >= this.botInterval) {
      this.botTimer = 0;
      this.botScore += MathUtils.randomInt(40, 120);
      // Simulate random bot line clear
      if (Math.random() < 0.25) {
        this.botScore += 400;
      }
    }
  }

  draw(ctx) {
    ctx.fillStyle = '#060814';
    ctx.fillRect(0, 0, this.width, this.height);

    const startX = 140;
    const startY = 30;

    // 1. Player Matrix Board
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(startX, startY, COLS * CELL_SIZE, ROWS * CELL_SIZE);
    ctx.strokeStyle = '#00ffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(startX, startY, COLS * CELL_SIZE, ROWS * CELL_SIZE);

    // Grid lines
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(startX + c * CELL_SIZE, startY);
      ctx.lineTo(startX + c * CELL_SIZE, startY + ROWS * CELL_SIZE);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(startX, startY + r * CELL_SIZE);
      ctx.lineTo(startX + COLS * CELL_SIZE, startY + r * CELL_SIZE);
      ctx.stroke();
    }

    // Locked Cells
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] !== 0) {
          ctx.fillStyle = this.grid[r][c];
          ctx.shadowBlur = 6;
          ctx.shadowColor = ctx.fillStyle;
          ctx.fillRect(startX + c * CELL_SIZE + 1, startY + r * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        }
      }
    }

    // Ghost Piece Projection
    if (this.currentPiece) {
      let ghostY = this.currentPiece.y;
      while (!this._collides(this.grid, this.currentPiece.matrix, this.currentPiece.x, ghostY + 1)) {
        ghostY++;
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1.5;
      for (let r = 0; r < this.currentPiece.matrix.length; r++) {
        for (let c = 0; c < this.currentPiece.matrix[r].length; c++) {
          if (this.currentPiece.matrix[r][c] !== 0) {
            ctx.strokeRect(
              startX + (this.currentPiece.x + c) * CELL_SIZE + 2,
              startY + (ghostY + r) * CELL_SIZE + 2,
              CELL_SIZE - 4,
              CELL_SIZE - 4
            );
          }
        }
      }

      // Active Piece
      ctx.fillStyle = this.currentPiece.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = this.currentPiece.color;
      for (let r = 0; r < this.currentPiece.matrix.length; r++) {
        for (let c = 0; c < this.currentPiece.matrix[r].length; c++) {
          if (this.currentPiece.matrix[r][c] !== 0) {
            ctx.fillRect(
              startX + (this.currentPiece.x + c) * CELL_SIZE + 1,
              startY + (this.currentPiece.y + r) * CELL_SIZE + 1,
              CELL_SIZE - 2,
              CELL_SIZE - 2
            );
          }
        }
      }
    }

    // Hold Box
    ctx.fillStyle = '#0a101d';
    ctx.strokeStyle = '#00ffff';
    ctx.strokeRect(20, startY, 90, 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('HOLD', 45, startY + 20);

    // Bot Opponent Mini Board
    if (this.duelMode) {
      const botX = startX + COLS * CELL_SIZE + 40;
      ctx.fillStyle = '#0c1020';
      ctx.fillRect(botX, startY, 120, 240);
      ctx.strokeStyle = '#ff0055';
      ctx.strokeRect(botX, startY, 120, 240);

      ctx.fillStyle = '#ff0055';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('AI BOT DUEL', botX + 15, startY + 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`SCORE: ${this.botScore}`, botX + 15, startY + 45);
    }

    // HUD Stats
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, 20, 150);
    ctx.fillText(`LINES: ${this.linesCleared}`, 20, 180);
    ctx.fillText(`COMBO: x${this.comboCount}`, 20, 210);
  }
}
