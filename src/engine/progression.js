/**
 * Progression engine for the 3 active Nexus Arcade games:
 * Achievements, daily quests, XP leveling, player titles, shop, and cosmetic loadout.
 */

import { storage, ACTIVE_GAMES } from './storage.js';
import { sound } from './audio.js';

export const PLAYER_TITLES = [
  { minLevel: 1, title: 'Rookie Cadet' },
  { minLevel: 3, title: 'Neon Contender' },
  { minLevel: 6, title: 'Pulse Specialist' },
  { minLevel: 10, title: 'Arcade Striker' },
  { minLevel: 15, title: 'Sector Vanguard' },
  { minLevel: 20, title: 'Grid Tactician' },
  { minLevel: 30, title: 'Cyber Champion' },
  { minLevel: 40, title: 'Nexus Grandmaster' },
  { minLevel: 50, title: 'Cabinet Legend' }
];

export const ACHIEVEMENTS_LIST = [
  // Global Arcade Milestones
  { id: 'first_blood', name: 'First Boot', desc: 'Launch your first game in Nexus Arcade', icon: '🎮', category: 'global', xp: 50, coins: 100 },
  { id: 'trio_player', name: 'Triple Threat', desc: 'Play all 3 flagship arcade games at least once', icon: '🕹️', category: 'global', xp: 200, coins: 300 },
  { id: 'score_chaser', name: 'Score Chaser', desc: 'Reach a combined high score over 50,000', icon: '🏆', category: 'global', xp: 300, coins: 450 },
  { id: 'score_legend', name: 'Cabinet Royalty', desc: 'Reach a combined high score over 150,000', icon: '👑', category: 'global', xp: 600, coins: 900 },
  { id: 'coin_hoarder', name: 'Coin Hoarder', desc: 'Hold 5,000 credits at one time', icon: '💰', category: 'global', xp: 250, coins: 250 },
  { id: 'customizer', name: 'Fresh Coat', desc: 'Equip any custom skin or theme from the Shop', icon: '✨', category: 'global', xp: 120, coins: 150 },
  { id: 'combo_starter', name: 'Hot Streak', desc: 'Reach a 10x combo in any game', icon: '🔥', category: 'global', xp: 200, coins: 250 },
  { id: 'combo_master', name: 'Unstoppable Flow', desc: 'Reach a 20x combo in any game', icon: '⚡', category: 'global', xp: 400, coins: 500 },
  { id: 'dedicated_runner', name: 'Quarter Muncher', desc: 'Complete 25 arcade runs', icon: '🎫', category: 'global', xp: 300, coins: 400 },
  { id: 'builder_spark', name: 'Stage Architect', desc: 'Save your first custom stage in Stage Builder', icon: '🛠️', category: 'global', xp: 180, coins: 250 },

  // Cyber Brick Breaker
  { id: 'bb_first_clear', name: 'Wall Shattered', desc: 'Clear Stage 1 in Cyber Brick Breaker', icon: '🧱', category: 'brick-breaker', xp: 150, coins: 200 },
  { id: 'bb_stage_5', name: 'Neon Breaker', desc: 'Clear Stage 5 in Cyber Brick Breaker', icon: '🔨', category: 'brick-breaker', xp: 350, coins: 500 },
  { id: 'bb_multiball', name: 'Chaos Theory', desc: 'Keep 3 or more balls active at once', icon: '🔮', category: 'brick-breaker', xp: 150, coins: 200 },
  { id: 'bb_laser_sweep', name: 'Laser Sweeper', desc: 'Destroy 15 bricks with paddle cannons', icon: '🔦', category: 'brick-breaker', xp: 220, coins: 280 },
  { id: 'bb_fireball', name: 'Through The Wall', desc: 'Trigger Fireball Burst mode', icon: '☄️', category: 'brick-breaker', xp: 150, coins: 200 },
  { id: 'bb_perfect_stage', name: 'Clean Sweep', desc: 'Clear a stage without losing a ball', icon: '💎', category: 'brick-breaker', xp: 300, coins: 400 },
  { id: 'bb_boss_down', name: 'Core Breacher', desc: 'Defeat a Brick Breaker Boss core', icon: '💥', category: 'brick-breaker', xp: 400, coins: 550 },
  { id: 'bb_score_20k', name: 'Paddle Pro', desc: 'Score 20,000+ in Cyber Brick Breaker', icon: '🥇', category: 'brick-breaker', xp: 300, coins: 400 },

  // Galaxy Defender
  { id: 'gd_wave_3', name: 'Orbit Secured', desc: 'Clear Wave 3 in Galaxy Defender', icon: '🚀', category: 'galaxy-defender', xp: 160, coins: 220 },
  { id: 'gd_wave_10', name: 'Fleet Commander', desc: 'Reach Wave 10 in Galaxy Defender', icon: '🌌', category: 'galaxy-defender', xp: 450, coins: 650 },
  { id: 'gd_ufo_hunter', name: 'Red Dot Sniped', desc: 'Destroy a bonus Mystery UFO', icon: '🛸', category: 'galaxy-defender', xp: 200, coins: 250 },
  { id: 'gd_emp_blast', name: 'EMP Protocol', desc: 'Use an EMP Smart Bomb during combat', icon: '💣', category: 'galaxy-defender', xp: 180, coins: 220 },
  { id: 'gd_triple_ace', name: 'Full Spread', desc: 'Score 10 kills with Triple Lasers active', icon: '🔫', category: 'galaxy-defender', xp: 240, coins: 300 },
  { id: 'gd_sharpshooter', name: 'Cold Precision', desc: 'Finish a wave with 75%+ accuracy', icon: '🎯', category: 'galaxy-defender', xp: 320, coins: 450 },
  { id: 'gd_boss_down', name: 'Mothership Down', desc: 'Defeat a Sector Dreadnought Mothership', icon: '👾', category: 'galaxy-defender', xp: 500, coins: 700 },
  { id: 'gd_score_25k', name: 'Star Ace', desc: 'Score 25,000+ in Galaxy Defender', icon: '⭐', category: 'galaxy-defender', xp: 350, coins: 450 },

  // Neon Cyber Snake
  { id: 'cs_length_20', name: 'Growing Circuit', desc: 'Reach length 20 in Neon Cyber Snake', icon: '🐍', category: 'cyber-snake', xp: 150, coins: 200 },
  { id: 'cs_length_50', name: 'Grid Python', desc: 'Reach length 50 in Neon Cyber Snake', icon: '🐉', category: 'cyber-snake', xp: 400, coins: 600 },
  { id: 'cs_first_rewind', name: 'Time Traveler', desc: 'Survive a crash using Time Rewind', icon: '⏳', category: 'cyber-snake', xp: 200, coins: 250 },
  { id: 'cs_golden_feast', name: 'Golden Appetite', desc: 'Collect 5 Golden Apples in a single run', icon: '🍎', category: 'cyber-snake', xp: 260, coins: 350 },
  { id: 'cs_portal_jumper', name: 'Phase Walker', desc: 'Warp through an arena portal', icon: '🌀', category: 'cyber-snake', xp: 180, coins: 240 },
  { id: 'cs_duel_win', name: 'Outsmarted AI', desc: 'Beat the AI Rival Snake in Duel mode', icon: '🤖', category: 'cyber-snake', xp: 450, coins: 650 },
  { id: 'cs_score_10k', name: 'Apex Viper', desc: 'Score 10,000+ in Neon Cyber Snake', icon: '🏅', category: 'cyber-snake', xp: 350, coins: 500 }
];

