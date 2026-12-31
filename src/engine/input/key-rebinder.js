/**
 * Key rebinding manager with conflict detection, friendly key labels,
 * preset layouts, and clean serialization for storage persistence.
 */

export const CONTROL_PRESETS = {
  standard: {
    label: 'Arrows + WASD',
    bindings: {
      up: ['ArrowUp', 'KeyW'],
      down: ['ArrowDown', 'KeyS'],
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      action1: ['Space', 'KeyZ'],
      action2: ['ShiftLeft', 'ShiftRight', 'KeyX'],
      action3: ['KeyC', 'KeyE'],
      action4: ['KeyR', 'KeyQ'],
      pause: ['Escape', 'KeyP']
    }
  },
  leftHanded: {
    label: 'IJKL + Right Shift',
    bindings: {
      up: ['KeyI', 'ArrowUp'],
      down: ['KeyK', 'ArrowDown'],
      left: ['KeyJ', 'ArrowLeft'],
      right: ['KeyL', 'ArrowRight'],
      action1: ['Space', 'Slash'],
      action2: ['ShiftRight', 'Period'],
      action3: ['KeyO', 'KeyU'],
      action4: ['KeyR', 'KeyY'],
      pause: ['Escape', 'KeyP']
    }
  },
  oneHand: {
    label: 'Compact One-Hand',
    bindings: {
      up: ['KeyW'],
      down: ['KeyS'],
      left: ['KeyA'],
      right: ['KeyD'],
      action1: ['Space'],
      action2: ['ShiftLeft'],
      action3: ['KeyE'],
      action4: ['KeyQ'],
      pause: ['Escape']
    }
  }
};

export function formatKeyCode(code) {
  if (!code) return 'Unbound';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map = {
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    Escape: 'ESC',
    Enter: 'ENTER',
    Slash: '/',
    Period: '.'
  };
  return map[code] || code;
}

export class KeyRebinder {
  constructor(inputManager) {
    this.input = inputManager;
  }

  findConflicts(actionName, keyCode) {
    const current = this.input.getBindings();
    const conflicts = [];
    for (const [act, codes] of Object.entries(current)) {
      if (act === actionName) continue;
      if (codes.includes(keyCode)) conflicts.push(act);
    }
    return conflicts;
  }

  rebindPrimary(actionName, newKeyCode, options = {}) {
    if (!actionName || !newKeyCode) return { ok: false, reason: 'Invalid key or action' };
    const reserved = new Set(['Tab', 'F5', 'F11', 'F12']);
    if (reserved.has(newKeyCode)) {
      return { ok: false, reason: `${newKeyCode} is reserved by the browser` };
    }

    const conflicts = this.findConflicts(actionName, newKeyCode);
    if (conflicts.length > 0 && !options.swapConflicts) {
      return { ok: false, reason: 'Key already bound', conflicts };
    }

    const current = this.input.getBindings();
    const prevCodes = current[actionName] || [];
    if (conflicts.length > 0 && options.swapConflicts) {
      for (const conflictAction of conflicts) {
        const filtered = (current[conflictAction] || []).filter(c => c !== newKeyCode);
        if (filtered.length === 0 && prevCodes[0]) filtered.push(prevCodes[0]);
        if (filtered.length > 0) this.input.setBinding(conflictAction, filtered);
      }
    }

    const updated = [newKeyCode, ...prevCodes.filter(c => c !== newKeyCode)].slice(0, 3);
    this.input.setBinding(actionName, updated);
    return { ok: true, bindings: updated, swapped: conflicts };
  }

  applyPreset(presetId) {
    const preset = CONTROL_PRESETS[presetId];
    if (!preset) return false;
    for (const [action, keys] of Object.entries(preset.bindings)) {
      this.input.setBinding(action, keys);
    }
    return true;
  }

  serialize() {
    return this.input.getBindings();
  }

  restore(saved) {
    if (!saved || typeof saved !== 'object') return false;
    let applied = 0;
    for (const [action, codes] of Object.entries(saved)) {
      if (Array.isArray(codes) && codes.every(c => typeof c === 'string') && codes.length > 0) {
        this.input.setBinding(action, codes);
        applied++;
      }
    }
    return applied > 0;
  }

  describeAll() {
    const bindings = this.input.getBindings();
    return Object.entries(bindings).map(([action, codes]) => ({
      action,
      codes,
      labels: codes.map(formatKeyCode)
    }));
  }
}
