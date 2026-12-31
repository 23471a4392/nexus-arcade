/**
 * Nexus Arcade SPA router, safe DOM renderer, and active game shell controller.
 */

import { storage } from '../engine/storage.js';
import { sound } from '../engine/audio.js';
import { progression, ACHIEVEMENTS_LIST, SHOP_ITEMS } from '../engine/progression.js';
import { notifications } from './notification.js';
import { ChatSimulator } from './chat-simulator.js';
import { LevelEditor } from '../editor/level-editor.js';
import { BrickBreaker } from '../games/brick-breaker/breaker-game.js';
import { GalaxyDefender } from '../games/galaxy-defender/defender-game.js';
import { CyberSnake } from '../games/cyber-snake/snake-game.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

const GAME_META = {
  'brick-breaker': {
    title: 'CYBER BRICK BREAKER',
    controls: 'Controls: Mouse or Left/Right (A/D) to move paddle | Space or Click canvas to launch | P/Esc to pause'
  },
  'galaxy-defender': {
    title: 'GALAXY DEFENDER',
    controls: 'Controls: Mouse or Left/Right (A/D) to move | Space, Z, or Click canvas to fire | P/Esc to pause'
  },
  'cyber-snake': {
    title: 'NEON CYBER SNAKE',
    controls: 'Controls: Arrows, WASD, or Swipe to steer | Space/Shift boost | R manual Time Rewind | P/Esc to pause'
  }
};

export class AppRouter {
  constructor() {
    this.currentView = 'lobby-view';
    this.activeGameInstance = null;
    this.activeGameId = null;
    this.lastRunSummary = null;
    this.chatSim = null;
    this.editorInstance = null;
    this.gameCanvas = null;
    this.selectedLeaderboardGame = 'brick-breaker';
    this.selectedDifficulty = 'normal';
    this._unsubProgression = null;
  }

  init() {
    this.gameCanvas = document.getElementById('game-canvas');
    this._bindNavigation();
    this._initChat();
    this._initProgressionListeners();
    this._renderUserStats();
    this._renderQuests();
    this._renderHighScoreBadges();
    this.navigate('lobby-view');
  }

