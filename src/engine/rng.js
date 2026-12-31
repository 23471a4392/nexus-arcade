/**
 * Seeded PRNGs (Mulberry32, Xoshiro128**), shuffle bags, weighted pickers,
 * Gaussian sampling, and smooth value noise for deterministic replays & tests.
 */

export function hashSeed(input) {
  if (typeof input === 'number' && Number.isFinite(input)) return input >>> 0;
  const str = String(input ?? 'nexus-arcade');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SeededRNG {
  constructor(seed = 20260904) {
    this.initialSeed = hashSeed(seed);
    this.state = this.initialSeed;
    this._spareNormal = null;
  }

  reset(seed = this.initialSeed) {
    this.initialSeed = hashSeed(seed);
    this.state = this.initialSeed;
    this._spareNormal = null;
  }

  /** Mulberry32 step returning [0, 1). */
  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + this.next() * (max - min);
  }

  int(min, max) {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  chance(probability) {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.next() < probability;
  }

  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }

  pick(list) {
    if (!Array.isArray(list) || list.length === 0) return undefined;
    return list[Math.floor(this.next() * list.length)];
  }

  weightedPick(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return undefined;
    let total = 0;
    for (const e of entries) total += Math.max(0, e.weight || 0);
    if (total <= 0) return entries[0].value;
    let cursor = this.next() * total;
    for (const e of entries) {
      cursor -= Math.max(0, e.weight || 0);
      if (cursor <= 0) return e.value;
    }
    return entries[entries.length - 1].value;
  }

  shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  normal(mean = 0, stdDev = 1) {
    if (this._spareNormal !== null) {
      const z = this._spareNormal;
      this._spareNormal = null;
      return mean + z * stdDev;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    this._spareNormal = mag * Math.sin(2.0 * Math.PI * v);
    return mean + mag * Math.cos(2.0 * Math.PI * v) * stdDev;
  }

  unitVector() {
    const angle = this.next() * Math.PI * 2;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }

  fork(salt) {
    return new SeededRNG((this.initialSeed ^ hashSeed(salt)) >>> 0);
  }
}

export class Xoshiro128 {
  constructor(seed = 'nexus') {
    const h = new SeededRNG(seed);
    this.s0 = Math.floor(h.next() * 0xffffffff) >>> 0;
    this.s1 = Math.floor(h.next() * 0xffffffff) >>> 0;
    this.s2 = Math.floor(h.next() * 0xffffffff) >>> 0;
    this.s3 = Math.floor(h.next() * 0xffffffff) >>> 0;
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) this.s0 = 1;
  }

  _rotl(x, k) {
    return ((x << k) | (x >>> (32 - k))) >>> 0;
  }

  nextUint32() {
    const result = Math.imul(this._rotl(Math.imul(this.s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (this.s1 << 9) >>> 0;
    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;
    this.s2 ^= t;
    this.s3 = this._rotl(this.s3, 11);
    return result;
  }

  next() {
    return this.nextUint32() / 4294967296;
  }
}

/** Ensures fair, streak-free item drops (e.g., power-up bags in Brick Breaker). */
export class ShuffleBag {
  constructor(items, rng = new SeededRNG(42)) {
    this.source = [...items];
    this.rng = rng;
    this.bag = [];
  }

  draw() {
    if (this.source.length === 0) return undefined;
    if (this.bag.length === 0) {
      this.bag = this.rng.shuffle(this.source);
    }
    return this.bag.pop();
  }

  peek() {
    if (this.source.length === 0) return undefined;
    if (this.bag.length === 0) {
      this.bag = this.rng.shuffle(this.source);
    }
    return this.bag[this.bag.length - 1];
  }

  remaining() {
    return this.bag.length;
  }

  refill() {
    this.bag = this.rng.shuffle(this.source);
  }
}

export class ValueNoise2D {
  constructor(seed = 1337) {
    this.seed = hashSeed(seed);
  }

  _hash(ix, iy) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(this.seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  _fade(t) {
    return t * t * (3 - 2 * t);
  }

  sample(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = this._fade(x - ix);
    const fy = this._fade(y - iy);
    const v00 = this._hash(ix, iy);
    const v10 = this._hash(ix + 1, iy);
    const v01 = this._hash(ix, iy + 1);
    const v11 = this._hash(ix + 1, iy + 1);
    const a = v00 + (v10 - v00) * fx;
    const b = v01 + (v11 - v01) * fx;
    return a + (b - a) * fy;
  }

  fbm(x, y, octaves = 4, persistence = 0.5, lacunarity = 2.0) {
    let total = 0;
    let amp = 1;
    let freq = 1;
    let maxVal = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.sample(x * freq, y * freq) * amp;
      maxVal += amp;
      amp *= persistence;
      freq *= lacunarity;
    }
    return maxVal > 0 ? total / maxVal : 0;
  }
}
