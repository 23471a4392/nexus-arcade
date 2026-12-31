/**
 * Neon Cyber Snake (Classic Snake + Time Rewind)
 * Crystal-clear grid arcade classic with glowing neon visuals and 3-second Time Rewind
 * Controls: Arrow Keys / WASD / Swipe. Space/Shift for Speed Boost.
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

const GRID_COLS = 28;
const GRID_ROWS = 21;
const CELL_SIZE = 28;

export class CyberSnake extends BaseGame {
  constructor(canvas, options = {}) {
    super('cyber-snake', canvas, { bgmTheme: 'cyberpunk', ...options });

    this.snake = [];
    this.dir = new Vec2(1, 0);
    this.nextDir = new Vec2(1, 0);
    this.food = new Vec2(10, 10);
    this.goldenFood = null;
    this.goldenTimer = 0;
    this.rewindTokens = 1; // Start with 1 free rewind!

    this.moveTimer = 0;
    this.moveInterval = 0.11; // speed
    this.historyStates = []; // For 3-second Time Rewind
    this.isRewinding = false;
  }

  start() {
    super.start();
    this.score = 0;
    this.rewindTokens = 1;
    this.dir.set(1, 0);
    this.nextDir.set(1, 0);
    this.historyStates = [];
    this.isRewinding = false;

    // Start with 4 segments
    this.snake = [
      new Vec2(8, 10),
      new Vec2(7, 10),
      new Vec2(6, 10),
      new Vec2(5, 10)
    ];

    this._spawnFood();
  }

  _spawnFood() {
    let valid = false;
    while (!valid) {
      const fx = MathUtils.randomInt(1, GRID_COLS - 2);
      const fy = MathUtils.randomInt(1, GRID_ROWS - 2);
      if (!this.snake.some(seg => seg.x === fx && seg.y === fy)) {
        this.food.set(fx, fy);
        valid = true;
      }
    }

    // Chance for Golden Apple
    if (Math.random() < 0.35 && !this.goldenFood) {
      this.goldenFood = new Vec2(MathUtils.randomInt(2, GRID_COLS - 3), MathUtils.randomInt(2, GRID_ROWS - 3));
      this.goldenTimer = 7.0; // 7 seconds before despawn
    }
  }

  update(dt) {
    // 1. Direction Inputs (WASD or Arrow Keys)
    if ((input.isActionJustPressed('up') || input.keys.get('KeyW')) && this.dir.y === 0) {
      this.nextDir.set(0, -1);
    } else if ((input.isActionJustPressed('down') || input.keys.get('KeyS')) && this.dir.y === 0) {
      this.nextDir.set(0, 1);
    } else if ((input.isActionJustPressed('left') || input.keys.get('KeyA')) && this.dir.x === 0) {
      this.nextDir.set(-1, 0);
    } else if ((input.isActionJustPressed('right') || input.keys.get('KeyD')) && this.dir.x === 0) {
      this.nextDir.set(1, 0);
    }

    // 2. Speed Boost on Space / Shift
    const boosting = input.isActionDown('action1') || input.keys.get('ShiftLeft') || input.keys.get('Space');
    const currentInterval = boosting ? this.moveInterval * 0.5 : this.moveInterval;

    // 3. Golden Food Timer
    if (this.goldenFood) {
      this.goldenTimer -= dt;
      if (this.goldenTimer <= 0) {
        this.goldenFood = null;
      }
    }

    // 4. Snake Step Movement Loop
    this.moveTimer += dt;
    if (this.moveTimer >= currentInterval) {
      this.moveTimer = 0;
      this._stepSnake(boosting);
    }
  }

  _stepSnake(boosting) {
    this.dir.copy(this.nextDir);

    // Save history state for Time Rewind
    this.historyStates.push({
      snake: this.snake.map(s => s.clone()),
      dir: this.dir.clone(),
      score: this.score
    });
    if (this.historyStates.length > 30) this.historyStates.shift(); // Keep last 3 seconds

    // Calculate new head position
    const head = this.snake[0];
    const newHead = new Vec2(head.x + this.dir.x, head.y + this.dir.y);

    // Check Wall Collisions
    if (newHead.x < 0 || newHead.x >= GRID_COLS || newHead.y < 0 || newHead.y >= GRID_ROWS) {
      this._handleCrash();
      return;
    }

    // Check Self Tail Collisions
    if (this.snake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
      this._handleCrash();
      return;
    }

    // Move Snake
    this.snake.unshift(newHead);

    // Thruster / Trail Particle
    if (boosting) {
      particles.emit(newHead.x * CELL_SIZE + CELL_SIZE / 2, newHead.y * CELL_SIZE + CELL_SIZE / 2, 2, {
        color: '#00ffff',
        shape: 'spark'
      });
    }

    // Check Food Collision
    if (newHead.x === this.food.x && newHead.y === this.food.y) {
      sound.playCoin();
      this.addScore(100);
      particles.createExplosion(this.food.x * CELL_SIZE + 14, this.food.y * CELL_SIZE + 14, 18, '#00ffff');
      this._spawnFood();
    } else if (this.goldenFood && newHead.x === this.goldenFood.x && newHead.y === this.goldenFood.y) {
      sound.playPowerup();
      this.addScore(500);
      this.rewindTokens++; // Gain an extra rewind token!
      particles.createExplosion(this.goldenFood.x * CELL_SIZE + 14, this.goldenFood.y * CELL_SIZE + 14, 30, '#ffff00');
      particles.createFloatingText(newHead.x * CELL_SIZE, newHead.y * CELL_SIZE, '+500 & REWIND TOKEN!', '#ffff00', 16);
      this.goldenFood = null;
    } else {
      // Pop tail if didn't eat
      this.snake.pop();
    }
  }

  _handleCrash() {
    if (this.rewindTokens > 0 && this.historyStates.length > 10) {
      // Trigger Automatic 3-Second Time Rewind!
      this.rewindTokens--;
      sound.playLaser(200, 800, 0.3);
      this.camera.addTrauma(0.5);

      // Rewind to 15 frames ago
      const rewindState = this.historyStates[0];
      this.snake = rewindState.snake;
      this.dir = rewindState.dir;
      this.nextDir = rewindState.dir;
      this.score = rewindState.score;
      this.historyStates = [];

      particles.createFloatingText(this.width / 2, this.height / 2, '⏳ TIME REWIND SAVED YOU!', '#00ffff', 24);
      return;
    }

    sound.playHit();
    particles.createExplosion(this.snake[0].x * CELL_SIZE, this.snake[0].y * CELL_SIZE, 40, '#ff0055');
    this.setGameOver();
  }

  draw(ctx) {
    // 1. Grid Background
    ctx.fillStyle = '#060813';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.strokeStyle = 'rgba(0, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += CELL_SIZE) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
    }
    for (let y = 0; y < this.height; y += CELL_SIZE) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
    }

    // 2. Normal Cyan Food Orb
    const fx = this.food.x * CELL_SIZE + CELL_SIZE / 2;
    const fy = this.food.y * CELL_SIZE + CELL_SIZE / 2;
    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = '#00ffff';
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Golden Multiplier Apple
    if (this.goldenFood) {
      const gx = this.goldenFood.x * CELL_SIZE + CELL_SIZE / 2;
      const gy = this.goldenFood.y * CELL_SIZE + CELL_SIZE / 2;
      ctx.save();
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ffff00';
      ctx.fillStyle = '#ffff00';
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Snake Body
    this.snake.forEach((seg, idx) => {
      ctx.save();
      const sx = seg.x * CELL_SIZE + 2;
      const sy = seg.y * CELL_SIZE + 2;
      const sz = CELL_SIZE - 4;

      if (idx === 0) {
        // Head
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#39ff14';
        ctx.fillStyle = '#39ff14';
        ctx.fillRect(sx, sy, sz, sz);

        // Eyes
        ctx.fillStyle = '#000000';
        ctx.fillRect(sx + 4, sy + 4, 4, 4);
        ctx.fillRect(sx + sz - 8, sy + 4, 4, 4);
      } else {
        // Body Segment
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#00ffaa';
        ctx.fillStyle = `rgba(0, 255, 170, ${1 - (idx / this.snake.length) * 0.6})`;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.restore();
    });

    // 5. In-Game HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`LENGTH: ${this.snake.length}`, 20, 26);
    ctx.fillText(`REWIND TOKENS: ${'⏳ '.repeat(this.rewindTokens)}`, 160, 26);
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 26);
  }
}
