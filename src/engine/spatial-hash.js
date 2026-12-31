/**
 * Spatial hash grid for fast broadphase collision checks across bullets,
 * bricks, alien swarms, and power-up capsules.
 */

export class SpatialHash {
  constructor(cellSize = 64) {
    this.cellSize = Math.max(8, cellSize);
    this.buckets = new Map();
    this.itemCells = new Map();
  }

  _key(cx, cy) {
    return `${cx},${cy}`;
  }

  _cellBounds(x, y, width, height) {
    const minX = Math.floor(x / this.cellSize);
    const minY = Math.floor(y / this.cellSize);
    const maxX = Math.floor((x + width) / this.cellSize);
    const maxY = Math.floor((y + height) / this.cellSize);
    return { minX, minY, maxX, maxY };
  }

  insert(item, x, y, width = 0, height = 0) {
    if (this.itemCells.has(item)) this.remove(item);
    const { minX, minY, maxX, maxY } = this._cellBounds(x, y, width, height);
    const keys = [];
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const key = this._key(cx, cy);
        if (!this.buckets.has(key)) this.buckets.set(key, new Set());
        this.buckets.get(key).add(item);
        keys.push(key);
      }
    }
    this.itemCells.set(item, keys);
  }

  insertCircle(item, cx, cy, radius) {
    this.insert(item, cx - radius, cy - radius, radius * 2, radius * 2);
  }

  insertAABB(item, aabb) {
    this.insert(item, aabb.x, aabb.y, aabb.width, aabb.height);
  }

  remove(item) {
    const keys = this.itemCells.get(item);
    if (!keys) return false;
    for (const key of keys) {
      const bucket = this.buckets.get(key);
      if (!bucket) continue;
      bucket.delete(item);
      if (bucket.size === 0) this.buckets.delete(key);
    }
    this.itemCells.delete(item);
    return true;
  }

  update(item, x, y, width = 0, height = 0) {
    this.insert(item, x, y, width, height);
  }

  queryRect(x, y, width, height, exclude = null) {
    const { minX, minY, maxX, maxY } = this._cellBounds(x, y, width, height);
    const results = new Set();
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.buckets.get(this._key(cx, cy));
        if (!bucket) continue;
        for (const item of bucket) {
          if (item !== exclude) results.add(item);
        }
      }
    }
    return [...results];
  }

  queryRadius(cx, cy, radius, exclude = null) {
    return this.queryRect(cx - radius, cy - radius, radius * 2, radius * 2, exclude);
  }

  findNearbyPairs() {
    const seen = new Set();
    const pairs = [];
    for (const bucket of this.buckets.values()) {
      const items = [...bucket];
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const idA = this._objectId(a);
          const idB = this._objectId(b);
          const pairKey = idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;
          if (!seen.has(pairKey)) {
            seen.add(pairKey);
            pairs.push([a, b]);
          }
        }
      }
    }
    return pairs;
  }

  _objectId(obj) {
    if (!this._ids) this._ids = new WeakMap();
    if (!this._nextId) this._nextId = 1;
    let id = this._ids.get(obj);
    if (!id) {
      id = this._nextId++;
      this._ids.set(obj, id);
    }
    return id;
  }

  getStats() {
    let largestBucket = 0;
    let totalRefs = 0;
    for (const bucket of this.buckets.values()) {
      totalRefs += bucket.size;
      if (bucket.size > largestBucket) largestBucket = bucket.size;
    }
    return {
      cellSize: this.cellSize,
      items: this.itemCells.size,
      activeCells: this.buckets.size,
      largestBucket,
      avgRefsPerCell: this.buckets.size > 0 ? Math.round((totalRefs / this.buckets.size) * 100) / 100 : 0
    };
  }

  clear() {
    this.buckets.clear();
    this.itemCells.clear();
  }
}
