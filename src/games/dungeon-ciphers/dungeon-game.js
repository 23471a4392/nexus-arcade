/**
 * Dungeon of Ciphers - Turn-Based Roguelike Deckbuilder & Grid Crawler
 * Features: Cellular Dungeon Generator, Fog of War, Card Battle Combat, A* Pathfinding
 */

import { BaseGame, GameState } from '../../engine/game-engine.js';
import { Vec2, MathUtils } from '../../engine/math.js';
import { input } from '../../engine/input.js';
import { sound } from '../../engine/audio.js';
import { particles } from '../../engine/particles.js';
import { storage } from '../../engine/storage.js';
import { progression } from '../../engine/progression.js';

const TILE_SIZE = 32;
const MAP_WIDTH = 28;
const MAP_HEIGHT = 20;

export class DungeonCiphers extends BaseGame {
  constructor(canvas, options = {}) {
    super('dungeon-ciphers', canvas, { bgmTheme: 'dungeon', ...options });

    this.floor = 1;
    this.map = []; // 0: Wall, 1: Floor, 2: Stairs, 3: Chest
    this.fog = []; // true = visible, false = hidden

    this.player = {
      gridX: 5,
      gridY: 5,
      hp: 80,
      maxHp: 80,
      block: 0,
      energy: 3,
      maxEnergy: 3,
      keys: 0
    };

    this.deck = [
      { id: 'strike', name: 'Strike', cost: 1, type: 'attack', value: 14, desc: 'Deal 14 DMG', color: '#ff3366' },
      { id: 'strike', name: 'Strike', cost: 1, type: 'attack', value: 14, desc: 'Deal 14 DMG', color: '#ff3366' },
      { id: 'defend', name: 'Nano Shield', cost: 1, type: 'defend', value: 10, desc: 'Gain 10 Block', color: '#00ffff' },
      { id: 'defend', name: 'Nano Shield', cost: 1, type: 'defend', value: 10, desc: 'Gain 10 Block', color: '#00ffff' },
      { id: 'lightning', name: 'EMP Arc', cost: 2, type: 'attack', value: 28, desc: 'Deal 28 DMG', color: '#ffff00' },
      { id: 'heal', name: 'Cyber Patch', cost: 1, type: 'heal', value: 16, desc: 'Heal 16 HP', color: '#00ff88' },
      { id: 'overclock', name: 'Overclock', cost: 0, type: 'energy', value: 2, desc: '+2 Energy', color: '#ff00ff' }
    ];

    this.hand = [];
    this.discardPile = [];
    this.drawPile = [];
    this.selectedCardIdx = -1;

    this.monsters = [];
    this.combatTarget = null;
    this.turnState = 'PLAYER_MOVE'; // 'PLAYER_MOVE', 'CARD_COMBAT', 'ENEMY_TURN'
  }

  start() {
    super.start();
    this.floor = 1;
    this.score = 0;
    this.player.hp = 80;
    this.player.block = 0;
    this.player.keys = 0;
    this._generateFloor();
  }

