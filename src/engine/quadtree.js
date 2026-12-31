/**
 * 2D Quadtree for static and semi-static broadphase queries
 * (bricks, bunker blocks, arena obstacles, nearby pickups).
 */

function intersects(a, b) {
  return !(
    a.x + a.w < b.x ||
    a.x > b.x + b.w ||
    a.y + a.h < b.y ||
    a.y > b.y + b.h
  );
}

function pointInside(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export class Quadtree {
  constructor(bounds, capacity = 6, maxDepth = 6, depth = 0) {
    this.bounds = {
      x: bounds.x ?? 0,
      y: bounds.y ?? 0,
      w: bounds.w ?? bounds.width ?? 800,
      h: bounds.h ?? bounds.height ?? 600
    };
    this.capacity = capacity;
    this.maxDepth = maxDepth;
    this.depth = depth;
    this.entries = [];
    this.children = null;
  }

  _subdivide() {
    const hw = this.bounds.w * 0.5;
    const hh = this.bounds.h * 0.5;
    const { x, y } = this.bounds;
    const nextDepth = this.depth + 1;
    this.children = [
      new Quadtree({ x, y, w: hw, h: hh }, this.capacity, this.maxDepth, nextDepth),
      new Quadtree({ x: x + hw, y, w: hw, h: hh }, this.capacity, this.maxDepth, nextDepth),
      new Quadtree({ x, y: y + hh, w: hw, h: hh }, this.capacity, this.maxDepth, nextDepth),
      new Quadtree({ x: x + hw, y: y + hh, w: hw, h: hh }, this.capacity, this.maxDepth, nextDepth)
    ];

    const existing = this.entries;
    this.entries = [];
    for (const entry of existing) {
      let placed = false;
      for (const child of this.children) {
        if (this._fitsInside(entry.rect, child.bounds)) {
          child._insertEntry(entry);
          placed = true;
          break;
        }
      }
      if (!placed) this.entries.push(entry);
    }
  }

  _fitsInside(inner, outer) {
    return (
      inner.x >= outer.x &&
      inner.y >= outer.y &&
      inner.x + inner.w <= outer.x + outer.w &&
      inner.y + inner.h <= outer.y + outer.h
    );
  }

  insert(item, rect) {
    const entry = {
      item,
      rect: {
        x: rect.x,
        y: rect.y,
        w: rect.w ?? rect.width ?? 0,
        h: rect.h ?? rect.height ?? 0
      }
    };
    return this._insertEntry(entry);
  }

  _insertEntry(entry) {
    if (!intersects(entry.rect, this.bounds)) return false;

    if (this.children) {
      for (const child of this.children) {
        if (this._fitsInside(entry.rect, child.bounds)) {
          return child._insertEntry(entry);
        }
      }
      this.entries.push(entry);
      return true;
    }

    this.entries.push(entry);
    if (this.entries.length > this.capacity && this.depth < this.maxDepth) {
      this._subdivide();
    }
    return true;
  }

  queryRect(range, out = []) {
    const rect = {
      x: range.x,
      y: range.y,
      w: range.w ?? range.width ?? 0,
      h: range.h ?? range.height ?? 0
    };
    if (!intersects(rect, this.bounds)) return out;

    for (const entry of this.entries) {
      if (intersects(entry.rect, rect)) out.push(entry.item);
    }
    if (this.children) {
      for (const child of this.children) child.queryRect(rect, out);
    }
    return out;
  }

  queryPoint(px, py, out = []) {
    if (!pointInside(px, py, this.bounds)) return out;
    for (const entry of this.entries) {
      if (pointInside(px, py, entry.rect)) out.push(entry.item);
    }
    if (this.children) {
      for (const child of this.children) child.queryPoint(px, py, out);
    }
    return out;
  }

  queryRadius(cx, cy, radius, out = []) {
    const candidates = this.queryRect({
      x: cx - radius,
      y: cy - radius,
      w: radius * 2,
      h: radius * 2
    });
    const rSq = radius * radius;
    for (const item of candidates) {
      const px = item.x ?? item.pos?.x ?? item.box?.centerX ?? cx;
      const py = item.y ?? item.pos?.y ?? item.box?.centerY ?? cy;
      if ((px - cx) * (px - cx) + (py - cy) * (py - cy) <= rSq) {
        out.push(item);
      }
    }
    return out;
  }

  countItems() {
    let total = this.entries.length;
    if (this.children) {
      for (const child of this.children) total += child.countItems();
    }
    return total;
  }

  countNodes() {
    let total = 1;
    if (this.children) {
      for (const child of this.children) total += child.countNodes();
    }
    return total;
  }

  clear() {
    this.entries = [];
    this.children = null;
  }
}
