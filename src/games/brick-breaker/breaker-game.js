/**
 * Cyber Brick Breaker (Neon Arkanoid)
 * Crystal-clear, responsive paddle & ball brick breaking game
 * Controls: Mouse move / Left-Right / A-D. Space or Click to launch ball.
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils, Collision2D, AABB } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

export class BrickBreaker extends BaseGame {
  constructor(canvas, options = {}) {
    super('brick-breaker', canvas, { bgmTheme: 'arcade', ...options });

    this.paddle = {
      x: this.width / 2,
      y: this.height - 35,
      width: 120,
      height: 14,
      speed: 600,
      laserTimer: 0,
      hasLasers: false
    };

    this.balls = [];
    this.bricks = [];
    this.powerups = [];
    this.lasers = [];
    this.bottomShield = false;
    this.shieldTimer = 0;

    this.ballAttached = true;
    this.lives = 3;
    this.stage = 1;
    this.maxStages = 5;
  }

  start() {
    super.start();
    this.lives = 3;
    this.score = 0;
    this.stage = 1;
    this._loadStage(this.stage);
  }

  _loadStage(stageNum) {
    this.bricks = [];
    this.powerups = [];
    this.lasers = [];
    this.balls = [];
    this.paddle.width = 120;
    this.paddle.hasLasers = false;
    this.bottomShield = false;
    this.ballAttached = true;

    // Reset Ball on paddle
    this.balls.push({
      pos: new Vec2(this.paddle.x, this.paddle.y - 12),
      vel: new Vec2(0, 0),
      radius: 7,
      speed: 420 + (stageNum - 1) * 30,
      fireball: false
    });

    const rows = 5 + stageNum;
    const cols = 10;
    const brickW = 68;
    const brickH = 20;
    const startX = (this.width - cols * (brickW + 8)) / 2 + brickW / 2;
    const startY = 60;

    const colors = ['#ff0055', '#ffaa00', '#ffff00', '#00ffcc', '#00ffff', '#bf00ff'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Skip some bricks in later stages for custom stage shapes
        if (stageNum === 2 && (r + c) % 2 === 1) continue;
        if (stageNum === 3 && (c === 0 || c === cols - 1) && r > 2) continue;

        const bx = startX + c * (brickW + 8);
        const by = startY + r * (brickH + 8);
        const color = colors[r % colors.length];
        const hp = (stageNum >= 3 && r === 0) ? 2 : 1;

        this.bricks.push({
          box: new AABB(bx - brickW / 2, by - brickH / 2, brickW, brickH),
          color: color,
          hp: hp,
          maxHp: hp,
          points: hp * 100
        });
      }
    }
  }

  _launchBall() {
    if (this.ballAttached && this.balls.length > 0) {
      this.ballAttached = false;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
      this.balls[0].vel.set(Math.cos(angle) * this.balls[0].speed, Math.sin(angle) * this.balls[0].speed);
      sound.playLaser(600, 1000, 0.08);
    }
  }

  update(dt) {
    // 1. Paddle Movement via Mouse or Keyboard (WASD / Arrows)
    const axis = input.getAxisVector();
    if (Math.abs(axis.x) > 0.1) {
      this.paddle.x += axis.x * this.paddle.speed * dt;
    } else if (input.mouse.x > 0) {
      // Follow mouse X smoothly
      this.paddle.x += (input.mouse.x - this.paddle.x) * 0.35;
    }

    // Clamp paddle to screen boundaries
    this.paddle.x = MathUtils.clamp(this.paddle.x, this.paddle.width / 2, this.width - this.paddle.width / 2);

    // 2. Launch Ball on Space / Click
    if (this.ballAttached) {
      if (this.balls.length > 0) {
        this.balls[0].pos.set(this.paddle.x, this.paddle.y - 12);
      }
      if (input.isActionJustPressed('action1') || input.isActionJustPressed('up') || input.mouse.justPressed) {
        this._launchBall();
      }
      return;
    }

    // 3. Laser Cannons on Paddle (if powerup active)
    if (this.paddle.hasLasers) {
      this.paddle.laserTimer -= dt;
      if (this.paddle.laserTimer <= 0) {
        this.paddle.laserTimer = 0.25;
        this.lasers.push({ x: this.paddle.x - this.paddle.width / 2 + 8, y: this.paddle.y - 10, velY: -650 });
        this.lasers.push({ x: this.paddle.x + this.paddle.width / 2 - 8, y: this.paddle.y - 10, velY: -650 });
        sound.playLaser(1200, 700, 0.04);
      }
    }

    // 4. Update Lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.y += l.velY * dt;

      // Check hit against bricks
      for (let j = this.bricks.length - 1; j >= 0; j--) {
        const b = this.bricks[j];
        if (b.box.contains(l.x, l.y)) {
          this._hitBrick(b, j);
          this.lasers.splice(i, 1);
          break;
        }
      }

      if (l.y < -10) this.lasers.splice(i, 1);
    }

    // 5. Update Balls
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.pos.add(Vec2.scale(b.vel, dt));

      // Wall Collisions (Left / Right / Top)
      if (b.pos.x - b.radius < 0) {
        b.pos.x = b.radius;
        b.vel.x *= -1;
        sound.playClick();
      } else if (b.pos.x + b.radius > this.width) {
        b.pos.x = this.width - b.radius;
        b.vel.x *= -1;
        sound.playClick();
      }

      if (b.pos.y - b.radius < 0) {
        b.pos.y = b.radius;
        b.vel.y *= -1;
        sound.playClick();
      }

      // Bottom boundary or shield
      if (b.pos.y + b.radius > this.height) {
        if (this.bottomShield) {
          b.pos.y = this.height - b.radius - 4;
          b.vel.y *= -1;
          this.bottomShield = false;
          sound.playHit();
          particles.createExplosion(b.pos.x, this.height - 10, 20, '#00ffff');
        } else {
          // Ball lost
          this.balls.splice(i, 1);
          continue;
        }
      }

      // Paddle Collision
      const paddleBox = new AABB(
        this.paddle.x - this.paddle.width / 2,
        this.paddle.y - this.paddle.height / 2,
        this.paddle.width,
        this.paddle.height
      );

      if (Collision2D.circleAABB(b.pos.x, b.pos.y, b.radius, paddleBox) && b.vel.y > 0) {
        // Angle deflection based on where ball hits paddle
        const hitOffset = (b.pos.x - this.paddle.x) / (this.paddle.width / 2); // -1 to 1
        const maxAngle = Math.PI * 0.38; // 68 degrees
        const newAngle = -Math.PI / 2 + hitOffset * maxAngle;

        b.vel.set(Math.cos(newAngle) * b.speed, Math.sin(newAngle) * b.speed);
        b.pos.y = this.paddle.y - this.paddle.height / 2 - b.radius - 1;
        sound.playJump();
        particles.emit(b.pos.x, b.pos.y, 4, { color: '#00ffff', shape: 'spark' });
      }

      // Brick Collisions
      for (let j = this.bricks.length - 1; j >= 0; j--) {
        const brk = this.bricks[j];
        if (Collision2D.circleAABB(b.pos.x, b.pos.y, b.radius, brk.box)) {
          if (!b.fireball) {
            // Reflect ball
            const overlap = brk.box.getOverlap(new AABB(b.pos.x - b.radius, b.pos.y - b.radius, b.radius * 2, b.radius * 2));
            if (overlap) {
              if (overlap.x < overlap.y) b.vel.x *= -1;
              else b.vel.y *= -1;
            }
          }
          this._hitBrick(brk, j);
          break;
        }
      }
    }

    // 6. Check All Balls Lost
    if (this.balls.length === 0) {
      this.lives--;
      sound.playHit();
      this.camera.addTrauma(0.4);

      if (this.lives <= 0) {
        this.setGameOver();
      } else {
        // Reset Ball
        this.ballAttached = true;
        this.balls.push({
          pos: new Vec2(this.paddle.x, this.paddle.y - 12),
          vel: new Vec2(0, 0),
          radius: 7,
          speed: 420 + (this.stage - 1) * 30,
          fireball: false
        });
      }
    }

    // 7. Update Falling Powerups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.y += 150 * dt;

      // Catch powerup with paddle
      if (
        p.y + 10 >= this.paddle.y - this.paddle.height / 2 &&
        p.y - 10 <= this.paddle.y + this.paddle.height / 2 &&
        p.x >= this.paddle.x - this.paddle.width / 2 &&
        p.x <= this.paddle.x + this.paddle.width / 2
      ) {
        this._applyPowerup(p.type);
        this.powerups.splice(i, 1);
        continue;
      }

      if (p.y > this.height + 20) {
        this.powerups.splice(i, 1);
      }
    }

    // 8. Check Stage Cleared
    if (this.bricks.length === 0) {
      sound.playVictory();
      this.addScore(2000 * this.stage);
      particles.createConfetti(this.width / 2, this.height / 2, 60);

      if (this.stage >= this.maxStages) {
        this.setVictory();
      } else {
        this.stage++;
        this._loadStage(this.stage);
      }
    }
  }

  _hitBrick(brick, index) {
    brick.hp--;
    sound.playCoin();
    particles.createExplosion(brick.box.centerX, brick.box.centerY, 12, brick.color);

    if (brick.hp <= 0) {
      this.addScore(brick.points);
      this.bricks.splice(index, 1);

      // Power-up Drop Chance
      if (Math.random() < 0.22) {
        const types = ['multiball', 'lasers', 'wide', 'fireball', 'shield'];
        this.powerups.push({
          x: brick.box.centerX,
          y: brick.box.centerY,
          type: MathUtils.randomChoice(types)
        });
      }
    }
  }

  _applyPowerup(type) {
    sound.playPowerup();
    if (type === 'multiball') {
      const current = this.balls[0] || { pos: new Vec2(this.paddle.x, this.paddle.y - 12), speed: 450 };
      for (let i = 0; i < 2; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
        this.balls.push({
          pos: current.pos.clone(),
          vel: new Vec2(Math.cos(angle) * current.speed, Math.sin(angle) * current.speed),
          radius: 7,
          speed: current.speed,
          fireball: false
        });
      }
      particles.createFloatingText(this.paddle.x, this.paddle.y - 20, 'MULTI-BALL x3', '#00ffff');
    } else if (type === 'lasers') {
      this.paddle.hasLasers = true;
      this.paddle.laserTimer = 0.2;
      particles.createFloatingText(this.paddle.x, this.paddle.y - 20, 'LASER CANNONS', '#ff0055');
    } else if (type === 'wide') {
      this.paddle.width = Math.min(200, this.paddle.width + 40);
      particles.createFloatingText(this.paddle.x, this.paddle.y - 20, 'WIDE PADDLE', '#39ff14');
    } else if (type === 'fireball') {
      this.balls.forEach(b => { b.fireball = true; });
      particles.createFloatingText(this.paddle.x, this.paddle.y - 20, 'FIREBALL BURST', '#ffaa00');
    } else if (type === 'shield') {
      this.bottomShield = true;
      particles.createFloatingText(this.paddle.x, this.paddle.y - 20, 'SAFETY SHIELD', '#00ffff');
    }
  }

  draw(ctx) {
    // 1. Dark Neon Background
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, this.width, this.height);

    // Grid accent lines
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
    }
    for (let y = 0; y < this.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
    }

    // 2. Safety Bottom Shield
    if (this.bottomShield) {
      ctx.fillStyle = '#00ffff';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#00ffff';
      ctx.fillRect(0, this.height - 4, this.width, 4);
    }

    // 3. Bricks
    for (const b of this.bricks) {
      ctx.save();
      ctx.shadowBlur = 8;
      ctx.shadowColor = b.color;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.box.x, b.box.y, b.box.width, b.box.height);

      // Inner highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(b.box.x + 2, b.box.y + 2, b.box.width - 4, 3);
      ctx.restore();
    }

    // 4. Powerups Falling
    for (const p of this.powerups) {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ffff00';
      ctx.fillStyle = '#ffff00';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#000';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.type[0].toUpperCase(), p.x, p.y);
      ctx.restore();
    }

    // 5. Lasers
    for (const l of this.lasers) {
      ctx.fillStyle = '#ff0055';
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#ff0055';
      ctx.fillRect(l.x - 2, l.y, 4, 12);
    }

    // 6. Paddle
    ctx.save();
    ctx.translate(this.paddle.x, this.paddle.y);
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = '#00ffff';
    ctx.fillRect(-this.paddle.width / 2, -this.paddle.height / 2, this.paddle.width, this.paddle.height);

    // Glowing core
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-this.paddle.width / 2 + 10, -2, this.paddle.width - 20, 4);
    ctx.restore();

    // 7. Balls
    for (const b of this.balls) {
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = b.fireball ? '#ffaa00' : '#ffffff';
      ctx.fillStyle = b.fireball ? '#ff5500' : '#ffffff';
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Launch prompt if attached
    if (this.ballAttached) {
      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 16px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ CLICK OR PRESS SPACE TO LAUNCH BALL ⚡', this.width / 2, this.height - 70);
    }

    // 9. In-Game HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`STAGE: ${this.stage}/${this.maxStages}`, 20, 26);
    ctx.fillText(`LIVES: ${'❤️ '.repeat(Math.max(0, this.lives))}`, 160, 26);
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 26);
  }
}