  _generateFloor() {
    this.map = Array(MAP_HEIGHT).fill(null).map(() => Array(MAP_WIDTH).fill(0));
    this.fog = Array(MAP_HEIGHT).fill(null).map(() => Array(MAP_WIDTH).fill(false));
    this.monsters = [];

    // Carve 5-7 rooms
    const rooms = [];
    const numRooms = MathUtils.randomInt(5, 7);

    for (let r = 0; r < numRooms; r++) {
      const rw = MathUtils.randomInt(4, 7);
      const rh = MathUtils.randomInt(4, 6);
      const rx = MathUtils.randomInt(2, MAP_WIDTH - rw - 2);
      const ry = MathUtils.randomInt(2, MAP_HEIGHT - rh - 2);

      rooms.push({ x: rx, y: ry, w: rw, h: rh });
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          this.map[y][x] = 1; // Floor
        }
      }
    }

    // Connect rooms with corridors
    for (let i = 0; i < rooms.length - 1; i++) {
      const r1 = rooms[i];
      const r2 = rooms[i + 1];
      const c1x = Math.floor(r1.x + r1.w / 2);
      const c1y = Math.floor(r1.y + r1.h / 2);
      const c2x = Math.floor(r2.x + r2.w / 2);
      const c2y = Math.floor(r2.y + r2.h / 2);

      let cx = c1x, cy = c1y;
      while (cx !== c2x) {
        this.map[cy][cx] = 1;
        cx += cx < c2x ? 1 : -1;
      }
      while (cy !== c2y) {
        this.map[cy][cx] = 1;
        cy += cy < c2y ? 1 : -1;
      }
    }

    // Place Player in Room 0
    const startRoom = rooms[0];
    this.player.gridX = Math.floor(startRoom.x + startRoom.w / 2);
    this.player.gridY = Math.floor(startRoom.y + startRoom.h / 2);

    // Place Stairs in Last Room
    const endRoom = rooms[rooms.length - 1];
    const sx = Math.floor(endRoom.x + endRoom.w / 2);
    const sy = Math.floor(endRoom.y + endRoom.h / 2);
    this.map[sy][sx] = 2; // Stairs

    // Place Monsters in intermediate rooms
    for (let i = 1; i < rooms.length; i++) {
      const rm = rooms[i];
      const mx = Math.floor(rm.x + rm.w / 2);
      const my = Math.floor(rm.y + rm.h / 2);

      const isBoss = this.floor % 5 === 0 && i === rooms.length - 1;
      this.monsters.push({
        gridX: mx,
        gridY: my,
        hp: isBoss ? 160 : 35 + this.floor * 8,
        maxHp: isBoss ? 160 : 35 + this.floor * 8,
        dmg: isBoss ? 20 : 8 + this.floor * 2,
        name: isBoss ? 'Cipher Golem' : 'Cyber Ghoul',
        isBoss: isBoss,
        intent: 'ATTACK'
      });
    }

    this._updateFog();
    this._initDeck();
  }

  _initDeck() {
    this.drawPile = [...this.deck].sort(() => Math.random() - 0.5);
    this.discardPile = [];
    this.hand = [];
    this._drawCards(4);
    this.player.energy = this.player.maxEnergy;
    this.player.block = 0;
  }

  _drawCards(count) {
    for (let i = 0; i < count; i++) {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) break;
        this.drawPile = [...this.discardPile].sort(() => Math.random() - 0.5);
        this.discardPile = [];
      }
      if (this.drawPile.length > 0) {
        this.hand.push(this.drawPile.pop());
      }
    }
  }

  _updateFog() {
    const viewRadius = 4;
    for (let dy = -viewRadius; dy <= viewRadius; dy++) {
      for (let dx = -viewRadius; dx <= viewRadius; dx++) {
        const x = this.player.gridX + dx;
        const y = this.player.gridY + dy;
        if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
          if (Math.hypot(dx, dy) <= viewRadius) {
            this.fog[y][x] = true;
          }
        }
      }
    }
  }

  update(dt) {
    if (this.turnState === 'PLAYER_MOVE') {
      let moved = false;
      let nx = this.player.gridX;
      let ny = this.player.gridY;

      if (input.isActionJustPressed('left')) { nx--; moved = true; }
      else if (input.isActionJustPressed('right')) { nx++; moved = true; }
      else if (input.isActionJustPressed('up')) { ny--; moved = true; }
      else if (input.isActionJustPressed('down')) { ny++; moved = true; }

      if (moved && nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT) {
        // Check monster in tile
        const targetMonster = this.monsters.find(m => m.gridX === nx && m.gridY === ny);
        if (targetMonster) {
          // Engage combat
          this.combatTarget = targetMonster;
          this.turnState = 'CARD_COMBAT';
          sound.playHit();
          return;
        }

        // Check Wall collision
        if (this.map[ny][nx] !== 0) {
          this.player.gridX = nx;
          this.player.gridY = ny;
          this._updateFog();
          sound.playClick();

          // Check Stairs
          if (this.map[ny][nx] === 2) {
            this.floor++;
            sound.playVictory();
            this.addScore(1000);
            progression.unlockAchievement('dc_floor_5');
            this._generateFloor();
            return;
          }
        }
      }
    } else if (this.turnState === 'CARD_COMBAT') {
      // Select Card via 1-4 keys or Mouse/Touch click
      for (let i = 0; i < 5; i++) {
        if (input.isActionJustPressed('action' + (i + 1)) || input.keys.get(`Digit${i + 1}`)) {
          if (this.hand[i]) {
            this._playCard(i);
            break;
          }
        }
      }

      // End turn on Space / Action 3
      if (input.isActionJustPressed('action3')) {
        this._endPlayerTurn();
      }
    }
  }

  _playCard(index) {
    const card = this.hand[index];
    if (!card || this.player.energy < card.cost) return;

    this.player.energy -= card.cost;
    this.hand.splice(index, 1);
    this.discardPile.push(card);
    sound.playLaser(800, 300, 0.1);

    if (card.type === 'attack' && this.combatTarget) {
      this.combatTarget.hp -= card.value;
      particles.createExplosion(this.combatTarget.gridX * TILE_SIZE + 16, this.combatTarget.gridY * TILE_SIZE + 16, 20, card.color);

      if (this.combatTarget.hp <= 0) {
        this.addScore(this.combatTarget.isBoss ? 2500 : 400);
        if (this.combatTarget.isBoss) progression.unlockAchievement('dc_boss_slayer');
        this.monsters = this.monsters.filter(m => m !== this.combatTarget);
        this.combatTarget = null;
        this.turnState = 'PLAYER_MOVE';
        sound.playVictory();
        return;
      }
    } else if (card.type === 'defend') {
      this.player.block += card.value;
    } else if (card.type === 'heal') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + card.value);
    } else if (card.type === 'energy') {
      this.player.energy += card.value;
    }
  }

  _endPlayerTurn() {
    this.turnState = 'ENEMY_TURN';
    // Enemy attack logic
    if (this.combatTarget) {
      const dmg = Math.max(0, this.combatTarget.dmg - this.player.block);
      this.player.block = Math.max(0, this.player.block - this.combatTarget.dmg);
      this.player.hp -= dmg;
      sound.playHit();
      this.camera.addTrauma(0.3);

      if (this.player.hp <= 0) {
        this.setGameOver();
        return;
      }
    }

    // Reset turn
    this.player.energy = this.player.maxEnergy;
    this.player.block = 0;
    this._drawCards(2);
    this.turnState = this.combatTarget ? 'CARD_COMBAT' : 'PLAYER_MOVE';
  }

  draw(ctx) {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, this.width, this.height);

    const offsetX = Math.floor((this.width - MAP_WIDTH * TILE_SIZE) / 2);
    const offsetY = 30;

    // Draw Map Tiles
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (!this.fog[y][x]) continue; // Fog of war hides tile

        const px = offsetX + x * TILE_SIZE;
        const py = offsetY + y * TILE_SIZE;
        const tile = this.map[y][x];

        if (tile === 1) {
          ctx.fillStyle = '#111726';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#1b233a';
          ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
        } else if (tile === 2) {
          ctx.fillStyle = '#39ff14';
          ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        }
      }
    }

    // Draw Monsters
    for (const m of this.monsters) {
      if (!this.fog[m.gridY][m.gridX]) continue;
      const px = offsetX + m.gridX * TILE_SIZE;
      const py = offsetY + m.gridY * TILE_SIZE;

      ctx.fillStyle = m.isBoss ? '#ff0055' : '#ff4444';
      ctx.shadowBlur = 8;
      ctx.shadowColor = ctx.fillStyle;
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);

      // Monster HP text
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${m.hp} HP`, px + TILE_SIZE / 2, py - 2);
    }

    // Draw Player
    const ppx = offsetX + this.player.gridX * TILE_SIZE;
    const ppy = offsetY + this.player.gridY * TILE_SIZE;
    ctx.fillStyle = '#00ffff';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00ffff';
    ctx.fillRect(ppx + 6, ppy + 6, TILE_SIZE - 12, TILE_SIZE - 12);

    // Draw Cards Hand if in combat
    if (this.turnState === 'CARD_COMBAT') {
      const cardW = 90, cardH = 120;
      const startX = (this.width - this.hand.length * (cardW + 10)) / 2;
      const cardY = this.height - 140;

      this.hand.forEach((card, idx) => {
        const cx = startX + idx * (cardW + 10);
        ctx.fillStyle = '#0a101d';
        ctx.strokeStyle = card.color;
        ctx.lineWidth = 2;
        ctx.fillRect(cx, cardY, cardW, cardH);
        ctx.strokeRect(cx, cardY, cardW, cardH);

        ctx.fillStyle = card.color;
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(card.name, cx + cardW / 2, cardY + 20);

        ctx.fillStyle = '#ffffff';
        ctx.font = '10px monospace';
        ctx.fillText(card.desc, cx + cardW / 2, cardY + 50);

        ctx.fillStyle = '#ffff00';
        ctx.fillText(`⚡ ${card.cost}`, cx + cardW / 2, cardY + cardH - 12);
      });
    }

    // Draw HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`FLOOR: ${this.floor}`, 20, 24);
    ctx.fillText(`HP: ${this.player.hp}/${this.player.maxHp}`, 130, 24);
    ctx.fillText(`BLOCK: ${this.player.block}`, 240, 24);
    ctx.fillText(`ENERGY: ${this.player.energy}/${this.player.maxEnergy}`, 340, 24);
  }
}