export const SHOP_ITEMS = [
  // Brick Breaker Paddle Skins
  { id: 'paddle_plasma', name: 'Plasma Pulse Paddle', type: 'paddleSkin', cost: 800, icon: '🟦', desc: 'Electric cobalt rail with ionized edge glow' },
  { id: 'paddle_solar', name: 'Solar Flare Paddle', type: 'paddleSkin', cost: 1400, icon: '🟧', desc: 'Molten gold alloy bumper with ember sparks' },
  { id: 'paddle_emerald', name: 'Circuit Emerald Paddle', type: 'paddleSkin', cost: 1800, icon: '🟩', desc: 'High-contrast phosphor green tournament rail' },

  // Galaxy Defender Ship Skins
  { id: 'ship_stealth', name: 'Obsidian Interceptor', type: 'shipSkin', cost: 1100, icon: '🛸', desc: 'Low-profile matte hull with violet wingtips' },
  { id: 'ship_phoenix', name: 'Solar Phoenix Wing', type: 'shipSkin', cost: 1900, icon: '🚀', desc: 'Twin-delta gold fighter with bright plasma exhaust' },
  { id: 'ship_valkyrie', name: 'Valkyrie Mark IV', type: 'shipSkin', cost: 2400, icon: '✈️', desc: 'Crisp titanium hull built for deep-wave sorties' },

  // Cyber Snake Skins
  { id: 'snake_amber', name: 'Amber Voltage Viper', type: 'snakeSkin', cost: 900, icon: '🟨', desc: 'Warm CRT amber scale gradient with spark tail' },
  { id: 'snake_crimson', name: 'Crimson Data Cobra', type: 'snakeSkin', cost: 1500, icon: '🟥', desc: 'Razor red neon scales that brighten under boost' },
  { id: 'snake_prism', name: 'Prism Spectrum Snake', type: 'snakeSkin', cost: 2200, icon: '🌈', desc: 'Shifting rainbow energy segments across the grid' },

  // Ball Trails
  { id: 'trail_comet', name: 'Comet Ribbon Trail', type: 'ballTrail', cost: 700, icon: '☄️', desc: 'Smooth luminous tail behind Brick Breaker balls' },
  { id: 'trail_glitch', name: 'Digital Glitch Trail', type: 'ballTrail', cost: 1300, icon: '✨', desc: 'Crisp pixel shards trailing high-speed shots' },

  // Interface Themes
  { id: 'theme_synthwave', name: 'Synthwave Sunset Theme', type: 'theme', cost: 800, icon: '🌅', desc: 'Violet, magenta, and amber horizon styling' },
  { id: 'theme_matrix', name: 'Matrix Phosphor Theme', type: 'theme', cost: 1000, icon: '💻', desc: 'Phosphor green terminal surfaces and crisp borders' },
  { id: 'theme_retro_crt', name: '80s Amber CRT Theme', type: 'theme', cost: 1200, icon: '📺', desc: 'Warm monochrome amber cabinet glow' }
];

