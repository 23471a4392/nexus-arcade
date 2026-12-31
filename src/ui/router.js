/**
 * Nexus Arcade - SPA View Router & UI View Controller
 * Configured for the 3 refined intuitive arcade games
 */

import { storage } from '../engine/storage.js';
import { sound } from '../engine/audio.js';
import { progression, ACHIEVEMENTS_LIST, SHOP_ITEMS } from '../engine/progression.js';
import { notifications } from './notification.js';
import { ChatSimulator } from './chat-simulator.js';

// The 3 Refined Games
import { BrickBreaker } from '../games/brick-breaker/breaker-game.js';
import { GalaxyDefender } from '../games/galaxy-defender/defender-game.js';
import { CyberSnake } from '../games/cyber-snake/snake-game.js';

export class AppRouter {
  constructor() {
    this.currentView = 'lobby-view';
    this.activeGameInstance = null;
    this.chatSim = null;
    this.gameCanvas = null;
  }

  init() {
    this.gameCanvas = document.getElementById('game-canvas');
    this._bindNavigation();
    this._initChat();
    this._initProgressionListeners();
    this._renderUserStats();
    this._renderQuests();

    // Start on Lobby
    this.navigate('lobby-view');
  }

  _bindNavigation() {
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetView = btn.getAttribute('data-nav');
        this.navigate(targetView);
        sound.playClick();
      });
    });

    // Game Launch Cards
    document.querySelectorAll('[data-launch-game]').forEach(card => {
      card.addEventListener('click', () => {
        const gameId = card.getAttribute('data-launch-game');
        this.launchGame(gameId);
      });
    });

    // Pause / Resume buttons
    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => {
        if (this.activeGameInstance) this.activeGameInstance.resume();
      });
    }

    const restartBtn = document.getElementById('btn-restart-game');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        if (this.activeGameInstance) {
          const gId = this.activeGameInstance.gameId;
          this.launchGame(gId);
        }
      });
    }

    const quitBtn = document.getElementById('btn-quit-game');
    if (quitBtn) {
      quitBtn.addEventListener('click', () => {
        this.stopActiveGame();
        this.navigate('lobby-view');
      });
    }

    // Audio Mute Toggle in Header
    const muteBtn = document.getElementById('btn-toggle-audio');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const isMuted = sound.toggleMute();
        muteBtn.textContent = isMuted ? '🔇 MUTED' : '🔊 AUDIO';
      });
    }
  }

  _initChat() {
    const chatContainer = document.getElementById('chat-messages-container');
    if (chatContainer) {
      this.chatSim = new ChatSimulator(chatContainer);
      this.chatSim.init();

      const sendBtn = document.getElementById('btn-send-chat');
      const chatInput = document.getElementById('chat-input-field');
      if (sendBtn && chatInput) {
        sendBtn.addEventListener('click', () => {
          this.chatSim.sendUserMessage(chatInput.value);
          chatInput.value = '';
        });
        chatInput.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            this.chatSim.sendUserMessage(chatInput.value);
            chatInput.value = '';
          }
        });
      }
    }
  }

  _initProgressionListeners() {
    progression.onEvent(evt => {
      if (evt.type === 'ACHIEVEMENT_UNLOCKED') {
        notifications.showToast('ACHIEVEMENT UNLOCKED!', `${evt.data.icon} ${evt.data.name}`, '🏆');
        this._renderUserStats();
      } else if (evt.type === 'LEVEL_UP') {
        notifications.showToast('LEVEL UP!', `You reached Level ${evt.data.level}!`, '⭐');
        this._renderUserStats();
      } else if (evt.type === 'QUEST_COMPLETE') {
        notifications.showToast('QUEST COMPLETE!', `${evt.data.name} (+${evt.data.rewardCoins} Credits)`, '🎯');
        this._renderUserStats();
        this._renderQuests();
      }
    });
  }

  navigate(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.remove('active');
    });

    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === viewId);
    });

    const target = document.getElementById(viewId);
    if (target) {
      target.classList.add('active');
      this.currentView = viewId;
    }

    if (viewId !== 'game-view' && this.activeGameInstance) {
      this.stopActiveGame();
    }

    if (viewId === 'leaderboard-view') this._renderLeaderboards('brick-breaker');
    if (viewId === 'achievements-view') this._renderAchievements();
    if (viewId === 'shop-view') this._renderShop();
    if (viewId === 'profile-view') this._renderProfile();
    if (viewId === 'lobby-view') this._renderQuests();

    this._renderUserStats();
  }

  launchGame(gameId) {
    this.stopActiveGame();
    this.navigate('game-view');

    const titleElem = document.getElementById('active-game-title');
    const controlsHelp = document.getElementById('active-game-controls-help');
    const pauseOverlay = document.getElementById('game-pause-overlay');

    const options = {
      uiCallbacks: {
        onScoreUpdate: score => {
          const scoreEl = document.getElementById('active-game-score');
          if (scoreEl) scoreEl.textContent = score.toLocaleString();
        },
        onPauseChange: isPaused => {
          if (pauseOverlay) pauseOverlay.classList.toggle('active', isPaused);
        },
        onGameOver: stats => {
          notifications.showToast('GAME OVER', `Final Score: ${stats.score.toLocaleString()}`, '💀');
          this._renderUserStats();
        },
        onVictory: stats => {
          notifications.showToast('VICTORY!', `Stage Cleared! +${stats.coinsEarned} Credits`, '👑');
          this._renderUserStats();
        }
      }
    };

    switch (gameId) {
      case 'brick-breaker':
        if (titleElem) titleElem.textContent = '🧱 CYBER BRICK BREAKER';
        if (controlsHelp) controlsHelp.textContent = '🎮 CONTROLS: Move Mouse / Left-Right Arrows to Move Paddle | Space / Click to Launch Ball';
        this.activeGameInstance = new BrickBreaker(this.gameCanvas, options);
        break;
      case 'galaxy-defender':
        if (titleElem) titleElem.textContent = '🚀 GALAXY DEFENDER';
        if (controlsHelp) controlsHelp.textContent = '🎮 CONTROLS: Left/Right Arrows or A/D to Move | Space or Left Click to Shoot';
        this.activeGameInstance = new GalaxyDefender(this.gameCanvas, options);
        break;
      case 'cyber-snake':
        if (titleElem) titleElem.textContent = '🐍 NEON CYBER SNAKE';
        if (controlsHelp) controlsHelp.textContent = '🎮 CONTROLS: Arrow Keys / WASD to Steer | Space / Shift for Speed Boost (⏳ Rewinds Crashes!)';
        this.activeGameInstance = new CyberSnake(this.gameCanvas, options);
        break;
    }

    if (this.activeGameInstance) {
      this.activeGameInstance.init();
      this.activeGameInstance.start();
    }
  }

  stopActiveGame() {
    if (this.activeGameInstance) {
      this.activeGameInstance.destroy();
      this.activeGameInstance = null;
    }
    const pauseOverlay = document.getElementById('game-pause-overlay');
    if (pauseOverlay) pauseOverlay.classList.remove('active');
  }

  _renderUserStats() {
    const p = storage.profile;
    const coinsEl = document.getElementById('user-coins-display');
    const gemsEl = document.getElementById('user-gems-display');
    const levelEl = document.getElementById('user-level-display');

    if (coinsEl) coinsEl.textContent = p.coins.toLocaleString();
    if (gemsEl) gemsEl.textContent = p.gems;
    if (levelEl) levelEl.textContent = `LVL ${p.level}`;
  }

  _renderQuests() {
    const questContainer = document.getElementById('daily-quests-container');
    if (!questContainer) return;

    const quests = progression.getDailyQuests();
    questContainer.innerHTML = quests.map(q => `
      <div class="quest-card">
        <div>
          <div class="quest-title">${q.name}</div>
          <div class="quest-desc">${q.desc}</div>
          <div class="quest-progress-bar">
            <div class="quest-progress-fill" style="width: ${Math.min(100, (q.current / q.target) * 100)}%"></div>
          </div>
        </div>
        <div style="font-family: var(--font-mono); font-size: 13px; text-align: right;">
          <div style="color: ${q.completed ? 'var(--accent-green)' : 'var(--accent-cyan)'}">
            ${q.completed ? 'COMPLETED ✅' : `${q.current}/${q.target}`}
          </div>
          <div style="color: var(--accent-yellow)">+${q.rewardCoins} Credits</div>
        </div>
      </div>
    `).join('');
  }

  _renderAchievements() {
    const container = document.getElementById('achievements-grid-container');
    if (!container) return;

    container.innerHTML = ACHIEVEMENTS_LIST.map(ach => {
      const unlocked = progression.hasAchievement(ach.id);
      return `
        <div class="ach-card ${unlocked ? 'unlocked' : 'locked'}">
          <div class="ach-icon">${ach.icon}</div>
          <div>
            <div class="ach-name">${ach.name}</div>
            <div class="ach-desc">${ach.desc}</div>
            <div style="font-family: var(--font-mono); font-size: 11px; margin-top: 4px; color: ${unlocked ? 'var(--accent-green)' : 'var(--text-muted)'}">
              ${unlocked ? 'UNLOCKED ✨' : `REWARD: +${ach.coins} Credits, +${ach.xp} XP`}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  _renderShop() {
    const container = document.getElementById('shop-items-grid');
    if (!container) return;

    container.innerHTML = SHOP_ITEMS.map(item => {
      const owned = storage.profile.inventory.includes(item.id);
      return `
        <div class="shop-card">
          <div class="shop-icon">${item.icon}</div>
          <div class="shop-title">${item.name}</div>
          <div class="shop-desc">${item.desc}</div>
          <div class="shop-cost">${owned ? 'OWNED' : `🪙 ${item.cost} CREDITS`}</div>
          <button class="glow-btn" style="width: 100%;" onclick="window.arcadeApp.buyOrEquip('${item.id}')">
            ${owned ? 'EQUIP' : 'BUY ITEM'}
          </button>
        </div>
      `;
    }).join('');
  }

  _renderProfile() {
    const p = storage.profile;
    const nameEl = document.getElementById('profile-username');
    const titleEl = document.getElementById('profile-title');
    const statsContainer = document.getElementById('profile-stats-container');

    if (nameEl) nameEl.textContent = p.username;
    if (titleEl) titleEl.textContent = p.title;

    if (statsContainer) {
      statsContainer.innerHTML = `
        <div class="arcade-panel" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; font-family: var(--font-mono);">
          <div><strong>TOTAL PLAYTIME:</strong> ${Math.floor(p.stats.totalPlaytimeSec / 60)} MINS</div>
          <div><strong>GAMES PLAYED:</strong> ${p.stats.gamesPlayed}</div>
          <div><strong>TOTAL WINS:</strong> ${p.stats.totalWins}</div>
          <div><strong>ACHIEVEMENTS:</strong> ${p.unlockedAchievements.length} / ${ACHIEVEMENTS_LIST.length}</div>
          <div><strong>CURRENT COINS:</strong> ${p.coins.toLocaleString()}</div>
          <div><strong>CURRENT GEMS:</strong> ${p.gems}</div>
        </div>
      `;
    }
  }

  _renderLeaderboards(gameId = 'brick-breaker') {
    const container = document.getElementById('leaderboard-table-body');
    if (!container) return;

    fetch(`/api/leaderboard?gameId=${gameId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.leaderboard) {
          container.innerHTML = data.leaderboard.map(entry => `
            <tr>
              <td><span class="rank-badge rank-${entry.rank}">${entry.rank}</span></td>
              <td style="color: var(--accent-cyan); font-weight: bold;">${entry.username}</td>
              <td style="color: #fff; font-weight: bold;">${entry.score.toLocaleString()}</td>
              <td style="color: var(--text-muted);">${entry.date}</td>
            </tr>
          `).join('');
        }
      })
      .catch(() => {
        container.innerHTML = `<tr><td colspan="4">Loading leaderboard records...</td></tr>`;
      });
  }
}
