/**
 * Theme catalog supplying CSS custom properties and Canvas2D color palettes
 * across all 6 Nexus Arcade interface themes.
 */

export const THEME_CATALOG = {
  cyberpunk: {
    id: 'cyberpunk',
    label: 'Cyberpunk Neon',
    description: 'Deep slate backdrop with crisp cyan and magenta highlights.',
    css: {
      '--bg-primary': '#080a14',
      '--bg-secondary': '#0f1426',
      '--accent-cyan': '#00ffff',
      '--accent-magenta': '#ff007f',
      '--text-main': '#e2e8f0'
    },
    canvas: {
      background: '#060913',
      grid: 'rgba(0, 255, 255, 0.055)',
      primary: '#00ffff',
      secondary: '#ff007f',
      highlight: '#39ff14'
    }
  },
  synthwave: {
    id: 'synthwave',
    label: 'Synthwave Sunset',
    description: 'Violet dusk tones with hot pink and golden amber accents.',
    css: {
      '--bg-primary': '#120726',
      '--bg-secondary': '#220e45',
      '--accent-cyan': '#ff00aa',
      '--accent-magenta': '#ffaa00',
      '--text-main': '#f8e7ff'
    },
    canvas: {
      background: '#100621',
      grid: 'rgba(255, 0, 170, 0.065)',
      primary: '#ff00aa',
      secondary: '#ffaa00',
      highlight: '#00ffcc'
    }
  },
  matrix: {
    id: 'matrix',
    label: 'Matrix Phosphor',
    description: 'High-contrast monochrome green CRT terminal surfaces.',
    css: {
      '--bg-primary': '#020b04',
      '--bg-secondary': '#041a0a',
      '--accent-cyan': '#00ff41',
      '--accent-magenta': '#00b32c',
      '--text-main': '#b8fbc8'
    },
    canvas: {
      background: '#020904',
      grid: 'rgba(0, 255, 65, 0.065)',
      primary: '#00ff41',
      secondary: '#39ff14',
      highlight: '#d9ffe2'
    }
  },
  retro_crt: {
    id: 'retro_crt',
    label: '80s Amber CRT',
    description: 'Warm monochrome amber cabinet glow inspired by vintage monitors.',
    css: {
      '--bg-primary': '#120d04',
      '--bg-secondary': '#261b07',
      '--accent-cyan': '#ffb000',
      '--accent-magenta': '#ff6600',
      '--text-main': '#ffd98c'
    },
    canvas: {
      background: '#0f0a03',
      grid: 'rgba(255, 176, 0, 0.06)',
      primary: '#ffb000',
      secondary: '#ff6600',
      highlight: '#fff2cc'
    }
  },
  emerald_circuit: {
    id: 'emerald_circuit',
    label: 'Emerald Circuit',
    description: 'Cool dark jade panels with crisp lime and solar gold readouts.',
    css: {
      '--bg-primary': '#06110e',
      '--bg-secondary': '#0c211b',
      '--accent-cyan': '#34d399',
      '--accent-magenta': '#facc15',
      '--text-main': '#ecfdf5'
    },
    canvas: {
      background: '#050f0c',
      grid: 'rgba(52, 211, 153, 0.06)',
      primary: '#34d399',
      secondary: '#facc15',
      highlight: '#a3e635'
    }
  },
  high_contrast: {
    id: 'high_contrast',
    label: 'High Contrast',
    description: 'Maximum foreground/background legibility for bright environments.',
    css: {
      '--bg-primary': '#000000',
      '--bg-secondary': '#111111',
      '--accent-cyan': '#ffffff',
      '--accent-magenta': '#facc15',
      '--text-main': '#ffffff'
    },
    canvas: {
      background: '#000000',
      grid: 'rgba(255, 255, 255, 0.1)',
      primary: '#ffffff',
      secondary: '#facc15',
      highlight: '#4ade80'
    }
  }
};

export function getTheme(themeId) {
  return THEME_CATALOG[themeId] || THEME_CATALOG.cyberpunk;
}

export function listThemes() {
  return Object.values(THEME_CATALOG);
}

export function applyThemeToDocument(themeId, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !doc.body) return false;
  const theme = getTheme(themeId);
  doc.body.setAttribute('data-theme', theme.id);
  for (const [prop, val] of Object.entries(theme.css)) {
    doc.documentElement.style.setProperty(prop, val);
  }
  return true;
}