const QUEST_POOL = [
  { id: 'q_bb_bricks', name: 'Brick Demolition', gameId: 'brick-breaker', desc: 'Smash 40 bricks in Cyber Brick Breaker', target: 40, rewardCoins: 260, rewardXp: 140 },
  { id: 'q_bb_score', name: 'Paddle Mastery', gameId: 'brick-breaker', desc: 'Earn 5,000 points in Cyber Brick Breaker', target: 5000, rewardCoins: 300, rewardXp: 160 },
  { id: 'q_gd_aliens', name: 'Orbital Cleanup', gameId: 'galaxy-defender', desc: 'Destroy 35 invaders in Galaxy Defender', target: 35, rewardCoins: 280, rewardXp: 150 },
  { id: 'q_gd_score', name: 'Starfield Bounty', gameId: 'galaxy-defender', desc: 'Earn 6,000 points in Galaxy Defender', target: 6000, rewardCoins: 320, rewardXp: 170 },
  { id: 'q_cs_orbs', name: 'Data Harvest', gameId: 'cyber-snake', desc: 'Eat 20 energy orbs in Neon Cyber Snake', target: 20, rewardCoins: 250, rewardXp: 135 },
  { id: 'q_cs_score', name: 'Grid Sprint', gameId: 'cyber-snake', desc: 'Earn 2,500 points in Neon Cyber Snake', target: 2500, rewardCoins: 290, rewardXp: 155 }
];

export class ProgressionManager {
  constructor() {
    this.listeners = [];
  }

  getXpForLevel(lvl) {
    const safeLvl = Math.max(1, Math.floor(lvl));
    return Math.floor(120 * Math.pow(safeLvl, 1.4));
  }

  getTitleForLevel(lvl) {
    let chosen = PLAYER_TITLES[0].title;
    for (const entry of PLAYER_TITLES) {
      if (lvl >= entry.minLevel) chosen = entry.title;
    }
    return chosen;
  }

