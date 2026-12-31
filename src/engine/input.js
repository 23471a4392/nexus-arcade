/**
 * Nexus Arcade - Universal Input Engine
 * Supports Keyboard, Mouse, Touch/Virtual Gamepad, Gamepad API, and Action Buffering
 */

export class InputManager {
  constructor() {
    this.keys = new Map(); // key -> boolean
    this.prevKeys = new Map();
    this.justPressedKeys = new Set();
    this.justReleasedKeys = new Set();

    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      prevDown: false,
      justPressed: false,
      justReleased: false,
      rightDown: false
    };

    this.virtualJoystick = {
      active: false,
      baseX: 0,
      baseY: 0,
      currX: 0,
      currY: 0,
      dx: 0,
      dy: 0,
      distance: 0,
      angle: 0
    };

    this.virtualButtons = new Map(); // 'btnA', 'btnB', 'btnX', 'btnY', 'btnPause'

    // Action Key Bindings
    this.bindings = {
      up: ['ArrowUp', 'KeyW', 'KeyI'],
      down: ['ArrowDown', 'KeyS', 'KeyK'],
      left: ['ArrowLeft', 'KeyA', 'KeyJ'],
      right: ['ArrowRight', 'KeyD', 'KeyL'],
      action1: ['KeyZ', 'Space', 'Enter'], // Shoot / Jump / Select
      action2: ['KeyX', 'ShiftLeft', 'ShiftRight'], // Special / Bomb / Dash
      action3: ['KeyC', 'KeyE'], // Weapon Switch / Use
      action4: ['KeyV', 'KeyQ'], // Ultimate / Relic
      pause: ['Escape', 'KeyP']
    };

    this.gamepadIndex = null;
    this.gamepadDeadzone = 0.2;

    this.inputBuffer = []; // [{ key, timestamp }]
    this.maxBufferSize = 10;
    this.bufferTimeoutMs = 800;

