/**
 * Nexus Arcade - Application Entry Point & Platform Lifecycle
 */

import { storage } from './engine/storage.js';
import { sound } from './engine/audio.js';
import { input } from './engine/input.js';
import { progression } from './engine/progression.js';
import { notifications } from './ui/notification.js';
import { AppRouter } from './ui/router.js';

class NexusArcadeApp {
  constructor() {
    this.router = null;
    this.visualizerCanvas = null;
    this.visualizerCtx = null;
  }

  init() {
    // 1. Initialize Storage & Audio
    storage.init();
    sound.init();
    notifications.init();

    // 2. Setup Theme from Profile
    this.setTheme(storage.profile.theme || 'cyberpunk');

    // 3. Initialize Router
    this.router = new AppRouter();
    this.router.init();

    // 4. Setup Mobile Virtual Touch Gamepad
    this._setupVirtualGamepad();

    // 5. Setup Live Audio Spectrum Visualizer
    this._initVisualizer();

    // 6. Setup Settings Listeners
    this._initSettings();

    // Global Key Listener for First User Gesture to Unlock WebAudio
    const unlockAudio = () => {
      sound.ensureContext();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('click', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // Playtime tracker interval
    setInterval(() => {
      storage.incrementStat('totalPlaytimeSec', 5);
    }, 5000);

    console.log('✨ Nexus Arcade Gaming Platform v1.0 Initialized successfully!');
  }

  setTheme(themeName) {
    document.body.setAttribute('data-theme', themeName);
    storage.profile.theme = themeName;
    storage.save();
  }

  _setupVirtualGamepad() {
    const bindTouchBtn = (elemId, keyOrBtnName, isAction = true) => {
      const el = document.getElementById(elemId);
      if (!el) return;

      const press = e => {
        e.preventDefault();
        sound.ensureContext();
        if (isAction) input.setVirtualButton(keyOrBtnName, true);
        else input.keys.set(keyOrBtnName, true);
      };

      const release = e => {
        e.preventDefault();
        if (isAction) input.setVirtualButton(keyOrBtnName, false);
        else input.keys.set(keyOrBtnName, false);
      };

      el.addEventListener('touchstart', press, { passive: false });
      el.addEventListener('touchend', release, { passive: false });
      el.addEventListener('mousedown', press);
      el.addEventListener('mouseup', release);
    };

    bindTouchBtn('vbtn-up', 'ArrowUp', false);
    bindTouchBtn('vbtn-down', 'ArrowDown', false);
    bindTouchBtn('vbtn-left', 'ArrowLeft', false);
    bindTouchBtn('vbtn-right', 'ArrowRight', false);
    bindTouchBtn('vbtn-a', 'btnA', true);
    bindTouchBtn('vbtn-b', 'btnB', true);
    bindTouchBtn('vbtn-x', 'btnX', true);
    bindTouchBtn('vbtn-pause', 'btnPause', true);
  }

  _initVisualizer() {
    this.visualizerCanvas = document.getElementById('audio-visualizer-canvas');
    if (!this.visualizerCanvas) return;
    this.visualizerCtx = this.visualizerCanvas.getContext('2d');

    const renderSpectrum = () => {
      const freq = sound.getFrequencyData();
      const ctx = this.visualizerCtx;
      const w = this.visualizerCanvas.width;
      const h = this.visualizerCanvas.height;

      ctx.clearRect(0, 0, w, h);
      const barWidth = 4;
      const gap = 2;
      const numBars = Math.floor(w / (barWidth + gap));

      for (let i = 0; i < numBars; i++) {
        const val = freq[i] || 0;
        const barHeight = (val / 255) * h;
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(i * (barWidth + gap), h - barHeight, barWidth, barHeight);
      }

      requestAnimationFrame(renderSpectrum);
    };

    renderSpectrum();
  }

  _initSettings() {
    const themeSelect = document.getElementById('setting-theme-select');
    if (themeSelect) {
      themeSelect.value = storage.profile.theme || 'cyberpunk';
      themeSelect.addEventListener('change', e => {
        this.setTheme(e.target.value);
        notifications.showToast('THEME APPLIED', `Switched to ${e.target.value.toUpperCase()}`, '🎨');
      });
    }

    const exportBtn = document.getElementById('btn-export-save');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        storage.exportProfileJSON();
        notifications.showToast('BACKUP CREATED', 'Save profile downloaded', '💾');
      });
    }

    const resetBtn = document.getElementById('btn-reset-data');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to reset all game data and high scores?')) {
          storage.resetAllData();
          location.reload();
        }
      });
    }
  }

  buyOrEquip(itemId) {
    const isOwned = storage.profile.inventory.includes(itemId);
    if (isOwned) {
      if (itemId.startsWith('theme_')) {
        const themeKey = itemId.replace('theme_', '');
        this.setTheme(themeKey);
        notifications.showToast('THEME EQUIPPED', themeKey.toUpperCase(), '✨');
      } else {
        notifications.showToast('COSMETIC EQUIPPED', itemId, '✨');
      }
    } else {
      const res = progression.buyShopItem(itemId);
      if (res.success) {
        notifications.showToast('ITEM PURCHASED!', res.item.name, '🛍️');
        this.router._renderShop();
        this.router._renderUserStats();
      } else {
        notifications.showToast('PURCHASE FAILED', res.reason, '❌');
      }
    }
  }
}

window.arcadeApp = new NexusArcadeApp();
document.addEventListener('DOMContentLoaded', () => {
  window.arcadeApp.init();
});