  _bindNavigation() {
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.navigate(btn.getAttribute('data-nav'));
        sound.playClick();
      });
    });

    document.querySelectorAll('[data-launch-game]').forEach(card => {
      card.addEventListener('click', () => {
        this.launchGame(card.getAttribute('data-launch-game'));
      });
    });

    document.querySelectorAll('[data-leaderboard-game]').forEach(btn => {
      btn.addEventListener('click', () => {
        const gameId = btn.getAttribute('data-leaderboard-game');
        this.selectedLeaderboardGame = gameId;
        this._renderLeaderboards(gameId);
      });
    });

    const diffSelect = document.getElementById('game-difficulty-select');
    if (diffSelect) {
      diffSelect.value = this.selectedDifficulty;
      diffSelect.addEventListener('change', () => {
        this.selectedDifficulty = diffSelect.value || 'normal';
      });
    }

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.activeGameInstance?.resume();
    });

    const restartHandler = () => {
      if (this.activeGameId) this.launchGame(this.activeGameId);
    };
    document.getElementById('btn-restart-game')?.addEventListener('click', restartHandler);
    document.getElementById('btn-overlay-restart')?.addEventListener('click', restartHandler);
    document.getElementById('btn-overlay-lobby')?.addEventListener('click', () => {
      this.stopActiveGame();
      this.navigate('lobby-view');
    });
    document.getElementById('btn-submit-score')?.addEventListener('click', () => {
      this._submitLastScore();
    });

    document.getElementById('btn-quit-game')?.addEventListener('click', () => {
      this.stopActiveGame();
      this.navigate('lobby-view');
    });

    const muteBtn = document.getElementById('btn-toggle-audio');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const isMuted = sound.toggleMute();
        storage.profile.audioSettings.muted = isMuted;
        storage.save();
        muteBtn.textContent = isMuted ? '🔇 MUTED' : '🔊 AUDIO';
        muteBtn.setAttribute('aria-pressed', String(isMuted));
      });
    }
  }

  _initChat() {
    const chatContainer = document.getElementById('chat-messages-container');
    if (!chatContainer) return;
    this.chatSim = new ChatSimulator(chatContainer);
    this.chatSim.init();

    const sendBtn = document.getElementById('btn-send-chat');
    const chatInput = document.getElementById('chat-input-field');
    if (sendBtn && chatInput) {
      const submit = () => {
        this.chatSim.sendUserMessage(chatInput.value);
        chatInput.value = '';
      };
      sendBtn.addEventListener('click', submit);
      chatInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') submit();
      });
    }
  }

  _initProgressionListeners() {
    this._unsubProgression = progression.onEvent(evt => {
      if (evt.type === 'ACHIEVEMENT_UNLOCKED') {
        notifications.showToast('ACHIEVEMENT UNLOCKED', `${evt.data.name} (+${evt.data.coins} credits)`, evt.data.icon);
      } else if (evt.type === 'LEVEL_UP') {
        notifications.showToast('LEVEL UP', `Reached Level ${evt.data.level} — ${evt.data.title}`, '⭐');
      } else if (evt.type === 'QUEST_COMPLETE') {
        notifications.showToast('QUEST COMPLETE', `${evt.data.name} (+${evt.data.rewardCoins} credits)`, '🎯');
        this._renderQuests();
      }
      this._renderUserStats();
    });
  }

  navigate(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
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

    if (viewId === 'leaderboard-view') this._renderLeaderboards(this.selectedLeaderboardGame);
    if (viewId === 'achievements-view') this._renderAchievements();
    if (viewId === 'shop-view') this._renderShop();
    if (viewId === 'profile-view') this._renderProfile();
    if (viewId === 'editor-view') this._initEditor();
    if (viewId === 'lobby-view') {
      this._renderQuests();
      this._renderHighScoreBadges();
    }

    this._renderUserStats();
  }

  _hideEndOverlay() {
    const overlay = document.getElementById('game-end-overlay');
    if (overlay) overlay.classList.remove('active');
  }

  _showEndOverlay(isVictory, stats) {
    this.lastRunSummary = stats;
    const overlay = document.getElementById('game-end-overlay');
    if (!overlay) return;
    const heading = document.getElementById('end-overlay-title');
    const details = document.getElementById('end-overlay-stats');
    const submitBtn = document.getElementById('btn-submit-score');

    if (heading) heading.textContent = isVictory ? 'VICTORY!' : 'GAME OVER';
    if (details) {
      details.textContent = `Score: ${stats.score.toLocaleString()} | Best: ${stats.highScore.toLocaleString()} | Max Combo: x${stats.maxCombo} | +${stats.coinsEarned} credits, +${stats.xpEarned} XP`;
    }
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'SUBMIT SCORE';
    }
    overlay.classList.add('active');
  }

  _submitLastScore() {
    if (!this.lastRunSummary) return;
    const submitBtn = document.getElementById('btn-submit-score');
    if (submitBtn) submitBtn.disabled = true;

    fetch(`/api/leaderboard?gameId=${encodeURIComponent(this.lastRunSummary.gameId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: storage.profile.username,
        score: this.lastRunSummary.score
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          notifications.showToast('SCORE SUBMITTED', `Global Rank #${data.rank}`, '🏆');
          if (submitBtn) submitBtn.textContent = `RANK #${data.rank}`;
        } else {
          notifications.showToast('SUBMIT FAILED', data.error || 'Rejected', '⚠️');
          if (submitBtn) submitBtn.disabled = false;
        }
      })
      .catch(() => {
        notifications.showToast('OFFLINE', 'Could not reach leaderboard server', '📡');
        if (submitBtn) submitBtn.disabled = false;
      });
  }

  launchGame(gameId, customLevelData = null) {
    if (!GAME_META[gameId]) return;
    this.stopActiveGame();
    this.activeGameId = gameId;
    this.navigate('game-view');
    this._hideEndOverlay();

    const titleElem = document.getElementById('active-game-title');
    const controlsHelp = document.getElementById('active-game-controls-help');
    const pauseOverlay = document.getElementById('game-pause-overlay');
    const scoreEl = document.getElementById('active-game-score');
    const livesEl = document.getElementById('active-game-lives');

    const meta = GAME_META[gameId];
    if (titleElem) titleElem.textContent = meta.title;
    if (controlsHelp) controlsHelp.textContent = meta.controls;
    if (scoreEl) scoreEl.textContent = '0';
    if (livesEl) livesEl.textContent = gameId === 'cyber-snake' ? '—' : '3';

    const options = {
      difficulty: this.selectedDifficulty,
      reducedMotion: Boolean(storage.profile.reducedMotion),
      uiCallbacks: {
        onScoreUpdate: score => {
          if (scoreEl) scoreEl.textContent = score.toLocaleString();
        },
        onLivesUpdate: lives => {
          if (livesEl) livesEl.textContent = String(lives);
        },
        onPauseChange: isPaused => {
          pauseOverlay?.classList.toggle('active', isPaused);
        },
        onGameOver: stats => {
          this._showEndOverlay(false, stats);
          notifications.showToast('GAME OVER', `Final Score: ${stats.score.toLocaleString()}`, '💀');
          this._renderUserStats();
        },
        onVictory: stats => {
          this._showEndOverlay(true, stats);
          notifications.showToast('VICTORY', `Cleared! +${stats.coinsEarned} credits`, '👑');
          this._renderUserStats();
        }
      }
    };

    if (gameId === 'brick-breaker') {
      if (customLevelData) options.levels = [customLevelData];
      this.activeGameInstance = new BrickBreaker(this.gameCanvas, options);
    } else if (gameId === 'galaxy-defender') {
      this.activeGameInstance = new GalaxyDefender(this.gameCanvas, options);
    } else if (gameId === 'cyber-snake') {
      if (customLevelData) {
        options.obstacles = customLevelData.obstacles || [];
        options.portals = customLevelData.portals || [];
        options.wrapWalls = Boolean(customLevelData.wrapWalls);
      }
      this.activeGameInstance = new CyberSnake(this.gameCanvas, options);
    }

    if (this.activeGameInstance) {
      this.activeGameInstance.init();
      this.activeGameInstance.start();
      // Remove button focus so pressing Space launches/fires instead of re-clicking Restart.
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    }
  }

  stopActiveGame() {
    if (this.activeGameInstance) {
      this.activeGameInstance.destroy();
      this.activeGameInstance = null;
    }
    document.getElementById('game-pause-overlay')?.classList.remove('active');
    this._hideEndOverlay();
  }

  _renderUserStats() {
    const p = storage.profile;
    const coinsEl = document.getElementById('user-coins-display');
    const gemsEl = document.getElementById('user-gems-display');
    const levelEl = document.getElementById('user-level-display');
    if (coinsEl) coinsEl.textContent = p.coins.toLocaleString();
    if (gemsEl) gemsEl.textContent = String(p.gems);
    if (levelEl) levelEl.textContent = `LVL ${p.level}`;
  }

  _renderHighScoreBadges() {
    document.querySelectorAll('[data-highscore-for]').forEach(node => {
      const gameId = node.getAttribute('data-highscore-for');
      node.textContent = `Best: ${storage.getHighScore(gameId).toLocaleString()}`;
    });
  }

  _renderQuests() {
    const container = document.getElementById('daily-quests-container');
    if (!container) return;
    container.textContent = '';

    for (const q of progression.getDailyQuests()) {
      const card = el('div', 'quest-card');
      const left = el('div');
      left.append(el('div', 'quest-title', q.name), el('div', 'quest-desc', q.desc));
      const bar = el('div', 'quest-progress-bar');
      const fill = el('div', 'quest-progress-fill');
      fill.style.width = `${Math.min(100, (q.current / q.target) * 100)}%`;
      bar.appendChild(fill);
      left.appendChild(bar);

      const right = el('div');
      right.style.cssText = 'font-family: var(--font-mono); font-size: 13px; text-align: right;';
      const status = el('div', '', q.completed ? 'COMPLETED' : `${q.current}/${q.target}`);
      status.style.color = q.completed ? 'var(--accent-green)' : 'var(--accent-cyan)';
      const reward = el('div', '', `+${q.rewardCoins} credits`);
      reward.style.color = 'var(--accent-yellow)';
      right.append(status, reward);

      card.append(left, right);
      container.appendChild(card);
    }
  }

  _renderAchievements() {
    const container = document.getElementById('achievements-grid-container');
    if (!container) return;
    container.textContent = '';

    for (const ach of ACHIEVEMENTS_LIST) {
      const unlocked = progression.hasAchievement(ach.id);
      const card = el('div', `ach-card ${unlocked ? 'unlocked' : 'locked'}`);
      const icon = el('div', 'ach-icon', ach.icon);
      const body = el('div');
      body.append(el('div', 'ach-name', ach.name), el('div', 'ach-desc', ach.desc));
      const meta = el('div', '', unlocked ? 'UNLOCKED' : `Reward: +${ach.coins} credits, +${ach.xp} XP`);
      meta.style.cssText = `font-family: var(--font-mono); font-size: 11px; margin-top: 4px; color: ${unlocked ? 'var(--accent-green)' : 'var(--text-muted)'}`;
      body.appendChild(meta);
      card.append(icon, body);
      container.appendChild(card);
    }
  }

  _renderShop() {
    const container = document.getElementById('shop-items-grid');
    if (!container) return;
    container.textContent = '';

    for (const item of SHOP_ITEMS) {
      const owned = storage.profile.inventory.includes(item.id);
      const card = el('div', 'shop-card');
      card.append(
        el('div', 'shop-icon', item.icon),
        el('div', 'shop-title', item.name),
        el('div', 'shop-desc', item.desc),
        el('div', 'shop-cost', owned ? 'OWNED' : `${item.cost.toLocaleString()} CREDITS`)
      );
      const btn = el('button', 'glow-btn', owned ? 'EQUIP' : 'BUY ITEM');
      btn.style.width = '100%';
      btn.addEventListener('click', () => {
        window.arcadeApp?.buyOrEquip(item.id);
      });
      card.appendChild(btn);
      container.appendChild(card);
    }
  }

  _renderProfile() {
    const p = storage.profile;
    const nameEl = document.getElementById('profile-username');
    const titleEl = document.getElementById('profile-title');
    const container = document.getElementById('profile-stats-container');

    if (nameEl) nameEl.textContent = p.username;
    if (titleEl) titleEl.textContent = p.title;
    if (!container) return;

    container.textContent = '';
    const panel = el('div', 'arcade-panel');
    panel.style.cssText = 'display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; font-family: var(--font-mono);';

    const rows = [
      ['PLAYTIME', `${Math.floor(p.stats.totalPlaytimeSec / 60)} min`],
      ['GAMES PLAYED', String(p.stats.gamesPlayed)],
      ['TOTAL WINS', String(p.stats.totalWins)],
      ['BRICKS SMASHED', String(p.stats.bricksDestroyed || 0)],
      ['ALIENS CLEARED', String(p.stats.aliensDestroyed || 0)],
      ['SNAKE ORBS EATEN', String(p.stats.foodsEaten || 0)],
      ['HIGHEST COMBO', `x${p.stats.highestCombo || 0}`],
      ['ACHIEVEMENTS', `${p.unlockedAchievements.length} / ${ACHIEVEMENTS_LIST.length}`],
      ['CREDITS / GEMS', `${p.coins.toLocaleString()} / ${p.gems}`]
    ];

    for (const [label, value] of rows) {
      const cell = el('div');
      const strong = el('strong', '', `${label}: `);
      cell.append(strong, document.createTextNode(value));
      panel.appendChild(cell);
    }
    container.appendChild(panel);
  }

  _renderLeaderboards(gameId = 'brick-breaker') {
    const container = document.getElementById('leaderboard-table-body');
    if (!container) return;
    document.querySelectorAll('[data-leaderboard-game]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-leaderboard-game') === gameId);
    });

    fetch(`/api/leaderboard?gameId=${encodeURIComponent(gameId)}`)
      .then(res => res.json())
      .then(data => {
        container.textContent = '';
        if (!data.success || !Array.isArray(data.leaderboard) || data.leaderboard.length === 0) {
          const tr = el('tr');
          const td = el('td', '', 'No scores recorded yet.');
          td.colSpan = 4;
          tr.appendChild(td);
          container.appendChild(tr);
          return;
        }
        for (const entry of data.leaderboard) {
          const tr = el('tr');
          const rankTd = el('td');
          rankTd.appendChild(el('span', `rank-badge rank-${entry.rank}`, entry.rank));
          const userTd = el('td', '', entry.username);
          userTd.style.cssText = 'color: var(--accent-cyan); font-weight: bold;';
          const scoreTd = el('td', '', Number(entry.score || 0).toLocaleString());
          scoreTd.style.cssText = 'color: #fff; font-weight: bold;';
          const dateTd = el('td', '', entry.date || '');
          dateTd.style.color = 'var(--text-muted)';
          tr.append(rankTd, userTd, scoreTd, dateTd);
          container.appendChild(tr);
        }
      })
      .catch(() => {
        container.textContent = '';
        const tr = el('tr');
        const td = el('td', '', 'Unable to load leaderboard right now.');
        td.colSpan = 4;
        tr.appendChild(td);
        container.appendChild(tr);
      });
  }

  _initEditor() {
    const canvas = document.getElementById('editor-canvas');
    if (!canvas) return;
    if (!this.editorInstance) {
      this.editorInstance = new LevelEditor(canvas);
      canvas.addEventListener('mousedown', e => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);
        this.editorInstance.paintAt(x, y);
        this.editorInstance.draw();
      });

      document.querySelectorAll('[data-editor-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.getAttribute('data-editor-mode');
          this.editorInstance.setMode(mode);
          document.querySelectorAll('[data-editor-mode]').forEach(b => b.classList.toggle('active', b === btn));
        });
      });

      document.querySelectorAll('[data-editor-tool]').forEach(btn => {
        btn.addEventListener('click', () => {
          const tool = btn.getAttribute('data-editor-tool');
          this.editorInstance.setTool(tool);
          document.querySelectorAll('[data-editor-tool]').forEach(b => b.classList.toggle('active', b === btn));
        });
      });

      document.getElementById('btn-editor-undo')?.addEventListener('click', () => {
        this.editorInstance.undo();
        this.editorInstance.draw();
      });
      document.getElementById('btn-editor-clear')?.addEventListener('click', () => {
        this.editorInstance.clear();
        this.editorInstance.draw();
      });
      document.getElementById('btn-editor-playtest')?.addEventListener('click', () => {
        const compiled = this.editorInstance.compilePlayable();
        if (!compiled) {
          notifications.showToast('EMPTY STAGE', 'Place at least one object first', '⚠️');
          return;
        }
        storage.saveCustomLevel(compiled);
        progression.unlockAchievement('builder_spark');
        this.launchGame(compiled.gameId, compiled);
      });
    }
    this.editorInstance.draw();
  }
}
