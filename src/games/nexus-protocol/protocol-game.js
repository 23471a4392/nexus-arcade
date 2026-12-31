/**
 * Nexus Protocol - Strategic Grid Tower Defense
 * Features: Multi-element Turrets, Wave Spawning, Tech Upgrades, Creep AI & Boss Sieges
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils, Collision2D } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

const GRID_COLS = 16;
const GRID_ROWS = 12;
const CELL_SIZE = 48;

export class NexusProtocol extends BaseGame {
  constructor(canvas, options = {}) {
    super('nexus-protocol', canvas, { bgmTheme: 'arcade', ...options });

    this.grid = Array(GRID_ROWS).fill(null).map(() => Array(GRID_COLS).fill(0));
    this.coreHp = 100;
    this.maxCoreHp = 100;
    this.energy = 250;
    this.wave = 1;
    this.waveTimer = 0;
    this.waveActive = false;
    this.enemiesRemainingInWave = 0;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.selectedTowerType = 'pulse'; // 'pulse', 'cryo', 'tesla', 'plasma'
    this.selectedTowerInstance = null;

    // Defined Enemy Walk Path Waypoints
    this.waypoints = [
      new Vec2(0, 3 * CELL_SIZE + CELL_SIZE / 2),
      new Vec2(5 * CELL_SIZE + CELL_SIZE / 2, 3 * CELL_SIZE + CELL_SIZE / 2),
      new Vec2(5 * CELL_SIZE + CELL_SIZE / 2, 8 * CELL_SIZE + CELL_SIZE / 2),
      new Vec2(11 * CELL_SIZE + CELL_SIZE / 2, 8 * CELL_SIZE + CELL_SIZE / 2),
      new Vec2(11 * CELL_SIZE + CELL_SIZE / 2, 4 * CELL_SIZE + CELL_SIZE / 2),
      new Vec2(15 * CELL_SIZE + CELL_SIZE / 2, 4 * CELL_SIZE + CELL_SIZE / 2)
    ];

    this.towerCosts = {
      pulse: 80,
      cryo: 120,
      tesla: 160,
      plasma: 220
    };
  }

  start() {
    super.start();
    this.coreHp = 100;
    this.energy = 300;
    this.wave = 1;
    this.score = 0;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.waveActive = false;
    this._startNextWave();
  }

  _startNextWave() {
    this.waveActive = true;
    this.enemiesRemainingInWave = 8 + this.wave * 4;
    this.spawnTimer = 0;
  }

  update(dt) {
    // 1. Tower Placement via Mouse / Touch Click
    if (input.mouse.justPressed) {
      this._handleMapClick(input.mouse.x, input.mouse.y);
    }

    // 2. Wave Enemy Spawning
    if (this.waveActive && this.enemiesRemainingInWave > 0) {
      this.spawnTimer += dt;
      if (this.spawnTimer > 1.2 - Math.min(0.8, this.wave * 0.05)) {
        this.spawnTimer = 0;
        this.enemiesRemainingInWave--;
        this._spawnEnemy();
      }
    } else if (this.waveActive && this.enemies.length === 0 && this.enemiesRemainingInWave === 0) {
      // Wave Cleared!
      this.waveActive = false;
      this.wave++;
      this.energy += 100 + this.wave * 20;
      this.addScore(1000 * this.wave);
      sound.playVictory();
      particles.createConfetti(this.width / 2, this.height / 2, 40);

      if (this.wave >= 20) {
        progression.unlockAchievement('np_wave_20');
      }

      // Next wave countdown
      setTimeout(() => {
        if (this.state === GameState.PLAYING) this._startNextWave();
      }, 4000);
    }

    // 3. Update Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const targetWp = this.waypoints[e.wpIdx];

      if (targetWp) {
        const dx = targetWp.x - e.pos.x;
        const dy = targetWp.y - e.pos.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 5) {
          e.wpIdx++;
          if (e.wpIdx >= this.waypoints.length) {
            // Reached Nexus Core
            this.coreHp -= e.dmg;
            sound.playHit();
            this.camera.addTrauma(0.4);
            particles.createExplosion(e.pos.x, e.pos.y, 25, '#ff0055');
            this.enemies.splice(i, 1);

            if (this.coreHp <= 0) {
              this.coreHp = 0;
              this.setGameOver();
            }
            continue;
          }
        } else {
          const moveDist = e.speed * (e.slowDuration > 0 ? 0.5 : 1.0) * dt;
          e.pos.x += (dx / dist) * moveDist;
          e.pos.y += (dy / dist) * moveDist;
        }
      }

      if (e.slowDuration > 0) e.slowDuration -= dt;
    }

    // 4. Update Towers & Target Acquisition
    for (const t of this.towers) {
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        // Find in-range enemy
        const inRange = this.enemies.filter(e => MathUtils.distance(t.pos.x, t.pos.y, e.pos.x, e.pos.y) <= t.range);
        if (inRange.length > 0) {
          const target = inRange[0];
          this._fireTower(t, target, inRange);
          t.fireTimer = t.fireRate;
        }
      }
    }

    // 5. Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const dx = p.target.pos.x - p.pos.x;
      const dy = p.target.pos.y - p.pos.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 10) {
        // Hit
        this._applyDamage(p.target, p.damage, p.type);
        this.projectiles.splice(i, 1);
      } else {
        p.pos.x += (dx / dist) * p.speed * dt;
        p.pos.y += (dy / dist) * p.speed * dt;
      }
    }
  }

  _handleMapClick(mx, my) {
    const gx = Math.floor(mx / CELL_SIZE);
    const gy = Math.floor(my / CELL_SIZE);

    if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return;

    // Check cost & placement
    const cost = this.towerCosts[this.selectedTowerType];
    if (this.energy >= cost && !this.towers.some(t => t.gx === gx && t.gy === gy)) {
      this.energy -= cost;
      this.towers.push(this._createTower(gx, gy, this.selectedTowerType));
      sound.playPowerup();
      progression.updateQuestProgress('q_protocol_towers', 1);
    }
  }

  _createTower(gx, gy, type) {
    const cx = gx * CELL_SIZE + CELL_SIZE / 2;
    const cy = gy * CELL_SIZE + CELL_SIZE / 2;

    const towerDefs = {
      pulse: { range: 140, fireRate: 0.35, damage: 16, color: '#00ffff' },
      cryo: { range: 110, fireRate: 0.6, damage: 8, color: '#00ffcc' },
      tesla: { range: 130, fireRate: 0.8, damage: 32, color: '#ffff00' },
      plasma: { range: 170, fireRate: 1.4, damage: 65, color: '#ff0055' }
    };

    const def = towerDefs[type];
    return {
      gx, gy,
      pos: new Vec2(cx, cy),
      type: type,
      level: 1,
      range: def.range,
      fireRate: def.fireRate,
      damage: def.damage,
      color: def.color,
      fireTimer: 0
    };
  }

  _fireTower(tower, target, inRangeEnemies) {
    if (tower.type === 'tesla') {
      sound.playLaser(1000, 400, 0.1);
      inRangeEnemies.slice(0, 3).forEach(e => {
        this._applyDamage(e, tower.damage, 'tesla');
        particles.emit(e.pos.x, e.pos.y, 4, { color: '#ffff00', shape: 'spark' });
      });
      progression.unlockAchievement('np_tesla_storm');
    } else {
      sound.playLaser(750, 250, 0.08);
      this.projectiles.push({
        pos: tower.pos.clone(),
        target: target,
        damage: tower.damage,
        type: tower.type,
        speed: 550,
        color: tower.color
      });
    }
  }

  _applyDamage(enemy, dmg, type) {
    enemy.hp -= dmg;
    particles.createLaserSparks(enemy.pos.x, enemy.pos.y, 0, 1, '#ffffff');

    if (type === 'cryo') {
      enemy.slowDuration = 2.0;
    }

    if (enemy.hp <= 0) {
      particles.createExplosion(enemy.pos.x, enemy.pos.y, 20, '#ff0055');
      this.energy += enemy.bounty;
      this.addScore(enemy.scoreVal);
      this.enemies = this.enemies.filter(e => e !== enemy);
    }
  }

  _spawnEnemy() {
    const isBoss = this.enemiesRemainingInWave === 0 && this.wave % 5 === 0;
    this.enemies.push({
      pos: this.waypoints[0].clone(),
      wpIdx: 1,
      hp: isBoss ? 600 + this.wave * 120 : 45 + this.wave * 15,
      maxHp: isBoss ? 600 + this.wave * 120 : 45 + this.wave * 15,
      speed: isBoss ? 45 : 75 + Math.random() * 25,
      dmg: isBoss ? 40 : 10,
      bounty: isBoss ? 80 : 15,
      scoreVal: isBoss ? 1500 : 200,
      slowDuration: 0,
      isBoss: isBoss
    });
  }

  draw(ctx) {
    // 1. Grid Background
    ctx.fillStyle = '#060914';
    ctx.fillRect(0, 0, this.width, this.height);

    // Waypoint Path
    ctx.strokeStyle = '#1b233a';
    ctx.lineWidth = CELL_SIZE * 0.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(this.waypoints[0].x, this.waypoints[0].y);
    for (let i = 1; i < this.waypoints.length; i++) {
      ctx.lineTo(this.waypoints[i].x, this.waypoints[i].y);
    }
    ctx.stroke();

    // 2. Towers
    for (const t of this.towers) {
      ctx.fillStyle = t.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = t.color;
      ctx.beginPath();
      ctx.arc(t.pos.x, t.pos.y, 16, 0, Math.PI * 2);
      ctx.fill();

      // Range indicator ring on mouse hover
      if (MathUtils.distance(input.mouse.x, input.mouse.y, t.pos.x, t.pos.y) < 20) {
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(t.pos.x, t.pos.y, t.range, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3. Enemies
    for (const e of this.enemies) {
      ctx.fillStyle = e.isBoss ? '#ff0055' : e.slowDuration > 0 ? '#00ffff' : '#ffaa00';
      ctx.shadowBlur = 8;
      ctx.shadowColor = ctx.fillStyle;
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y, e.isBoss ? 20 : 10, 0, Math.PI * 2);
      ctx.fill();

      // Health bar
      const bw = e.isBoss ? 36 : 20;
      ctx.fillStyle = '#000000';
      ctx.fillRect(e.pos.x - bw / 2, e.pos.y - 18, bw, 4);
      ctx.fillStyle = '#00ff88';
      ctx.fillRect(e.pos.x - bw / 2, e.pos.y - 18, bw * (e.hp / e.maxHp), 4);
    }

    // 4. Projectiles
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 6;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. In-Game HUD
    this._drawHUD(ctx);
  }

  _drawHUD(ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`CORE: ${this.coreHp}/${this.maxCoreHp}`, 20, 26);
    ctx.fillText(`ENERGY: ⚡${this.energy}`, 160, 26);
    ctx.fillText(`WAVE: ${this.wave}`, 290, 26);
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, 400, 26);
  }
}
