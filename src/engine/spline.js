/**
 * Spline utilities (cubic Bezier, quadratic Bezier, Catmull-Rom, and arc-length
 * lookup tables) for smooth alien entry formations, dive arcs, and trails.
 */

export function lerpPoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t
  };
}

export function evalQuadraticBezier(p0, p1, p2, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * p0.x + 2 * mt * t * p1.x + t2 * p2.x,
    y: mt2 * p0.y + 2 * mt * t * p1.y + t2 * p2.y
  };
}

export function evalCubicBezier(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: mt3 * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x,
    y: mt3 * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y
  };
}

export function evalCubicBezierTangent(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const dx =
    3 * mt * mt * (p1.x - p0.x) +
    6 * mt * t * (p2.x - p1.x) +
    3 * t * t * (p3.x - p2.x);
  const dy =
    3 * mt * mt * (p1.y - p0.y) +
    6 * mt * t * (p2.y - p1.y) +
    3 * t * t * (p3.y - p2.y);
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

export function evalCatmullRom(p0, p1, p2, p3, t, tension = 0.5) {
  const t2 = t * t;
  const t3 = t2 * t;
  const m1x = tension * (p2.x - p0.x);
  const m1y = tension * (p2.y - p0.y);
  const m2x = tension * (p3.x - p1.x);
  const m2y = tension * (p3.y - p1.y);
  return {
    x: (2 * t3 - 3 * t2 + 1) * p1.x + (t3 - 2 * t2 + t) * m1x + (-2 * t3 + 3 * t2) * p2.x + (t3 - t2) * m2x,
    y: (2 * t3 - 3 * t2 + 1) * p1.y + (t3 - 2 * t2 + t) * m1y + (-2 * t3 + 3 * t2) * p2.y + (t3 - t2) * m2y
  };
}

export class SplinePath {
  constructor(points = [], options = {}) {
    this.points = points.map(p => ({ x: p.x, y: p.y }));
    this.closed = Boolean(options.closed);
    this.tension = options.tension ?? 0.5;
    this.samples = [];
    this.totalLength = 0;
    this._buildLUT(options.samplesPerSegment ?? 20);
  }

  _pointAtIndex(idx) {
    const n = this.points.length;
    if (n === 0) return { x: 0, y: 0 };
    if (this.closed) {
      return this.points[((idx % n) + n) % n];
    }
    return this.points[Math.max(0, Math.min(n - 1, idx))];
  }

  sampleParam(t) {
    const n = this.points.length;
    if (n === 0) return { x: 0, y: 0 };
    if (n === 1) return { ...this.points[0] };

    const segCount = this.closed ? n : n - 1;
    const clampedT = Math.max(0, Math.min(1, t));
    const scaled = clampedT * segCount;
    const segIdx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - segIdx;

    const p0 = this._pointAtIndex(segIdx - 1);
    const p1 = this._pointAtIndex(segIdx);
    const p2 = this._pointAtIndex(segIdx + 1);
    const p3 = this._pointAtIndex(segIdx + 2);
    return evalCatmullRom(p0, p1, p2, p3, localT, this.tension);
  }

  _buildLUT(samplesPerSegment) {
    this.samples = [];
    this.totalLength = 0;
    const n = this.points.length;
    if (n < 2) return;

    const totalSteps = (this.closed ? n : n - 1) * Math.max(4, samplesPerSegment);
    let prev = this.sampleParam(0);
    this.samples.push({ t: 0, dist: 0, x: prev.x, y: prev.y });

    for (let i = 1; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const pt = this.sampleParam(t);
      this.totalLength += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      this.samples.push({ t, dist: this.totalLength, x: pt.x, y: pt.y });
      prev = pt;
    }
  }

  sampleDistance(distance) {
    if (this.samples.length === 0) return { x: 0, y: 0 };
    if (distance <= 0) return { x: this.samples[0].x, y: this.samples[0].y };
    if (distance >= this.totalLength) {
      const last = this.samples[this.samples.length - 1];
      return { x: last.x, y: last.y };
    }

    let lo = 0;
    let hi = this.samples.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.samples[mid].dist <= distance) lo = mid;
      else hi = mid;
    }
    const a = this.samples[lo];
    const b = this.samples[hi];
    const span = Math.max(1e-6, b.dist - a.dist);
    return lerpPoint(a, b, (distance - a.dist) / span);
  }

  sampleNormalized(u) {
    return this.sampleDistance(Math.max(0, Math.min(1, u)) * this.totalLength);
  }

  tangentAtNormalized(u) {
    const eps = 0.005;
    const p1 = this.sampleNormalized(Math.max(0, u - eps));
    const p2 = this.sampleNormalized(Math.min(1, u + eps));
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  drawDebug(ctx, color = 'rgba(0,255,255,0.35)') {
    if (this.samples.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.samples[0].x, this.samples[0].y);
    for (let i = 1; i < this.samples.length; i++) {
      ctx.lineTo(this.samples[i].x, this.samples[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export function buildDiveArc(start, controlX, apexY, target) {
  return new SplinePath([
    start,
    { x: (start.x + controlX) * 0.5, y: apexY },
    { x: controlX, y: (start.y + target.y) * 0.5 },
    target
  ]);
}

export function mirrorPathHorizontally(points, centerX = 400) {
  return points.map(p => ({ x: centerX * 2 - p.x, y: p.y }));
}