    this.attachedCanvas = null;
    this.initialized = false;
  }

  init(canvasElement = null) {
    if (this.initialized) return;
    this.attachedCanvas = canvasElement;

    // Keyboard Listeners
    window.addEventListener('keydown', e => this._onKeyDown(e), { passive: false });
    window.addEventListener('keyup', e => this._onKeyUp(e), { passive: false });
    window.addEventListener('blur', () => this._clearAllStates());

    // Mouse Listeners
    window.addEventListener('mousemove', e => this._onMouseMove(e));
    window.addEventListener('mousedown', e => this._onMouseDown(e));
    window.addEventListener('mouseup', e => this._onMouseUp(e));
    window.addEventListener('contextmenu', e => {
      // Prevent default right click in game canvas
      if (this.attachedCanvas && e.target === this.attachedCanvas) {
        e.preventDefault();
      }
    });

    // Gamepad API Listeners
    window.addEventListener('gamepadconnected', e => {
      this.gamepadIndex = e.gamepad.index;
      console.log('🎮 Gamepad connected:', e.gamepad.id);
    });
    window.addEventListener('gamepaddisconnected', e => {
      if (this.gamepadIndex === e.gamepad.index) {
        this.gamepadIndex = null;
        console.log('🎮 Gamepad disconnected');
      }
    });

    this.initialized = true;
  }

  _onKeyDown(e) {
    // Prevent default scroll/tab navigation on game keys
    const preventKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
    if (preventKeys.includes(e.code) && document.activeElement === document.body) {
      e.preventDefault();
    }

    if (!this.keys.get(e.code)) {
      this.justPressedKeys.add(e.code);
      this._addToBuffer(e.code);
    }
    this.keys.set(e.code, true);
  }

  _onKeyUp(e) {
    this.keys.set(e.code, false);
    this.justReleasedKeys.add(e.code);
  }

  _onMouseMove(e) {
    if (this.attachedCanvas) {
      const rect = this.attachedCanvas.getBoundingClientRect();
      const scaleX = this.attachedCanvas.width / rect.width;
      const scaleY = this.attachedCanvas.height / rect.height;
      this.mouse.x = (e.clientX - rect.left) * scaleX;
      this.mouse.y = (e.clientY - rect.top) * scaleY;
    } else {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    }
  }

  _onMouseDown(e) {
    if (e.button === 0) {
      if (!this.mouse.down) {
        this.mouse.justPressed = true;
      }
      this.mouse.down = true;
    } else if (e.button === 2) {
      this.mouse.rightDown = true;
    }
  }

  _onMouseUp(e) {
    if (e.button === 0) {
      this.mouse.down = false;
      this.mouse.justReleased = true;
    } else if (e.button === 2) {
      this.mouse.rightDown = false;
    }
  }

  _clearAllStates() {
    this.keys.clear();
    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.mouse.down = false;
    this.mouse.justPressed = false;
    this.mouse.justReleased = false;
    this.mouse.rightDown = false;
    this.virtualJoystick.active = false;
    this.virtualJoystick.dx = 0;
    this.virtualJoystick.dy = 0;
  }

  _addToBuffer(code) {
    const now = performance.now();
    this.inputBuffer.push({ code, timestamp: now });
    // Prune stale inputs
    this.inputBuffer = this.inputBuffer
      .filter(item => now - item.timestamp < this.bufferTimeoutMs)
      .slice(-this.maxBufferSize);
  }

  // --- Virtual Touch Controls Handlers ---

  setVirtualButton(buttonName, isDown) {
    const wasDown = this.virtualButtons.get(buttonName) || false;
    this.virtualButtons.set(buttonName, isDown);
    if (isDown && !wasDown) {
      this._addToBuffer('Virtual_' + buttonName);
    }
  }

  setVirtualJoystick(dx, dy) {
    this.virtualJoystick.dx = dx;
    this.virtualJoystick.dy = dy;
    this.virtualJoystick.active = Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1;
  }

  // --- Frame Lifecycle Update ---

  update() {
    // Clear transient frame triggers
    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.mouse.justPressed = false;
    this.mouse.justReleased = false;

    // Poll Gamepad API if available
    this._pollGamepad();
  }

  _pollGamepad() {
    if (navigator.getGamepads) {
      const gamepads = navigator.getGamepads();
      const gp = this.gamepadIndex !== null ? gamepads[this.gamepadIndex] : gamepads[0];
      if (gp && gp.connected) {
        // Left Stick
        const stickX = gp.axes[0] || 0;
        const stickY = gp.axes[1] || 0;
        const deadzone = this.gamepadDeadzone;

        if (Math.abs(stickX) > deadzone || Math.abs(stickY) > deadzone) {
          this.setVirtualJoystick(stickX, stickY);
        }

        // D-Pad buttons
        if (gp.buttons[12]?.pressed) this.keys.set('ArrowUp', true);
        if (gp.buttons[13]?.pressed) this.keys.set('ArrowDown', true);
        if (gp.buttons[14]?.pressed) this.keys.set('ArrowLeft', true);
        if (gp.buttons[15]?.pressed) this.keys.set('ArrowRight', true);

        // Action Buttons (A/B/X/Y)
        this.setVirtualButton('btnA', gp.buttons[0]?.pressed || false); // Cross/A
        this.setVirtualButton('btnB', gp.buttons[1]?.pressed || false); // Circle/B
        this.setVirtualButton('btnX', gp.buttons[2]?.pressed || false); // Square/X
        this.setVirtualButton('btnY', gp.buttons[3]?.pressed || false); // Triangle/Y
        this.setVirtualButton('btnPause', gp.buttons[9]?.pressed || false); // Start/Options
      }
    }
  }

  // --- High Level Action Checks ---

  isActionDown(actionName) {
    const codes = this.bindings[actionName] || [];
    for (const code of codes) {
      if (this.keys.get(code)) return true;
    }

    // Check Virtual Controls
    if (actionName === 'up' && (this.virtualJoystick.dy < -0.4 || this.virtualButtons.get('up'))) return true;
    if (actionName === 'down' && (this.virtualJoystick.dy > 0.4 || this.virtualButtons.get('down'))) return true;
    if (actionName === 'left' && (this.virtualJoystick.dx < -0.4 || this.virtualButtons.get('left'))) return true;
    if (actionName === 'right' && (this.virtualJoystick.dx > 0.4 || this.virtualButtons.get('right'))) return true;
    if (actionName === 'action1' && (this.virtualButtons.get('btnA') || this.mouse.down)) return true;
    if (actionName === 'action2' && (this.virtualButtons.get('btnB') || this.mouse.rightDown)) return true;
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
    if (actionName === 'action1' && this.mouse.justPressed) return true;
    return false;
  }

  getAxisVector() {
    let x = 0;
    let y = 0;

    if (this.isActionDown('left')) x -= 1;
    if (this.isActionDown('right')) x += 1;
    if (this.isActionDown('up')) y -= 1;
    if (this.isActionDown('down')) y += 1;

    // Add analog joystick input if active
    if (this.virtualJoystick.active) {
      x = Math.max(-1, Math.min(1, x + this.virtualJoystick.dx));
      y = Math.max(-1, Math.min(1, y + this.virtualJoystick.dy));
    }

    // Normalize diagonal movement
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
}

export const input = new InputManager();
