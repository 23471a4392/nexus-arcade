/**
 * Galaxy Defender (Neon Space Invaders & Galaga)
 * Crystal-clear, responsive arcade space shooter with alien formations and bunkers
 * Controls: Left/Right or A/D to move, Space/Click to fire.
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils, Collision2D, AABB } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

export class GalaxyDefender extends BaseGame {
  constructor(canvas, options = {}) {
    super('galaxy-defender', canvas, { bgmTheme: 'space', ...options });

    this.player = {
      x: this.width / 2,
      y: this.height - 40,
      width: 32,
      height: 24,
      speed: 380,
      fireTimer: 0,
      fireRate: 0.22,
      weaponType: 'single', // 'single', 'triple', 'plasma'
      weaponTimer: 0
    };

    this.bullets = [];
    this.alienBullets = [];
    this.aliens = [];
    this.bunkers = [];
    this.powerups = [];
    this.ufo = null;
    this.ufoTimer = 15;

    this.alienDirection = 1; // 1: right, -1: left
    this.alienStepDown = false;
    this.alienSpeed = 45;
    this.wave = 1;
    this.lives = 3;
  }

  start() {
    super.start();
    this.lives = 3;
    this.score = 0;
    this.wave = 1;
    this.player.x = this.width / 2;
    this.player.weaponType = 'single';
    this.bullets = [];
    this.alienBullets = [];
    this.powerups = [];
    this.ufo = null;
    this.ufoTimer = 15;

    this._initBunkers();
    this._spawnWave(this.wave);
  }

  _initBunkers() {
    this.bunkers = [];
    const count = 4;
    const spacing = this.width / (count + 1);

    for (let i = 1; i <= count; i++) {
      const bx = i * spacing;
      const by = this.height - 110;
      // 3x3 block bunker structure
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          if (r === 2 && (c === 1 || c === 2)) continue; // Archway cutout
          this.bunkers.push({
            box: new AABB(bx - 24 + c * 12, by + r * 10, 12, 10),
            hp: 3
          });
        }
      }
    }
  }

  _spawnWave(waveNum) {
    this.aliens = [];
    this.alienBullets = [];
    this.alienDirection = 1;
    this.alienSpeed = 40 + waveNum * 8;

    const rows = 5;
    const cols = 10;
    const alienW = 32;
    const alienH = 22;
    const startX = (this.width - cols * 44) / 2 + 20;
    const startY = 60;

    const alienTypes = ['commander', 'interceptor', 'interceptor', 'drone', 'drone'];
    const colors = ['#ff0055', '#ffaa00', '#ffaa00', '#00ffcc', '#00ffcc'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ax = startX + c * 44;
        const ay = startY + r * 32;
        this.aliens.push({
          pos: new Vec2(ax, ay),
          type: alienTypes[r],
          color: colors[r],
          width: alienW,
          height: alienH,
          points: (rows - r) * 50,
          diveTimer: Math.random() * 10 + 5,
          isDiving: false,
          diveVel: new Vec2(0, 0)
        });
      }
    }
  }

  update(dt) {
    // 1. Player Movement (A/D or Arrows / Mouse)
    const axis = input.getAxisVector();
    if (Math.abs(axis.x) > 0.1) {
      this.player.x += axis.x * this.player.speed * dt;
    } else if (input.mouse.x > 0) {
      this.player.x += (input.mouse.x - this.player.x) * 0.3;
    }

    this.player.x = MathUtils.clamp(this.player.x, 20, this.width - 20);

    // 2. Player Firing (Space / Action 1 / Click)
    this.player.fireTimer -= dt;
    if ((input.isActionDown('action1') || input.isActionDown('up') || input.mouse.down) && this.player.fireTimer <= 0) {
      this._firePlayerBullet();
    }

    if (this.player.weaponTimer > 0) {
      this.player.weaponTimer -= dt;
      if (this.player.weaponTimer <= 0) {
        this.player.weaponType = 'single';
      }
    }

    // 3. Update Player Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.pos.y += b.velY * dt;

      // Check hit UFO
      if (this.ufo && MathUtils.distance(b.pos.x, b.pos.y, this.ufo.x, this.ufo.y) < 22) {
        sound.playPowerup();
        this.addScore(500);
        particles.createExplosion(this.ufo.x, this.ufo.y, 35, '#ff0000');
        particles.createFloatingText(this.ufo.x, this.ufo.y, '+500 BONUS!', '#ffff00', 18);
        this.ufo = null;
        this.bullets.splice(i, 1);
        continue;
      }

      // Check hit Bunkers
      let hitBunker = false;
      for (let k = this.bunkers.length - 1; k >= 0; k--) {
        const bnk = this.bunkers[k];
        if (bnk.box.contains(b.pos.x, b.pos.y)) {
          bnk.hp--;
          if (bnk.hp <= 0) this.bunkers.splice(k, 1);
          hitBunker = true;
          break;
        }
      }
      if (hitBunker) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Check hit Aliens
      let hitAlien = false;
      for (let j = this.aliens.length - 1; j >= 0; j--) {
        const al = this.aliens[j];
        if (Math.abs(b.pos.x - al.pos.x) < al.width / 2 && Math.abs(b.pos.y - al.pos.y) < al.height / 2) {
          hitAlien = true;
          sound.playCoin();
          particles.createExplosion(al.pos.x, al.pos.y, 18, al.color);
          this.addScore(al.points);

          // Powerup drop chance
          if (Math.random() < 0.15) {
            const types = ['triple', 'plasma', 'bomb'];
            this.powerups.push({
              x: al.pos.x,
              y: al.pos.y,
              type: MathUtils.randomChoice(types)
            });
          }

          this.aliens.splice(j, 1);
          break;
        }
      }

      if (hitAlien) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.pos.y < -10) this.bullets.splice(i, 1);
    }

    // 4. Update Aliens Formation Movement
    let minX = this.width, maxX = 0;
    this.aliens.forEach(al => {
      if (!al.isDiving) {
        minX = Math.min(minX, al.pos.x - al.width / 2);
        maxX = Math.max(maxX, al.pos.x + al.width / 2);
      }
    });

    // Check hit wall edge to reverse and step down
    let hitEdge = false;
    if ((maxX >= this.width - 15 && this.alienDirection === 1) || (minX <= 15 && this.alienDirection === -1)) {
      this.alienDirection *= -1;
      hitEdge = true;
    }

    for (let i = this.aliens.length - 1; i >= 0; i--) {
      const al = this.aliens[i];
      if (al.isDiving) {
        al.pos.add(Vec2.scale(al.diveVel, dt));
        // Check collision with player
        if (MathUtils.distance(al.pos.x, al.pos.y, this.player.x, this.player.y) < 22) {
          this._damagePlayer();
          this.aliens.splice(i, 1);
          continue;
        }
        if (al.pos.y > this.height + 30) {
          // Loop back to top
          al.pos.y = 50;
          al.isDiving = false;
        }
      } else {
        al.pos.x += this.alienDirection * this.alienSpeed * dt;
        if (hitEdge) al.pos.y += 18;

        // Random Diving Attack Run
        al.diveTimer -= dt;
        if (al.diveTimer <= 0 && Math.random() < 0.2) {
          al.isDiving = true;
          const angle = Math.atan2(this.player.y - al.pos.y, this.player.x - al.pos.x);
          al.diveVel.set(Math.cos(angle) * 220, Math.sin(angle) * 220);
        }

        // Random Alien Shooting
        if (Math.random() < 0.003 + this.wave * 0.001) {
          this.alienBullets.push({
            pos: new Vec2(al.pos.x, al.pos.y + al.height / 2),
            velY: 280 + this.wave * 20
          });
        }

        // Alien reached bottom = Game Over
        if (al.pos.y >= this.player.y - 20) {
          this.setGameOver();
          return;
        }
      }
    }

    // 5. Update Alien Bullets
    for (let i = this.alienBullets.length - 1; i >= 0; i--) {
      const ab = this.alienBullets[i];
      ab.pos.y += ab.velY * dt;

      // Hit Bunker
      let hitBunker = false;
      for (let k = this.bunkers.length - 1; k >= 0; k--) {
        const bnk = this.bunkers[k];
        if (bnk.box.contains(ab.pos.x, ab.pos.y)) {
          bnk.hp--;
          if (bnk.hp <= 0) this.bunkers.splice(k, 1);
          hitBunker = true;
          break;
        }
      }
      if (hitBunker) {
        this.alienBullets.splice(i, 1);
        continue;
      }

      // Hit Player
      if (Math.abs(ab.pos.x - this.player.x) < 18 && Math.abs(ab.pos.y - this.player.y) < 16) {
        this._damagePlayer();
        this.alienBullets.splice(i, 1);
        continue;
      }

      if (ab.pos.y > this.height + 10) this.alienBullets.splice(i, 1);
    }

    // 6. Bonus Red Mystery UFO
    this.ufoTimer -= dt;
    if (this.ufoTimer <= 0 && !this.ufo) {
      this.ufoTimer = Math.random() * 15 + 15;
      this.ufo = { x: -30, y: 35, speed: 180 };
      sound.playLaser(400, 800, 0.2);
    }
    if (this.ufo) {
      this.ufo.x += this.ufo.speed * dt;
      if (this.ufo.x > this.width + 40) this.ufo = null;
    }

    // 7. Powerup pickups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.y += 140 * dt;

      if (MathUtils.distance(p.x, p.y, this.player.x, this.player.y) < 24) {
        this._applyPowerup(p.type);
        this.powerups.splice(i, 1);
        continue;
      }

      if (p.y > this.height + 20) this.powerups.splice(i, 1);
    }

    // 8. Wave Cleared!
    if (this.aliens.length === 0) {
      sound.playVictory();
      this.addScore(1500 * this.wave);
      particles.createConfetti(this.width / 2, this.height / 2, 50);
      this.wave++;
      this._spawnWave(this.wave);
    }
  }

  _firePlayerBullet() {
    this.player.fireTimer = this.player.fireRate;
    sound.playLaser(950, 450, 0.08);

    if (this.player.weaponType === 'single') {
      this.bullets.push({ pos: new Vec2(this.player.x, this.player.y - 14), velY: -700, color: '#00ffff' });
    } else if (this.player.weaponType === 'triple') {
      this.bullets.push({ pos: new Vec2(this.player.x, this.player.y - 14), velY: -700, color: '#00ffff' });
      this.bullets.push({ pos: new Vec2(this.player.x - 12, this.player.y - 10), velY: -700, color: '#ffaa00' });
      this.bullets.push({ pos: new Vec2(this.player.x + 12, this.player.y - 10), velY: -700, color: '#ffaa00' });
    } else if (this.player.weaponType === 'plasma') {
      this.bullets.push({ pos: new Vec2(this.player.x, this.player.y - 14), velY: -850, color: '#39ff14' });
    }
  }

  _damagePlayer() {
    this.lives--;
    sound.playHit();
    this.camera.addTrauma(0.5);
    particles.createExplosion(this.player.x, this.player.y, 30, '#ff0055');

    if (this.lives <= 0) {
      this.setGameOver();
    }
  }

  _applyPowerup(type) {
    sound.playPowerup();
    if (type === 'triple') {
      this.player.weaponType = 'triple';
      this.player.weaponTimer = 10;
      particles.createFloatingText(this.player.x, this.player.y - 20, 'TRIPLE LASERS!', '#ffaa00');
    } else if (type === 'plasma') {
      this.player.weaponType = 'plasma';
      this.player.weaponTimer = 8;
      particles.createFloatingText(this.player.x, this.player.y - 20, 'HYPER PLASMA!', '#39ff14');
    } else if (type === 'bomb') {
      // Clear half of the screen aliens
      sound.playExplosion(1.5, 0.6);
      this.camera.addTrauma(0.6);
      this.aliens.slice(0, 6).forEach(al => {
        particles.createExplosion(al.pos.x, al.pos.y, 20, al.color);
        this.addScore(al.points);
      });
      this.aliens = this.aliens.slice(6);
      particles.createFloatingText(this.player.x, this.player.y - 20, 'EMP SMART BOMB!', '#ff00ff');
    }
  }

  draw(ctx) {
    // 1. Starfield Background
    ctx.fillStyle = '#050611';
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Mystery UFO
    if (this.ufo) {
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#ff0055';
      ctx.fillStyle = '#ff0055';
      ctx.beginPath();
      ctx.ellipse(this.ufo.x, this.ufo.y, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.ufo.x, this.ufo.y - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Green Defense Bunkers
    for (const b of this.bunkers) {
      ctx.fillStyle = b.hp === 3 ? '#00ff88' : b.hp === 2 ? '#ffaa00' : '#ff0055';
      ctx.fillRect(b.box.x, b.box.y, b.box.width, b.box.height);
    }

    // 4. Aliens Formation
    for (const al of this.aliens) {
      ctx.save();
      ctx.translate(al.pos.x, al.pos.y);
      ctx.shadowBlur = 8;
      ctx.shadowColor = al.color;
      ctx.fillStyle = al.color;

      // Alien shape
      ctx.beginPath();
      ctx.arc(0, 0, al.width / 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#000000';
      ctx.fillRect(-6, -3, 3, 3);
      ctx.fillRect(3, -3, 3, 3);
      ctx.restore();
    }

    // 5. Powerups
    for (const p of this.powerups) {
      ctx.save();
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#ffff00';
      ctx.fillStyle = '#ffff00';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.color || '#00ffff';
      ctx.shadowBlur = 6;
      ctx.shadowColor = ctx.fillStyle;
      ctx.fillRect(b.pos.x - 2, b.pos.y - 8, 4, 12);
    }

    for (const ab of this.alienBullets) {
      ctx.fillStyle = '#ff0055';
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#ff0055';
      ctx.fillRect(ab.pos.x - 2, ab.pos.y, 4, 10);
    }

    // 7. Player Ship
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

    // 8. In-Game HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`WAVE: ${this.wave}`, 20, 26);
    ctx.fillText(`LIVES: ${'🚀 '.repeat(Math.max(0, this.lives))}`, 140, 26);
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, this.width - 20, 26);
  }
}
