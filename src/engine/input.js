/**
 * Unified input handler for keyboard, mouse, touch/virtual gamepad, and Gamepad API.
 *
 * Design notes:
 * - Tracks `mouse.active` separately from `keys` so an idle cursor sitting over
 *   the canvas or toolbar never hijacks keyboard control.
 * - `endTick()` clears edge-triggered flags only after a fixed physics step runs,
 *   preventing dropped taps on high-refresh-rate monitors.
 * - Tracks gamepad D-pad previous state so released buttons never stick.
 */

export class InputManager {
  constructor() {
    this.keys = new Map();
    this.justPressedKeys = new Set();
    this.justReleasedKeys = new Set();

    this.mouse = {
      x: 0,
      y: 0,
      insideCanvas: false,
      active: false,
      lastMoveAt: 0,
      down: false,
      justPressed: false,
      justReleased: false,
      rightDown: false
    };

    this.touch = {
      active: false,
      startX: 0,
      startY: 0,
      currX: 0,
      currY: 0,
      swipeQueue: []
    };

    this.virtualJoystick = {
      active: false,
      dx: 0,
      dy: 0
    };

    this.virtualButtons = new Map();
    this.virtualJustPressed = new Set();
    this.prevGamepadDpad = {
      ArrowUp: false,
      ArrowDown: false,
      ArrowLeft: false,
      ArrowRight: false
    };

    this.bindings = {
      up: ['ArrowUp', 'KeyW'],
      down: ['ArrowDown', 'KeyS'],
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      action1: ['Space', 'KeyZ'],
      action2: ['ShiftLeft', 'ShiftRight', 'KeyX'],
      action3: ['KeyC', 'KeyE'],
      action4: ['KeyR', 'KeyQ'],
      pause: ['Escape', 'KeyP']
    };

    this.gamepadIndex = null;
    this.gamepadDeadzone = 0.2;
    this.keyboardOverrideUntil = 0;

    this.inputBuffer = [];
    this.maxBufferSize = 16;
    this.bufferTimeoutMs = 900;

    this.attachedCanvas = null;
    this.initialized = false;
    this._boundListeners = [];
  }

  init(canvasElement = null) {
    if (canvasElement) {
      this.attachedCanvas = canvasElement;
    }
    if (this.initialized || typeof window === 'undefined') return;

    this._on(window, 'keydown', e => this._onKeyDown(e), { passive: false });
    this._on(window, 'keyup', e => this._onKeyUp(e), { passive: false });
    this._on(window, 'blur', () => this._clearAllStates());
    this._on(window, 'mousemove', e => this._onMouseMove(e));
    this._on(window, 'mousedown', e => this._onMouseDown(e));
    this._on(window, 'mouseup', e => this._onMouseUp(e));
    this._on(window, 'contextmenu', e => {
      if (this.attachedCanvas && e.target === this.attachedCanvas) {
        e.preventDefault();
      }
    });

    this._on(window, 'gamepadconnected', e => {
      this.gamepadIndex = e.gamepad.index;
    });
    this._on(window, 'gamepaddisconnected', e => {
      if (this.gamepadIndex === e.gamepad.index) {
        this.gamepadIndex = null;
        this._releaseGamepadDpad();
      }
    });

    if (this.attachedCanvas) {
      this.attachCanvas(this.attachedCanvas);
    }

    this.initialized = true;
  }

  attachCanvas(canvas) {
    this.attachedCanvas = canvas;
    if (!canvas || typeof canvas.addEventListener !== 'function') return;

    this._on(canvas, 'mouseleave', () => {
      this.mouse.insideCanvas = false;
      this.mouse.down = false;
    });
    this._on(canvas, 'mouseenter', () => {
      this.mouse.insideCanvas = true;
    });
    this._on(canvas, 'touchstart', e => this._onTouchStart(e), { passive: false });
    this._on(canvas, 'touchmove', e => this._onTouchMove(e), { passive: false });
    this._on(canvas, 'touchend', e => this._onTouchEnd(e), { passive: false });
    this._on(canvas, 'touchcancel', () => {
      this.touch.active = false;
    });
  }

