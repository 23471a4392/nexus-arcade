/**
 * Nexus Arcade - Progression, Achievements, Daily Quests, Shop & Economy System
 */

import { storage } from './storage.js';
import { sound } from './audio.js';
import { particles } from './particles.js';

export const ACHIEVEMENTS_LIST = [
  // General Arcade Milestones
  { id: 'first_blood', name: 'First Boot', desc: 'Launch your very first game on Nexus Arcade', icon: '🎮', xp: 50, coins: 100 },
  { id: 'arcade_veteran', name: 'Arcade Veteran', desc: 'Play all 6 games at least once', icon: '🕹️', xp: 200, coins: 300 },
  { id: 'score_chaser', name: 'Score Chaser', desc: 'Accumulate a combined highscore over 250,000', icon: '🏆', xp: 350, coins: 500 },
  { id: 'millionaire', name: 'Coin Hoarder', desc: 'Hold 5,000 credits in your bank', icon: '💰', xp: 400, coins: 250 },
  { id: 'customizer', name: 'Cyber Drip', desc: 'Equip any custom skin or theme from the Shop', icon: '✨', xp: 150, coins: 150 },

  // Vortex Odyssey Achievements
  { id: 'vo_first_boss', name: 'Dreadnought Buster', desc: 'Defeat the Sector 1 Dreadnought Boss', icon: '🚀', xp: 250, coins: 250 },
  { id: 'vo_bullet_hell', name: 'Grazing the Void', desc: 'Survive 3 minutes without taking hull damage', icon: '⚡', xp: 300, coins: 400 },
  { id: 'vo_max_weapons', name: 'Full Arsenal', desc: 'Upgrade all weapon slots to Max Tier in a single run', icon: '🔥', xp: 350, coins: 450 },

  // Shadow Runner Achievements
  { id: 'sr_grapple_master', name: 'Cyber Acrobat', desc: 'Perform 10 consecutive grapple wall-jumps', icon: '🥷', xp: 250, coins: 300 },
  { id: 'sr_speed_demon', name: 'Mach 2 Runner', desc: 'Survive 2,000 meters in Endless Run mode', icon: '👟', xp: 300, coins: 400 },
  { id: 'sr_slowmo_ace', name: 'Bullet Time Ninja', desc: 'Dodge 20 laser hazards while in slow-motion', icon: '⏳', xp: 350, coins: 500 },

  // Dungeon of Ciphers Achievements
  { id: 'dc_floor_5', name: 'Dungeon Delver', desc: 'Reach Floor 5 in the Vault of Ciphers', icon: '🗝️', xp: 250, coins: 350 },
  { id: 'dc_deck_synergy', name: 'Runic Combo', desc: 'Play 5 cards in a single tactical turn', icon: '🃏', xp: 200, coins: 300 },
  { id: 'dc_boss_slayer', name: 'Cipher Overlord', desc: 'Defeat the Shadow Golem Boss on Floor 10', icon: '💀', xp: 500, coins: 750 },

  // Quantum Block Achievements
  { id: 'qb_tetris_clear', name: 'Matrix Quad Clear', desc: 'Perform a 4-line Quad Matrix Clear', icon: '🧱', xp: 200, coins: 250 },
  { id: 'qb_combo_5', name: 'Chain Reaction', desc: 'Score a 5x Line Clear Combo', icon: '💥', xp: 300, coins: 400 },
  { id: 'qb_beat_ai_god', name: 'Deep Mind Defeated', desc: 'Win a Versus Battle against the God-Tier AI Bot', icon: '🤖', xp: 600, coins: 1000 },

  // Neon Racer Achievements
  { id: 'nr_drift_king', name: 'Tokyo Drift Master', desc: 'Maintain a continuous drift for 5 seconds', icon: '🏎️', xp: 250, coins: 350 },
  { id: 'nr_top_speed', name: 'Warp Speed 300', desc: 'Reach 320 KM/H with Nitro Boost active', icon: '💨', xp: 300, coins: 400 },
  { id: 'nr_finish_first', name: 'Grand Prix Champion', desc: 'Finish 1st in the Midnight Neon Circuit', icon: '🏁', xp: 450, coins: 600 },

  // Nexus Protocol Achievements
  { id: 'np_wave_20', name: 'Orbital Defense', desc: 'Survive 20 waves in Tower Defense', icon: '🛡️', xp: 300, coins: 400 },
  { id: 'np_tesla_storm', name: 'Tesla Overcharge', desc: 'Shock 30 creeping enemies simultaneously', icon: '⚡', xp: 350, coins: 450 },
  { id: 'np_perfect_core', name: 'Impenetrable Wall', desc: 'Complete a match without the Nexus Core taking damage', icon: '💎', xp: 500, coins: 800 }
];

