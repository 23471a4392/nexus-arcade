/**
 * Persistent player profile storage with schema validation, migration,
 * integrity checks, multi-slot snapshots, and safe JSON import/export.
 */

const STORAGE_KEY = 'NEXUS_ARCADE_SAVE_V2';
const LEGACY_STORAGE_KEY = 'NEXUS_ARCADE_SAVE_V1';
const SLOTS_STORAGE_KEY = 'NEXUS_ARCADE_SLOTS_V2';
export const ACTIVE_GAMES = ['brick-breaker', 'galaxy-defender', 'cyber-snake'];

export const VALID_THEMES = ['cyberpunk', 'synthwave', 'matrix', 'retro_crt', 'amber_arcade', 'high_contrast'];
export const VALID_CRT_MODES = ['off', 'scanlines', 'arcade_curved', 'matrix_phosphor', 'amber_glitch'];

export function createDefaultProfile() {
  const now = new Date().toISOString();
  return {
    version: 2,
    username: 'CyberPilot_01',
    title: 'Rookie Cadet',
    avatarId: 'avatar_neon_visor',
    level: 1,
    xp: 0,
    coins: 500,
    gems: 25,
    theme: 'cyberpunk',
    crtFilter: 'scanlines',
    language: 'en',
    reducedMotion: false,
    colorblindMode: 'none',
    stats: {
      totalPlaytimeSec: 0,
      gamesPlayed: 0,
      gamesPlayedById: {
        'brick-breaker': 0,
        'galaxy-defender': 0,
        'cyber-snake': 0
      },
      totalWins: 0,
      totalDeaths: 0,
      bricksDestroyed: 0,
      aliensDestroyed: 0,
      foodsEaten: 0,
      powerupsCollected: 0,
      rewindsUsed: 0,
      highestCombo: 0,
      bossesDefeated: 0,
      totalScoreEarned: 0
    },
    highScores: {
      'brick-breaker': 0,
      'galaxy-defender': 0,
      'cyber-snake': 0
    },
    unlockedAchievements: [],
    activeQuests: [],
    questHistory: [],
    inventory: [
      'avatar_neon_visor',
      'theme_cyberpunk',
      'paddle_cyan',
      'ship_viper',
      'snake_emerald'
    ],
    equippedCosmetics: {
      paddleSkin: 'paddle_cyan',
      shipSkin: 'ship_viper',
      snakeSkin: 'snake_emerald',
      ballTrail: 'trail_spark'
    },
    customLevels: [],
    recentRuns: [],
    keyBindings: null,
    audioSettings: {
      masterVolume: 0.8,
      sfxVolume: 0.7,
      musicVolume: 0.5,
      muted: false
    },
    checksum: '',
    createdAt: now,
    lastSavedAt: now
  };
}

function clampNumber(val, fallback, min = 0, max = 1e9) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeString(val, fallback, maxLen = 40) {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[<>]/g, '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

function stripUnsafeKeys(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = v;
  }
  return clean;
}

