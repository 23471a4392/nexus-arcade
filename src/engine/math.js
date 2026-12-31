/**
 * Nexus Arcade - Core Math & Geometry Engine
 * Author-crafted Vector2D, Matrix, Physics, SAT Collision, Curves, and Noise
 */

export class Vec2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  set(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }

  clone() {
    return new Vec2(this.x, this.y);
  }

  copy(v) {
    this.x = v.x;
    this.y = v.y;
    return this;
  }

  add(v) {
    this.x += v.x;
    this.y += v.y;
    return this;
  }

  addScalar(s) {
    this.x += s;
    this.y += s;
    return this;
  }

  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    return this;
  }

  subScalar(s) {
    this.x -= s;
    this.y -= s;
    return this;
  }

  scale(s) {
    this.x *= s;
    this.y *= s;
    return this;
  }

  mult(v) {
    this.x *= v.x;
    this.y *= v.y;
    return this;
  }

  div(s) {
    if (s !== 0) {
      this.x /= s;
      this.y /= s;
    }
    return this;
  }

  magSq() {
    return this.x * this.x + this.y * this.y;
  }

  mag() {
    return Math.sqrt(this.magSq());
  }

  normalize() {
    const m = this.mag();
    if (m > 0.00001) {
      this.x /= m;
      this.y /= m;
    } else {
      this.x = 0;
      this.y = 0;
    }
    return this;
  }

  unit() {
    return this.clone().normalize();
  }

  dot(v) {
    return this.x * v.x + this.y * v.y;
  }

  cross(v) {
    return this.x * v.y - this.y * v.x;
  }

  distSq(v) {
    const dx = this.x - v.x;
    const dy = this.y - v.y;
    return dx * dx + dy * dy;
  }

  dist(v) {
    return Math.sqrt(this.distSq(v));
  }

  heading() {
    return Math.atan2(this.y, this.x);
  }

  setHeading(angle) {
    const m = this.mag();
    this.x = Math.cos(angle) * m;
    this.y = Math.sin(angle) * m;
    return this;
  }

  rotate(angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const nx = this.x * cos - this.y * sin;
    const ny = this.x * sin + this.y * cos;
    this.x = nx;
    this.y = ny;
    return this;
  }

  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    return this;
  }

  reflect(normal) {
    const d = 2 * this.dot(normal);
    this.x -= d * normal.x;
    this.y -= d * normal.y;
    return this;
  }

  clamp(minVec, maxVec) {
    this.x = Math.max(minVec.x, Math.min(maxVec.x, this.x));
    this.y = Math.max(minVec.y, Math.min(maxVec.y, this.y));
    return this;
  }

  static fromAngle(angle, mag = 1) {
    return new Vec2(Math.cos(angle) * mag, Math.sin(angle) * mag);
  }

  static random(minMag = 0, maxMag = 1) {
    const angle = Math.random() * Math.PI * 2;
    const mag = minMag + Math.random() * (maxMag - minMag);
    return Vec2.fromAngle(angle, mag);
  }

  static add(v1, v2) {
    return new Vec2(v1.x + v2.x, v1.y + v2.y);
  }

  static sub(v1, v2) {
    return new Vec2(v1.x - v2.x, v1.y - v2.y);
  }

  static scale(v, s) {
    return new Vec2(v.x * s, v.y * s);
  }

  static dist(v1, v2) {
    return v1.dist(v2);
  }
}

/**
 * Axis-Aligned Bounding Box (AABB)
 */
export class AABB {
  constructor(x = 0, y = 0, width = 0, height = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  get left() { return this.x; }
  get right() { return this.x + this.width; }
  get top() { return this.y; }
  get bottom() { return this.y + this.height; }
  get centerX() { return this.x + this.width * 0.5; }
  get centerY() { return this.y + this.height * 0.5; }

  contains(px, py) {
    return px >= this.left && px <= this.right && py >= this.top && py <= this.bottom;
  }

  intersects(other) {
    return !(
      this.right < other.left ||
      this.left > other.right ||
      this.bottom < other.top ||
      this.top > other.bottom
    );
  }

  getOverlap(other) {
    if (!this.intersects(other)) return null;
    const ox = Math.min(this.right, other.right) - Math.max(this.left, other.left);
    const oy = Math.min(this.bottom, other.bottom) - Math.max(this.top, other.top);
    return new Vec2(ox, oy);
  }

  expand(amount) {
    this.x -= amount;
    this.y -= amount;
    this.width += amount * 2;
    this.height += amount * 2;
    return this;
  }
}

/**
 * Separating Axis Theorem (SAT) 2D Polygon Collision
 */
export class Polygon {
  constructor(vertices = []) {
    this.vertices = vertices; // array of Vec2
  }

  getAxes() {
    const axes = [];
    for (let i = 0; i < this.vertices.length; i++) {
      const p1 = this.vertices[i];
      const p2 = this.vertices[(i + 1) % this.vertices.length];
      const edge = new Vec2(p2.x - p1.x, p2.y - p1.y);
      const normal = new Vec2(-edge.y, edge.x).normalize();
      axes.push(normal);
    }
    return axes;
  }

