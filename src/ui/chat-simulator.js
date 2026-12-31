/**
 * Simulated lobby comms feed scoped to the 3 active Nexus Arcade games.
 * Uses DOM textContent nodes so player messages never execute HTML/script.
 */

import { storage } from '../engine/storage.js';

const NPC_PLAYERS = [
  { name: 'BrickMasterX', title: 'Paddle Pro', color: '#00ffff' },
  { name: 'NovaAce', title: 'Star Ace', color: '#ff5c9e' },
  { name: 'RewindMaster', title: 'Grid Python', color: '#39ff14' },
  { name: 'LaserPaddle', title: 'Neon Breaker', color: '#facc15' },
  { name: 'GalagaKing', title: 'Fleet Commander', color: '#c084fc' },
  { name: 'CyberCobra', title: 'Apex Viper', color: '#2dd4bf' }
];

const CHAT_TEMPLATES = [
  'Just beat my personal best in {game}!',
  'Has anyone unlocked {ach} yet?',
  'Tip: save your EMP Smart Bomb in Galaxy Defender until divers swarm.',
  'Chain-clearing TNT bricks in Cyber Brick Breaker feels unreal.',
  'GG to {player} for climbing the leaderboard!',
  'Quick corner tap queueing in Neon Cyber Snake saved my run.',
  'Holding Catch Paddle right before Multi-Ball drops is a cheat code.'
];

const GAMES = ['Cyber Brick Breaker', 'Galaxy Defender', 'Neon Cyber Snake'];
const ACH_NAMES = ['Wall Shattered', 'Mothership Down', 'Time Traveler', 'Triple Threat', 'Cold Precision'];
const SAFE_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export class ChatSimulator {
  constructor(containerElement) {
    this.container = containerElement;
    this.messages = [];
    this.timer = null;
    this.pendingReplies = new Set();
  }

  init() {
    if (!this.container) return;
    this.messages = [];
    for (let i = 0; i < 4; i++) {
      this._generateRandomMessage();
    }
    this.timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (Math.random() < 0.55) {
        this._generateRandomMessage();
      }
    }, 9000);
  }

  _generateRandomMessage() {
    const npc = NPC_PLAYERS[Math.floor(Math.random() * NPC_PLAYERS.length)];
    const template = CHAT_TEMPLATES[Math.floor(Math.random() * CHAT_TEMPLATES.length)];
    const game = GAMES[Math.floor(Math.random() * GAMES.length)];
    const ach = ACH_NAMES[Math.floor(Math.random() * ACH_NAMES.length)];
    const player = NPC_PLAYERS[Math.floor(Math.random() * NPC_PLAYERS.length)].name;

    const text = template
      .replace('{game}', game)
      .replace('{ach}', ach)
      .replace('{player}', player);

    this.addMessage(npc.name, npc.title, npc.color, text);
  }

  addMessage(author, title, color, text, time = null) {
    const timeStr = time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const safeColor = SAFE_COLOR_RE.test(color || '') ? color : '#00ffff';
    this.messages.push({
      author: String(author || 'Guest').slice(0, 24),
      title: String(title || 'Player').slice(0, 24),
      color: safeColor,
      text: String(text || '').slice(0, 240),
      time: timeStr
    });

    if (this.messages.length > 30) {
      this.messages.shift();
    }
    this.render();
  }

  sendUserMessage(text) {
    if (!text || !text.trim()) return;
    const user = storage.profile;
    this.addMessage(user.username, user.title, '#00ffff', text.trim());

    const replyId = setTimeout(() => {
      this.pendingReplies.delete(replyId);
      const npc = NPC_PLAYERS[Math.floor(Math.random() * NPC_PLAYERS.length)];
      const replies = [
        `Nice run, @${user.username}!`,
        `See you on the Galaxy Defender board, @${user.username}.`,
        `Good luck beating my Brick Breaker score!`,
        `Keep those rewind tokens handy in Cyber Snake.`
      ];
      this.addMessage(npc.name, npc.title, npc.color, replies[Math.floor(Math.random() * replies.length)]);
    }, 2200);
    this.pendingReplies.add(replyId);
  }

  render() {
    if (!this.container || typeof document === 'undefined') return;
    this.container.textContent = '';
    const fragment = document.createDocumentFragment();

    for (const m of this.messages) {
      const row = document.createElement('div');
      row.className = 'chat-msg';

      const timeEl = document.createElement('span');
      timeEl.className = 'chat-time';
      timeEl.textContent = m.time;

      const authorEl = document.createElement('span');
      authorEl.className = 'chat-author';
      authorEl.style.color = m.color;
      authorEl.textContent = `[${m.title}] ${m.author}:`;

      const bodyEl = document.createElement('span');
      bodyEl.className = 'chat-body';
      bodyEl.textContent = m.text;

      row.append(timeEl, authorEl, bodyEl);
      fragment.appendChild(row);
    }

    this.container.appendChild(fragment);
    this.container.scrollTop = this.container.scrollHeight;
  }

  destroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const id of this.pendingReplies) clearTimeout(id);
    this.pendingReplies.clear();
  }
}
