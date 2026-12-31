/**
 * Deterministic game-time scheduler (pauses cleanly alongside BaseGame).
 * Supports delayed callbacks, intervals, scalar tweens, and sequential timelines.
 */

const linear = t => t;

export class GameScheduler {
  constructor() {
    this.tasks = new Map();
    this.nextId = 1;
    this.elapsed = 0;
    this.paused = false;
  }

  _register(task) {
    const id = this.nextId++;
    task.id = id;
    task.cancelled = false;
    this.tasks.set(id, task);
    return id;
  }

  after(delaySec, fn, tag = 'default') {
    return this._register({
      kind: 'delay',
      tag,
      remaining: Math.max(0, delaySec),
      fn
    });
  }

  every(intervalSec, fn, options = {}) {
    const safeInterval = Math.max(0.001, intervalSec);
    return this._register({
      kind: 'interval',
      tag: options.tag || 'default',
      interval: safeInterval,
      remaining: options.immediate ? 0 : safeInterval,
      maxRuns: Number.isFinite(options.maxRuns) ? options.maxRuns : Infinity,
      runs: 0,
      fn
    });
  }

  tween(durationSec, onUpdate, options = {}) {
    const safeDuration = Math.max(0.001, durationSec);
    return this._register({
      kind: 'tween',
      tag: options.tag || 'default',
      duration: safeDuration,
      elapsed: 0,
      from: options.from ?? 0,
      to: options.to ?? 1,
      ease: typeof options.ease === 'function' ? options.ease : linear,
      onUpdate,
      onComplete: options.onComplete || null
    });
  }

  sequence(steps, tag = 'default') {
    if (!Array.isArray(steps) || steps.length === 0) return -1;
    const queue = steps.map(s => ({ delay: Math.max(0, s.delay || 0), run: s.run }));
    return this._register({
      kind: 'sequence',
      tag,
      queue,
      index: 0,
      remaining: queue[0].delay
    });
  }

  cancel(id) {
    const task = this.tasks.get(id);
    if (!task) return false;
    task.cancelled = true;
    this.tasks.delete(id);
    return true;
  }

  cancelByTag(tag) {
    let removed = 0;
    for (const [id, task] of this.tasks.entries()) {
      if (task.tag === tag) {
        task.cancelled = true;
        this.tasks.delete(id);
        removed++;
      }
    }
    return removed;
  }

  setPaused(flag) {
    this.paused = Boolean(flag);
  }

  update(dt) {
    if (this.paused) return;
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    this.elapsed += safeDt;

    for (const [id, task] of [...this.tasks.entries()]) {
      if (task.cancelled) continue;

      if (task.kind === 'delay') {
        task.remaining -= safeDt;
        if (task.remaining <= 0) {
          this.tasks.delete(id);
          task.fn?.(this.elapsed);
        }
      } else if (task.kind === 'interval') {
        task.remaining -= safeDt;
        while (task.remaining <= 0 && !task.cancelled && task.runs < task.maxRuns) {
          task.runs++;
          task.remaining += task.interval;
          task.fn?.(task.runs, this.elapsed);
        }
        if (task.runs >= task.maxRuns) {
          this.tasks.delete(id);
        }
      } else if (task.kind === 'tween') {
        task.elapsed = Math.min(task.duration, task.elapsed + safeDt);
        const t = task.elapsed / task.duration;
        const eased = task.ease(t);
        const value = task.from + (task.to - task.from) * eased;
        task.onUpdate?.(value, eased, t);
        if (task.elapsed >= task.duration) {
          this.tasks.delete(id);
          task.onComplete?.();
        }
      } else if (task.kind === 'sequence') {
        task.remaining -= safeDt;
        while (task.remaining <= 0 && task.index < task.queue.length && !task.cancelled) {
          const step = task.queue[task.index];
          step.run?.(task.index);
          task.index++;
          if (task.index < task.queue.length) {
            task.remaining += task.queue[task.index].delay;
          }
        }
        if (task.index >= task.queue.length) {
          this.tasks.delete(id);
        }
      }
    }
  }

  get activeCount() {
    return this.tasks.size;
  }

  clear() {
    this.tasks.clear();
    this.elapsed = 0;
  }
}
