/**
 * Custom Stage Builder for Cyber Brick Breaker (10x7 grid) and Neon Cyber Snake (28x21 grid).
 * Supports undo/redo history, validation, direct playtest compilation, and base64 share codes.
 */

import { sound } from '../engine/audio.js';

const BRICK_COLS = 10;
const BRICK_ROWS = 7;
const SNAKE_COLS = 28;
const SNAKE_ROWS = 21;

const BRICK_COLORS = {
  '1': '#00ffff',
  '2': '#00ffcc',
  '3': '#ffff00',
  T: '#ff3b30',
  X: '#64748b'
};

export class LevelEditor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    this.width = canvas?.width || 800;
    this.height = canvas?.height || 420;

    this.mode = 'brick-breaker'; // 'brick-breaker' | 'cyber-snake'
    this.selectedTool = '1'; // '1' | '2' | '3' | 'T' | 'X' | 'eraser'
    this.brickGrid = this._emptyGrid(BRICK_ROWS, BRICK_COLS);
    this.snakeGrid = this._emptyGrid(SNAKE_ROWS, SNAKE_COLS);
    this.history = [];
    this.maxHistory = 30;
  }

  _emptyGrid(rows, cols) {
    return Array.from({ length: rows }, () => Array(cols).fill('.'));
  }

  _activeGrid() {
    return this.mode === 'brick-breaker' ? this.brickGrid : this.snakeGrid;
  }

  _activeDimensions() {
    return this.mode === 'brick-breaker'
      ? { rows: BRICK_ROWS, cols: BRICK_COLS }
      : { rows: SNAKE_ROWS, cols: SNAKE_COLS };
  }

  _pushHistory() {
    const grid = this._activeGrid().map(row => [...row]);
    this.history.push({ mode: this.mode, grid });
    if (this.history.length > this.maxHistory) this.history.shift();
  }

  setMode(mode) {
    if (mode !== 'brick-breaker' && mode !== 'cyber-snake') return false;
    this.mode = mode;
    if (mode === 'cyber-snake' && this.selectedTool !== 'eraser') {
      this.selectedTool = 'X';
    }
    sound.playClick();
    this.draw();
    return true;
  }

  setTool(tool) {
    const allowed = new Set(['1', '2', '3', 'T', 'X', 'eraser']);
    if (!allowed.has(tool)) return false;
    this.selectedTool = tool;
    sound.playClick();
    return true;
  }

  setCell(row, col, tool = this.selectedTool) {
    const { rows, cols } = this._activeDimensions();
    if (row < 0 || row >= rows || col < 0 || col >= cols) return false;
    const grid = this._activeGrid();
    // Protect Snake spawn lane (cols 4..9 on row 10)
    if (this.mode === 'cyber-snake' && row === 10 && col >= 4 && col <= 10) return false;

    const nextVal = tool === 'eraser' ? '.' : (this.mode === 'cyber-snake' ? 'X' : tool);
    if (grid[row][col] === nextVal) return false;
    this._pushHistory();
    grid[row][col] = nextVal;
    sound.playClick();
    return true;
  }

  paintAt(canvasX, canvasY) {
    const { rows, cols } = this._activeDimensions();
    const cellW = this.width / cols;
    const cellH = this.height / rows;
    const col = Math.floor(canvasX / cellW);
    const row = Math.floor(canvasY / cellH);
    return this.setCell(row, col);
  }

  undo() {
    const entry = this.history.pop();
    if (!entry) return false;
    if (entry.mode === 'brick-breaker') this.brickGrid = entry.grid;
    else this.snakeGrid = entry.grid;
    sound.playClick();
    return true;
  }

  clear() {
    this._pushHistory();
    if (this.mode === 'brick-breaker') this.brickGrid = this._emptyGrid(BRICK_ROWS, BRICK_COLS);
    else this.snakeGrid = this._emptyGrid(SNAKE_ROWS, SNAKE_COLS);
    sound.playClick();
  }

  compilePlayable(name = 'Custom Stage') {
    if (this.mode === 'brick-breaker') {
      const breakableCount = this.brickGrid.flat().filter(c => c !== '.' && c !== 'X').length;
      if (breakableCount === 0) return null;
      return {
        gameId: 'brick-breaker',
        name,
        grid: this.brickGrid.map(row => row.join(''))
      };
    }

    const obstacles = [];
    for (let r = 0; r < SNAKE_ROWS; r++) {
      for (let c = 0; c < SNAKE_COLS; c++) {
        if (this.snakeGrid[r][c] === 'X') obstacles.push({ x: c, y: r });
      }
    }
    if (obstacles.length === 0) return null;
    return {
      gameId: 'cyber-snake',
      name,
      obstacles,
      portals: [],
      wrapWalls: false
    };
  }

  exportLevelCode() {
    const payload = this.compilePlayable(`Custom ${this.mode}`);
    if (!payload) return '';
    return btoa(JSON.stringify({ v: 2, ...payload }));
  }

  importLevelCode(code) {
    try {
      const parsed = JSON.parse(atob(String(code || '').trim()));
      if (!parsed || typeof parsed !== 'object') return false;
      if (parsed.gameId === 'brick-breaker' && Array.isArray(parsed.grid)) {
        this.mode = 'brick-breaker';
        this.brickGrid = Array.from({ length: BRICK_ROWS }, (_, r) =>
          Array.from({ length: BRICK_COLS }, (__, c) => {
            const ch = parsed.grid[r]?.[c] || '.';
            return ['1', '2', '3', 'T', 'X', '.'].includes(ch) ? ch : '.';
          })
        );
        sound.playPowerup();
        return true;
      }
      if (parsed.gameId === 'cyber-snake' && Array.isArray(parsed.obstacles)) {
        this.mode = 'cyber-snake';
        this.snakeGrid = this._emptyGrid(SNAKE_ROWS, SNAKE_COLS);
        for (const o of parsed.obstacles) {
          if (Number.isInteger(o?.x) && Number.isInteger(o?.y) && o.y >= 0 && o.y < SNAKE_ROWS && o.x >= 0 && o.x < SNAKE_COLS) {
            this.snakeGrid[o.y][o.x] = 'X';
          }
        }
        sound.playPowerup();
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  draw() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.fillStyle = '#060813';
    ctx.fillRect(0, 0, this.width, this.height);

    const { rows, cols } = this._activeDimensions();
    const cellW = this.width / cols;
    const cellH = this.height / rows;
    const grid = this._activeGrid();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellW;
        const y = r * cellH;
        const val = grid[r][c];
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellW, cellH);

        if (this.mode === 'cyber-snake' && r === 10 && c >= 4 && c <= 10) {
          ctx.fillStyle = 'rgba(57, 255, 20, 0.12)';
          ctx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);
        }

        if (val !== '.') {
          ctx.fillStyle = this.mode === 'cyber-snake' ? '#334155' : (BRICK_COLORS[val] || '#00ffff');
          ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
          if (this.mode === 'brick-breaker' && (val === '2' || val === '3' || val === 'T' || val === 'X')) {
            ctx.fillStyle = '#060813';
            ctx.font = 'bold 12px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(val === 'T' ? 'TNT' : val, x + cellW / 2, y + cellH / 2);
          }
        }
      }
    }
  }
}
