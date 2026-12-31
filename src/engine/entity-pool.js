/**
 * Generic object pool to minimize GC spikes during bullet bursts, particles,
 * brick shards, and transient floating HUD markers.
 */

export class EntityPool {
  constructor(factory, resetFn = null, initialCapacity = 64, options = {}) {
    if (typeof factory !== 'function') {
      throw new TypeError('EntityPool factory must be a function');
    }
    this.factory = factory;
    this.resetFn = typeof resetFn === 'function' ? resetFn : null;
    this.maxCapacity = Math.max(initialCapacity, options.maxCapacity ?? initialCapacity * 8);
    this.growStep = Math.max(1, options.growStep ?? Math.ceil(initialCapacity * 0.5));
    this.free = [];
    this.active = new Set();
    this.peakActive = 0;
    this.totalAcquired = 0;
    this.totalCreated = 0;
    this.totalEvicted = 0;

    this.prewarm(initialCapacity);
  }

  prewarm(count) {
    const target = Math.min(this.maxCapacity, this.totalCreated + Math.max(0, count));
    while (this.totalCreated < target) {
      this.free.push(this.factory());
      this.totalCreated++;
    }
  }

  acquire(...initArgs) {
    let item;
    if (this.free.length > 0) {
      item = this.free.pop();
    } else if (this.totalCreated < this.maxCapacity) {
      this.prewarm(this.growStep);
      item = this.free.pop();
    } else {
      // Pool exhausted: recycle oldest active instance so bursts never stall the frame.
      const oldest = this.active.values().next().value;
      if (!oldest) return null;
      this.active.delete(oldest);
      item = oldest;
      this.totalEvicted++;
    }

    if (this.resetFn) {
      this.resetFn(item, ...initArgs);
    }
    item.__poolActive = true;
    this.active.add(item);
    this.totalAcquired++;
    if (this.active.size > this.peakActive) {
      this.peakActive = this.active.size;
    }
    return item;
  }

  release(item) {
    if (!item || !this.active.has(item)) return false;
    this.active.delete(item);
    item.__poolActive = false;
    this.free.push(item);
    return true;
  }

  releaseIf(predicate) {
    const toRelease = [];
    for (const item of this.active) {
      if (predicate(item)) toRelease.push(item);
    }
    for (const item of toRelease) this.release(item);
    return toRelease.length;
  }

  forEachActive(callback) {
    for (const item of this.active) {
      callback(item);
    }
  }

  filterActive(predicate) {
    const out = [];
    for (const item of this.active) {
      if (predicate(item)) out.push(item);
    }
    return out;
  }

  clear() {
    for (const item of this.active) {
      item.__poolActive = false;
      this.free.push(item);
    }
    this.active.clear();
  }

  getStats() {
    const activeCount = this.active.size;
    const freeCount = this.free.length;
    const capacity = activeCount + freeCount;
    return {
      active: activeCount,
      free: freeCount,
      capacity,
      maxCapacity: this.maxCapacity,
      peakActive: this.peakActive,
      totalAcquired: this.totalAcquired,
      totalCreated: this.totalCreated,
      totalEvicted: this.totalEvicted,
      utilization: capacity > 0 ? Math.round((activeCount / capacity) * 1000) / 10 : 0
    };
  }
}
