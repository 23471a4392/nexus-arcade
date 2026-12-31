/**
 * Vortex Odyssey - Space Roguelite Bullet Hell
 * Deep mechanics: Weapon switching, Inertia physics, Boss phases, Powerups, Asteroid mining
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, Collision2D, MathUtils } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

export class VortexOdyssey extends BaseGame {
  constructor(canvas, options = {}) {
    super('vortex-odyssey', canvas, { bgmTheme: 'space', ...options });

    // Player Ship Properties
    this.player = {
      pos: new Vec2(this.width / 2, this.height - 120),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      angle: -Math.PI / 2,
      radius: 18,
      speed: 400,
      friction: 0.92,
      hp: 100,
      maxHp: 100,
      shields: 50,
      maxShields: 50,
      shieldRechargeDelay: 2.0,
      shieldTimer: 0,
      energy: 100,
      maxEnergy: 100,
      energyRegen: 35,
      fireTimer: 0,
      activeWeapon: 'plasma', // 'plasma', 'spread', 'missiles', 'laser'
      weaponLevel: 1,
      invulnerableTimer: 0,
      scraps: 0
    };

    this.bullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.asteroids = [];
    this.powerups = [];
    this.stars = [];

    this.spawnTimer = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.bossActive = false;
    this.boss = null;
    this.survivalTime = 0;

    this._initStars();
  }

  _initStars() {
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 80 + 30,
        brightness: Math.random() * 0.8 + 0.2
      });
    }
  }

  start() {
    super.start();
    this.wave = 1;
    this.score = 0;
    this.player.hp = 100;
    this.player.shields = 50;
    this.bullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.asteroids = [];
    this.powerups = [];
    this.bossActive = false;
    this.boss = null;
    this.survivalTime = 0;
  }

  update(dt) {
    this.survivalTime += dt;
    if (this.survivalTime > 180) {
      progression.unlockAchievement('vo_bullet_hell');
    }

    // 1. Background Starfield scrolling
    for (const star of this.stars) {
      star.y += star.speed * dt;
      if (star.y > this.height) {
        star.y = 0;
        star.x = Math.random() * this.width;
      }
    }

    // 2. Player Movement & Inertia
    const axis = input.getAxisVector();
    this.player.vel.x += axis.x * this.player.speed * dt * 4;
    this.player.vel.y += axis.y * this.player.speed * dt * 4;
    this.player.vel.scale(Math.pow(this.player.friction, dt * 60));
    this.player.pos.add(Vec2.scale(this.player.vel, dt));

    // Boundary constraints
    this.player.pos.x = MathUtils.clamp(this.player.pos.x, 24, this.width - 24);
    this.player.pos.y = MathUtils.clamp(this.player.pos.y, 40, this.height - 40);

    // Thruster exhaust particles
    if (Math.hypot(axis.x, axis.y) > 0.1 || this.player.vel.mag() > 50) {
      particles.emit(
        this.player.pos.x + (Math.random() - 0.5) * 8,
        this.player.pos.y + 16,
        1,
        {
          colors: ['#00ffff', '#0077ff', '#ffffff'],
          baseAngle: Math.PI / 2,
          spreadAngle: 0.5,
          minSpeed: 2,
          maxSpeed: 5,
          minLife: 0.2,
          maxLife: 0.4,
          shape: 'spark'
        }
      );
    }

    // 3. Shield & Energy Regeneration
    this.player.shieldTimer += dt;
    if (this.player.shieldTimer >= this.player.shieldRechargeDelay && this.player.shields < this.player.maxShields) {
      this.player.shields = Math.min(this.player.maxShields, this.player.shields + 20 * dt);
    }
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + this.player.energyRegen * dt);

    if (this.player.invulnerableTimer > 0) {
      this.player.invulnerableTimer -= dt;
    }

    // 4. Weapon Switching
    if (input.isActionJustPressed('action3')) {
      const weapons = ['plasma', 'spread', 'missiles', 'laser'];
      const nextIdx = (weapons.indexOf(this.player.activeWeapon) + 1) % weapons.length;
      this.player.activeWeapon = weapons[nextIdx];
      sound.playClick();
    }

    // 5. Player Shooting
    this.player.fireTimer -= dt;
    if (input.isActionDown('action1') && this.player.fireTimer <= 0) {
      this._firePlayerWeapon();
    }

    // 6. Update Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.homing && this.enemies.length > 0) {
        // Homing missile steering
        const target = this.enemies[0];
        const angleToTarget = Math.atan2(target.pos.y - b.pos.y, target.pos.x - b.pos.x);
        b.vel.rotate(MathUtils.clamp(angleToTarget - b.vel.heading(), -0.1, 0.1));
      }
      b.pos.add(Vec2.scale(b.vel, dt));
      b.life -= dt;
      if (b.pos.y < -20 || b.pos.x < -20 || b.pos.x > this.width + 20 || b.pos.y > this.height + 20 || b.life <= 0) {
        this.bullets.splice(i, 1);
      }
    }

    // 7. Update Enemy Bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i];
      eb.pos.add(Vec2.scale(eb.vel, dt));

      // Check hit against player
      if (this.player.invulnerableTimer <= 0 && Collision2D.circleCircle(eb.pos.x, eb.pos.y, eb.radius, this.player.pos.x, this.player.pos.y, this.player.radius)) {
        this._damagePlayer(eb.damage || 15);
        this.enemyBullets.splice(i, 1);
        continue;
      }

      if (eb.pos.y > this.height + 20 || eb.pos.y < -20 || eb.pos.x < -20 || eb.pos.x > this.width + 20) {
        this.enemyBullets.splice(i, 1);
      }
    }

    // 8. Enemy Spawning & Wave Progression
    this._updateSpawning(dt);

    // 9. Update Enemies & AI
    this._updateEnemies(dt);

    // 10. Update Asteroids
    this._updateAsteroids(dt);

    // 11. Update Powerups
    this._updatePowerups(dt);

    // 12. Check Collisions: Player Bullets vs Enemies / Asteroids
    this._checkCombatCollisions();

    // 13. Update Boss
    if (this.bossActive && this.boss) {
      this._updateBoss(dt);
    }
  }

  _firePlayerWeapon() {
    const lvl = this.player.weaponLevel;
    if (this.player.activeWeapon === 'plasma') {
      this.player.fireTimer = 0.14;
      sound.playLaser(950, 400, 0.08);
      if (lvl === 1) {
        this.bullets.push({ pos: new Vec2(this.player.pos.x, this.player.pos.y - 15), vel: new Vec2(0, -650), radius: 4, damage: 25, color: '#00ffff' });
      } else {
        this.bullets.push({ pos: new Vec2(this.player.pos.x - 8, this.player.pos.y - 12), vel: new Vec2(0, -650), radius: 4, damage: 25, color: '#00ffff' });
        this.bullets.push({ pos: new Vec2(this.player.pos.x + 8, this.player.pos.y - 12), vel: new Vec2(0, -650), radius: 4, damage: 25, color: '#00ffff' });
      }
    } else if (this.player.activeWeapon === 'spread') {
      this.player.fireTimer = 0.22;
      sound.playLaser(750, 300, 0.1);
      const angles = [-0.25, 0, 0.25];
      if (lvl >= 2) angles.push(-0.45, 0.45);
      for (const ang of angles) {
        const vx = Math.sin(ang) * 550;
        const vy = -Math.cos(ang) * 550;
        this.bullets.push({ pos: this.player.pos.clone(), vel: new Vec2(vx, vy), radius: 3.5, damage: 18, color: '#ffaa00' });
      }
    } else if (this.player.activeWeapon === 'missiles') {
      if (this.player.energy < 15) return;
      this.player.energy -= 15;
      this.player.fireTimer = 0.35;
      sound.playLaser(500, 200, 0.15);
      this.bullets.push({ pos: new Vec2(this.player.pos.x - 12, this.player.pos.y), vel: new Vec2(-100, -350), radius: 5, damage: 60, color: '#ff0077', homing: true, life: 3 });
      this.bullets.push({ pos: new Vec2(this.player.pos.x + 12, this.player.pos.y), vel: new Vec2(100, -350), radius: 5, damage: 60, color: '#ff0077', homing: true, life: 3 });
    } else if (this.player.activeWeapon === 'laser') {
      if (this.player.energy < 5) return;
      this.player.energy -= 4;
      this.player.fireTimer = 0.06;
      sound.playLaser(1200, 900, 0.04);
      this.bullets.push({ pos: new Vec2(this.player.pos.x, this.player.pos.y - 20), vel: new Vec2(0, -950), radius: 6, damage: 15, color: '#39ff14' });
    }
  }

  _damagePlayer(amount) {
    this.camera.addTrauma(0.4);
    sound.playHit();
    this.player.shieldTimer = 0;

    if (this.player.shields > 0) {
      this.player.shields -= amount;
      if (this.player.shields < 0) {
        this.player.hp += this.player.shields; // carryover to hp
        this.player.shields = 0;
      }
    } else {
      this.player.hp -= amount;
    }

    particles.createExplosion(this.player.pos.x, this.player.pos.y, 15, '#00ffff');

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      particles.createExplosion(this.player.pos.x, this.player.pos.y, 40, '#ff0055');
      this.setGameOver();
    } else {
      this.player.invulnerableTimer = 0.6;
    }
  }

  _updateSpawning(dt) {
    if (this.bossActive) return;

    this.spawnTimer += dt;
    this.waveTimer += dt;

    if (this.waveTimer > 35 && !this.bossActive) {
      this._spawnBoss();
      return;
    }

    if (this.spawnTimer > Math.max(0.6, 2.0 - this.wave * 0.2)) {
      this.spawnTimer = 0;
      const types = ['scout', 'interceptor', 'cruiser', 'kamikaze'];
      const chosen = MathUtils.randomChoice(types);
      this._spawnEnemy(chosen);

      // Chance to spawn asteroid
      if (Math.random() < 0.4) {
        this._spawnAsteroid();
      }
    }
  }

  _spawnEnemy(type) {
    const x = MathUtils.randomRange(40, this.width - 40);
    if (type === 'scout') {
      this.enemies.push({
        type: 'scout',
        pos: new Vec2(x, -30),
        vel: new Vec2(Math.sin(Date.now() * 0.003) * 80, 120),
        hp: 30,
        maxHp: 30,
        radius: 16,
        color: '#ff3366',
        fireTimer: Math.random() * 2 + 1,
        scoreValue: 150
      });
    } else if (type === 'interceptor') {
      this.enemies.push({
        type: 'interceptor',
        pos: new Vec2(x, -30),
        vel: new Vec2(0, 160),
        hp: 50,
        maxHp: 50,
        radius: 20,
        color: '#ffaa00',
        fireTimer: 1.2,
        scoreValue: 250
      });
    } else if (type === 'cruiser') {
      this.enemies.push({
        type: 'cruiser',
        pos: new Vec2(x, -40),
        vel: new Vec2(0, 60),
        hp: 120,
        maxHp: 120,
        radius: 28,
        color: '#9900ff',
        fireTimer: 1.8,
        scoreValue: 400
      });
    } else if (type === 'kamikaze') {
      this.enemies.push({
        type: 'kamikaze',
        pos: new Vec2(x, -20),
        vel: new Vec2(0, 220),
        hp: 20,
        maxHp: 20,
        radius: 14,
        color: '#ff0000',
        scoreValue: 200
      });
    }
  }

  _spawnAsteroid() {
    this.asteroids.push({
      pos: new Vec2(MathUtils.randomRange(20, this.width - 20), -40),
      vel: new Vec2(MathUtils.randomRange(-30, 30), MathUtils.randomRange(60, 140)),
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2,
      radius: MathUtils.randomRange(16, 32),
      hp: 40,
      maxHp: 40,
      points: this._generateAsteroidVertices(8)
    });
  }

  _generateAsteroidVertices(count) {
    const vertices = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const rOffset = 0.7 + Math.random() * 0.5;
      vertices.push({ angle, rOffset });
    }
    return vertices;
  }

  _spawnBoss() {
    this.bossActive = true;
    sound.startBGM('cyberpunk');
    this.boss = {
      pos: new Vec2(this.width / 2, -100),
      targetY: 130,
      radius: 55,
      hp: 1200,
      maxHp: 1200,
      phase: 1,
      angle: 0,
      attackTimer: 0,
      shieldAngle: 0
    };
    particles.createFloatingText(this.width / 2, 200, '⚠️ WARNING: VOID DREADNOUGHT DETECTED ⚠️', '#ff0055', 20);
  }

  _updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.pos.add(Vec2.scale(e.vel, dt));

      if (e.type === 'kamikaze') {
        // Accelerate toward player
        const angle = Math.atan2(this.player.pos.y - e.pos.y, this.player.pos.x - e.pos.x);
        e.vel.set(Math.cos(angle) * 260, Math.sin(angle) * 260);
      }

      // Enemy firing
      if (e.fireTimer !== undefined) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.type === 'cruiser' ? 1.5 : 2.2;
          this.enemyBullets.push({
            pos: e.pos.clone(),
            vel: new Vec2(0, 280),
            radius: 4,
            damage: 12,
            color: '#ff0055'
          });
        }
      }

      // Check collision with player
      if (Collision2D.circleCircle(e.pos.x, e.pos.y, e.radius, this.player.pos.x, this.player.pos.y, this.player.radius)) {
        this._damagePlayer(25);
        particles.createExplosion(e.pos.x, e.pos.y, 25, e.color);
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.pos.y > this.height + 40) {
        this.enemies.splice(i, 1);
      }
    }
  }

  _updateAsteroids(dt) {
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const ast = this.asteroids[i];
      ast.pos.add(Vec2.scale(ast.vel, dt));
      ast.angle += ast.spin * dt;

      if (Collision2D.circleCircle(ast.pos.x, ast.pos.y, ast.radius, this.player.pos.x, this.player.pos.y, this.player.radius)) {
        this._damagePlayer(20);
        particles.createExplosion(ast.pos.x, ast.pos.y, ast.radius, '#8888aa');
        this.asteroids.splice(i, 1);
        continue;
      }

      if (ast.pos.y > this.height + 60) {
        this.asteroids.splice(i, 1);
      }
    }
  }

  _updatePowerups(dt) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.pos.y += 100 * dt;

      if (Collision2D.circleCircle(p.pos.x, p.pos.y, 14, this.player.pos.x, this.player.pos.y, this.player.radius)) {
        sound.playPowerup();
        if (p.type === 'repair') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
          particles.createFloatingText(this.player.pos.x, this.player.pos.y, '+40 HULL', '#00ffcc');
        } else if (p.type === 'shield') {
          this.player.shields = this.player.maxShields;
          particles.createFloatingText(this.player.pos.x, this.player.pos.y, 'SHIELDS MAX', '#00ffff');
        } else if (p.type === 'upgrade') {
          this.player.weaponLevel = Math.min(3, this.player.weaponLevel + 1);
          particles.createFloatingText(this.player.pos.x, this.player.pos.y, 'WEAPON LEVEL UP!', '#ffff00');
          if (this.player.weaponLevel === 3) progression.unlockAchievement('vo_max_weapons');
        }
        this.powerups.splice(i, 1);
        continue;
      }

      if (p.pos.y > this.height + 20) {
        this.powerups.splice(i, 1);
      }
    }
  }

  _updateBoss(dt) {
    const b = this.boss;
    // Entrance lerp
    if (b.pos.y < b.targetY) {
      b.pos.y += (b.targetY - b.pos.y) * dt * 2;
    } else {
      b.pos.x = this.width / 2 + Math.sin(Date.now() * 0.0015) * (this.width * 0.35);
    }

    b.shieldAngle += 1.5 * dt;
    b.attackTimer += dt;

    // Boss Attack Patterns
    if (b.attackTimer > (b.phase === 1 ? 1.2 : 0.7)) {
      b.attackTimer = 0;
      sound.playLaser(400, 150, 0.2);
      // Ring bullet hell burst
      const count = b.phase === 1 ? 12 : 18;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + b.shieldAngle;
        this.enemyBullets.push({
          pos: b.pos.clone(),
          vel: new Vec2(Math.cos(ang) * 190, Math.sin(ang) * 190),
          radius: 5,
          damage: 18,
          color: '#ff0077'
        });
      }
    }
  }

  _checkCombatCollisions() {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let hit = false;

      // Check Boss Hit
      if (this.bossActive && this.boss) {
        if (Collision2D.circleCircle(b.pos.x, b.pos.y, b.radius, this.boss.pos.x, this.boss.pos.y, this.boss.radius)) {
          this.boss.hp -= b.damage;
          hit = true;
          sound.playHit();
          particles.createExplosion(b.pos.x, b.pos.y, 8, '#ff0055');

          if (this.boss.hp <= this.boss.maxHp * 0.5 && this.boss.phase === 1) {
            this.boss.phase = 2;
            particles.createFloatingText(this.boss.pos.x, this.boss.pos.y, 'PHASE 2 ENRAGED', '#ff0000', 22);
          }

          if (this.boss.hp <= 0) {
            particles.createExplosion(this.boss.pos.x, this.boss.pos.y, 80, '#ffff00');
            this.addScore(5000);
            this.bossActive = false;
            this.boss = null;
            progression.unlockAchievement('vo_first_boss');
            progression.updateQuestProgress('q_vortex_score', 5000);
            this.setVictory();
          }
        }
      }

      // Check Enemies Hit
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (Collision2D.circleCircle(b.pos.x, b.pos.y, b.radius, e.pos.x, e.pos.y, e.radius)) {
          e.hp -= b.damage;
          hit = true;
          sound.playHit();
          particles.createLaserSparks(b.pos.x, b.pos.y, 0, 1, b.color);

          if (e.hp <= 0) {
            particles.createExplosion(e.pos.x, e.pos.y, e.radius * 1.5, e.color);
            this.addScore(e.scoreValue);
            progression.updateQuestProgress('q_vortex_score', e.scoreValue);
            // Drop powerup chance
            if (Math.random() < 0.18) {
              const types = ['repair', 'shield', 'upgrade'];
              this.powerups.push({
                pos: e.pos.clone(),
                type: MathUtils.randomChoice(types)
              });
            }
            this.enemies.splice(j, 1);
          }
          break;
        }
      }

      // Check Asteroid Hit
      for (let k = this.asteroids.length - 1; k >= 0; k--) {
        const ast = this.asteroids[k];
        if (Collision2D.circleCircle(b.pos.x, b.pos.y, b.radius, ast.pos.x, ast.pos.y, ast.radius)) {
          ast.hp -= b.damage;
          hit = true;
          sound.playHit();
          if (ast.hp <= 0) {
            particles.createExplosion(ast.pos.x, ast.pos.y, ast.radius, '#8888aa');
            this.addScore(80);
            this.asteroids.splice(k, 1);
          }
          break;
        }
      }

      if (hit) {
        this.bullets.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    // 1. Starfield
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, this.width, this.height);

    for (const star of this.stars) {
      ctx.fillStyle = `rgba(200, 230, 255, ${star.brightness})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    // 2. Asteroids
    for (const ast of this.asteroids) {
      ctx.save();
      ctx.translate(ast.pos.x, ast.pos.y);
      ctx.rotate(ast.angle);
      ctx.strokeStyle = '#8a99ad';
      ctx.fillStyle = '#1b2230';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < ast.points.length; i++) {
        const pt = ast.points[i];
        const r = ast.radius * pt.rOffset;
        const px = Math.cos(pt.angle) * r;
        const py = Math.sin(pt.angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Powerups
    for (const p of this.powerups) {
      ctx.save();
      ctx.translate(p.pos.x, p.pos.y);
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.type === 'repair' ? '#00ffcc' : p.type === 'shield' ? '#00ffff' : '#ffff00';
      ctx.fillStyle = ctx.shadowColor;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.type === 'repair' ? '+' : p.type === 'shield' ? 'S' : 'U', 0, 0);
      ctx.restore();
    }

    // 4. Enemies
    for (const e of this.enemies) {
      ctx.save();
      ctx.translate(e.pos.x, e.pos.y);
      ctx.shadowBlur = 8;
      ctx.shadowColor = e.color;
      ctx.fillStyle = e.color;

      ctx.beginPath();
      if (e.type === 'scout') {
        ctx.moveTo(0, e.radius);
        ctx.lineTo(-e.radius, -e.radius);
        ctx.lineTo(0, -e.radius * 0.4);
        ctx.lineTo(e.radius, -e.radius);
      } else if (e.type === 'cruiser') {
        ctx.moveTo(0, e.radius);
        ctx.lineTo(-e.radius * 1.2, -e.radius * 0.5);
        ctx.lineTo(-e.radius * 0.8, -e.radius);
        ctx.lineTo(e.radius * 0.8, -e.radius);
        ctx.lineTo(e.radius * 1.2, -e.radius * 0.5);
      } else {
        ctx.moveTo(0, e.radius);
        ctx.lineTo(-e.radius, -e.radius);
        ctx.lineTo(e.radius, -e.radius);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 5. Boss
    if (this.bossActive && this.boss) {
      const b = this.boss;
      ctx.save();
      ctx.translate(b.pos.x, b.pos.y);
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ff0055';
      ctx.fillStyle = '#2a001a';
      ctx.strokeStyle = '#ff0055';
      ctx.lineWidth = 3;

      // Boss Body
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating Shield Blades
      ctx.rotate(b.shieldAngle);
      for (let i = 0; i < 4; i++) {
        ctx.rotate((Math.PI * 2) / 4);
        ctx.fillStyle = '#ffaa00';
        ctx.fillRect(b.radius + 6, -6, 18, 12);
      }
      ctx.restore();

      // Boss Healthbar
      const bw = 300, bh = 10;
      const bx = this.width / 2 - bw / 2, by = 45;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#ff0055';
      ctx.fillRect(bx, by, bw * (b.hp / b.maxHp), bh);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // 6. Bullets
    for (const b of this.bullets) {
      ctx.save();
      ctx.shadowBlur = 8;
      ctx.shadowColor = b.color;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const eb of this.enemyBullets) {
      ctx.save();
      ctx.shadowBlur = 8;
      ctx.shadowColor = eb.color;
      ctx.fillStyle = eb.color;
      ctx.beginPath();
      ctx.arc(eb.pos.x, eb.pos.y, eb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Player Ship
    if (this.player.invulnerableTimer % 0.15 < 0.08) {
      ctx.save();
      ctx.translate(this.player.pos.x, this.player.pos.y);
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#00ffff';

      // Hull
      ctx.fillStyle = '#0a2233';
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -this.player.radius * 1.3);
      ctx.lineTo(-this.player.radius, this.player.radius);
      ctx.lineTo(0, this.player.radius * 0.5);
      ctx.lineTo(this.player.radius, this.player.radius);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shield Aura
      if (this.player.shields > 0) {
        ctx.strokeStyle = `rgba(0, 255, 255, ${0.4 + (this.player.shields / this.player.maxShields) * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, this.player.radius * 1.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. In-Game HUD
    this._drawHUD(ctx);
  }

  _drawHUD(ctx) {
    // Hull HP Bar
    const hpWidth = 140;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(20, 20, hpWidth, 10);
    ctx.fillStyle = '#00ff88';
    ctx.fillRect(20, 20, hpWidth * (this.player.hp / this.player.maxHp), 10);
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(20, 20, hpWidth, 10);

    // Shield Bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(20, 34, hpWidth, 6);
    ctx.fillStyle = '#00ffff';
    ctx.fillRect(20, 34, hpWidth * (this.player.shields / this.player.maxShields), 6);

    // Energy Bar
    ctx.fillStyle = '#ffaa00';
    ctx.fillRect(20, 43, hpWidth * (this.player.energy / this.player.maxEnergy), 4);

    // Score & Weapon Status
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 28);
    ctx.fillText(`WEAPON: ${this.player.activeWeapon.toUpperCase()} [LVL ${this.player.weaponLevel}]`, this.width - 20, 48);
  }
}