  _on(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    this._boundListeners.push({ target, event, handler, options });
  }

  _isTextInputFocused() {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (!active) return false;
    const tag = active.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
  }

  _isCanvasClick(e) {
    if (!this.attachedCanvas) return true;
    return e.target === this.attachedCanvas;
  }

  _onKeyDown(e) {
    if (this._isTextInputFocused()) return;

    const preventKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (preventKeys.includes(e.code)) {
      e.preventDefault();
    }

    if (!this.keys.get(e.code)) {
      this.justPressedKeys.add(e.code);
      this._addToBuffer(e.code);
    }
    this.keys.set(e.code, true);

    if (
      this.bindings.left.includes(e.code) ||
      this.bindings.right.includes(e.code) ||
      this.bindings.up.includes(e.code) ||
      this.bindings.down.includes(e.code)
    ) {
      this.keyboardOverrideUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 1200;
      this.mouse.active = false;
    }
  }

  _onKeyUp(e) {
    this.keys.set(e.code, false);
    this.justReleasedKeys.add(e.code);
  }

  _onMouseMove(e) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.attachedCanvas) {
      const rect = this.attachedCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = this.attachedCanvas.width / rect.width;
      const scaleY = this.attachedCanvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      this.mouse.insideCanvas = (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      );
      if (this.mouse.insideCanvas) {
        this.mouse.x = x;
        this.mouse.y = y;
        this.mouse.lastMoveAt = now;
        if (now >= this.keyboardOverrideUntil) {
          this.mouse.active = true;
        }
      }
    } else {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.active = true;
      this.mouse.lastMoveAt = now;
    }
  }

  _onMouseDown(e) {
    if (!this._isCanvasClick(e)) return;
    if (e.button === 0) {
      if (!this.mouse.down) {
        this.mouse.justPressed = true;
      }
      this.mouse.down = true;
      this.mouse.insideCanvas = true;
    } else if (e.button === 2) {
      this.mouse.rightDown = true;
    }
  }

  _onMouseUp(e) {
    if (e.button === 0) {
      if (this.mouse.down) this.mouse.justReleased = true;
      this.mouse.down = false;
    } else if (e.button === 2) {
      this.mouse.rightDown = false;
    }
  }

  _onTouchStart(e) {
    if (!e.touches || e.touches.length === 0) return;
    const t = e.touches[0];
    this.touch.active = true;
    this.touch.startX = t.clientX;
    this.touch.startY = t.clientY;
    this.touch.currX = t.clientX;
    this.touch.currY = t.clientY;
    if (this.attachedCanvas) {
      const rect = this.attachedCanvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.mouse.x = (t.clientX - rect.left) * (this.attachedCanvas.width / rect.width);
        this.mouse.y = (t.clientY - rect.top) * (this.attachedCanvas.height / rect.height);
        this.mouse.active = true;
        this.mouse.insideCanvas = true;
      }
    }
    e.preventDefault();
  }

  _onTouchMove(e) {
    if (!this.touch.active || !e.touches || e.touches.length === 0) return;
    const t = e.touches[0];
    this.touch.currX = t.clientX;
    this.touch.currY = t.clientY;
    if (this.attachedCanvas) {
      const rect = this.attachedCanvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.mouse.x = (t.clientX - rect.left) * (this.attachedCanvas.width / rect.width);
        this.mouse.y = (t.clientY - rect.top) * (this.attachedCanvas.height / rect.height);
        this.mouse.active = true;
      }
    }
    e.preventDefault();
  }

  _onTouchEnd(e) {
    if (!this.touch.active) return;
    const dx = this.touch.currX - this.touch.startX;
    const dy = this.touch.currY - this.touch.startY;
    const dist = Math.hypot(dx, dy);
    if (dist >= 24) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.touch.swipeQueue.push(dx > 0 ? 'right' : 'left');
      } else {
        this.touch.swipeQueue.push(dy > 0 ? 'down' : 'up');
      }
    } else {
      this.mouse.justPressed = true;
    }
    this.touch.active = false;
    e.preventDefault();
  }

  consumeSwipe() {
    return this.touch.swipeQueue.shift() || null;
  }

  _clearAllStates() {
    this.keys.clear();
    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.virtualButtons.clear();
    this.virtualJustPressed.clear();
    this.mouse.down = false;
    this.mouse.justPressed = false;
    this.mouse.justReleased = false;
    this.mouse.rightDown = false;
    this.mouse.active = false;
    this.touch.active = false;
    this.touch.swipeQueue = [];
    this.virtualJoystick.active = false;
    this.virtualJoystick.dx = 0;
    this.virtualJoystick.dy = 0;
    this._releaseGamepadDpad();
  }

  resetTransient() {
    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.virtualJustPressed.clear();
    this.mouse.justPressed = false;
    this.mouse.justReleased = false;
    this.touch.swipeQueue = [];
  }

  _addToBuffer(code) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.inputBuffer.push({ code, timestamp: now });
    this.inputBuffer = this.inputBuffer
      .filter(item => now - item.timestamp < this.bufferTimeoutMs)
      .slice(-this.maxBufferSize);
  }

  setVirtualButton(buttonName, isDown) {
    const wasDown = this.virtualButtons.get(buttonName) || false;
    this.virtualButtons.set(buttonName, Boolean(isDown));
    if (isDown && !wasDown) {
      this.virtualJustPressed.add(buttonName);
      this._addToBuffer('Virtual_' + buttonName);
    }
  }

  setVirtualJoystick(dx, dy) {
    this.virtualJoystick.dx = Math.max(-1, Math.min(1, dx));
    this.virtualJoystick.dy = Math.max(-1, Math.min(1, dy));
    this.virtualJoystick.active = Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1;
  }

  /** Legacy alias kept for callers outside BaseGame. */
  update() {
    this.endTick();
    this.pollGamepad();
  }

  endTick() {
    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.virtualJustPressed.clear();
    this.mouse.justPressed = false;
    this.mouse.justReleased = false;
  }

  _releaseGamepadDpad() {
    for (const key of Object.keys(this.prevGamepadDpad)) {
      if (this.prevGamepadDpad[key]) {
        this.keys.set(key, false);
        this.prevGamepadDpad[key] = false;
      }
    }
  }

  pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gamepads = navigator.getGamepads();
    const gp = this.gamepadIndex !== null ? gamepads[this.gamepadIndex] : gamepads[0];
    if (!gp || !gp.connected) {
      this._releaseGamepadDpad();
      return;
    }

    const stickX = gp.axes[0] || 0;
    const stickY = gp.axes[1] || 0;
    if (Math.abs(stickX) > this.gamepadDeadzone || Math.abs(stickY) > this.gamepadDeadzone) {
      this.setVirtualJoystick(stickX, stickY);
    } else if (this.virtualJoystick.active) {
      this.setVirtualJoystick(0, 0);
    }

    const dpadMap = [
      ['ArrowUp', 12],
      ['ArrowDown', 13],
      ['ArrowLeft', 14],
      ['ArrowRight', 15]
    ];
    for (const [key, idx] of dpadMap) {
      const pressed = Boolean(gp.buttons[idx]?.pressed);
      if (pressed !== this.prevGamepadDpad[key]) {
        this.keys.set(key, pressed);
        if (pressed) this.justPressedKeys.add(key);
        else this.justReleasedKeys.add(key);
        this.prevGamepadDpad[key] = pressed;
      }
    }

    this.setVirtualButton('btnA', Boolean(gp.buttons[0]?.pressed));
    this.setVirtualButton('btnB', Boolean(gp.buttons[1]?.pressed));
    this.setVirtualButton('btnX', Boolean(gp.buttons[2]?.pressed));
    this.setVirtualButton('btnY', Boolean(gp.buttons[3]?.pressed));
    this.setVirtualButton('btnPause', Boolean(gp.buttons[9]?.pressed));
  }

  isMouseControlling() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return this.mouse.active && this.mouse.insideCanvas && now >= this.keyboardOverrideUntil;
  }

  isActionDown(actionName) {
    const codes = this.bindings[actionName] || [];
    for (const code of codes) {
      if (this.keys.get(code)) return true;
    }

    if (actionName === 'up' && (this.virtualJoystick.dy < -0.4 || this.virtualButtons.get('up'))) return true;
    if (actionName === 'down' && (this.virtualJoystick.dy > 0.4 || this.virtualButtons.get('down'))) return true;
    if (actionName === 'left' && (this.virtualJoystick.dx < -0.4 || this.virtualButtons.get('left'))) return true;
    if (actionName === 'right' && (this.virtualJoystick.dx > 0.4 || this.virtualButtons.get('right'))) return true;
    if (actionName === 'action1' && (this.virtualButtons.get('btnA') || (this.mouse.down && this.mouse.insideCanvas))) return true;
    if (actionName === 'action2' && (this.virtualButtons.get('btnB') || (this.mouse.rightDown && this.mouse.insideCanvas))) return true;
    if (actionName === 'action3' && this.virtualButtons.get('btnX')) return true;
    if (actionName === 'action4' && this.virtualButtons.get('btnY')) return true;
    if (actionName === 'pause' && this.virtualButtons.get('btnPause')) return true;

    return false;
  }

  isActionJustPressed(actionName) {
    const codes = this.bindings[actionName] || [];
    for (const code of codes) {
      if (this.justPressedKeys.has(code)) return true;
    }
    if (actionName === 'action1' && (this.virtualJustPressed.has('btnA') || (this.mouse.justPressed && this.mouse.insideCanvas))) return true;
    if (actionName === 'action2' && this.virtualJustPressed.has('btnB')) return true;
    if (actionName === 'action3' && this.virtualJustPressed.has('btnX')) return true;
    if (actionName === 'action4' && this.virtualJustPressed.has('btnY')) return true;
    if (actionName === 'pause' && this.virtualJustPressed.has('btnPause')) return true;
    return false;
  }

  consumeActionJustPressed(actionName) {
    let hit = false;
    const codes = this.bindings[actionName] || [];
    for (const code of codes) {
      if (this.justPressedKeys.delete(code)) hit = true;
    }
    if (actionName === 'pause' && this.virtualJustPressed.delete('btnPause')) hit = true;
    return hit;
  }

  setBinding(actionName, keyCodes) {
    if (!Array.isArray(keyCodes) || keyCodes.length === 0) return false;
    this.bindings[actionName] = [...new Set(keyCodes)];
    return true;
  }

  getBindings() {
    const copy = {};
    for (const [k, v] of Object.entries(this.bindings)) {
      copy[k] = [...v];
    }
    return copy;
  }

  getAxisVector() {
    let x = 0;
    let y = 0;

    if (this.isActionDown('left')) x -= 1;
    if (this.isActionDown('right')) x += 1;
    if (this.isActionDown('up')) y -= 1;
    if (this.isActionDown('down')) y += 1;

    if (this.virtualJoystick.active) {
      x = Math.max(-1, Math.min(1, x + this.virtualJoystick.dx));
      y = Math.max(-1, Math.min(1, y + this.virtualJoystick.dy));
    }

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }

    return { x, y };
  }

  checkKonamiCode() {
    const sequence = [
      'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
      'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
      'KeyB', 'KeyA'
    ];
    if (this.inputBuffer.length < sequence.length) return false;
    const recent = this.inputBuffer.slice(-sequence.length).map(item => item.code);
    return sequence.every((val, idx) => val === recent[idx]);
  }

  destroy() {
    for (const { target, event, handler, options } of this._boundListeners) {
      target.removeEventListener(event, handler, options);
    }
    this._boundListeners = [];
    this.initialized = false;
    this._clearAllStates();
  }
}

export const input = new InputManager();
