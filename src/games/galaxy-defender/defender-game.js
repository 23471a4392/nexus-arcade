/**
 * Galaxy Defender — formation space shooter with clean return-to-slot dives,
 * invulnerability frames, capped enemy fire rate, smart EMP targeting, and wave scaling.
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils, AABB } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

export class GalaxyDefender extends BaseGame {
  constructor(canvas, options = {}) {
    super('galaxy-defender', canvas, { bgmTheme: 'space', comboWindowSec: 2.2, ...options });

    this.player = {
      x: this.width / 2,
      y: this.height - 42,
      width: 34,
      height: 24,
      speed: 400,
      fireTimer: 0,
      fireRate: 0.2,
      weaponType: 'single',
      weaponTimer: 0,
      invulnTimer: 0
    };

    this.bullets = [];
    this.alienBullets = [];
    this.aliens = [];
    this.bunkers = [];
    this.powerups = [];
    this.stars = [];
    this.ufo = null;
    this.ufoTimer = 14;

    this.alienDirection = 1;
    this.alienSpeed = 42;
    this.formationOffsetX = 0;
    this.formationOffsetY = 0;
    this.wave = 1;
    this.lives = 3;
    this.waveClearDelay = 0;
    this.tripleKills = 0;
    this.waveShotsFired = 0;
    this.waveShotsHit = 0;

    for (let i = 0; i < 65; i++) {
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: Math.random() * 1.8 + 0.6,
        speed: Math.random() * 45 + 15,
        alpha: Math.random() * 0.65 + 0.25
      });
    }
  }

  start() {
    super.start();
    this.setLives(3);
    this.score = 0;
    this.wave = 1;
    this.setLevel(1);
    this.tripleKills = 0;
    this.waveClearDelay = 0;
    this.player.x = this.width / 2;
    this.player.weaponType = 'single';
    this.player.weaponTimer = 0;
    this.player.invulnTimer = 1.2;
    this.bullets = [];
    this.alienBullets = [];
    this.powerups = [];
    this.ufo = null;
    this.ufoTimer = 14;

    this._initBunkers();
    this._spawnWave(this.wave);
    this._emitHudUpdates();
  }

  _initBunkers() {
    this.bunkers = [];
    const count = 4;
    const spacing = this.width / (count + 1);

    for (let i = 1; i <= count; i++) {
      const bx = i * spacing;
      const by = this.height - 114;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          if (r === 2 && (c === 1 || c === 2)) continue;
          this.bunkers.push({
            box: new AABB(bx - 24 + c * 12, by + r * 10, 12, 10),
            hp: 4,
            maxHp: 4
          });
        }
      }
    }
  }

  _spawnWave(waveNum) {
    this.aliens = [];
    this.alienBullets = [];
    this.alienDirection = 1;
    this.formationOffsetX = 0;
    this.formationOffsetY = 0;
    this.waveShotsFired = 0;
    this.waveShotsHit = 0;

    const diffScale = this.difficulty === 'easy' ? 0.82 : this.difficulty === 'hard' ? 1.2 : 1.0;
    this.alienSpeed = Math.min(130, (38 + waveNum * 7) * diffScale);
    this.setLevel(waveNum);

    const rows = Math.min(6, 4 + Math.floor((waveNum + 1) / 2));
    const cols = 10;
    const spacingX = 46;
    const spacingY = 34;
    const startX = (this.width - (cols - 1) * spacingX) / 2;
    const startY = 66;
    const types = ['commander', 'interceptor', 'interceptor', 'drone', 'drone', 'scout'];
    const colors = ['#ff0055', '#ff8800', '#ffaa00', '#00ffcc', '#00ffff', '#a855f7'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const homeX = startX + c * spacingX;
        const homeY = startY + r * spacingY;
        const hp = r === 0 && waveNum >= 3 ? 2 : 1;
        this.aliens.push({
          pos: new Vec2(homeX, homeY),
          homeOffsetX: homeX,
          homeOffsetY: homeY,
          type: types[r % types.length],
          color: colors[r % colors.length],
          width: 30,
          height: 22,
          hp,
          maxHp: hp,
          points: (rows - r) * 50 + (hp > 1 ? 75 : 0),
          diveTimer: 3.5 + Math.random() * 9,
          state: 'formation', // 'formation' | 'diving' | 'returning'
          diveVel: new Vec2(0, 0)
        });
      }
    }
  }

  update(dt) {
    // Scroll background starfield
    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > this.height) {
        s.y = 0;
        s.x = Math.random() * this.width;
      }
    }

    if (this.waveClearDelay > 0) {
      this.waveClearDelay -= dt;
      if (this.waveClearDelay <= 0) {
        this.wave++;
        this._spawnWave(this.wave);
      }
      return;
    }

    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    // Player movement: keyboard takes priority over idle cursor.
    const axis = input.getAxisVector();
    if (Math.abs(axis.x) > 0.05) {
      this.player.x += axis.x * this.player.speed * dt;
    } else if (input.isMouseControlling()) {
      this.player.x += (input.mouse.x - this.player.x) * Math.min(1, dt * 16);
    }
    this.player.x = MathUtils.clamp(this.player.x, 22, this.width - 22);

    // Firing only on explicit action1 (Space / Z / Canvas click) — never on Up arrow.
    this.player.fireTimer = Math.max(0, this.player.fireTimer - dt);
    if (input.isActionDown('action1') && this.player.fireTimer <= 0) {
      this._firePlayerBullet();
    }

    if (this.player.weaponTimer > 0) {
      this.player.weaponTimer -= dt;
      if (this.player.weaponTimer <= 0) this.player.weaponType = 'single';
    }

    // Player bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.pos.x += (b.velX || 0) * dt;
      b.pos.y += b.velY * dt;

      if (this.ufo && MathUtils.distance(b.pos.x, b.pos.y, this.ufo.x, this.ufo.y) < 24) {
        sound.playPowerup();
        this.runMetrics.shotsHit++;
        this.waveShotsHit++;
        this.incrementCombo(2);
        this.addScore(500);
        progression.unlockAchievement('gd_ufo_hunter');
        particles.createExplosion(this.ufo.x, this.ufo.y, 32, '#ff0055');
        particles.createFloatingText(this.ufo.x, this.ufo.y, '+500 BONUS!', '#facc15', 16);
        this.ufo = null;
        this.bullets.splice(i, 1);
        continue;
      }

      let hitBunker = false;
      for (let k = this.bunkers.length - 1; k >= 0; k--) {
        if (this.bunkers[k].box.contains(b.pos.x, b.pos.y)) {
          this.bunkers[k].hp--;
          if (this.bunkers[k].hp <= 0) this.bunkers.splice(k, 1);
          hitBunker = true;
          break;
        }
      }
      if (hitBunker) {
        this.bullets.splice(i, 1);
        continue;
      }

      let hitAlien = false;
      for (let j = this.aliens.length - 1; j >= 0; j--) {
        const al = this.aliens[j];
        if (Math.abs(b.pos.x - al.pos.x) < al.width / 2 + 3 && Math.abs(b.pos.y - al.pos.y) < al.height / 2 + 3) {
          hitAlien = true;
          this.runMetrics.shotsHit++;
          this.waveShotsHit++;
          al.hp -= b.damage || 1;
          if (al.hp <= 0) {
            this._destroyAlien(j, b.fromTriple);
          } else {
            sound.playClick();
            particles.createLaserSparks(b.pos.x, b.pos.y, 0, 1, al.color);
          }
          if (!b.piercing) break;
        }
      }

      if ((hitAlien && !b.piercing) || b.pos.y < -16 || b.pos.x < -16 || b.pos.x > this.width + 16) {
        this.bullets.splice(i, 1);
      }
    }

    // Formation bounds (only aliens in formation steer the marching grid)
    let minX = this.width;
    let maxX = 0;
    let formationCount = 0;
    for (const al of this.aliens) {
      if (al.state === 'formation') {
        minX = Math.min(minX, al.pos.x - al.width / 2);
        maxX = Math.max(maxX, al.pos.x + al.width / 2);
        formationCount++;
      }
    }

    let hitEdge = false;
    if (formationCount > 0 && ((maxX >= this.width - 18 && this.alienDirection === 1) || (minX <= 18 && this.alienDirection === -1))) {
      this.alienDirection *= -1;
      hitEdge = true;
      this.formationOffsetY += 16;
    }
    this.formationOffsetX += this.alienDirection * this.alienSpeed * dt;

    // Cap simultaneous diving ships and enemy bullets so waves stay fair.
    const activeDivers = this.aliens.filter(a => a.state === 'diving').length;
    const maxDivers = Math.min(4, 1 + Math.floor(this.wave / 2));
    const maxEnemyBullets = Math.min(10, 3 + this.wave);

    for (let i = this.aliens.length - 1; i >= 0; i--) {
      const al = this.aliens[i];
      if (al.state === 'diving') {
        al.pos.add(Vec2.scale(al.diveVel, dt));
        if (MathUtils.distance(al.pos.x, al.pos.y, this.player.x, this.player.y) < 22) {
          this._damagePlayer();
          this.aliens.splice(i, 1);
          continue;
        }
        if (al.pos.y > this.height + 28) {
          al.pos.y = -24;
          al.pos.x = al.homeOffsetX + this.formationOffsetX;
          al.state = 'returning';
        }
      } else if (al.state === 'returning') {
        const targetX = al.homeOffsetX + this.formationOffsetX;
        const targetY = al.homeOffsetY + this.formationOffsetY;
        const dx = targetX - al.pos.x;
        const dy = targetY - al.pos.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          al.pos.set(targetX, targetY);
          al.state = 'formation';
          al.diveTimer = 6 + Math.random() * 10;
        } else {
          al.pos.x += (dx / dist) * 240 * dt;
          al.pos.y += (dy / dist) * 240 * dt;
        }
      } else {
        al.pos.x = al.homeOffsetX + this.formationOffsetX;
        al.pos.y = al.homeOffsetY + this.formationOffsetY;
        if (hitEdge) al.pos.y = al.homeOffsetY + this.formationOffsetY;

        al.diveTimer -= dt;
        if (al.diveTimer <= 0 && activeDivers < maxDivers) {
          al.diveTimer = 6 + Math.random() * 8;
          if (Math.random() < 0.35) {
            al.state = 'diving';
            const angle = Math.atan2(this.player.y - al.pos.y, this.player.x - al.pos.x);
            const diveSpeed = 200 + Math.min(100, this.wave * 10);
            al.diveVel.set(Math.cos(angle) * diveSpeed, Math.sin(angle) * diveSpeed);
          }
        }

        if (this.alienBullets.length < maxEnemyBullets && Math.random() < 0.0022 + Math.min(0.004, this.wave * 0.0005)) {
          this.alienBullets.push({
            pos: new Vec2(al.pos.x, al.pos.y + al.height / 2),
            velY: 250 + Math.min(160, this.wave * 16)
          });
        }

        if (al.pos.y >= this.player.y - 24) {
          storage.recordRun(this.buildSummary(), false);
          progression.evaluateGlobalMilestones();
          this.setGameOver();
          return;
        }
      }
    }

    // Alien bullets
    for (let i = this.alienBullets.length - 1; i >= 0; i--) {
      const ab = this.alienBullets[i];
      ab.pos.y += ab.velY * dt;

      let hitBunker = false;
      for (let k = this.bunkers.length - 1; k >= 0; k--) {
        if (this.bunkers[k].box.contains(ab.pos.x, ab.pos.y)) {
          this.bunkers[k].hp--;
          if (this.bunkers[k].hp <= 0) this.bunkers.splice(k, 1);
          hitBunker = true;
          break;
        }
      }
      if (hitBunker) {
        this.alienBullets.splice(i, 1);
        continue;
      }

      if (
        this.player.invulnTimer <= 0 &&
        Math.abs(ab.pos.x - this.player.x) < 17 &&
        Math.abs(ab.pos.y - this.player.y) < 15
      ) {
        this._damagePlayer();
        this.alienBullets.splice(i, 1);
        continue;
      }

      if (ab.pos.y > this.height + 12) this.alienBullets.splice(i, 1);
    }

    // Mystery UFO
    this.ufoTimer -= dt;
    if (this.ufoTimer <= 0 && !this.ufo) {
      this.ufoTimer = 14 + Math.random() * 14;
      const fromLeft = Math.random() < 0.5;
      this.ufo = { x: fromLeft ? -32 : this.width + 32, y: 40, speed: fromLeft ? 165 : -165 };
      sound.playLaser(420, 780, 0.16);
    }
    if (this.ufo) {
      this.ufo.x += this.ufo.speed * dt;
      if (this.ufo.x < -50 || this.ufo.x > this.width + 50) this.ufo = null;
    }

    // Power-ups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.y += 135 * dt;
      if (MathUtils.distance(p.x, p.y, this.player.x, this.player.y) < 26) {
        this._applyPowerup(p.type);
        this.powerups.splice(i, 1);
        continue;
      }
      if (p.y > this.height + 24) this.powerups.splice(i, 1);
    }

    // Wave clear
    if (this.aliens.length === 0) {
      const waveAcc = this.waveShotsFired > 0 ? this.waveShotsHit / this.waveShotsFired : 0;
      if (waveAcc >= 0.75 && this.waveShotsFired >= 10) progression.unlockAchievement('gd_sharpshooter');
      if (this.wave >= 3) progression.unlockAchievement('gd_wave_3');
      if (this.wave + 1 >= 10) progression.unlockAchievement('gd_wave_10');
      sound.playVictory();
      this.addScore(1200 * this.wave);
      progression.updateQuestProgress('q_gd_score', 1200 * this.wave);
      particles.createConfetti(this.width / 2, this.height / 2, 50);
      this.waveClearDelay = 1.1;
    }
  }

  _destroyAlien(index, fromTriple = false) {
    const al = this.aliens[index];
    this.aliens.splice(index, 1);
    this.incrementCombo(1);
    this.runMetrics.aliensDestroyed++;
    storage.incrementStat('aliensDestroyed', 1);
    progression.updateQuestProgress('q_gd_aliens', 1);
    progression.updateQuestProgress('q_gd_score', al.points);
    this.addScore(al.points);
    sound.playCoin();
    particles.createExplosion(al.pos.x, al.pos.y, 18, al.color);
    this.camera.addTrauma(0.1);

    if (fromTriple) {
      this.tripleKills++;
      if (this.tripleKills >= 10) progression.unlockAchievement('gd_triple_ace');
    }
    if (this.score >= 25000) progression.unlockAchievement('gd_score_25k');

    if (Math.random() < 0.14) {
      const pool = ['triple', 'plasma', 'bomb'];
      if (this.lives < 5 && Math.random() < 0.18) pool.push('repair');
      this.powerups.push({ x: al.pos.x, y: al.pos.y, type: MathUtils.randomChoice(pool) });
    }
  }

  _firePlayerBullet() {
    this.player.fireTimer = this.player.weaponType === 'plasma' ? 0.17 : this.player.fireRate;
    sound.playLaser(940, 420, 0.07);

    if (this.player.weaponType === 'single') {
      this.bullets.push({ pos: new Vec2(this.player.x, this.player.y - 16), velX: 0, velY: -720, color: '#00ffff', damage: 1 });
      this.runMetrics.shotsFired++;
      this.waveShotsFired++;
    } else if (this.player.weaponType === 'triple') {
      this.bullets.push({ pos: new Vec2(this.player.x, this.player.y - 16), velX: 0, velY: -720, color: '#00ffff', damage: 1, fromTriple: true });
      this.bullets.push({ pos: new Vec2(this.player.x - 10, this.player.y - 12), velX: -95, velY: -700, color: '#ffaa00', damage: 1, fromTriple: true });
      this.bullets.push({ pos: new Vec2(this.player.x + 10, this.player.y - 12), velX: 95, velY: -700, color: '#ffaa00', damage: 1, fromTriple: true });
      this.runMetrics.shotsFired += 3;
      this.waveShotsFired += 3;
    } else if (this.player.weaponType === 'plasma') {
      this.bullets.push({ pos: new Vec2(this.player.x, this.player.y - 18), velX: 0, velY: -860, color: '#39ff14', damage: 2, piercing: true });
      this.runMetrics.shotsFired++;
      this.waveShotsFired++;
    }
  }

  _damagePlayer() {
    if (this.player.invulnTimer > 0) return;
    this.resetCombo();
    this.setLives(this.lives - 1);
    this.player.invulnTimer = 1.6;
    sound.playHit();
    this.camera.addTrauma(0.5);
    particles.createExplosion(this.player.x, this.player.y, 28, '#ff0055');

    if (this.lives <= 0) {
      storage.recordRun(this.buildSummary(), false);
      progression.evaluateGlobalMilestones();
      this.setGameOver();
    }
  }

  _applyPowerup(type) {
    this.runMetrics.powerupsCollected++;
    storage.incrementStat('powerupsCollected', 1);
    sound.playPowerup();

    if (type === 'triple') {
      this.player.weaponType = 'triple';
      this.player.weaponTimer = 10;
      particles.createFloatingText(this.player.x, this.player.y - 24, 'TRIPLE LASERS!', '#ffaa00', 14);
    } else if (type === 'plasma') {
      this.player.weaponType = 'plasma';
      this.player.weaponTimer = 8;
      particles.createFloatingText(this.player.x, this.player.y - 24, 'PIERCING PLASMA!', '#39ff14', 14);
    } else if (type === 'repair') {
      this.setLives(Math.min(5, this.lives + 1));
      particles.createFloatingText(this.player.x, this.player.y - 24, '+1 HULL', '#38bdf8', 14);
    } else if (type === 'bomb') {
      // Target the 6 closest threats (lowest Y = closest to player)
      sound.playExplosion(1.4, 0.55);
      this.camera.addTrauma(0.6);
      progression.unlockAchievement('gd_emp_blast');
      const ranked = [...this.aliens].sort((a, b) => b.pos.y - a.pos.y).slice(0, 6);
      const targetSet = new Set(ranked);
      for (const al of ranked) {
        particles.createExplosion(al.pos.x, al.pos.y, 22, al.color);
        this.addScore(al.points);
        this.runMetrics.aliensDestroyed++;
      }
      this.aliens = this.aliens.filter(al => !targetSet.has(al));
      this.alienBullets = [];
      particles.createFloatingText(this.width / 2, this.height / 2, 'EMP SMART BOMB!', '#ff00ff', 22);
    }
  }

  draw(ctx) {
    ctx.fillStyle = '#050611';
    ctx.fillRect(0, 0, this.width, this.height);

    for (const s of this.stars) {
      ctx.fillStyle = `rgba(210, 235, 255, ${s.alpha})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    if (this.ufo) {
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#ff0055';
      ctx.fillStyle = '#ff0055';
      ctx.beginPath();
      ctx.ellipse(this.ufo.x, this.ufo.y, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.ufo.x, this.ufo.y - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const b of this.bunkers) {
      ctx.fillStyle = b.hp >= 3 ? '#00ff88' : b.hp === 2 ? '#ffaa00' : '#ff0055';
      ctx.fillRect(b.box.x, b.box.y, b.box.width, b.box.height);
    }

    for (const al of this.aliens) {
      ctx.save();
      ctx.translate(al.pos.x, al.pos.y);
      ctx.shadowBlur = 8;
      ctx.shadowColor = al.color;
      ctx.fillStyle = al.color;
      if (al.type === 'commander') {
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(14, 0);
        ctx.lineTo(10, 10);
        ctx.lineTo(-10, 10);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, al.width / 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#050611';
      ctx.fillRect(-6, -3, 3, 3);
      ctx.fillRect(3, -3, 3, 3);
      if (al.hp > 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, al.width / 2.1, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const p of this.powerups) {
      const color = p.type === 'triple' ? '#ffaa00' : p.type === 'plasma' ? '#39ff14' : p.type === 'repair' ? '#38bdf8' : '#ff00ff';
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050611';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.type === 'repair' ? '+' : p.type[0].toUpperCase(), p.x, p.y + 0.5);
      ctx.restore();
    }

    for (const b of this.bullets) {
      ctx.save();
      ctx.fillStyle = b.color || '#00ffff';
      ctx.shadowBlur = 6;
      ctx.shadowColor = ctx.fillStyle;
      ctx.fillRect(b.pos.x - (b.piercing ? 3 : 2), b.pos.y - 9, b.piercing ? 6 : 4, 14);
      ctx.restore();
    }

    for (const ab of this.alienBullets) {
      ctx.save();
      ctx.fillStyle = '#ff0055';
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#ff0055';
      ctx.fillRect(ab.pos.x - 2, ab.pos.y, 4, 11);
      ctx.restore();
    }

    // Player ship blinks during invulnerability window
    const blinkVisible = this.player.invulnTimer <= 0 || Math.floor(this.player.invulnTimer * 16) % 2 === 0;
    if (blinkVisible) {
      ctx.save();
      ctx.translate(this.player.x, this.player.y);
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#00ffff';
      ctx.fillStyle = '#00ffff';
      ctx.beginPath();
      ctx.moveTo(0, -this.player.height / 2);
      ctx.lineTo(-this.player.width / 2, this.player.height / 2);
      ctx.lineTo(0, this.player.height / 4);
      ctx.lineTo(this.player.width / 2, this.player.height / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (this.waveClearDelay > 0) {
      ctx.fillStyle = '#39ff14';
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`WAVE ${this.wave} CLEARED!`, this.width / 2, this.height / 2);
    }

    // HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`WAVE ${this.wave}`, 20, 26);
    ctx.fillText(`LIVES: ${this.lives}`, 120, 26);
    if (this.player.weaponTimer > 0) {
      ctx.fillStyle = this.player.weaponType === 'plasma' ? '#39ff14' : '#ffaa00';
      ctx.fillText(`${this.player.weaponType.toUpperCase()} ${Math.ceil(this.player.weaponTimer)}s`, 220, 26);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 26);
  }
}