export const SHOP_ITEMS = [
  // Ship Skins
  { id: 'ship_stealth', name: 'Obsidian Stealth Fighter', type: 'shipSkin', cost: 1200, icon: '🛸', desc: 'Matte black composite armor with ultraviolet thruster trails' },
  { id: 'ship_solar', name: 'Solar Phoenix Interceptor', type: 'shipSkin', cost: 2000, icon: '🚀', desc: 'Radiant gold plating with dual plasma particle exhaust' },
  
  // Ninja Skins
  { id: 'ninja_cyber_oni', name: 'Cyber Oni Shifter', type: 'ninjaSkin', cost: 1500, icon: '👹', desc: 'Neon horned visor with glowing dual phase katanas' },
  { id: 'ninja_ghost', name: 'Phantom Ghost Weaver', type: 'ninjaSkin', cost: 2200, icon: '👻', desc: 'Translucent chromatic glitch suit with particle trail' },

  // Racer Skins
  { id: 'racer_cyber_synth', name: 'Synthwave Supercar 84', type: 'racerSkin', cost: 1400, icon: '🏎️', desc: 'Pink-cyan gradient roadster with underglow lighting' },
  { id: 'racer_phantom_gt', name: 'Phantom GT Black Edition', type: 'racerSkin', cost: 2500, icon: '🏁', desc: 'Carbon fiber supercar with hyper-nitro burn' },

  // Themes
  { id: 'theme_synthwave', name: 'Synthwave Sunset Theme', type: 'theme', cost: 800, icon: '🌅', desc: 'Vibrant purple, pink, and sunset orange platform skin' },
  { id: 'theme_matrix', name: 'Matrix Data Stream Theme', type: 'theme', cost: 1000, icon: '💻', desc: 'Phosphor green digital rain and monochrome dark glass' },
  { id: 'theme_retro_crt', name: '80s Arcade CRT Theme', type: 'theme', cost: 1200, icon: '📺', desc: 'Scanlines, curved bezel, and warm amber arcade glow' }
];

export class ProgressionManager {
  constructor() {
    this.listeners = [];
  }

  getXpForLevel(lvl) {
    return Math.floor(120 * Math.pow(lvl, 1.4));
  }

  addXP(amount) {
    const p = storage.profile;
    p.xp += amount;
    let leveledUp = false;

    while (p.xp >= this.getXpForLevel(p.level)) {
      p.xp -= this.getXpForLevel(p.level);
      p.level += 1;
      p.coins += p.level * 100;
      p.gems += 5;
      leveledUp = true;
      this._notifyLevelUp(p.level);
    }

    storage.save();
    return { leveledUp, currentLevel: p.level, currentXp: p.xp };
  }

  unlockAchievement(achievementId) {
    const p = storage.profile;
    if (p.unlockedAchievements.includes(achievementId)) return false;

    const ach = ACHIEVEMENTS_LIST.find(a => a.id === achievementId);
    if (!ach) return false;

    p.unlockedAchievements.push(achievementId);
    p.coins += ach.coins;
    this.addXP(ach.xp);
    storage.save();

    sound.playPowerup();
    this._notifyAchievement(ach);
    return true;
  }

  hasAchievement(achievementId) {
    return storage.profile.unlockedAchievements.includes(achievementId);
  }

  getDailyQuests() {
    const today = new Date().toISOString().split('T')[0];
    const saved = storage.profile.activeQuests;

    if (saved && saved.length > 0 && saved[0].date === today) {
      return saved;
    }

    // Generate 3 fresh quests for today
    const questPool = [
      { id: 'q_vortex_score', name: 'Cosmic Dominance', desc: 'Score 30,000 points in Vortex Odyssey', target: 30000, current: 0, rewardCoins: 300, rewardXp: 150 },
      { id: 'q_runner_dist', name: 'Endless Stride', desc: 'Run 1,500 meters in Shadow Runner', target: 1500, current: 0, rewardCoins: 300, rewardXp: 150 },
      { id: 'q_quantum_lines', name: 'Matrix Architect', desc: 'Clear 40 lines in Quantum Block', target: 40, current: 0, rewardCoins: 350, rewardXp: 200 },
      { id: 'q_racer_speed', name: 'Speed Demon', desc: 'Perform 10 Nitro boosts in Neon Racer', target: 10, current: 0, rewardCoins: 250, rewardXp: 120 },
      { id: 'q_protocol_towers', name: 'Defensive Grid', desc: 'Construct 15 towers in Nexus Protocol', target: 15, current: 0, rewardCoins: 300, rewardXp: 150 }
    ];

    // Pick 3 random quests
    const shuffled = [...questPool].sort(() => 0.5 - Math.random()).slice(0, 3);
    shuffled.forEach(q => { q.date = today; q.completed = false; });

    storage.profile.activeQuests = shuffled;
    storage.save();
    return shuffled;
  }

  updateQuestProgress(questId, progressAmount) {
    const quests = this.getDailyQuests();
    const q = quests.find(item => item.id === questId);
    if (q && !q.completed) {
      q.current += progressAmount;
      if (q.current >= q.target) {
        q.current = q.target;
        q.completed = true;
        storage.profile.coins += q.rewardCoins;
        this.addXP(q.rewardXp);
        sound.playVictory();
        this._notifyQuestComplete(q);
      }
      storage.save();
    }
  }

  buyShopItem(itemId) {
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return { success: false, reason: 'Item not found' };

    const p = storage.profile;
    if (p.inventory.includes(itemId)) {
      return { success: false, reason: 'Already owned' };
    }

    if (p.coins < item.cost) {
      return { success: false, reason: 'Insufficient credits' };
    }

    p.coins -= item.cost;
    p.inventory.push(itemId);
    storage.save();
    sound.playCoin();
    return { success: true, item };
  }

  equipCosmetic(type, itemId) {
    const p = storage.profile;
    if (p.equippedCosmetics[type] !== undefined) {
      p.equippedCosmetics[type] = itemId;
      storage.save();
      return true;
    }
    return false;
  }

  // --- Notification Dispatchers ---

  onEvent(cb) {
    this.listeners.push(cb);
  }

  _notifyAchievement(ach) {
    this.listeners.forEach(cb => cb({ type: 'ACHIEVEMENT_UNLOCKED', data: ach }));
  }

  _notifyLevelUp(newLevel) {
    this.listeners.forEach(cb => cb({ type: 'LEVEL_UP', data: { level: newLevel } }));
  }

  _notifyQuestComplete(quest) {
    this.listeners.forEach(cb => cb({ type: 'QUEST_COMPLETE', data: quest }));
  }
}

export const progression = new ProgressionManager();
