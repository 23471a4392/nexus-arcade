/**
 * Finite State Machine with guarded transitions, timed states,
 * push/pop state stacking (for pause/modal overlays), and transition history.
 */

export class StateMachine {
  constructor(context = null, options = {}) {
    this.context = context;
    this.states = new Map();
    this.transitions = new Map();
    this.currentName = null;
    this.previousName = null;
    this.timeInState = 0;
    this.stack = [];
    this.history = [];
    this.maxHistory = options.maxHistory ?? 40;
    this.onTransition = typeof options.onTransition === 'function' ? options.onTransition : null;
  }

  addState(name, definition = {}) {
    if (typeof name !== 'string' || !name.trim()) {
      throw new TypeError('State name must be a non-empty string');
    }
    this.states.set(name, {
      name,
      onEnter: definition.onEnter || null,
      onUpdate: definition.onUpdate || null,
      onExit: definition.onExit || null,
      onRender: definition.onRender || null,
      duration: Number.isFinite(definition.duration) ? definition.duration : null,
      nextState: definition.nextState || null,
      allowSelf: Boolean(definition.allowSelf),
      meta: definition.meta || {}
    });
    return this;
  }

  allowTransition(fromState, toState, guard = null) {
    if (!this.transitions.has(fromState)) {
      this.transitions.set(fromState, new Map());
    }
    this.transitions.get(fromState).set(toState, guard);
    return this;
  }

  hasState(name) {
    return this.states.has(name);
  }

  get current() {
    return this.currentName ? this.states.get(this.currentName) : null;
  }

  canTransition(toState, payload = null) {
    if (!this.states.has(toState)) return false;
    if (this.currentName === null) return true;
    const curDef = this.states.get(this.currentName);
    if (this.currentName === toState && !curDef.allowSelf) return false;

    const rules = this.transitions.get(this.currentName);
    const wildcardRules = this.transitions.get('*');
    if (!rules && !wildcardRules) return true;

    const guard = rules?.get(toState) ?? wildcardRules?.get(toState);
    if (rules && !rules.has(toState) && !(wildcardRules && wildcardRules.has(toState))) {
      return false;
    }
    if (typeof guard === 'function') {
      return Boolean(guard(this.context, payload, this.currentName, toState));
    }
    return true;
  }

  transition(toState, payload = null, force = false) {
    if (!this.states.has(toState)) {
      throw new Error(`Unknown state "${toState}"`);
    }
    if (!force && !this.canTransition(toState, payload)) {
      return false;
    }

    const fromName = this.currentName;
    const fromDef = fromName ? this.states.get(fromName) : null;
    const toDef = this.states.get(toState);

    if (fromDef?.onExit) {
      fromDef.onExit(this.context, toState, payload);
    }

    this.previousName = fromName;
    this.currentName = toState;
    this.timeInState = 0;

    const record = {
      from: fromName,
      to: toState,
      at: typeof performance !== 'undefined' ? performance.now() : Date.now()
    };
    this.history.push(record);
    if (this.history.length > this.maxHistory) this.history.shift();

    if (toDef.onEnter) {
      toDef.onEnter(this.context, fromName, payload);
    }
    if (this.onTransition) {
      this.onTransition(fromName, toState, payload);
    }
    return true;
  }

  pushState(stateName, payload = null) {
    if (!this.states.has(stateName)) return false;
    if (this.currentName !== null) {
      this.stack.push({ name: this.currentName, timeInState: this.timeInState });
    }
    return this.transition(stateName, payload, true);
  }

  popState(payload = null) {
    if (this.stack.length === 0) return false;
    const prev = this.stack.pop();
    const ok = this.transition(prev.name, payload, true);
    if (ok) this.timeInState = prev.timeInState;
    return ok;
  }

  update(dt) {
    const def = this.current;
    if (!def) return;
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    this.timeInState += safeDt;

    if (def.onUpdate) {
      def.onUpdate(this.context, safeDt, this.timeInState);
    }
    if (def.duration !== null && def.nextState && this.timeInState >= def.duration) {
      this.transition(def.nextState, { reason: 'timeout' });
    }
  }

  render(ctx) {
    const def = this.current;
    if (def?.onRender) {
      def.onRender(this.context, ctx, this.timeInState);
    }
  }

  is(stateName) {
    return this.currentName === stateName;
  }

  isAny(...names) {
    return names.includes(this.currentName);
  }

  getHistory() {
    return [...this.history];
  }

  reset(initialState = null) {
    this.stack = [];
    this.history = [];
    this.currentName = null;
    this.previousName = null;
    this.timeInState = 0;
    if (initialState && this.states.has(initialState)) {
      this.transition(initialState, { reason: 'reset' }, true);
    }
  }
}
