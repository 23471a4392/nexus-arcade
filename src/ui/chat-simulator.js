/**
 * Nexus Arcade - Simulated Live Arcade Chatroom & Community Feed
 * Emulates active players sharing highscores, chatting, challenging, and congratulating
 */

import { storage } from '../engine/storage.js';

const NPC_PLAYERS = [
  { name: 'VortexPilot_99', title: 'Ace Navigator', color: '#00ffff' },
  { name: 'CyberKunoichi', title: 'Shadow Master', color: '#ff0077' },
  { name: 'MatrixOverlord', title: 'Grandmaster', color: '#39ff14' },
  { name: 'DriftQueen', title: 'Speed Demon', color: '#ffaa00' },
  { name: 'TeslaCommander', title: 'Core Guardian', color: '#bf00ff' },
  { name: 'NeonGhost', title: 'Cipher Hunter', color: '#00ffaa' }
];

const CHAT_TEMPLATES = [
  "Just smashed my personal best on {game}! 🔥",
  "Has anyone unlocked the {ach} achievement yet?",
  "The boss on wave 20 is insane! What's your turret setup?",
  "That drift combo in Neon Racer feels so good!",
  "GG to {player} for reaching rank #1 today!",
  "Grappling hook physics in Shadow Runner are so smooth!",
  "Tip: Save your EMP blast for the second boss phase in Vortex Odyssey!"
];

const GAMES = ['Vortex Odyssey', 'Shadow Runner', 'Quantum Block', 'Neon Racer', 'Nexus Protocol', 'Dungeon of Ciphers'];
const ACH_NAMES = ['Full Arsenal', 'Tokyo Drift Master', 'Deep Mind Defeated', 'Cipher Overlord'];

export class ChatSimulator {
  constructor(containerElement) {
    this.container = containerElement;
    this.messages = [];
    this.timer = null;
  }

  init() {
    if (!this.container) return;

    // Seed initial historical chat
    for (let i = 0; i < 4; i++) {
      this._generateRandomMessage();
    }

    // Interval for simulated player messages
    this.timer = setInterval(() => {
      if (Math.random() < 0.6) {
        this._generateRandomMessage();
      }
    }, 8000);
  }

  _generateRandomMessage() {
    const npc = NPC_PLAYERS[Math.floor(Math.random() * NPC_PLAYERS.length)];
    const template = CHAT_TEMPLATES[Math.floor(Math.random() * CHAT_TEMPLATES.length)];
    const randomGame = GAMES[Math.floor(Math.random() * GAMES.length)];
    const randomAch = ACH_NAMES[Math.floor(Math.random() * ACH_NAMES.length)];
    const randomPlayer = NPC_PLAYERS[Math.floor(Math.random() * NPC_PLAYERS.length)].name;

    const text = template
      .replace('{game}', randomGame)
      .replace('{ach}', randomAch)
      .replace('{player}', randomPlayer);

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.addMessage(npc.name, npc.title, npc.color, text, time);
  }

  addMessage(author, title, color, text, time = null) {
    const timeStr = time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgObj = { author, title, color, text, time: timeStr };
    this.messages.push(msgObj);

    if (this.messages.length > 30) {
      this.messages.shift();
    }

    this.render();
  }

  sendUserMessage(text) {
    if (!text || !text.trim()) return;
    const user = storage.profile;
    this.addMessage(user.username, user.title, '#00ffff', text.trim());

    // NPC auto-reply after a short delay
    setTimeout(() => {
      const npc = NPC_PLAYERS[Math.floor(Math.random() * NPC_PLAYERS.length)];
      const replies = [
        `Nice move, @${user.username}!`,
        `Totally agree @${user.username}!`,
        `Let's duel on Quantum Block!`,
        `Good luck out there in the Matrix!`
      ];
      this.addMessage(npc.name, npc.title, npc.color, replies[Math.floor(Math.random() * replies.length)]);
    }, 2500);
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = this.messages.map(m => `
      <div class="chat-msg">
        <span class="chat-time">${m.time}</span>
        <span class="chat-author" style="color: ${m.color}">[${m.title}] ${m.author}:</span>
        <span class="chat-body">${this._escapeHTML(m.text)}</span>
      </div>
    `).join('');
    this.container.scrollTop = this.container.scrollHeight;
  }

  _escapeHTML(str) {
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  destroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