  project(axis) {
    let min = this.vertices[0].dot(axis);
    let max = min;
    for (let i = 1; i < this.vertices.length; i++) {
      const p = this.vertices[i].dot(axis);
      if (p < min) min = p;
      if (p > max) max = p;
    }
    return { min, max };
  }

  static testOverlap(polyA, polyB) {
    const axes = [...polyA.getAxes(), ...polyB.getAxes()];
    for (const axis of axes) {
      const projA = polyA.project(axis);
      const projB = polyB.project(axis);
      if (projA.max < projB.min || projB.max < projA.min) {
        return false; // Separating axis found
      }
    }
    return true; // Overlap on all axes
  }
}

/**
 * Circle-Circle and Circle-AABB intersection routines
 */
export class Collision2D {
  static circleCircle(c1x, c1y, r1, c2x, c2y, r2) {
    const dx = c1x - c2x;
    const dy = c1y - c2y;
    const rSum = r1 + r2;
    return (dx * dx + dy * dy) <= (rSum * rSum);
  }

  static circleAABB(cx, cy, radius, aabb) {
    const closestX = Math.max(aabb.left, Math.min(cx, aabb.right));
    const closestY = Math.max(aabb.top, Math.min(cy, aabb.bottom));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) <= (radius * radius);
  }

  static pointInPolygon(px, py, vertices) {
    let inside = false;
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      const xi = vertices[i].x, yi = vertices[i].y;
      const xj = vertices[j].x, yj = vertices[j].y;
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  static raycastLine(p1, p2, p3, p4) {
    const denominator = (p4.y - p3.y) * (p2.x - p1.x) - (p4.x - p3.x) * (p2.y - p1.y);
    if (denominator === 0) return null;

    const ua = ((p4.x - p3.x) * (p1.y - p3.y) - (p4.y - p3.y) * (p1.x - p3.x)) / denominator;
    const ub = ((p2.x - p1.x) * (p1.y - p3.y) - (p2.y - p1.y) * (p1.x - p3.x)) / denominator;

    if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
      return new Vec2(
        p1.x + ua * (p2.x - p1.x),
        p1.y + ua * (p2.y - p1.y)
      );
    }
    return null;
  }
}

/**
 * Standard Easing Functions for Game Animations & Interpolation
 */
export const Easing = {
  linear: t => t,
  easeInQuad: t => t * t,
  easeOutQuad: t => t * (2 - t),
  easeInOutQuad: t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  easeInCubic: t => t * t * t,
  easeOutCubic: t => (--t) * t * t + 1,
  easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
  easeInElastic: t => {
    if (t === 0) return 0;
    if (t === 1) return 1;
    return -Math.pow(2, 10 * (t - 1)) * Math.sin((t - 1.1) * 5 * Math.PI);
  },
  easeOutElastic: t => {
    if (t === 0) return 0;
    if (t === 1) return 1;
    return Math.pow(2, -10 * t) * Math.sin((t - 0.1) * 5 * Math.PI) + 1;
  },
  easeOutBounce: t => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  }
};

/**
 * Fast Simplex/Perlin-style 1D & 2D Procedural Noise Generator
 */
export class FastNoise {
  constructor(seed = 1337) {
    this.seed = seed;
    this.p = new Uint8Array(512);
    const permutation = new Uint8Array(256);
    for (let i = 0; i < 256; i++) permutation[i] = i;

    // Shuffle with seeded LCG
    let s = seed;
    for (let i = 255; i > 0; i--) {
      s = (s * 1664525 + 1013904223) & 0xffffffff;
      const j = Math.abs(s) % (i + 1);
      const tmp = permutation[i];
      permutation[i] = permutation[j];
      permutation[j] = tmp;
    }
    for (let i = 0; i < 512; i++) {
      this.p[i] = permutation[i & 255];
    }
  }

  noise2D(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);

    const u = this._fade(xf);
    const v = this._fade(yf);

    const A = this.p[X] + Y;
    const B = this.p[X + 1] + Y;

    return this._lerp(
      v,
      this._lerp(u, this._grad(this.p[A], xf, yf), this._grad(this.p[B], xf - 1, yf)),
      this._lerp(u, this._grad(this.p[A + 1], xf, yf - 1), this._grad(this.p[B + 1], xf - 1, yf - 1))
    );
  }

  _fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  _lerp(t, a, b) {
    return a + t * (b - a);
  }

  _grad(hash, x, y) {
    const h = hash & 3;
    const u = h < 2 ? x : y;
    const v = h < 2 ? y : x;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }
}

export const MathUtils = {
  clamp: (val, min, max) => Math.max(min, Math.min(max, val)),
  lerp: (a, b, t) => a + (b - a) * t,
  degToRad: deg => (deg * Math.PI) / 180,
  radToDeg: rad => (rad * 180) / Math.PI,
  randomRange: (min, max) => min + Math.random() * (max - min),
  randomInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
  randomChoice: arr => arr[Math.floor(Math.random() * arr.length)],
  distance: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
  angleBetween: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1),
  formatScore: num => (num || 0).toLocaleString()
};