  addXP(amount) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { leveledUp: false, currentLevel: storage.profile.level, currentXp: storage.profile.xp };
    }
    const p = storage.profile;
    p.xp += Math.round(amount);
    let leveledUp = false;

    while (p.xp >= this.getXpForLevel(p.level)) {
      p.xp -= this.getXpForLevel(p.level);
      p.level += 1;
      p.coins += p.level * 100;
      p.gems += 5;
      p.title = this.getTitleForLevel(p.level);
      leveledUp = true;
      this._notifyLevelUp(p.level, p.title);
    }

    storage.save();
    return { leveledUp, currentLevel: p.level, currentXp: p.xp, title: p.title };
  }

  evaluateGlobalMilestones() {
    const p = storage.profile;
    const playedById = p.stats.gamesPlayedById || {};
    if (ACTIVE_GAMES.every(id => (playedById[id] || 0) > 0)) {
      this.unlockAchievement('trio_player');
    }
    const combinedHigh = ACTIVE_GAMES.reduce((sum, id) => sum + (p.highScores[id] || 0), 0);
    if (combinedHigh >= 50000) this.unlockAchievement('score_chaser');
    if (combinedHigh >= 150000) this.unlockAchievement('score_legend');
    if (p.coins >= 5000) this.unlockAchievement('coin_hoarder');
    if (p.stats.highestCombo >= 10) this.unlockAchievement('combo_starter');
    if (p.stats.highestCombo >= 20) this.unlockAchievement('combo_master');
    if (p.stats.gamesPlayed >= 25) this.unlockAchievement('dedicated_runner');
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

  getAchievementProgress() {
    const total = ACHIEVEMENTS_LIST.length;
    const unlocked = ACHIEVEMENTS_LIST.filter(a => this.hasAchievement(a.id)).length;
    return { unlocked, total, pct: total > 0 ? Math.round((unlocked / total) * 100) : 0 };
  }

  getDailyQuests() {
    const today = new Date().toISOString().split('T')[0];
    const saved = storage.profile.activeQuests;

    const hasValidToday = Array.isArray(saved)
      && saved.length === 3
      && saved[0]?.date === today
      && saved.every(q => QUEST_POOL.some(def => def.id === q.id));

    if (hasValidToday) return saved;

    // Guarantee one daily quest per active game so every game feels rewarding.
    const picked = ACTIVE_GAMES.map(gameId => {
      const options = QUEST_POOL.filter(q => q.gameId === gameId);
      const chosen = options[Math.floor(Math.random() * options.length)];
      return { ...chosen, current: 0, completed: false, date: today };
    });

    storage.profile.activeQuests = picked;
    storage.save();
    return picked;
  }

  updateQuestProgress(questId, progressAmount) {
    if (!Number.isFinite(progressAmount) || progressAmount <= 0) return null;
    const quests = this.getDailyQuests();
    const q = quests.find(item => item.id === questId);
    if (!q || q.completed) return q || null;

    q.current = Math.min(q.target, q.current + Math.round(progressAmount));
    if (q.current >= q.target) {
      q.completed = true;
      storage.profile.coins += q.rewardCoins;
      this.addXP(q.rewardXp);
      sound.playVictory();
      this._notifyQuestComplete(q);
    }
    storage.save();
    return q;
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
    if (!p.inventory.includes(itemId)) return false;
    if (type === 'theme') {
      p.theme = itemId.replace(/^theme_/, '');
      storage.save();
      this.unlockAchievement('customizer');
      return true;
    }
    if (Object.prototype.hasOwnProperty.call(p.equippedCosmetics, type)) {
      p.equippedCosmetics[type] = itemId;
      storage.save();
      this.unlockAchievement('customizer');
      return true;
    }
    return false;
  }

  onEvent(cb) {
    if (typeof cb !== 'function') return () => {};
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(fn => fn !== cb);
    };
  }

  _notifyAchievement(ach) {
    this.listeners.forEach(cb => cb({ type: 'ACHIEVEMENT_UNLOCKED', data: ach }));
  }

  _notifyLevelUp(newLevel, title) {
    this.listeners.forEach(cb => cb({ type: 'LEVEL_UP', data: { level: newLevel, title } }));
  }

  _notifyQuestComplete(quest) {
    this.listeners.forEach(cb => cb({ type: 'QUEST_COMPLETE', data: quest }));
  }
}

export const progression = new ProgressionManager();
