/**
 * Accessibility toolkit: WCAG contrast checking, colorblind palettes for
 * all 3 arcade games, screen-reader live region announcer, and modal focus trap.
 */

export const COLORBLIND_PALETTES = {
  none: {
    id: 'none',
    label: 'Standard Neon',
    primary: '#00ffff',
    secondary: '#ff007f',
    success: '#39ff14',
    warning: '#facc15',
    danger: '#ff3b30',
    info: '#38bdf8',
    snakeHead: '#39ff14',
    snakeBody: '#00ffaa',
    food: '#00ffff',
    goldenFood: '#facc15',
    bricks: ['#ff0055', '#ff8800', '#ffff00', '#39ff14', '#00ffcc', '#00ffff']
  },
  deuteranopia: {
    id: 'deuteranopia',
    label: 'Deuteranopia Friendly',
    primary: '#56b4e9',
    secondary: '#e69f00',
    success: '#009e73',
    warning: '#f0e442',
    danger: '#d55e00',
    info: '#0072b2',
    snakeHead: '#f0e442',
    snakeBody: '#56b4e9',
    food: '#ffffff',
    goldenFood: '#e69f00',
    bricks: ['#d55e00', '#e69f00', '#f0e442', '#56b4e9', '#0072b2', '#cc79a7']
  },
  protanopia: {
    id: 'protanopia',
    label: 'Protanopia Friendly',
    primary: '#56b4e9',
    secondary: '#f0e442',
    success: '#0072b2',
    warning: '#e69f00',
    danger: '#cc79a7',
    info: '#99d5ff',
    snakeHead: '#f0e442',
    snakeBody: '#56b4e9',
    food: '#ffffff',
    goldenFood: '#e69f00',
    bricks: ['#cc79a7', '#e69f00', '#f0e442', '#56b4e9', '#0072b2', '#ffffff']
  },
  tritanopia: {
    id: 'tritanopia',
    label: 'Tritanopia Friendly',
    primary: '#ff6b6b',
    secondary: '#4ecdc4',
    success: '#ffe66d',
    warning: '#ff9f1c',
    danger: '#e71d36',
    info: '#9bf6ff',
    snakeHead: '#ffe66d',
    snakeBody: '#4ecdc4',
    food: '#ff6b6b',
    goldenFood: '#ffffff',
    bricks: ['#e71d36', '#ff6b6b', '#ff9f1c', '#ffe66d', '#4ecdc4', '#ffffff']
  }
};

export function getAccessiblePalette(mode = 'none') {
  return COLORBLIND_PALETTES[mode] || COLORBLIND_PALETTES.none;
}

export function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16)
    };
  }
  if (clean.length !== 6) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function evaluateWCAG(fgHex, bgHex) {
  const ratio = contrastRatio(fgHex, bgHex);
  return {
    ratio,
    passesAANormal: ratio >= 4.5,
    passesAALarge: ratio >= 3.0,
    passesAAANormal: ratio >= 7.0,
    grade: ratio >= 7.0 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3.0 ? 'AA-Large' : 'Fail'
  };
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class LiveAnnouncer {
  constructor(id = 'nexus-sr-announcer') {
    this.id = id;
    this.node = null;
    this.lastMessage = '';
  }

  ensureNode() {
    if (typeof document === 'undefined') return null;
    if (this.node) return this.node;
    let existing = document.getElementById(this.id);
    if (!existing) {
      existing = document.createElement('div');
      existing.id = this.id;
      existing.setAttribute('aria-live', 'polite');
      existing.setAttribute('aria-atomic', 'true');
      existing.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;';
      document.body.appendChild(existing);
    }
    this.node = existing;
    return existing;
  }

  announce(message, priority = 'polite') {
    const text = String(message || '').trim();
    if (!text) return false;
    this.lastMessage = text;
    const node = this.ensureNode();
    if (!node) return true;
    node.setAttribute('aria-live', priority === 'assertive' ? 'assertive' : 'polite');
    node.textContent = '';
    setTimeout(() => {
      if (node) node.textContent = text;
    }, 10);
    return true;
  }
}

export function createFocusTrap(container) {
  if (!container || typeof container.querySelectorAll !== 'function') {
    return { activate() {}, deactivate() {} };
  }
  let previousFocus = null;

  const getFocusable = () =>
    [...container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => !el.disabled && el.offsetParent !== null);

  const onKeyDown = e => {
    if (e.key !== 'Tab') return;
    const items = getFocusable();
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return {
    activate() {
      previousFocus = document.activeElement;
      container.addEventListener('keydown', onKeyDown);
      const first = getFocusable()[0];
      first?.focus();
    },
    deactivate() {
      container.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    }
  };
}

export const announcer = new LiveAnnouncer();
