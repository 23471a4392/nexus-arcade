/**
 * Scalar interpolation, angular math, critically-damped springs,
 * rolling statistics, and safe arithmetic helpers.
 */

export const TAU = Math.PI * 2;
export const HALF_PI = Math.PI / 2;

export function safeDiv(numerator, denominator, fallback = 0) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return fallback;
  }
  return numerator / denominator;
}

export function clamp(val, min, max) {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function clamp01(val) {
  return clamp(val, 0, 1);
}

export function inverseLerp(a, b, val) {
  if (a === b) return 0;
  return clamp01((val - a) / (b - a));
}

export function remap(val, inMin, inMax, outMin, outMax, clamped = true) {
  const t = inMin === inMax ? 0 : (val - inMin) / (inMax - inMin);
  const k = clamped ? clamp01(t) : t;
  return outMin + (outMax - outMin) * k;
}

export function smoothStep(edge0, edge1, x) {
  const t = inverseLerp(edge0, edge1, x);
  return t * t * (3 - 2 * t);
}

export function smootherStep(edge0, edge1, x) {
  const t = inverseLerp(edge0, edge1, x);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Frame-rate independent exponential smoothing toward target. */
export function damp(current, target, lambda, dt) {
  const alpha = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
  return current + (target - current) * alpha;
}

export function moveToward(current, target, maxDelta) {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

export function wrap(val, min, max) {
  const range = max - min;
  if (range <= 0) return min;
  return ((((val - min) % range) + range) % range) + min;
}

export function wrapAngle(rad) {
  return wrap(rad, -Math.PI, Math.PI);
}

export function deltaAngle(fromRad, toRad) {
  return wrapAngle(toRad - fromRad);
}

export function lerpAngle(fromRad, toRad, t) {
  return fromRad + deltaAngle(fromRad, toRad) * clamp01(t);
}

export function approachAngle(currentRad, targetRad, maxStepRad) {
  const diff = deltaAngle(currentRad, targetRad);
  if (Math.abs(diff) <= maxStepRad) return targetRad;
  return currentRad + Math.sign(diff) * maxStepRad;
}

export function quantize(val, step) {
  if (step <= 0) return val;
  return Math.round(val / step) * step;
}

export function pingPong(t, length) {
  if (length <= 0) return 0;
  const wrapped = wrap(t, 0, length * 2);
  return length - Math.abs(wrapped - length);
}

export function hermite(p0, m0, p1, m1, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * p0 +
    (t3 - 2 * t2 + t) * m0 +
    (-2 * t3 + 3 * t2) * p1 +
    (t3 - t2) * m1
  );
}

export class SpringDamper {
  constructor(initial = 0, stiffness = 180, damping = 18) {
    this.value = initial;
    this.target = initial;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  snap(value) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  impulse(force) {
    this.velocity += force;
  }

  step(dt) {
    const safeDt = clamp(dt, 0, 0.05);
    const accel = (this.target - this.value) * this.stiffness - this.velocity * this.damping;
    this.velocity += accel * safeDt;
    this.value += this.velocity * safeDt;
    return this.value;
  }

  isSettled(epsilon = 0.01) {
    return Math.abs(this.value - this.target) < epsilon && Math.abs(this.velocity) < epsilon;
  }
}

export class RollingWindow {
  constructor(capacity = 60) {
    this.capacity = Math.max(1, capacity);
    this.values = [];
    this.sum = 0;
  }

  push(val) {
    if (!Number.isFinite(val)) return;
    this.values.push(val);
    this.sum += val;
    if (this.values.length > this.capacity) {
      this.sum -= this.values.shift();
    }
  }

  get mean() {
    return this.values.length > 0 ? this.sum / this.values.length : 0;
  }

  get min() {
    return this.values.length > 0 ? Math.min(...this.values) : 0;
  }

  get max() {
    return this.values.length > 0 ? Math.max(...this.values) : 0;
  }

  percentile(p) {
    if (this.values.length === 0) return 0;
    const sorted = [...this.values].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
    return sorted[idx];
  }

  get stdDev() {
    if (this.values.length < 2) return 0;
    const avg = this.mean;
    let sq = 0;
    for (const v of this.values) sq += (v - avg) * (v - avg);
    return Math.sqrt(sq / this.values.length);
  }

  clear() {
    this.values = [];
    this.sum = 0;
  }
}
