/**
 * Continuous Collision Detection (CCD) routines for fast projectiles,
 * Brick Breaker balls, and laser raycasts against axis-aligned boxes & circles.
 */

export function rayAABB(ox, oy, dx, dy, box) {
  const minX = box.left ?? box.x;
  const maxX = box.right ?? (box.x + box.width);
  const minY = box.top ?? box.y;
  const maxY = box.bottom ?? (box.y + box.height);

  let tmin = -Infinity;
  let tmax = Infinity;
  let normalX = 0;
  let normalY = 0;

  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    let tx1 = (minX - ox) / dx;
    let tx2 = (maxX - ox) / dx;
    let nx = -1;
    if (tx1 > tx2) {
      const tmp = tx1;
      tx1 = tx2;
      tx2 = tmp;
      nx = 1;
    }
    if (tx1 > tmin) {
      tmin = tx1;
      normalX = nx;
      normalY = 0;
    }
    tmax = Math.min(tmax, tx2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) return null;
  } else {
    let ty1 = (minY - oy) / dy;
    let ty2 = (maxY - oy) / dy;
    let ny = -1;
    if (ty1 > ty2) {
      const tmp = ty1;
      ty1 = ty2;
      ty2 = tmp;
      ny = 1;
    }
    if (ty1 > tmin) {
      tmin = ty1;
      normalX = 0;
      normalY = ny;
    }
    tmax = Math.min(tmax, ty2);
    if (tmin > tmax) return null;
  }

  if (tmax < 0 || tmin > 1 || tmin < 0) return null;
  return {
    t: tmin,
    x: ox + dx * tmin,
    y: oy + dy * tmin,
    nx: normalX,
    ny: normalY
  };
}

/** Minkowski-expanded slab test for a moving circle against an AABB. */
export function sweptCircleAABB(cx, cy, radius, vx, vy, box) {
  const expanded = {
    x: (box.left ?? box.x) - radius,
    y: (box.top ?? box.y) - radius,
    width: (box.width ?? (box.right - box.left)) + radius * 2,
    height: (box.height ?? (box.bottom - box.top)) + radius * 2
  };
  return rayAABB(cx, cy, vx, vy, expanded);
}

export function sweptCircleCircle(x1, y1, r1, vx1, vy1, x2, y2, r2, vx2 = 0, vy2 = 0) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  const dvx = vx1 - vx2;
  const dvy = vy1 - vy2;
  const rSum = r1 + r2;

  const a = dvx * dvx + dvy * dvy;
  const b = 2 * (dx * dvx + dy * dvy);
  const c = dx * dx + dy * dy - rSum * rSum;

  if (c <= 0) {
    const dist = Math.hypot(dx, dy) || 1;
    return { t: 0, nx: dx / dist, ny: dy / dist };
  }
  if (a < 1e-8) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0 || t > 1) return null;
  const hx = dx + dvx * t;
  const hy = dy + dvy * t;
  const len = Math.hypot(hx, hy) || 1;
  return { t, nx: hx / len, ny: hy / len };
}

export function segmentCircle(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) {
    const dSq = (cx - x1) * (cx - x1) + (cy - y1) * (cy - y1);
    return dSq <= radius * radius ? { t: 0, x: x1, y: y1 } : null;
  }
  const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
  const px = x1 + dx * t;
  const py = y1 + dy * t;
  const distSq = (cx - px) * (cx - px) + (cy - py) * (cy - py);
  return distSq <= radius * radius ? { t, x: px, y: py } : null;
}

export function reflectVelocity(vx, vy, nx, ny, restitution = 1.0) {
  const dot = vx * nx + vy * ny;
  if (dot >= 0) return { vx, vy };
  const impulse = (1 + restitution) * dot;
  return {
    vx: vx - impulse * nx,
    vy: vy - impulse * ny
  };
}

export function closestPointOnAABB(px, py, box) {
  const minX = box.left ?? box.x;
  const maxX = box.right ?? (box.x + box.width);
  const minY = box.top ?? box.y;
  const maxY = box.bottom ?? (box.y + box.height);
  return {
    x: Math.max(minX, Math.min(maxX, px)),
    y: Math.max(minY, Math.min(maxY, py))
  };
}

export function findEarliestHit(cx, cy, radius, dx, dy, boxes) {
  let best = null;
  for (let i = 0; i < boxes.length; i++) {
    const hit = sweptCircleAABB(cx, cy, radius, dx, dy, boxes[i]);
    if (hit && (!best || hit.t < best.t)) {
      best = { ...hit, index: i, box: boxes[i] };
    }
  }
  return best;
}
