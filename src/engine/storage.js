/**
 * Nexus Arcade - Storage & Save Management System
 * Dual Layer Persistence (LocalStorage + IndexedDB), Multi-slot Saves, Import/Export
 */

const STORAGE_KEY = 'NEXUS_ARCADE_SAVE_V1';

const DEFAULT_PROFILE = {
  version: 1,
  username: 'CyberPilot_01',
  title: 'Novice Netrunner',
  avatarId: 'avatar_neon_visor',
  level: 1,
  xp: 0,
  coins: 500,
  gems: 25,
  theme: 'cyberpunk',
  crtFilter: 'scanlines',
  stats: {
    totalPlaytimeSec: 0,
    gamesPlayed: 0,
    totalWins: 0,
    totalDeaths: 0,
    bossesDefeated: 0,
    linesCleared: 0,
    highestDriftScore: 0,
    cardsPlayed: 0,
    towersBuilt: 0
  },
  highScores: {
    'vortex-odyssey': 0,
    'shadow-runner': 0,
    'dungeon-ciphers': 0,
    'quantum-block': 0,
    'neon-racer': 0,
    'nexus-protocol': 0
  },
  unlockedAchievements: [],
  activeQuests: [],
  inventory: ['avatar_neon_visor', 'theme_cyberpunk', 'ship_default', 'ninja_classic'],
  equippedCosmetics: {
    shipSkin: 'ship_default',
    ninjaSkin: 'ninja_classic',
    racerSkin: 'racer_cyber_red',
    boardTheme: 'matrix_green'
  },
  customLevels: [],
  audioSettings: {
    masterVolume: 0.8,
    sfxVolume: 0.7,
    musicVolume: 0.5,
    muted: false
  },
  createdAt: new Date().toISOString(),
  lastSavedAt: new Date().toISOString()
};

export class StorageManager {
  constructor() {
    this.profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
    this.saveSlots = {
      slot1: null,
      slot2: null,
      slot3: null,
      auto: null
    };
    this.currentSlot = 'auto';
    this.autoSaveDebounceTimer = null;
  }

  init() {
    this.loadFromStorage();
  }

  loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.profile = this._migrateSchema({ ...DEFAULT_PROFILE, ...parsed });
      } else {
        this.profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
        this.save();
      }
    } catch (e) {
      console.warn('LocalStorage read error, using default profile:', e);
      this.profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
    }
  }

  _migrateSchema(data) {
    if (!data.version || data.version < 1) {
      data.version = 1;
      data.inventory = data.inventory || ['avatar_neon_visor', 'theme_cyberpunk'];
    }
    return data;
  }

  save() {
    try {
      this.profile.lastSavedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch (e) {
      console.error('Failed to save profile to localStorage:', e);
    }
  }

  triggerAutoSave() {
    if (this.autoSaveDebounceTimer) {
      clearTimeout(this.autoSaveDebounceTimer);
    }
    this.autoSaveDebounceTimer = setTimeout(() => {
      this.save();
    }, 1000);
  }

  // --- High Score & Stats Updaters ---

  recordHighScore(gameId, score) {
    if (!this.profile.highScores[gameId] || score > this.profile.highScores[gameId]) {
      this.profile.highScores[gameId] = Math.round(score);
      this.save();
      return true; // New personal best!
    }
    return false;
  }

  getHighScore(gameId) {
    return this.profile.highScores[gameId] || 0;
  }

  incrementStat(statKey, amount = 1) {
    if (this.profile.stats[statKey] !== undefined) {
      this.profile.stats[statKey] += amount;
      this.triggerAutoSave();
    }
  }

  addCurrency(coins = 0, gems = 0) {
    this.profile.coins = Math.max(0, this.profile.coins + coins);
    this.profile.gems = Math.max(0, this.profile.gems + gems);
    this.save();
  }

  // --- Profile Export / Import ---

  exportProfileJSON() {
    const jsonStr = JSON.stringify(this.profile, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus_arcade_save_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async importProfileJSON(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const parsed = JSON.parse(e.target.result);
          if (parsed && typeof parsed === 'object') {
            this.profile = this._migrateSchema({ ...DEFAULT_PROFILE, ...parsed });
            this.save();
            resolve(this.profile);
          } else {
            reject(new Error('Invalid save file format'));
          }
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Error reading file'));
      reader.readAsText(file);
    });
  }

  resetAllData() {
    this.profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
    localStorage.removeItem(STORAGE_KEY);
    this.save();
  }
}

export const storage = new StorageManager();
