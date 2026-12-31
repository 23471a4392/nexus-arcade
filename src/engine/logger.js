/**
 * Structured ring-buffer logger with levels, namespace tags, and basic redaction.
 */

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3, silent: 4 };
const REDACT_KEYS = /token|password|secret|pin|auth|cookie/i;

function redactObject(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redactObject);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = REDACT_KEYS.test(k) ? '[REDACTED]' : redactObject(v);
  }
  return out;
}

export class Logger {
  constructor(options = {}) {
    this.level = options.level || 'info';
    this.maxEntries = Math.max(20, options.maxEntries ?? 300);
    this.entries = [];
    this.echoToConsole = Boolean(options.echoToConsole);
  }

  setLevel(level) {
    if (LEVELS[level] !== undefined) this.level = level;
  }

  _write(level, namespace, message, meta = null) {
    if (LEVELS[level] < LEVELS[this.level]) return null;
    const entry = {
      ts: new Date().toISOString(),
      level,
      namespace: String(namespace || 'app'),
      message: String(message || ''),
      meta: meta ? redactObject(meta) : null
    };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) this.entries.shift();
    if (this.echoToConsole && typeof console !== 'undefined') {
      const fn = console[level] || console.log;
      fn(`[${entry.namespace}] ${entry.message}`, entry.meta || '');
    }
    return entry;
  }

  debug(ns, msg, meta) { return this._write('debug', ns, msg, meta); }
  info(ns, msg, meta) { return this._write('info', ns, msg, meta); }
  warn(ns, msg, meta) { return this._write('warn', ns, msg, meta); }
  error(ns, msg, meta) { return this._write('error', ns, msg, meta); }

  scoped(namespace) {
    return {
      debug: (msg, meta) => this.debug(namespace, msg, meta),
      info: (msg, meta) => this.info(namespace, msg, meta),
      warn: (msg, meta) => this.warn(namespace, msg, meta),
      error: (msg, meta) => this.error(namespace, msg, meta)
    };
  }

  getEntries(filterLevel = null) {
    if (!filterLevel) return [...this.entries];
    return this.entries.filter(e => e.level === filterLevel);
  }

  exportJSON() {
    return JSON.stringify(this.entries, null, 2);
  }

  clear() {
    this.entries = [];
  }
}

export const logger = new Logger({ level: 'info', echoToConsole: false });
