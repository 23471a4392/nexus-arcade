/**
 * Nexus Arcade entry point and platform lifecycle wiring.
 */

import { storage } from './engine/storage.js';
import { sound } from './engine/audio.js';
import { input } from './engine/input.js';
import { crt } from './engine/crt-renderer.js';
import { progression } from './engine/progression.js';
import { notifications } from './ui/notification.js';
import { AppRouter } from './ui/router.js';

class NexusArcadeApp {
  constructor() {
    this.router = null;
    this.visualizerCanvas = null;
    this.visualizerCtx = null;
    this.visualizerRafId = null;
    this.playtimeTimer = null;
  }

  init() {
    storage.init();
    sound.init();
    sound.setMasterVolume(storage.profile.audioSettings.masterVolume);
    sound.setSfxVolume(storage.profile.audioSettings.sfxVolume);
    sound.setMusicVolume(storage.profile.audioSettings.musicVolume);
    if (storage.profile.audioSettings.muted) {
      sound.muted = true;
      const muteBtn = document.getElementById('btn-toggle-audio');
      if (muteBtn) muteBtn.textContent = '🔇 MUTED';
    }

    crt.setMode(storage.profile.crtFilter || 'scanlines');
    notifications.init();
    this.setTheme(storage.profile.theme || 'cyberpunk');

    this.router = new AppRouter();
    this.router.init();

    this._setupVirtualGamepad();
    this._initVisualizer();
    this._initSettings();

    const unlockAudio = () => {
      sound.ensureContext();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('click', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // Only accrue playtime while tab is visible to avoid idle localStorage write spam.
    this.playtimeTimer = setInterval(() => {
      if (!document.hidden && this.router?.activeGameInstance?.state === 'PLAYING') {
        storage.incrementStat('totalPlaytimeSec', 5);
      }
    }, 5000);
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
        else {
          input.keys.set(keyOrBtnName, true);
          input.justPressedKeys.add(keyOrBtnName);
        }
      };

      const release = e => {
        e.preventDefault();
        if (isAction) input.setVirtualButton(keyOrBtnName, false);
        else {
          input.keys.set(keyOrBtnName, false);
          input.justReleasedKeys.add(keyOrBtnName);
        }
      };

      el.addEventListener('touchstart', press, { passive: false });
      el.addEventListener('touchend', release, { passive: false });
      el.addEventListener('touchcancel', release, { passive: false });
      el.addEventListener('mousedown', press);
      el.addEventListener('mouseup', release);
      el.addEventListener('mouseleave', release);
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
      if (!document.hidden && !sound.muted && this.visualizerCtx) {
        const freq = sound.getFrequencyData();
        const w = this.visualizerCanvas.width;
        const h = this.visualizerCanvas.height;
        this.visualizerCtx.clearRect(0, 0, w, h);
        const barWidth = 4;
        const gap = 2;
        const numBars = Math.floor(w / (barWidth + gap));
        for (let i = 0; i < numBars; i++) {
          const val = freq[i] || 0;
          const barHeight = (val / 255) * h;
          this.visualizerCtx.fillStyle = '#00ffff';
          this.visualizerCtx.fillRect(i * (barWidth + gap), h - barHeight, barWidth, barHeight);
        }
      }
      this.visualizerRafId = requestAnimationFrame(renderSpectrum);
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

    const crtSelect = document.getElementById('setting-crt-select');
    if (crtSelect) {
      crtSelect.value = storage.profile.crtFilter || 'scanlines';
      crtSelect.addEventListener('change', e => {
        crt.setMode(e.target.value);
        storage.profile.crtFilter = e.target.value;
        storage.save();
        notifications.showToast('DISPLAY UPDATED', `CRT mode: ${e.target.value}`, '📺');
      });
    }

    const motionCheck = document.getElementById('setting-reduced-motion');
    if (motionCheck) {
      motionCheck.checked = Boolean(storage.profile.reducedMotion);
      motionCheck.addEventListener('change', e => {
        storage.profile.reducedMotion = Boolean(e.target.checked);
        storage.save();
      });
    }

    document.getElementById('btn-export-save')?.addEventListener('click', () => {
      storage.exportProfileJSON();
      notifications.showToast('BACKUP CREATED', 'Save profile downloaded', '💾');
    });

    document.getElementById('btn-reset-data')?.addEventListener('click', () => {
      if (confirm('Reset all local Nexus Arcade progress and high scores?')) {
        storage.resetAllData();
        location.reload();
      }
    });
  }

  buyOrEquip(itemId) {
    const isOwned = storage.profile.inventory.includes(itemId);
    if (isOwned) {
      if (itemId.startsWith('theme_')) {
        const themeKey = itemId.replace('theme_', '');
        this.setTheme(themeKey);
        progression.equipCosmetic('theme', itemId);
        notifications.showToast('THEME EQUIPPED', themeKey.toUpperCase(), '✨');
      } else {
        const prefix = itemId.split('_')[0];
        const slotMap = { paddle: 'paddleSkin', ship: 'shipSkin', snake: 'snakeSkin', trail: 'ballTrail' };
        const slot = slotMap[prefix];
        if (slot) progression.equipCosmetic(slot, itemId);
        notifications.showToast('COSMETIC EQUIPPED', itemId, '✨');
      }
      this.router?._renderShop();
    } else {
      const res = progression.buyShopItem(itemId);
      if (res.success) {
        notifications.showToast('ITEM PURCHASED', res.item.name, '🛍️');
        this.router?._renderShop();
        this.router?._renderUserStats();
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
