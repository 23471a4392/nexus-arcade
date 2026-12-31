/**
 * Hardware gamepad profile matching, deadzone response curves,
 * and safe dual-motor haptic rumble helpers.
 */

export const GAMEPAD_PROFILES = {
  xbox: {
    id: 'xbox',
    label: 'Xbox Controller',
    match: /xbox|xinput|microsoft/i,
    buttons: { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 },
    labels: { action1: 'A', action2: 'B', action3: 'X', action4: 'Y', pause: 'MENU' }
  },
  playstation: {
    id: 'playstation',
    label: 'DualSense / DualShock',
    match: /dualshock|dualsense|sony|playstation|054c/i,
    buttons: { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 },
    labels: { action1: 'CROSS', action2: 'CIRCLE', action3: 'SQUARE', action4: 'TRIANGLE', pause: 'OPTIONS' }
  },
  nintendo: {
    id: 'nintendo',
    label: 'Switch Pro Controller',
    match: /nintendo|switch|pro controller|057e/i,
    buttons: { a: 1, b: 0, x: 3, y: 2, lb: 4, rb: 5, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 },
    labels: { action1: 'B', action2: 'A', action3: 'Y', action4: 'X', pause: '+' }
  },
  generic: {
    id: 'generic',
    label: 'Standard Gamepad',
    match: /.*/,
    buttons: { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 },
    labels: { action1: 'BTN 1', action2: 'BTN 2', action3: 'BTN 3', action4: 'BTN 4', pause: 'START' }
  }
};

export function detectGamepadProfile(gamepadId = '') {
  const id = String(gamepadId || '');
  if (GAMEPAD_PROFILES.xbox.match.test(id)) return GAMEPAD_PROFILES.xbox;
  if (GAMEPAD_PROFILES.playstation.match.test(id)) return GAMEPAD_PROFILES.playstation;
  if (GAMEPAD_PROFILES.nintendo.match.test(id)) return GAMEPAD_PROFILES.nintendo;
  return GAMEPAD_PROFILES.generic;
}

export function applyDeadzoneCurve(rawX, rawY, deadzone = 0.2, exponent = 1.4) {
  const mag = Math.hypot(rawX, rawY);
  if (mag <= deadzone) return { x: 0, y: 0, magnitude: 0 };
  const clampedMag = Math.min(1, mag);
  const scaled = (clampedMag - deadzone) / Math.max(0.001, 1 - deadzone);
  const curved = Math.pow(scaled, exponent);
  return {
    x: (rawX / mag) * curved,
    y: (rawY / mag) * curved,
    magnitude: curved
  };
}

export function quantizeStickToDirection(x, y, threshold = 0.45) {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax < threshold && ay < threshold) return null;
  if (ax >= ay) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

export function triggerGamepadRumble(gamepad, options = {}) {
  const actuator = gamepad?.vibrationActuator;
  if (!actuator || typeof actuator.playEffect !== 'function') return false;
  try {
    actuator.playEffect('dual-rumble', {
      duration: Math.max(20, Math.min(1200, options.durationMs ?? 120)),
      startDelay: 0,
      weakMagnitude: Math.max(0, Math.min(1, options.weak ?? 0.35)),
      strongMagnitude: Math.max(0, Math.min(1, options.strong ?? 0.55))
    });
    return true;
  } catch {
    return false;
  }
}

export function readGamepadSnapshot(gamepad, deadzone = 0.2) {
  if (!gamepad || !gamepad.connected) return null;
  const profile = detectGamepadProfile(gamepad.id);
  const stick = applyDeadzoneCurve(gamepad.axes?.[0] || 0, gamepad.axes?.[1] || 0, deadzone);
  const b = profile.buttons;
  return {
    profile: profile.id,
    label: profile.label,
    stick,
    direction: quantizeStickToDirection(stick.x, stick.y),
    action1: Boolean(gamepad.buttons?.[b.a]?.pressed),
    action2: Boolean(gamepad.buttons?.[b.b]?.pressed),
    action3: Boolean(gamepad.buttons?.[b.x]?.pressed),
    action4: Boolean(gamepad.buttons?.[b.y]?.pressed),
    pause: Boolean(gamepad.buttons?.[b.menu]?.pressed),
    dpadUp: Boolean(gamepad.buttons?.[b.up]?.pressed),
    dpadDown: Boolean(gamepad.buttons?.[b.down]?.pressed),
    dpadLeft: Boolean(gamepad.buttons?.[b.left]?.pressed),
    dpadRight: Boolean(gamepad.buttons?.[b.right]?.pressed)
  };
}
