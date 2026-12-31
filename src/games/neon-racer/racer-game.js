/**
 * Neon Racer: Drift Horizon - Pseudo-3D Retro Synthwave Arcade Racer
 * Features: Mathematical 3D Road Projection, Hills & Curvature, Nitro Boost, Rival Traffic AI, Drift Physics
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

const ROAD_WIDTH = 2000;
const SEGMENT_LENGTH = 200;
const RUMBLE_LENGTH = 3;
const CAMERA_HEIGHT = 1000;
const DRAW_DISTANCE = 300;

export class NeonRacer extends BaseGame {
  constructor(canvas, options = {}) {
    super('neon-racer', canvas, { bgmTheme: 'racer', ...options });

    this.segments = [];
    this.trackLength = 0;
    this.playerX = 0; // -1 to 1 across road
    this.position = 0; // z-distance down track
    this.speed = 0;
    this.maxSpeed = 12000; // in game units
    this.accel = 4000;
    this.breaking = -8000;
    this.decel = -2000;

    this.nitro = 100;
    this.maxNitro = 100;
    this.nitroActive = false;
    this.drifting = false;
    this.driftTimer = 0;

    this.traffic = [];
    this.timeRemaining = 60;
    this.checkpointDistance = 40000;
    this.nextCheckpoint = 40000;

    this._buildTrack();
  }

  _buildTrack() {
    this.segments = [];
    // Build undulating curves and hills
    this._addRoadSection(100, 100, 0, 0);
    this._addRoadSection(150, 150, 3, 40); // curve right + hill
    this._addRoadSection(100, 100, 0, -30);
    this._addRoadSection(180, 180, -4, 20); // curve left
    this._addRoadSection(120, 120, 0, 0);
    this._addRoadSection(200, 200, 5, -40); // sharp right dip
    this._addRoadSection(150, 150, 0, 0);

    this.trackLength = this.segments.length * SEGMENT_LENGTH;
    this._initTraffic();
  }

  _addRoadSection(enter, hold, curve, hill) {
    const total = enter + hold;
    for (let n = 0; n < total; n++) {
      const p1y = n === 0 ? 0 : this.segments[this.segments.length - 1].p1.world.y;
      const p2y = p1y + (n < enter ? (n / enter) * hill : hill);
      const segmentCurve = n < enter ? (n / enter) * curve : curve;

      const idx = this.segments.length;
      this.segments.push({
        index: idx,
        p1: { world: { y: p1y, z: idx * SEGMENT_LENGTH }, camera: {}, screen: {} },
        p2: { world: { y: p2y, z: (idx + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
        curve: segmentCurve,
        color: Math.floor(idx / RUMBLE_LENGTH) % 2 ?
          { road: '#120b22', grass: '#080512', rumble: '#00ffff' } :
          { road: '#181030', grass: '#0c071a', rumble: '#ff0077' }
      });
    }
  }

  _initTraffic() {
    this.traffic = [];
    for (let i = 0; i < 25; i++) {
      this.traffic.push({
        z: MathUtils.randomRange(2000, this.trackLength - 2000),
        x: MathUtils.randomRange(-0.7, 0.7),
        speed: MathUtils.randomRange(4000, 8000),
        color: MathUtils.randomChoice(['#00ffcc', '#ffff00', '#ff0055', '#ff9900'])
      });
    }
  }

  start() {
    super.start();
    this.playerX = 0;
    this.position = 0;
    this.speed = 0;
    this.nitro = 100;
    this.timeRemaining = 60;
    this.nextCheckpoint = 40000;
    this.score = 0;
    this.drifting = false;
    this.driftTimer = 0;
  }

  update(dt) {
    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.setGameOver();
      return;
    }

    // Nitro Mechanics
    if (input.isActionDown('action1') && this.nitro > 10) {
      this.nitroActive = true;
      this.nitro = Math.max(0, this.nitro - 35 * dt);
      progression.updateQuestProgress('q_racer_speed', 1);
    } else {
      this.nitroActive = false;
      this.nitro = Math.min(this.maxNitro, this.nitro + 10 * dt);
    }

    const currentMaxSpeed = this.nitroActive ? this.maxSpeed * 1.35 : this.maxSpeed;

    // Acceleration & Braking
    if (input.isActionDown('up')) {
      this.speed += this.accel * dt;
    } else if (input.isActionDown('down')) {
      this.speed += this.breaking * dt;
    } else {
      this.speed += this.decel * dt;
    }

    this.speed = MathUtils.clamp(this.speed, 0, currentMaxSpeed);

    // Steering & Drift
    const speedRatio = this.speed / this.maxSpeed;
    const steer = input.getAxisVector().x;

    if (input.isActionDown('action2') && Math.abs(steer) > 0.3 && this.speed > 5000) {
      this.drifting = true;
      this.driftTimer += dt;
      this.playerX += steer * speedRatio * 1.4 * dt;
      this.addScore(Math.floor(100 * dt));

      if (this.driftTimer >= 5.0) {
        progression.unlockAchievement('nr_drift_king');
      }

      // Tire smoke particles
      particles.emit(this.width / 2 + this.playerX * 180, this.height - 40, 2, {
        colors: ['#00ffff', '#ff0077', '#ffffff'],
        minSpeed: 1,
        maxSpeed: 4,
        shape: 'spark'
      });
    } else {
      this.drifting = false;
      this.driftTimer = 0;
      this.playerX += steer * speedRatio * 1.1 * dt;
    }

    // Off-road slowdown
    if (Math.abs(this.playerX) > 1.0 && this.speed > 3000) {
      this.speed += this.decel * 2 * dt;
    }

    // Advance position
    this.position += this.speed * dt;
    while (this.position >= this.trackLength) {
      this.position -= this.trackLength;
      sound.playVictory();
      this.addScore(5000);
      progression.unlockAchievement('nr_finish_first');
    }

    // Checkpoint check
    if (this.position > this.nextCheckpoint) {
      this.timeRemaining += 25;
      this.nextCheckpoint += this.checkpointDistance;
      sound.playPowerup();
      particles.createFloatingText(this.width / 2, this.height / 2 - 50, '+25 SEC CHECKPOINT!', '#00ffcc', 22);
    }

    // Top Speed Achievement check
    const kmh = Math.floor((this.speed / this.maxSpeed) * 320);
    if (kmh >= 320) {
      progression.unlockAchievement('nr_top_speed');
    }

    // Update Traffic
    for (const car of this.traffic) {
      car.z += car.speed * dt;
      if (car.z >= this.trackLength) car.z -= this.trackLength;

      // Collision with player car
      if (Math.abs(car.z - this.position) < 300 && Math.abs(car.x - this.playerX) < 0.3) {
        sound.playHit();
        this.camera.addTrauma(0.5);
        this.speed *= 0.35;
        particles.createExplosion(this.width / 2, this.height - 60, 25, '#ff0055');
      }
    }
  }

  draw(ctx) {
    // 1. Synthwave Horizon & Neon Sun
    const grad = ctx.createLinearGradient(0, 0, 0, this.height / 2);
    grad.addColorStop(0, '#060114');
    grad.addColorStop(0.6, '#28073a');
    grad.addColorStop(1, '#ff0077');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height / 2);

    // Neon Sun
    ctx.save();
    ctx.fillStyle = '#ffff00';
    ctx.shadowBlur = 30;
    ctx.shadowColor = '#ff0055';
    ctx.beginPath();
    ctx.arc(this.width / 2, this.height / 2 - 20, 70, Math.PI, 0);
    ctx.fill();

    // Sun horizontal stripes
    ctx.fillStyle = '#28073a';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(this.width / 2 - 75, this.height / 2 - 60 + i * 8, 150, 3 + i);
    }
    ctx.restore();

    // 2. Road Projection Render
    const startPos = this.position;
    const startIdx = Math.floor(startPos / SEGMENT_LENGTH);
    let maxY = this.height;

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = this.segments[(startIdx + n) % this.segments.length];
      const looped = (startIdx + n) >= this.segments.length;
      const camZ = startPos - (looped ? this.trackLength : 0);

      this._project3D(seg.p1, this.playerX * ROAD_WIDTH, CAMERA_HEIGHT, camZ);
      this._project3D(seg.p2, this.playerX * ROAD_WIDTH, CAMERA_HEIGHT, camZ);

      if (seg.p1.camera.z <= 100 || seg.p2.screen.y >= maxY) continue;

      this._drawSegment(ctx, seg);
      maxY = seg.p1.screen.y;
    }

    // 3. Draw Player Car
    this._drawPlayerCar(ctx);

    // 4. In-Game HUD
    this._drawHUD(ctx);
  }

  _project3D(p, camX, camY, camZ) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = (p.world.y || 0) - camY;
    p.camera.z = (p.world.z || 0) - camZ;
    const scale = 300 / Math.max(1, p.camera.z);
    p.screen.x = Math.round(this.width / 2 + (scale * p.camera.x * this.width) / 2);
    p.screen.y = Math.round(this.height / 2 - (scale * p.camera.y * this.height) / 2);
    p.screen.w = Math.round((scale * ROAD_WIDTH * this.width) / 2);
  }

  _drawSegment(ctx, seg) {
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;

    // Grass
    ctx.fillStyle = seg.color.grass;
    ctx.fillRect(0, p2.y, this.width, p1.y - p2.y);

    // Rumble Strips
    const r1 = p1.w * 0.15;
    const r2 = p2.w * 0.15;
    ctx.fillStyle = seg.color.rumble;
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w - r1, p1.y);
    ctx.lineTo(p1.x - p1.w, p1.y);
    ctx.lineTo(p2.x - p2.w, p2.y);
    ctx.lineTo(p2.x - p2.w - r2, p2.y);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(p1.x + p1.w + r1, p1.y);
    ctx.lineTo(p1.x + p1.w, p1.y);
    ctx.lineTo(p2.x + p2.w, p2.y);
    ctx.lineTo(p2.x + p2.w + r2, p2.y);
    ctx.fill();

    // Road Surface
    ctx.fillStyle = seg.color.road;
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w, p1.y);
    ctx.lineTo(p1.x + p1.w, p1.y);
    ctx.lineTo(p2.x + p2.w, p2.y);
    ctx.lineTo(p2.x - p2.w, p2.y);
    ctx.fill();
  }

  _drawPlayerCar(ctx) {
    const cx = this.width / 2;
    const cy = this.height - 45;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.nitroActive ? '#00ffff' : '#ff0077';

    // Car Body
    ctx.fillStyle = '#ff0055';
    ctx.fillRect(-32, -18, 64, 26);

    // Windshield
    ctx.fillStyle = '#00ffff';
    ctx.fillRect(-22, -14, 44, 10);

    // Tail Lights
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(-28, 4, 12, 4);
    ctx.fillRect(16, 4, 12, 4);

    // Nitro Flame
    if (this.nitroActive) {
      ctx.fillStyle = '#00ffff';
      ctx.beginPath();
      ctx.moveTo(-10, 8);
      ctx.lineTo(0, 26);
      ctx.lineTo(10, 8);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHUD(ctx) {
    const kmh = Math.floor((this.speed / this.maxSpeed) * 320);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SPEED: ${kmh} KM/H`, 20, 30);
    ctx.fillText(`TIME: ${Math.ceil(this.timeRemaining)} S`, 20, 56);
    ctx.fillText(`SCORE: ${this.score.toLocaleString()}`, 20, 82);

    // Nitro Bar
    const nw = 140;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(this.width - nw - 20, 20, nw, 12);
    ctx.fillStyle = '#00ffff';
    ctx.fillRect(this.width - nw - 20, 20, nw * (this.nitro / this.maxNitro), 12);
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(this.width - nw - 20, 20, nw, 12);
  }
}
