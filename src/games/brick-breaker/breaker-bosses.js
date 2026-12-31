/**
 * Multi-phase Brick Breaker boss controller (spawns on every 5th campaign stage).
 * Bosses patrol horizontally, fire telegraphed plasma orbs, shield briefly,
 * and drop repair/power-up capsules at phase thresholds.
 */

export const BREAKER_BOSS_CATALOG = {
  gatekeeper: {
    id: 'gatekeeper',
    name: 'GRID GATEKEEPER',
    hp: 18,
    width: 150,
    height: 34,
    speed: 110,
    fireInterval: 2.3,
    orbSpeed: 210,
    color: '#00ffff',
    accent: '#ff007f',
    rewardPoints: 4500
  },
  prism_warden: {
    id: 'prism_warden',
    name: 'PRISM WARDEN',
    hp: 26,
    width: 170,
    height: 36,
    speed: 138,
    fireInterval: 1.9,
    orbSpeed: 245,
    color: '#e879f9',
    accent: '#facc15',
    rewardPoints: 6500
  },
  ember_anvil: {
    id: 'ember_anvil',
    name: 'EMBER ANVIL',
    hp: 34,
    width: 186,
    height: 38,
    speed: 155,
    fireInterval: 1.65,
    orbSpeed: 270,
    color: '#ff8800',
    accent: '#ff3b30',
    rewardPoints: 8500
  },
  cryo_lattice: {
    id: 'cryo_lattice',
    name: 'CRYO LATTICE',
    hp: 42,
    width: 196,
    height: 38,
    speed: 172,
    fireInterval: 1.45,
    orbSpeed: 295,
    color: '#38bdf8',
    accent: '#a855f7',
    rewardPoints: 11000
  },
  quantum_core: {
    id: 'quantum_core',
    name: 'QUANTUM CORE OMEGA',
    hp: 54,
    width: 214,
    height: 42,
    speed: 196,
    fireInterval: 1.2,
    orbSpeed: 325,
    color: '#f43f5e',
    accent: '#39ff14',
    rewardPoints: 15000
  }
};

export class BreakerBoss {
  constructor(bossId = 'gatekeeper', canvasWidth = 800) {
    const def = BREAKER_BOSS_CATALOG[bossId] || BREAKER_BOSS_CATALOG.gatekeeper;
    this.id = def.id;
    this.name = def.name;
    this.maxHp = def.hp;
    this.hp = def.hp;
    this.width = def.width;
    this.height = def.height;
    this.x = canvasWidth / 2;
    this.y = 88;
    this.dir = 1;
    this.baseSpeed = def.speed;
    this.fireInterval = def.fireInterval;
    this.fireTimer = 1.6;
    this.orbSpeed = def.orbSpeed;
    this.color = def.color;
    this.accent = def.accent;
    this.rewardPoints = def.rewardPoints;
    this.phase = 1;
    this.shieldTimer = 0;
    this.hitFlash = 0;
    this.projectiles = [];
    this.alive = true;
    this.canvasWidth = canvasWidth;
  }

  getBounds() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      left: this.x - this.width / 2,
      right: this.x + this.width / 2,
      top: this.y - this.height / 2,
      bottom: this.y + this.height / 2,
      width: this.width,
      height: this.height
    };
  }

  update(dt, paddleX = 400) {
    if (!this.alive) return { spawnedOrbs: [] };

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);

    const speedMul = this.phase === 3 ? 1.45 : this.phase === 2 ? 1.2 : 1.0;
    this.x += this.dir * this.baseSpeed * speedMul * dt;
    const minX = this.width / 2 + 28;
    const maxX = this.canvasWidth - this.width / 2 - 28;
    if (this.x <= minX) {
      this.x = minX;
      this.dir = 1;
    } else if (this.x >= maxX) {
      this.x = maxX;
      this.dir = -1;
    }

    // Subtle sinusoidal hover for visual weight
    this.y = 88 + Math.sin(Date.now() * 0.003) * 8;

    const spawnedOrbs = [];
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      const intervalMul = this.phase === 3 ? 0.68 : this.phase === 2 ? 0.84 : 1.0;
      this.fireTimer = Math.max(0.55, this.fireInterval * intervalMul);
      const shots = this.phase === 3 ? [-1, 0, 1] : this.phase === 2 ? [-0.6, 0.6] : [0];
      for (const spread of shots) {
        const dx = (paddleX - this.x) * 0.16 + spread * 120;
        const dy = this.orbSpeed;
        const len = Math.hypot(dx, dy) || 1;
        const orb = {
          x: this.x + spread * 34,
          y: this.y + this.height / 2 + 6,
          vx: (dx / len) * this.orbSpeed,
          vy: (dy / len) * this.orbSpeed,
          radius: 7,
          color: this.accent
        };
        this.projectiles.push(orb);
        spawnedOrbs.push(orb);
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 8 || p.x > this.canvasWidth - 8) p.vx *= -1;
      if (p.y > 620) this.projectiles.splice(i, 1);
    }

    return { spawnedOrbs };
  }

  applyDamage(amount = 1) {
    if (!this.alive) return { damaged: false, defeated: false, phaseChanged: false };
    if (this.shieldTimer > 0) return { damaged: false, defeated: false, shielded: true, phaseChanged: false };

    const prevPhase = this.phase;
    this.hp = Math.max(0, this.hp - Math.max(1, amount));
    this.hitFlash = 0.14;

    const ratio = this.hp / this.maxHp;
    if (ratio <= 0.34) this.phase = 3;
    else if (ratio <= 0.68) this.phase = 2;

    const phaseChanged = this.phase !== prevPhase;
    if (phaseChanged) {
      this.shieldTimer = 1.4;
    }

    const defeated = this.hp <= 0;
    if (defeated) {
      this.alive = false;
      this.projectiles = [];
    }

    return { damaged: true, defeated, phaseChanged, phase: this.phase, hpLeft: this.hp };
  }

  checkPaddleHits(paddleBox) {
    let hits = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (
        p.y + p.radius >= paddleBox.top &&
        p.y - p.radius <= paddleBox.bottom &&
        p.x + p.radius >= paddleBox.left &&
        p.x - p.radius <= paddleBox.right
      ) {
        hits++;
        this.projectiles.splice(i, 1);
      }
    }
    return hits;
  }

  draw(ctx) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    const bodyColor = this.hitFlash > 0 ? '#ffffff' : this.color;
    ctx.shadowBlur = this.shieldTimer > 0 ? 22 : 14;
    ctx.shadowColor = this.shieldTimer > 0 ? '#38bdf8' : bodyColor;

    ctx.fillStyle = bodyColor;
    ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
    ctx.fillStyle = '#09111f';
    ctx.fillRect(-this.width / 2 + 12, -this.height / 2 + 8, this.width - 24, this.height - 16);

    // Phase core indicator
    ctx.fillStyle = this.accent;
    const coreW = 24 + this.phase * 12;
    ctx.fillRect(-coreW / 2, -6, coreW, 12);

    if (this.shieldTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(-this.width / 2 - 6, -this.height / 2 - 6, this.width + 12, this.height + 12);
    }
    ctx.restore();

    for (const p of this.projectiles) {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.color;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export function listBreakerBosses() {
  return Object.values(BREAKER_BOSS_CATALOG).map(b => ({
    id: b.id,
    name: b.name,
    hp: b.hp,
    rewardPoints: b.rewardPoints
  }));
}
