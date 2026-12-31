/**
 * Shadow Runner: Neo Tokyo - Cyberpunk Precision Platformer & Endless Runner
 * Features: Wall jumps, Slide dash, Grappling hook, Slow-mo bullet time, Katana deflect
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, AABB, MathUtils } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

export class ShadowRunner extends BaseGame {
  constructor(canvas, options = {}) {
    super('shadow-runner', canvas, { bgmTheme: 'cyberpunk', ...options });

    this.player = {
      pos: new Vec2(100, 300),
      vel: new Vec2(0, 0),
      width: 22,
      height: 38,
      grounded: false,
      onWall: 0, // -1 for left wall, 1 for right wall, 0 for none
      jumpCount: 0,
      maxJumps: 2,
      sliding: false,
      slideTimer: 0,
      grappling: false,
      grappleTarget: null,
      grappleLength: 0,
      slowMoActive: false,
      slowMoEnergy: 100,
      maxSlowMoEnergy: 100,
      slashing: false,
      slashTimer: 0,
      hp: 100,
      maxHp: 100
    };

    this.gravity = 1400;
    this.runSpeed = 380;
    this.jumpForce = -520;
    this.wallSlideSpeed = 120;
    this.distance = 0;

    this.platforms = [];
    this.hazards = [];
    this.coins = [];
    this.grappleAnchors = [];
    this.drones = [];
    this.projectiles = [];

    this.worldGenX = 0;
    this.buildings = [];
    this._initCityBackground();
  }

  _initCityBackground() {
    this.buildings = [];
    for (let i = 0; i < 20; i++) {
      this.buildings.push({
        x: i * 80,
        width: MathUtils.randomRange(50, 110),
        height: MathUtils.randomRange(150, 380),
        windows: Math.floor(Math.random() * 8) + 4,
        layer: Math.random() < 0.5 ? 1 : 2
      });
    }
  }

  start() {
    super.start();
    this.distance = 0;
    this.score = 0;
    this.player.pos.set(100, 300);
    this.player.vel.set(0, 0);
    this.player.hp = 100;
    this.player.slowMoEnergy = 100;

    this.platforms = [
      new AABB(0, 450, 600, 150),
      new AABB(700, 420, 400, 180),
      new AABB(1200, 400, 500, 200)
    ];
    this.hazards = [];
    this.coins = [];
    this.grappleAnchors = [];
    this.drones = [];
    this.projectiles = [];
    this.worldGenX = 1700;
  }

  update(dt) {
    // 1. Slow-Motion Mechanics
    let timeScale = 1.0;
    if (input.isActionDown('action2') && this.player.slowMoEnergy > 10) {
      this.player.slowMoActive = true;
      timeScale = 0.45;
      this.player.slowMoEnergy = Math.max(0, this.player.slowMoEnergy - 30 * dt);
    } else {
      this.player.slowMoActive = false;
      this.player.slowMoEnergy = Math.min(this.player.maxSlowMoEnergy, this.player.slowMoEnergy + 15 * dt);
    }

    const effectiveDt = dt * timeScale;

    // 2. Continuous Run Speed & Distance
    this.distance += (this.runSpeed * effectiveDt) / 10;
    this.addScore(Math.floor(this.runSpeed * effectiveDt * 0.1));
    progression.updateQuestProgress('q_runner_dist', Math.floor(this.runSpeed * effectiveDt * 0.1));

    if (this.distance > 2000) {
      progression.unlockAchievement('sr_speed_demon');
    }

    // 3. Player Horizontal Movement
    const axis = input.getAxisVector();
    this.player.vel.x = this.runSpeed + axis.x * 80;

    // 4. Slide Mechanics
    if (input.isActionDown('down') && this.player.grounded && !this.player.sliding) {
      this.player.sliding = true;
      this.player.slideTimer = 0.4;
      this.player.height = 20;
      sound.playDash();
    }
    if (this.player.sliding) {
      this.player.slideTimer -= effectiveDt;
      if (this.player.slideTimer <= 0 || !this.player.grounded) {
        this.player.sliding = false;
        this.player.height = 38;
      }
    }

    // 5. Katana Slash Attack
    if (input.isActionJustPressed('action1') && !this.player.slashing) {
      this.player.slashing = true;
      this.player.slashTimer = 0.22;
      sound.playLaser(1100, 600, 0.08);

      // Deflect nearby drone projectiles
      for (const proj of this.projectiles) {
        const d = MathUtils.distance(this.player.pos.x, this.player.pos.y, proj.pos.x, proj.pos.y);
        if (d < 70) {
          proj.vel.scale(-1.5);
          proj.reflected = true;
          sound.playPowerup();
          particles.createLaserSparks(proj.pos.x, proj.pos.y, 1, 0, '#00ffff');
        }
      }
    }
    if (this.player.slashing) {
      this.player.slashTimer -= effectiveDt;
      if (this.player.slashTimer <= 0) this.player.slashing = false;
    }

    // 6. Jump & Wall Jump
    if (input.isActionJustPressed('action1') || input.isActionJustPressed('up')) {
      if (this.player.grounded) {
        this.player.vel.y = this.jumpForce;
        this.player.grounded = false;
        this.player.jumpCount = 1;
        sound.playJump();
        particles.emit(this.player.pos.x, this.player.pos.y + 19, 6, { shape: 'spark' });
      } else if (this.player.onWall !== 0) {
        // Wall kick jump
        this.player.vel.y = this.jumpForce * 0.95;
        this.player.vel.x = -this.player.onWall * 300;
        this.player.jumpCount = 1;
        sound.playJump();
        progression.unlockAchievement('sr_grapple_master');
      } else if (this.player.jumpCount < this.player.maxJumps) {
        // Double jump
        this.player.vel.y = this.jumpForce * 0.85;
        this.player.jumpCount++;
        sound.playJump();
        particles.emit(this.player.pos.x, this.player.pos.y + 19, 8, { color: '#00ffff', shape: 'ring' });
      }
    }

    // 7. Grappling Hook Mechanics
    if (input.isActionJustPressed('action3')) {
      // Find nearest grapple anchor in front
      const anchor = this.grappleAnchors.find(a => a.x > this.player.pos.x && MathUtils.distance(this.player.pos.x, this.player.pos.y, a.x, a.y) < 260);
      if (anchor) {
        this.player.grappling = true;
        this.player.grappleTarget = anchor;
        this.player.grappleLength = MathUtils.distance(this.player.pos.x, this.player.pos.y, anchor.x, anchor.y);
        sound.playLaser(700, 1200, 0.1);
      }
    }
    if (!input.isActionDown('action3')) {
      this.player.grappling = false;
      this.player.grappleTarget = null;
    }

    // 8. Apply Gravity & Grapple Physics
    if (this.player.grappling && this.player.grappleTarget) {
      const gx = this.player.grappleTarget.x - this.player.pos.x;
      const gy = this.player.grappleTarget.y - this.player.pos.y;
      const dist = Math.hypot(gx, gy);
      if (dist > 10) {
        this.player.vel.x += (gx / dist) * 1200 * effectiveDt;
        this.player.vel.y += (gy / dist) * 1200 * effectiveDt;
      }
    } else {
      const wallSlideActive = this.player.onWall !== 0 && this.player.vel.y > 0;
      const currentGravity = wallSlideActive ? this.gravity * 0.3 : this.gravity;
      this.player.vel.y += currentGravity * effectiveDt;
    }

    // 9. Move and Resolve Tile Collisions
    this.player.pos.x += this.player.vel.x * effectiveDt;
    this._resolveHorizontalCollisions();

    this.player.pos.y += this.player.vel.y * effectiveDt;
    this._resolveVerticalCollisions();

    // 10. Update Camera to follow player smoothly
    this.camera.pos.x = this.player.pos.x - 200;
    this.camera.pos.y = MathUtils.clamp(this.player.pos.y - 300, 0, 400);

    // 11. World Procedural Generation
    this._generateWorldAhead();

    // 12. Update Drones & Hazards
    this._updateDrones(effectiveDt);

    // 13. Check Death / Pitfall
    if (this.player.pos.y > 700 || this.player.hp <= 0) {
      this.setGameOver();
    }
  }

  _resolveHorizontalCollisions() {
    this.player.onWall = 0;
    const playerBox = new AABB(
      this.player.pos.x - this.player.width / 2,
      this.player.pos.y - this.player.height / 2,
      this.player.width,
      this.player.height
    );

    for (const plat of this.platforms) {
      if (playerBox.intersects(plat)) {
        if (this.player.vel.x > 0 && playerBox.right > plat.left && playerBox.left < plat.left) {
          this.player.pos.x = plat.left - this.player.width / 2;
          this.player.onWall = 1;
        } else if (this.player.vel.x < 0 && playerBox.left < plat.right && playerBox.right > plat.right) {
          this.player.pos.x = plat.right + this.player.width / 2;
          this.player.onWall = -1;
        }
      }
    }
  }

  _resolveVerticalCollisions() {
    this.player.grounded = false;
    const playerBox = new AABB(
      this.player.pos.x - this.player.width / 2,
      this.player.pos.y - this.player.height / 2,
      this.player.width,
      this.player.height
    );

    for (const plat of this.platforms) {
      if (playerBox.intersects(plat)) {
        if (this.player.vel.y > 0 && playerBox.bottom > plat.top && playerBox.top < plat.top) {
          this.player.pos.y = plat.top - this.player.height / 2;
          this.player.vel.y = 0;
          this.player.grounded = true;
          this.player.jumpCount = 0;
        } else if (this.player.vel.y < 0 && playerBox.top < plat.bottom && playerBox.bottom > plat.bottom) {
          this.player.pos.y = plat.bottom + this.player.height / 2;
          this.player.vel.y = 0;
        }
      }
    }
  }

  _generateWorldAhead() {
    while (this.worldGenX < this.player.pos.x + 1200) {
      const gap = MathUtils.randomRange(100, 220);
      const platWidth = MathUtils.randomRange(300, 700);
      const platHeight = MathUtils.randomRange(120, 260);
      const platY = MathUtils.randomRange(350, 480);

      const plat = new AABB(this.worldGenX + gap, platY, platWidth, platHeight);
      this.platforms.push(plat);

      // Add Grapple Anchor above gaps
      if (gap > 140 && Math.random() < 0.7) {
        this.grappleAnchors.push({
          x: this.worldGenX + gap * 0.5,
          y: platY - MathUtils.randomRange(140, 220)
        });
      }

      // Add Laser Hazard
      if (Math.random() < 0.4) {
        this.hazards.push({
          x: plat.x + MathUtils.randomRange(60, platWidth - 60),
          y: plat.y - 15,
          width: 30,
          height: 15
        });
      }

      // Add Drone Sentry
      if (Math.random() < 0.3) {
        this.drones.push({
          pos: new Vec2(plat.x + platWidth / 2, plat.y - 120),
          vel: new Vec2(0, 0),
          fireTimer: 1.5,
          hp: 20
        });
      }

      // Add Energy Shards
      for (let i = 0; i < 4; i++) {
        this.coins.push({
          x: plat.x + 40 + i * 40,
          y: plat.y - 30,
          collected: false
        });
      }

      this.worldGenX += gap + platWidth;
    }

    // Prune stale platforms behind camera
    const pruneX = this.player.pos.x - 600;
    this.platforms = this.platforms.filter(p => p.right > pruneX);
    this.hazards = this.hazards.filter(h => h.x + h.width > pruneX);
    this.coins = this.coins.filter(c => c.x > pruneX);
    this.grappleAnchors = this.grappleAnchors.filter(a => a.x > pruneX);
    this.drones = this.drones.filter(d => d.pos.x > pruneX);
  }

  _updateDrones(dt) {
    // Drones shoot lasers at player
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.fireTimer -= dt;
      if (d.fireTimer <= 0 && d.pos.x > this.player.pos.x && d.pos.x < this.player.pos.x + 500) {
        d.fireTimer = 2.0;
        const angle = Math.atan2(this.player.pos.y - d.pos.y, this.player.pos.x - d.pos.x);
        this.projectiles.push({
          pos: d.pos.clone(),
          vel: new Vec2(Math.cos(angle) * 320, Math.sin(angle) * 320),
          reflected: false
        });
      }
    }

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.pos.add(Vec2.scale(proj.vel, dt));

      // Hit player
      if (!proj.reflected && MathUtils.distance(proj.pos.x, proj.pos.y, this.player.pos.x, this.player.pos.y) < 20) {
        this.player.hp -= 25;
        this.camera.addTrauma(0.3);
        sound.playHit();
        particles.createExplosion(this.player.pos.x, this.player.pos.y, 15, '#ff0055');
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit drone if reflected
      if (proj.reflected) {
        for (let j = this.drones.length - 1; j >= 0; j--) {
          const drone = this.drones[j];
          if (MathUtils.distance(proj.pos.x, proj.pos.y, drone.pos.x, drone.pos.y) < 25) {
            particles.createExplosion(drone.pos.x, drone.pos.y, 30, '#00ffff');
            this.addScore(500);
            this.drones.splice(j, 1);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }

    // Check Coins Pickups
    for (const c of this.coins) {
      if (!c.collected && MathUtils.distance(this.player.pos.x, this.player.pos.y, c.x, c.y) < 26) {
        c.collected = true;
        sound.playCoin();
        this.addScore(100);
        storage.addCurrency(1, 0);
        particles.createFloatingText(c.x, c.y, '+100', '#00ffff', 14);
      }
    }
  }

  draw(ctx) {
    // Cyberpunk Parallax Background
    ctx.fillStyle = '#0a0815';
    ctx.fillRect(0, 0, this.width, this.height);

    // Distant Neon Grid Skyline
    ctx.save();
    for (const b of this.buildings) {
      const parX = (b.x - this.camera.pos.x * (b.layer === 1 ? 0.2 : 0.4)) % (this.width + 200);
      ctx.fillStyle = b.layer === 1 ? '#120e24' : '#1e163b';
      ctx.fillRect(parX, this.height - b.height, b.width, b.height);

      ctx.fillStyle = b.layer === 1 ? 'rgba(0, 255, 255, 0.15)' : 'rgba(255, 0, 128, 0.2)';
      for (let w = 0; w < b.windows; w++) {
        ctx.fillRect(parX + 8, this.height - b.height + 15 + w * 22, b.width - 16, 8);
      }
    }
    ctx.restore();

    // Camera Transform for World Entities
    this.camera.applyTransform(ctx);

    // 1. Grapple Line
    if (this.player.grappling && this.player.grappleTarget) {
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#00ffff';
      ctx.beginPath();
      ctx.moveTo(this.player.pos.x, this.player.pos.y);
      ctx.lineTo(this.player.grappleTarget.x, this.player.grappleTarget.y);
      ctx.stroke();
    }

    // 2. Grapple Anchors
    for (const a of this.grappleAnchors) {
      ctx.fillStyle = '#ffaa00';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ffaa00';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Platforms
    for (const plat of this.platforms) {
      ctx.fillStyle = '#0e111a';
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#00ffff';
      ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
      ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);
    }

    // 4. Hazards (Laser Spikes)
    for (const h of this.hazards) {
      ctx.fillStyle = '#ff0055';
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff0055';
      ctx.fillRect(h.x, h.y, h.width, h.height);
    }

    // 5. Coins
    for (const c of this.coins) {
      if (!c.collected) {
        ctx.fillStyle = '#00ffff';
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#00ffff';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Drones
    for (const d of this.drones) {
      ctx.fillStyle = '#ff0077';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ff0077';
      ctx.fillRect(d.pos.x - 12, d.pos.y - 8, 24, 16);
    }

    // 7. Projectiles
    for (const proj of this.projectiles) {
      ctx.fillStyle = proj.reflected ? '#00ffff' : '#ff0055';
      ctx.shadowBlur = 8;
      ctx.shadowColor = ctx.fillStyle;
      ctx.beginPath();
      ctx.arc(proj.pos.x, proj.pos.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Player Ninja
    ctx.save();
    ctx.translate(this.player.pos.x, this.player.pos.y);
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00ffcc';
    ctx.fillStyle = '#00ffcc';

    // Body
    ctx.fillRect(-this.player.width / 2, -this.player.height / 2, this.player.width, this.player.height);

    // Visor
    ctx.fillStyle = '#ff0055';
    ctx.fillRect(2, -this.player.height / 2 + 4, 8, 4);

    // Katana Slash Arc
    if (this.player.slashing) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#00ffff';
      ctx.beginPath();
      ctx.arc(10, 0, 32, -Math.PI / 3, Math.PI / 3);
      ctx.stroke();
    }
    ctx.restore();

    this.camera.restoreTransform(ctx);

    // 9. In-Game HUD
    this._drawHUD(ctx);
  }

  _drawHUD(ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DIST: ${Math.floor(this.distance)} M`, 20, 30);
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, 20, 52);

    // Slow-Mo Energy Bar
    const bw = 120;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(20, 65, bw, 8);
    ctx.fillStyle = this.player.slowMoActive ? '#ff00ff' : '#00ffff';
    ctx.fillRect(20, 65, bw * (this.player.slowMoEnergy / this.player.maxSlowMoEnergy), 8);
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(20, 65, bw, 8);
  }
}