/** Deterministic FNV-1a checksum used to detect accidental profile tampering or corruption. */
export function computeProfileChecksum(profile) {
  const payload = JSON.stringify({
    v: profile.version,
    u: profile.username,
    l: profile.level,
    xp: profile.xp,
    c: profile.coins,
    g: profile.gems,
    hs: profile.highScores,
    ach: profile.unlockedAchievements
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function validateAndMigrateProfile(rawInput) {
  const base = createDefaultProfile();
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return base;
  }

  const raw = stripUnsafeKeys(rawInput);
  base.username = sanitizeString(raw.username, base.username, 24);
  base.title = sanitizeString(raw.title, base.title, 32);
  base.avatarId = sanitizeString(raw.avatarId, base.avatarId, 40);
  base.level = Math.round(clampNumber(raw.level, 1, 1, 999));
  base.xp = Math.round(clampNumber(raw.xp, 0, 0, 1e8));
  base.coins = Math.round(clampNumber(raw.coins, base.coins, 0, 1e8));
  base.gems = Math.round(clampNumber(raw.gems, base.gems, 0, 1e6));
  base.theme = VALID_THEMES.includes(raw.theme) ? raw.theme : base.theme;
  base.crtFilter = VALID_CRT_MODES.includes(raw.crtFilter) ? raw.crtFilter : base.crtFilter;
  base.language = ['en', 'te', 'hi', 'es'].includes(raw.language) ? raw.language : 'en';
  base.reducedMotion = Boolean(raw.reducedMotion);
  base.colorblindMode = ['none', 'deuteranopia', 'protanopia', 'tritanopia'].includes(raw.colorblindMode)
    ? raw.colorblindMode
    : 'none';

  // High scores are strictly scoped to the 3 active games.
  if (raw.highScores && typeof raw.highScores === 'object') {
    for (const gameId of ACTIVE_GAMES) {
      base.highScores[gameId] = Math.round(clampNumber(raw.highScores[gameId], 0, 0, 1e8));
    }
  }

  if (raw.stats && typeof raw.stats === 'object') {
    const s = stripUnsafeKeys(raw.stats);
    base.stats.totalPlaytimeSec = Math.round(clampNumber(s.totalPlaytimeSec, 0, 0, 1e9));
    base.stats.gamesPlayed = Math.round(clampNumber(s.gamesPlayed, 0, 0, 1e7));
    base.stats.totalWins = Math.round(clampNumber(s.totalWins, 0, 0, 1e7));
    base.stats.totalDeaths = Math.round(clampNumber(s.totalDeaths, 0, 0, 1e7));
    base.stats.bricksDestroyed = Math.round(clampNumber(s.bricksDestroyed, 0, 0, 1e8));
    base.stats.aliensDestroyed = Math.round(clampNumber(s.aliensDestroyed, 0, 0, 1e8));
    base.stats.foodsEaten = Math.round(clampNumber(s.foodsEaten, 0, 0, 1e8));
    base.stats.powerupsCollected = Math.round(clampNumber(s.powerupsCollected, 0, 0, 1e8));
    base.stats.rewindsUsed = Math.round(clampNumber(s.rewindsUsed, 0, 0, 1e7));
    base.stats.highestCombo = Math.round(clampNumber(s.highestCombo, 0, 0, 1e5));
    base.stats.bossesDefeated = Math.round(clampNumber(s.bossesDefeated, 0, 0, 1e6));
    base.stats.totalScoreEarned = Math.round(clampNumber(s.totalScoreEarned, 0, 0, 1e10));
    if (s.gamesPlayedById && typeof s.gamesPlayedById === 'object') {
      for (const gameId of ACTIVE_GAMES) {
        base.stats.gamesPlayedById[gameId] = Math.round(clampNumber(s.gamesPlayedById[gameId], 0, 0, 1e7));
      }
    }
  }

  if (Array.isArray(raw.unlockedAchievements)) {
    base.unlockedAchievements = [...new Set(raw.unlockedAchievements.filter(id => typeof id === 'string').slice(0, 200))];
  }

  if (Array.isArray(raw.activeQuests)) {
    base.activeQuests = raw.activeQuests
      .filter(q => q && typeof q === 'object' && typeof q.id === 'string')
      .slice(0, 10)
      .map(q => ({
        id: sanitizeString(q.id, '', 48),
        name: sanitizeString(q.name, 'Quest', 48),
        desc: sanitizeString(q.desc, '', 140),
        gameId: ACTIVE_GAMES.includes(q.gameId) ? q.gameId : 'brick-breaker',
        target: Math.max(1, Math.round(clampNumber(q.target, 1, 1, 1e7))),
        current: Math.round(clampNumber(q.current, 0, 0, 1e7)),
        rewardCoins: Math.round(clampNumber(q.rewardCoins, 100, 0, 1e5)),
        rewardXp: Math.round(clampNumber(q.rewardXp, 50, 0, 1e5)),
        completed: Boolean(q.completed),
        date: typeof q.date === 'string' ? q.date.slice(0, 10) : new Date().toISOString().split('T')[0]
      }));
  }

  if (Array.isArray(raw.inventory)) {
    const cleaned = raw.inventory.filter(id => typeof id === 'string' && id.length <= 48);
    base.inventory = [...new Set([...base.inventory, ...cleaned])];
  }

  if (raw.equippedCosmetics && typeof raw.equippedCosmetics === 'object') {
    const eq = stripUnsafeKeys(raw.equippedCosmetics);
    for (const slot of Object.keys(base.equippedCosmetics)) {
      if (typeof eq[slot] === 'string' && eq[slot].length <= 48) {
        base.equippedCosmetics[slot] = eq[slot];
      }
    }
  }

  if (Array.isArray(raw.customLevels)) {
    base.customLevels = raw.customLevels
      .filter(lvl => lvl && typeof lvl === 'object' && ACTIVE_GAMES.includes(lvl.gameId))
      .slice(0, 50);
  }

  if (Array.isArray(raw.recentRuns)) {
    base.recentRuns = raw.recentRuns
      .filter(r => r && typeof r === 'object' && ACTIVE_GAMES.includes(r.gameId))
      .slice(0, 100)
      .map(r => ({
        gameId: r.gameId,
        score: Math.round(clampNumber(r.score, 0, 0, 1e8)),
        level: Math.round(clampNumber(r.level, 1, 1, 999)),
        maxCombo: Math.round(clampNumber(r.maxCombo, 0, 0, 1e5)),
        elapsedSec: Math.round(clampNumber(r.elapsedSec, 0, 0, 1e6) * 10) / 10,
        victory: Boolean(r.victory),
        playedAt: typeof r.playedAt === 'string' ? r.playedAt : new Date().toISOString()
      }));
  }

  if (raw.audioSettings && typeof raw.audioSettings === 'object') {
    const a = raw.audioSettings;
    base.audioSettings.masterVolume = clampNumber(a.masterVolume, 0.8, 0, 1);
    base.audioSettings.sfxVolume = clampNumber(a.sfxVolume, 0.7, 0, 1);
    base.audioSettings.musicVolume = clampNumber(a.musicVolume, 0.5, 0, 1);
    base.audioSettings.muted = Boolean(a.muted);
  }

  if (raw.keyBindings && typeof raw.keyBindings === 'object' && !Array.isArray(raw.keyBindings)) {
    base.keyBindings = stripUnsafeKeys(raw.keyBindings);
  }

  base.createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : base.createdAt;
  base.lastSavedAt = typeof raw.lastSavedAt === 'string' ? raw.lastSavedAt : base.lastSavedAt;
  base.checksum = computeProfileChecksum(base);
  return base;
}

export class StorageManager {
  constructor() {
    this.profile = createDefaultProfile();
    this.saveSlots = { slot1: null, slot2: null, slot3: null };
    this.currentSlot = 'auto';
    this.autoSaveDebounceTimer = null;
    this.lastIntegrityStatus = 'ok';
  }

  _hasLocalStorage() {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  }

  init() {
    this.loadFromStorage();
    this.loadSlots();
  }

  loadFromStorage() {
    if (!this._hasLocalStorage()) {
      this.profile = createDefaultProfile();
      return;
    }
    try {
      const rawV2 = localStorage.getItem(STORAGE_KEY);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        const expected = parsed && typeof parsed === 'object' ? parsed.checksum : null;
        this.profile = validateAndMigrateProfile(parsed);
        this.lastIntegrityStatus = expected && expected !== this.profile.checksum ? 'migrated' : 'ok';
        return;
      }

      const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (rawLegacy) {
        const parsedLegacy = JSON.parse(rawLegacy);
        this.profile = validateAndMigrateProfile(parsedLegacy);
        this.lastIntegrityStatus = 'migrated_v1';
        this.save();
        return;
      }

      this.profile = createDefaultProfile();
      this.save();
    } catch {
      this.lastIntegrityStatus = 'recovered_default';
      this.profile = createDefaultProfile();
      this.save();
    }
  }

  loadSlots() {
    if (!this._hasLocalStorage()) return;
    try {
      const raw = localStorage.getItem(SLOTS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const slot of ['slot1', 'slot2', 'slot3']) {
          this.saveSlots[slot] = parsed[slot] ? validateAndMigrateProfile(parsed[slot]) : null;
        }
      }
    } catch {
      this.saveSlots = { slot1: null, slot2: null, slot3: null };
    }
  }

  saveToSlot(slotName) {
    if (!['slot1', 'slot2', 'slot3'].includes(slotName)) return false;
    this.profile.lastSavedAt = new Date().toISOString();
    this.profile.checksum = computeProfileChecksum(this.profile);
    this.saveSlots[slotName] = JSON.parse(JSON.stringify(this.profile));
    if (this._hasLocalStorage()) {
      localStorage.setItem(SLOTS_STORAGE_KEY, JSON.stringify(this.saveSlots));
    }
    return true;
  }

  restoreFromSlot(slotName) {
    if (!['slot1', 'slot2', 'slot3'].includes(slotName)) return false;
    const snap = this.saveSlots[slotName];
    if (!snap) return false;
    this.profile = validateAndMigrateProfile(snap);
    this.currentSlot = slotName;
    this.save();
    return true;
  }

  save() {
    this.profile.lastSavedAt = new Date().toISOString();
    this.profile.checksum = computeProfileChecksum(this.profile);
    if (!this._hasLocalStorage()) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch (err) {
      console.error('Failed to persist profile:', err);
    }
  }

  triggerAutoSave() {
    if (this.autoSaveDebounceTimer) {
      clearTimeout(this.autoSaveDebounceTimer);
    }
    this.autoSaveDebounceTimer = setTimeout(() => {
      this.autoSaveDebounceTimer = null;
      this.save();
    }, 1000);
  }

  recordHighScore(gameId, score) {
    if (!ACTIVE_GAMES.includes(gameId) || !Number.isFinite(score) || score < 0) return false;
    const rounded = Math.round(score);
    const prev = this.profile.highScores[gameId] || 0;
    if (rounded > prev) {
      this.profile.highScores[gameId] = rounded;
      this.save();
      return true;
    }
    return false;
  }

  getHighScore(gameId) {
    return this.profile.highScores[gameId] || 0;
  }

  recordGamePlayed(gameId) {
    if (!ACTIVE_GAMES.includes(gameId)) return;
    if (!this.profile.stats.gamesPlayedById) {
      this.profile.stats.gamesPlayedById = { 'brick-breaker': 0, 'galaxy-defender': 0, 'cyber-snake': 0 };
    }
    this.profile.stats.gamesPlayedById[gameId] = (this.profile.stats.gamesPlayedById[gameId] || 0) + 1;
    this.triggerAutoSave();
  }

  recordRun(summary, victory = false) {
    if (!summary || !ACTIVE_GAMES.includes(summary.gameId)) return;
    this.profile.recentRuns.unshift({
      gameId: summary.gameId,
      score: Math.round(clampNumber(summary.score, 0, 0, 1e8)),
      level: Math.round(clampNumber(summary.level, 1, 1, 999)),
      maxCombo: Math.round(clampNumber(summary.maxCombo, 0, 0, 1e5)),
      elapsedSec: Math.round(clampNumber(summary.elapsedSec, 0, 0, 1e6) * 10) / 10,
      victory: Boolean(victory),
      playedAt: new Date().toISOString()
    });
    if (this.profile.recentRuns.length > 100) {
      this.profile.recentRuns.length = 100;
    }
    if (summary.maxCombo > this.profile.stats.highestCombo) {
      this.profile.stats.highestCombo = summary.maxCombo;
    }
    this.profile.stats.totalScoreEarned += Math.round(clampNumber(summary.score, 0, 0, 1e8));
    this.save();
  }

  incrementStat(statKey, amount = 1) {
    if (!Number.isFinite(amount)) return;
    if (typeof this.profile.stats[statKey] === 'number') {
      this.profile.stats[statKey] = Math.max(0, this.profile.stats[statKey] + amount);
      this.triggerAutoSave();
    }
  }

  addCurrency(coins = 0, gems = 0) {
    const safeCoins = Number.isFinite(coins) ? Math.round(coins) : 0;
    const safeGems = Number.isFinite(gems) ? Math.round(gems) : 0;
    this.profile.coins = Math.max(0, this.profile.coins + safeCoins);
    this.profile.gems = Math.max(0, this.profile.gems + safeGems);
    this.save();
  }

  saveCustomLevel(levelObj) {
    if (!levelObj || !ACTIVE_GAMES.includes(levelObj.gameId)) return false;
    const id = levelObj.id || `lvl_${Date.now()}`;
    const entry = {
      ...levelObj,
      id,
      name: sanitizeString(levelObj.name, 'Custom Arena', 36),
      updatedAt: new Date().toISOString()
    };
    const idx = this.profile.customLevels.findIndex(l => l.id === id);
    if (idx >= 0) this.profile.customLevels[idx] = entry;
    else this.profile.customLevels.unshift(entry);
    if (this.profile.customLevels.length > 50) this.profile.customLevels.length = 50;
    this.save();
    return entry;
  }

  deleteCustomLevel(id) {
    const before = this.profile.customLevels.length;
    this.profile.customLevels = this.profile.customLevels.filter(l => l.id !== id);
    if (this.profile.customLevels.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  serializeProfile() {
    this.profile.checksum = computeProfileChecksum(this.profile);
    return JSON.stringify(this.profile, null, 2);
  }

  importProfileText(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid save file format');
    }
    this.profile = validateAndMigrateProfile(parsed);
    this.save();
    return this.profile;
  }

  exportProfileJSON() {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') return this.serializeProfile();
    const blob = new Blob([this.serializeProfile()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus_arcade_save_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return url;
  }

  async importProfileJSON(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          resolve(this.importProfileText(String(e.target?.result || '')));
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Error reading file'));
      reader.readAsText(file);
    });
  }

  resetAllData() {
    if (this.autoSaveDebounceTimer) {
      clearTimeout(this.autoSaveDebounceTimer);
      this.autoSaveDebounceTimer = null;
    }
    this.profile = createDefaultProfile();
    this.saveSlots = { slot1: null, slot2: null, slot3: null };
    if (this._hasLocalStorage()) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(SLOTS_STORAGE_KEY);
    }
    this.save();
  }
}

export const storage = new StorageManager();
