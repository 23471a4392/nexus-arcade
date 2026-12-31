/**
 * Cyber Brick Breaker — paddle-and-ball arcade engine with swept collision sub-stepping,
 * power-up timers, anti-deadlock vertical velocity guard, combo scoring, and boss/world hooks.
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils, Collision2D, AABB } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

const POWERUP_DURATIONS = {
  lasers: 10,
  fireball: 8,
  slow: 8,
  sticky: 12,
  doubleScore: 10
};

const BRICK_COLORS = {
  1: '#00ffff',
  2: '#00ffcc',
  3: '#ffff00',
  4: '#ff8800',
  5: '#ff0055'
};

export const POWERUP_DEFS = {
  multiball: { label: 'M', color: '#00ffff', title: 'MULTI-BALL x3' },
  lasers: { label: 'L', color: '#ff0055', title: 'LASER CANNONS' },
  wide: { label: 'W', color: '#39ff14', title: 'WIDE PADDLE' },
  fireball: { label: 'F', color: '#ff8800', title: 'FIREBALL BURST' },
  shield: { label: 'S', color: '#38bdf8', title: 'SAFETY SHIELD' },
  slow: { label: 'T', color: '#a855f7', title: 'SLOW MOTION' },
  sticky: { label: 'C', color: '#facc15', title: 'CATCH PADDLE' },
  life: { label: '+', color: '#fb7185', title: 'EXTRA LIFE' },
  doubleScore: { label: '2', color: '#4ade80', title: 'DOUBLE SCORE' }
};

export class BrickBreaker extends BaseGame {
  constructor(canvas, options = {}) {
    super('brick-breaker', canvas, { bgmTheme: 'arcade', comboWindowSec: 2.0, ...options });

    this.paddle = {
      x: this.width / 2,
      y: this.height - 36,
      baseWidth: 124,
      width: 124,
      height: 14,
      speed: 620,
      hasLasers: false,
      laserTimeLeft: 0,
      laserCooldown: 0,
      stickyTimeLeft: 0,
      wideTimeLeft: 0,
      flashTimer: 0
    };

    this.balls = [];
    this.bricks = [];
    this.powerups = [];
    this.lasers = [];
    this.bottomShield = false;
    this.slowTimeLeft = 0;
    this.doubleScoreTimeLeft = 0;

    this.ballAttached = true;
    this.attachedOffsetX = 0;
    this.lives = 3;
    this.stage = 1;
    this.maxStages = options.maxStages || 8;
    this.lostBallThisStage = false;
    this.laserKills = 0;
    this.stageClearDelay = 0;
    this.customLevels = Array.isArray(options.levels) ? options.levels : null;
  }

  start() {
    super.start();
    this.setLives(3);
    this.score = 0;
    this.setLevel(1);
    this.stage = 1;
    this.laserKills = 0;
    this.stageClearDelay = 0;
    this._loadStage(this.stage);
    this._emitHudUpdates();
  }

  _baseBallSpeed() {
    const diffScale = this.difficulty === 'easy' ? 0.86 : this.difficulty === 'hard' ? 1.18 : 1.0;
    return Math.min(620, (410 + (this.stage - 1) * 24) * diffScale);
  }

  _createAttachedBall(offsetX = 0) {
    return {
      pos: new Vec2(this.paddle.x + offsetX, this.paddle.y - this.paddle.height / 2 - 8),
      vel: new Vec2(0, 0),
      radius: 7,
      speed: this._baseBallSpeed(),
      fireballTimeLeft: 0,
      attached: true,
      attachOffset: offsetX,
      trail: []
    };
  }

  _loadStage(stageNum) {
    this.bricks = [];
    this.powerups = [];
    this.lasers = [];
    this.balls = [this._createAttachedBall(0)];
    this.paddle.width = this.paddle.baseWidth;
    this.paddle.hasLasers = false;
    this.paddle.laserTimeLeft = 0;
    this.paddle.laserCooldown = 0;
    this.paddle.stickyTimeLeft = 0;
    this.paddle.wideTimeLeft = 0;
    this.bottomShield = false;
    this.slowTimeLeft = 0;
    this.doubleScoreTimeLeft = 0;
    this.ballAttached = true;
    this.attachedOffsetX = 0;
    this.lostBallThisStage = false;
    this.setLevel(stageNum);

    if (this.customLevels && this.customLevels[stageNum - 1]) {
      this._buildFromDescriptor(this.customLevels[stageNum - 1]);
      return;
    }

    const cols = 10;
    const rows = Math.min(8, 4 + Math.ceil(stageNum * 0.8));
    const brickW = 68;
    const brickH = 20;
    const gap = 8;
    const startX = (this.width - (cols * brickW + (cols - 1) * gap)) / 2;
    const startY = 64;
    const rowPalette = ['#ff0055', '#ff8800', '#ffff00', '#39ff14', '#00ffcc', '#00ffff', '#38bdf8', '#a855f7'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Distinct built-in silhouette per stage
        if (stageNum === 2 && (r + c) % 2 === 1) continue;
        if (stageNum === 3 && Math.abs(c - 4.5) > r + 1.2) continue;
        if (stageNum === 4 && (c === 2 || c === 7) && r > 0 && r < rows - 1) continue;
        if (stageNum === 5 && r >= 2 && r <= 4 && c >= 3 && c <= 6) continue;
        if (stageNum === 6 && c % 2 === 0 && r % 3 === 1) continue;
        if (stageNum === 7 && Math.abs(c - 4.5) + Math.abs(r - 3) > 5) continue;

        const x = startX + c * (brickW + gap);
        const y = startY + r * (brickH + gap);
        const isExplosive = stageNum >= 2 && r === 2 && (c === 4 || c === 5);
        const isSolid = stageNum >= 5 && r === rows - 1 && (c === 0 || c === cols - 1);
        const hp = isSolid ? 999 : (stageNum >= 3 && r === 0 ? 3 : stageNum >= 2 && r <= 1 ? 2 : 1);

        this.bricks.push({
          box: new AABB(x, y, brickW, brickH),
          color: isSolid ? '#64748b' : isExplosive ? '#ff3b30' : rowPalette[r % rowPalette.length],
          hp,
          maxHp: hp,
          type: isSolid ? 'solid' : isExplosive ? 'explosive' : hp > 1 ? 'reinforced' : 'normal',
          points: isExplosive ? 200 : hp * 100
        });
      }
    }
  }

  _buildFromDescriptor(descriptor) {
    const grid = descriptor.grid || [];
    const cols = grid[0]?.length || 10;
    const brickW = Math.min(68, Math.floor((this.width - 80) / cols) - 6);
    const brickH = 22;
    const gap = 6;
    const startX = (this.width - (cols * brickW + (cols - 1) * gap)) / 2;
    const startY = 64;

    grid.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (!ch || ch === '.' || ch === ' ') continue;
        const x = startX + c * (brickW + gap);
        const y = startY + r * (brickH + gap);
        let type = 'normal';
        let hp = 1;
        let color = BRICK_COLORS[1];
        if (ch === '2') { hp = 2; type = 'reinforced'; color = BRICK_COLORS[2]; }
        else if (ch === '3') { hp = 3; type = 'reinforced'; color = BRICK_COLORS[3]; }
        else if (ch === '4') { hp = 4; type = 'armored'; color = BRICK_COLORS[4]; }
        else if (ch === 'T') { hp = 1; type = 'explosive'; color = '#ff3b30'; }
        else if (ch === 'X') { hp = 999; type = 'solid'; color = '#64748b'; }
        else if (ch === 'B') { hp = 5; type = 'core'; color = BRICK_COLORS[5]; }
        this.bricks.push({
          box: new AABB(x, y, brickW, brickH),
          color,
          hp,
          maxHp: hp,
          type,
          points: type === 'core' ? 500 : type === 'explosive' ? 200 : hp * 100
        });
      }
    });
  }

  _launchAttachedBalls() {
    let launched = false;
    for (const ball of this.balls) {
      if (!ball.attached) continue;
      ball.attached = false;
      const aimOffset = MathUtils.clamp(ball.attachOffset / (this.paddle.width * 0.5), -0.8, 0.8);
      const angle = -Math.PI / 2 + aimOffset * 0.55 + (Math.random() - 0.5) * 0.16;
      ball.vel.set(Math.cos(angle) * ball.speed, Math.sin(angle) * ball.speed);
      this._enforceMinimumVerticalSpeed(ball);
      launched = true;
    }
    if (launched) {
      this.ballAttached = false;
      sound.playLaser(620, 1040, 0.08);
    }
  }

  _enforceMinimumVerticalSpeed(ball) {
    // Prevent endless horizontal bouncing back and forth between walls.
    const speed = ball.vel.mag() || ball.speed;
    const minVy = speed * 0.24;
    if (Math.abs(ball.vel.y) < minVy) {
      const signY = ball.vel.y >= 0 ? 1 : -1;
      const signX = ball.vel.x >= 0 ? 1 : -1;
      const newVy = signY * minVy;
      const newVx = signX * Math.sqrt(Math.max(1, speed * speed - newVy * newVy));
      ball.vel.set(newVx, newVy);
    }
  }

  _activeBreakableBricks() {
    return this.bricks.filter(b => b.type !== 'solid');
  }

  update(dt) {
    if (this.stageClearDelay > 0) {
      this.stageClearDelay -= dt;
      if (this.stageClearDelay <= 0) {
        if (this.stage >= this.maxStages) {
          storage.recordRun(this.buildSummary(), true);
          progression.evaluateGlobalMilestones();
          this.setVictory();
        } else {
          this.stage++;
          this._loadStage(this.stage);
        }
      }
      return;
    }

    // Power-up countdown timers
    if (this.paddle.hasLasers) {
      this.paddle.laserTimeLeft -= dt;
      if (this.paddle.laserTimeLeft <= 0) {
        this.paddle.hasLasers = false;
        this.paddle.laserTimeLeft = 0;
      }
    }
    if (this.paddle.stickyTimeLeft > 0) this.paddle.stickyTimeLeft = Math.max(0, this.paddle.stickyTimeLeft - dt);
    if (this.paddle.wideTimeLeft > 0) {
      this.paddle.wideTimeLeft -= dt;
      if (this.paddle.wideTimeLeft <= 0) this.paddle.width = this.paddle.baseWidth;
    }
    if (this.paddle.flashTimer > 0) this.paddle.flashTimer = Math.max(0, this.paddle.flashTimer - dt);
    if (this.slowTimeLeft > 0) this.slowTimeLeft = Math.max(0, this.slowTimeLeft - dt);
    if (this.doubleScoreTimeLeft > 0) this.doubleScoreTimeLeft = Math.max(0, this.doubleScoreTimeLeft - dt);

    // Paddle control: keyboard takes priority over idle cursor.
    const axis = input.getAxisVector();
    if (Math.abs(axis.x) > 0.05) {
      this.paddle.x += axis.x * this.paddle.speed * dt;
    } else if (input.isMouseControlling()) {
      const targetX = input.mouse.x;
      this.paddle.x += (targetX - this.paddle.x) * Math.min(1, dt * 18);
    }
    this.paddle.x = MathUtils.clamp(
      this.paddle.x,
      this.paddle.width / 2,
      this.width - this.paddle.width / 2
    );

    // Attached ball tracking and launch
    let anyAttached = false;
    for (const b of this.balls) {
      if (b.attached) {
        b.pos.set(
          MathUtils.clamp(this.paddle.x + b.attachOffset, b.radius + 2, this.width - b.radius - 2),
          this.paddle.y - this.paddle.height / 2 - b.radius - 1
        );
        anyAttached = true;
      }
    }
    this.ballAttached = anyAttached;

    if (anyAttached && (input.isActionJustPressed('action1') || input.isActionJustPressed('up'))) {
      this._launchAttachedBalls();
    }

    // Dual paddle laser cannons (time-limited)
    if (this.paddle.hasLasers && !this.ballAttached) {
      this.paddle.laserCooldown -= dt;
      if (this.paddle.laserCooldown <= 0) {
        this.paddle.laserCooldown = 0.28;
        this.lasers.push({ x: this.paddle.x - this.paddle.width / 2 + 8, y: this.paddle.y - 12, velY: -680 });
        this.lasers.push({ x: this.paddle.x + this.paddle.width / 2 - 8, y: this.paddle.y - 12, velY: -680 });
        this.runMetrics.shotsFired += 2;
        sound.playLaser(1200, 680, 0.04);
      }
    }

    // Update lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.y += l.velY * dt;
      let hit = false;
      for (let j = this.bricks.length - 1; j >= 0; j--) {
        if (this.bricks[j].box.contains(l.x, l.y)) {
          this.runMetrics.shotsHit++;
          this._hitBrick(this.bricks[j], j, true);
          hit = true;
          break;
        }
      }
      if (hit || l.y < -12) this.lasers.splice(i, 1);
    }

    // Sub-stepped ball movement prevents tunneling through bricks and paddle.
    const ballTimeScale = this.slowTimeLeft > 0 ? 0.62 : 1.0;
    const substeps = 3;
    const subDt = (dt * ballTimeScale) / substeps;
    const paddleBox = new AABB(
      this.paddle.x - this.paddle.width / 2,
      this.paddle.y - this.paddle.height / 2,
      this.paddle.width,
      this.paddle.height
    );

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (b.fireballTimeLeft > 0) b.fireballTimeLeft = Math.max(0, b.fireballTimeLeft - dt);
      if (b.attached) continue;

      b.trail.push({ x: b.pos.x, y: b.pos.y });
      if (b.trail.length > 8) b.trail.shift();

      let lost = false;
      for (let s = 0; s < substeps; s++) {
        b.pos.x += b.vel.x * subDt;
        b.pos.y += b.vel.y * subDt;

        // Walls
        if (b.pos.x - b.radius < 0) {
          b.pos.x = b.radius;
          b.vel.x = Math.abs(b.vel.x);
          sound.playClick();
        } else if (b.pos.x + b.radius > this.width) {
          b.pos.x = this.width - b.radius;
          b.vel.x = -Math.abs(b.vel.x);
          sound.playClick();
        }
        if (b.pos.y - b.radius < 0) {
          b.pos.y = b.radius;
          b.vel.y = Math.abs(b.vel.y);
          sound.playClick();
        }

        // Bottom / shield
        if (b.pos.y + b.radius > this.height) {
          if (this.bottomShield) {
            b.pos.y = this.height - b.radius - 5;
            b.vel.y = -Math.abs(b.vel.y);
            this.bottomShield = false;
            this.camera.addTrauma(0.25);
            sound.playHit();
            particles.createExplosion(b.pos.x, this.height - 8, 18, '#38bdf8');
          } else {
            lost = true;
            break;
          }
        }

        // Paddle bounce
        if (b.vel.y > 0 && Collision2D.circleAABB(b.pos.x, b.pos.y, b.radius, paddleBox)) {
          this.paddle.flashTimer = 0.14;
          this.resetCombo();
          if (this.paddle.stickyTimeLeft > 0) {
            b.attached = true;
            b.attachOffset = MathUtils.clamp(b.pos.x - this.paddle.x, -this.paddle.width * 0.4, this.paddle.width * 0.4);
            b.vel.set(0, 0);
            b.pos.y = paddleBox.top - b.radius - 1;
            sound.playClick();
            break;
          }
          const hitOffset = MathUtils.clamp((b.pos.x - this.paddle.x) / (this.paddle.width / 2), -1, 1);
          const maxAngle = Math.PI * 0.37;
          const newAngle = -Math.PI / 2 + hitOffset * maxAngle;
          const speed = Math.max(this._baseBallSpeed(), b.vel.mag());
          b.vel.set(Math.cos(newAngle) * speed, Math.sin(newAngle) * speed);
          this._enforceMinimumVerticalSpeed(b);
          b.pos.y = paddleBox.top - b.radius - 1;
          sound.playJump();
          particles.emit(b.pos.x, b.pos.y, 4, { color: '#00ffff', shape: 'spark' });
        }

        // Brick bounce using closest-point delta to choose horizontal vs vertical reflection cleanly
        for (let j = this.bricks.length - 1; j >= 0; j--) {
          const brk = this.bricks[j];
          if (!Collision2D.circleAABB(b.pos.x, b.pos.y, b.radius, brk.box)) continue;

          const isFire = b.fireballTimeLeft > 0 && brk.type !== 'solid';
          if (!isFire) {
            const closestX = MathUtils.clamp(b.pos.x, brk.box.left, brk.box.right);
            const closestY = MathUtils.clamp(b.pos.y, brk.box.top, brk.box.bottom);
            const dx = b.pos.x - closestX;
            const dy = b.pos.y - closestY;
            if (Math.abs(dx) > Math.abs(dy)) {
              b.vel.x = dx >= 0 ? Math.abs(b.vel.x) : -Math.abs(b.vel.x);
              b.pos.x = dx >= 0 ? brk.box.right + b.radius + 0.5 : brk.box.left - b.radius - 0.5;
            } else {
              b.vel.y = dy >= 0 ? Math.abs(b.vel.y) : -Math.abs(b.vel.y);
              b.pos.y = dy >= 0 ? brk.box.bottom + b.radius + 0.5 : brk.box.top - b.radius - 0.5;
            }
            this._enforceMinimumVerticalSpeed(b);
          }

          this._hitBrick(brk, j, false);
          break;
        }
      }

      if (lost) {
        this.balls.splice(i, 1);
      }
    }

    // Check lost life
    if (this.balls.length === 0) {
      this.lostBallThisStage = true;
      this.resetCombo();
      this.setLives(this.lives - 1);
      sound.playHit();
      this.camera.addTrauma(0.45);

      if (this.lives <= 0) {
        storage.recordRun(this.buildSummary(), false);
        progression.evaluateGlobalMilestones();
        this.setGameOver();
        return;
      }
      this.balls.push(this._createAttachedBall(0));
      this.ballAttached = true;
    }

    // Power-up capsules
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.y += 145 * dt;
      if (
        p.y + 10 >= paddleBox.top &&
        p.y - 10 <= paddleBox.bottom &&
        p.x >= paddleBox.left - 8 &&
        p.x <= paddleBox.right + 8
      ) {
        this._applyPowerup(p.type);
        this.powerups.splice(i, 1);
        continue;
      }
      if (p.y > this.height + 24) this.powerups.splice(i, 1);
    }

    // Stage clear check (solid bricks do not block completion)
    if (this._activeBreakableBricks().length === 0) {
      sound.playVictory();
      this.addScore(1500 * this.stage);
      particles.createConfetti(this.width / 2, this.height / 2, 65);
      if (this.stage === 1) progression.unlockAchievement('bb_first_clear');
      if (this.stage >= 5) progression.unlockAchievement('bb_stage_5');
      if (!this.lostBallThisStage) progression.unlockAchievement('bb_perfect_stage');
      if (this.score >= 20000) progression.unlockAchievement('bb_score_20k');
      progression.updateQuestProgress('q_bb_score', 1500 * this.stage);
      this.stageClearDelay = 1.0;
    }
  }

  _hitBrick(brick, index, fromLaser = false) {
    if (brick.type === 'solid') {
      sound.playClick();
      particles.createLaserSparks(brick.box.centerX, brick.box.bottom, 0, 1, '#94a3b8');
      return;
    }

    brick.hp -= 1;
    if (brick.hp > 0) {
      sound.playClick();
      this.camera.addTrauma(0.08);
      brick.color = BRICK_COLORS[Math.min(5, brick.hp)] || brick.color;
      particles.emit(brick.box.centerX, brick.box.centerY, 5, { color: brick.color, shape: 'spark' });
      return;
    }

    const cx = brick.box.centerX;
    const cy = brick.box.centerY;
    const wasExplosive = brick.type === 'explosive';
    this.bricks.splice(index, 1);

    this.incrementCombo(1);
    this.runMetrics.bricksDestroyed++;
    if (fromLaser) {
      this.laserKills++;
      if (this.laserKills >= 15) progression.unlockAchievement('bb_laser_sweep');
    }

    const scoreBonus = this.doubleScoreTimeLeft > 0 ? brick.points * 2 : brick.points;
    this.addScore(scoreBonus);
    storage.incrementStat('bricksDestroyed', 1);
    progression.updateQuestProgress('q_bb_bricks', 1);
    progression.updateQuestProgress('q_bb_score', scoreBonus);
    if (this.score >= 20000) progression.unlockAchievement('bb_score_20k');

    sound.playCoin();
    particles.createExplosion(cx, cy, wasExplosive ? 24 : 12, brick.color);
    this.camera.addTrauma(wasExplosive ? 0.35 : 0.08);

    if (wasExplosive) {
      this._detonateNeighbors(cx, cy);
    }

    if (Math.random() < 0.2) {
      const pool = ['multiball', 'lasers', 'wide', 'fireball', 'shield', 'slow', 'sticky', 'doubleScore'];
      if (this.lives < 5 && Math.random() < 0.14) pool.push('life');
      this.powerups.push({ x: cx, y: cy, type: MathUtils.randomChoice(pool) });
    }
  }

  _detonateNeighbors(cx, cy) {
    const blastRadius = 96;
    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const other = this.bricks[i];
      if (other.type === 'solid') continue;
      if (MathUtils.distance(cx, cy, other.box.centerX, other.box.centerY) <= blastRadius) {
        this._hitBrick(other, i, false);
      }
    }
  }

  _applyPowerup(type) {
    this.runMetrics.powerupsCollected++;
    storage.incrementStat('powerupsCollected', 1);
    sound.playPowerup();
    const def = POWERUP_DEFS[type] || { color: '#ffff00', title: type.toUpperCase() };

    if (type === 'multiball') {
      const anchor = this.balls[0] || this._createAttachedBall(0);
      const countToAdd = Math.max(1, 3 - this.balls.length);
      for (let i = 0; i < countToAdd; i++) {
        const angle = -Math.PI / 2 + (i - (countToAdd - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.2;
        const speed = this._baseBallSpeed();
        this.balls.push({
          pos: anchor.pos.clone(),
          vel: new Vec2(Math.cos(angle) * speed, Math.sin(angle) * speed),
          radius: 7,
          speed,
          fireballTimeLeft: anchor.fireballTimeLeft || 0,
          attached: false,
          attachOffset: 0,
          trail: []
        });
      }
      if (this.balls.length >= 3) progression.unlockAchievement('bb_multiball');
    } else if (type === 'lasers') {
      this.paddle.hasLasers = true;
      this.paddle.laserTimeLeft = POWERUP_DURATIONS.lasers;
      this.paddle.laserCooldown = 0.1;
    } else if (type === 'wide') {
      this.paddle.width = Math.min(210, this.paddle.baseWidth + 56);
      this.paddle.wideTimeLeft = 14;
    } else if (type === 'fireball') {
      this.balls.forEach(b => { b.fireballTimeLeft = POWERUP_DURATIONS.fireball; });
      progression.unlockAchievement('bb_fireball');
    } else if (type === 'shield') {
      this.bottomShield = true;
    } else if (type === 'slow') {
      this.slowTimeLeft = POWERUP_DURATIONS.slow;
    } else if (type === 'sticky') {
      this.paddle.stickyTimeLeft = POWERUP_DURATIONS.sticky;
    } else if (type === 'life') {
      this.setLives(Math.min(6, this.lives + 1));
    } else if (type === 'doubleScore') {
      this.doubleScoreTimeLeft = POWERUP_DURATIONS.doubleScore;
    }

    particles.createFloatingText(this.paddle.x, this.paddle.y - 26, def.title, def.color, 14);
  }

  draw(ctx) {
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle grid backdrop
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
    }
    for (let y = 0; y < this.height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
    }

    if (this.bottomShield) {
      ctx.save();
      ctx.fillStyle = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#38bdf8';
      ctx.fillRect(0, this.height - 5, this.width, 5);
      ctx.restore();
    }

    // Bricks
    for (const b of this.bricks) {
      ctx.save();
      ctx.shadowBlur = b.type === 'solid' ? 0 : 7;
      ctx.shadowColor = b.color;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.box.x, b.box.y, b.box.width, b.box.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(b.box.x + 2, b.box.y + 2, b.box.width - 4, 3);
      if (b.type === 'explosive') {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', b.box.centerX, b.box.centerY + 1);
      } else if (b.type === 'solid') {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.box.x + 1, b.box.y + 1, b.box.width - 2, b.box.height - 2);
      } else if (b.hp > 1) {
        ctx.fillStyle = '#071019';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.hp), b.box.centerX, b.box.centerY + 1);
      }
      ctx.restore();
    }

    // Power-up capsules
    for (const p of this.powerups) {
      const def = POWERUP_DEFS[p.type] || { label: '?', color: '#ffff00' };
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = def.color;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050810';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.label, p.x, p.y + 0.5);
      ctx.restore();
    }

    // Lasers
    for (const l of this.lasers) {
      ctx.save();
      ctx.fillStyle = '#ff0055';
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#ff0055';
      ctx.fillRect(l.x - 2, l.y, 4, 14);
      ctx.restore();
    }

    // Paddle
    ctx.save();
    ctx.translate(this.paddle.x, this.paddle.y);
    const paddleColor = this.paddle.flashTimer > 0
      ? '#ffffff'
      : this.paddle.hasLasers
        ? '#ff0055'
        : this.paddle.stickyTimeLeft > 0
          ? '#facc15'
          : '#00ffff';
    ctx.shadowBlur = 14;
    ctx.shadowColor = paddleColor;
    ctx.fillStyle = paddleColor;
    ctx.fillRect(-this.paddle.width / 2, -this.paddle.height / 2, this.paddle.width, this.paddle.height);
    ctx.fillStyle = '#0b1626';
    ctx.fillRect(-this.paddle.width / 2 + 8, -2, this.paddle.width - 16, 4);
    if (this.paddle.hasLasers) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(-this.paddle.width / 2 + 4, -this.paddle.height / 2 - 5, 5, 6);
      ctx.fillRect(this.paddle.width / 2 - 9, -this.paddle.height / 2 - 5, 5, 6);
    }
    ctx.restore();

    // Balls + trails
    for (const b of this.balls) {
      for (let t = 0; t < b.trail.length; t++) {
        const pt = b.trail[t];
        const alpha = ((t + 1) / b.trail.length) * 0.28;
        ctx.fillStyle = b.fireballTimeLeft > 0 ? `rgba(255,136,0,${alpha})` : `rgba(0,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, b.radius * ((t + 1) / b.trail.length) * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = b.fireballTimeLeft > 0 ? '#ff8800' : '#ffffff';
      ctx.fillStyle = b.fireballTimeLeft > 0 ? '#ff5500' : '#ffffff';
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.ballAttached && this.state === GameState.PLAYING) {
      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CLICK CANVAS OR PRESS SPACE TO LAUNCH', this.width / 2, this.height - 72);
    }

    if (this.stageClearDelay > 0) {
      ctx.fillStyle = '#39ff14';
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`STAGE ${this.stage} CLEAR!`, this.width / 2, this.height / 2);
    }

    // HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`STAGE ${this.stage}/${this.maxStages}`, 20, 26);
    ctx.fillText(`LIVES: ${this.lives}`, 140, 26);
    if (this.combo >= 2) {
      ctx.fillStyle = '#facc15';
      ctx.fillText(`COMBO x${this.combo}`, 240, 26);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 26);

    // Active timer pills
    let pillX = 20;
    const pills = [
      this.paddle.hasLasers && { label: `LASER ${Math.ceil(this.paddle.laserTimeLeft)}s`, color: '#ff0055' },
      this.slowTimeLeft > 0 && { label: `SLOW ${Math.ceil(this.slowTimeLeft)}s`, color: '#a855f7' },
      this.doubleScoreTimeLeft > 0 && { label: `2X ${Math.ceil(this.doubleScoreTimeLeft)}s`, color: '#4ade80' },
      this.paddle.stickyTimeLeft > 0 && { label: `CATCH ${Math.ceil(this.paddle.stickyTimeLeft)}s`, color: '#facc15' }
    ].filter(Boolean);
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px monospace';
    for (const pill of pills) {
      ctx.fillStyle = pill.color;
      ctx.fillText(pill.label, pillX, 46);
      pillX += 84;
    }
  }
}
