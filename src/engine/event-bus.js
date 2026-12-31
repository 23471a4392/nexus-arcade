/**
 * Decoupled publish/subscribe event bus with wildcard patterns,
 * listener priorities, replay history, and isolated handler errors.
 */

export class EventBus {
  constructor(options = {}) {
    this.listeners = new Map();
    this.onceListeners = new WeakSet();
    this.history = [];
    this.maxHistory = Math.max(0, options.maxHistory ?? 100);
    this.debug = Boolean(options.debug);
    this.onError = typeof options.onError === 'function' ? options.onError : null;
    this.stats = {
      emitted: 0,
      delivered: 0,
      errors: 0
    };
  }

  on(eventName, handler, options = {}) {
    if (typeof eventName !== 'string' || !eventName.trim()) {
      throw new TypeError('Event name must be a non-empty string');
    }
    if (typeof handler !== 'function') {
      throw new TypeError('Event handler must be a function');
    }

    const entry = {
      handler,
      priority: Number.isFinite(options.priority) ? options.priority : 0,
      once: Boolean(options.once),
      context: options.context ?? null,
      tag: options.tag ?? null
    };

    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    const list = this.listeners.get(eventName);
    list.push(entry);
    list.sort((a, b) => b.priority - a.priority);

    if (entry.once) this.onceListeners.add(entry);

    return () => this.off(eventName, handler);
  }

  once(eventName, handler, options = {}) {
    return this.on(eventName, handler, { ...options, once: true });
  }

  off(eventName, handler) {
    const list = this.listeners.get(eventName);
    if (!list) return false;
    const before = list.length;
    const next = handler ? list.filter(e => e.handler !== handler) : [];
    if (next.length === 0) this.listeners.delete(eventName);
    else this.listeners.set(eventName, next);
    return next.length !== before;
  }

  offByTag(tag) {
    let removed = 0;
    for (const [eventName, list] of this.listeners.entries()) {
      const next = list.filter(e => e.tag !== tag);
      removed += list.length - next.length;
      if (next.length === 0) this.listeners.delete(eventName);
      else this.listeners.set(eventName, next);
    }
    return removed;
  }

  _matchesWildcard(pattern, eventName) {
    if (pattern === '*') return true;
    if (!pattern.endsWith(':*') && !pattern.endsWith('.*')) return false;
    const prefix = pattern.slice(0, -1);
    return eventName.startsWith(prefix);
  }

  _collectTargets(eventName) {
    const matched = [];
    const exact = this.listeners.get(eventName);
    if (exact) {
      for (const entry of exact) matched.push({ key: eventName, entry });
    }
    for (const [pattern, list] of this.listeners.entries()) {
      if (pattern === eventName) continue;
      if (this._matchesWildcard(pattern, eventName)) {
        for (const entry of list) matched.push({ key: pattern, entry });
      }
    }
    matched.sort((a, b) => b.entry.priority - a.entry.priority);
    return matched;
  }

  emit(eventName, payload = undefined) {
    const timestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.stats.emitted++;

    if (this.maxHistory > 0) {
      this.history.push({ eventName, payload, timestamp });
      if (this.history.length > this.maxHistory) this.history.shift();
    }

    const targets = this._collectTargets(eventName);
    let stopped = false;

    const eventEnvelope = {
      name: eventName,
      payload,
      timestamp,
      stopPropagation() {
        stopped = true;
      }
    };

    for (const { key, entry } of targets) {
      if (stopped) break;
      if (entry.once) {
        this.off(key, entry.handler);
      }
      try {
        entry.handler.call(entry.context, payload, eventEnvelope);
        this.stats.delivered++;
      } catch (err) {
        this.stats.errors++;
        if (this.onError) {
          this.onError(err, eventName, entry);
        } else if (this.debug) {
          console.error(`EventBus error on "${eventName}":`, err);
        }
      }
    }

    return this.stats.delivered;
  }

  waitFor(eventName, timeoutMs = 5000, predicate = null) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const unsub = this.on(eventName, payload => {
        if (predicate && !predicate(payload)) return;
        if (timer) clearTimeout(timer);
        unsub();
        resolve(payload);
      });

      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          unsub();
          reject(new Error(`Timed out waiting for event "${eventName}"`));
        }, timeoutMs);
      }
    });
  }

  namespace(prefix) {
    const clean = prefix.replace(/[:.]+$/, '');
    return {
      on: (name, fn, opts) => this.on(`${clean}:${name}`, fn, opts),
      once: (name, fn, opts) => this.once(`${clean}:${name}`, fn, opts),
      off: (name, fn) => this.off(`${clean}:${name}`, fn),
      emit: (name, payload) => this.emit(`${clean}:${name}`, payload)
    };
  }

  listenerCount(eventName = null) {
    if (eventName !== null) return (this.listeners.get(eventName) || []).length;
    let total = 0;
    for (const list of this.listeners.values()) total += list.length;
    return total;
  }

  getHistory(filterPrefix = '') {
    if (!filterPrefix) return [...this.history];
    return this.history.filter(item => item.eventName.startsWith(filterPrefix));
  }

  clearHistory() {
    this.history = [];
  }

  clear() {
    this.listeners.clear();
    this.history = [];
  }
}

export const arcadeEvents = new EventBus({ maxHistory: 120 });
