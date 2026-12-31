/**
 * Nexus Arcade - In-Browser Level Editor & Custom Stage Builder
 * Features: Grid Snapping, Brush Palettes, Direct Test Play Sandbox, Share Code Exporter
 */

import { storage } from '../engine/storage.js';
import { sound } from '../engine/audio.js';

export class LevelEditor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;

    this.gridSize = 32;
    this.selectedTool = 'platform'; // 'platform', 'hazard', 'anchor', 'coin', 'drone', 'eraser'
    this.entities = [];
    this.history = [];
    this.panX = 0;
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
  }

  setTool(toolName) {
    this.selectedTool = toolName;
    sound.playClick();
  }

  addEntityAt(screenX, screenY) {
    const worldX = Math.floor((screenX - this.panX) / this.gridSize) * this.gridSize;
    const worldY = Math.floor(screenY / this.gridSize) * this.gridSize;

    if (this.selectedTool === 'eraser') {
      this.entities = this.entities.filter(e => !(e.x === worldX && e.y === worldY));
    } else {
      // Remove existing item at exact grid coordinate
      this.entities = this.entities.filter(e => !(e.x === worldX && e.y === worldY));
      this.entities.push({
        type: this.selectedTool,
        x: worldX,
        y: worldY,
        width: this.gridSize,
        height: this.gridSize
      });
      sound.playClick();
    }
  }

  exportLevelCode() {
    const data = {
      name: 'Custom Sector ' + Math.floor(Math.random() * 100),
      createdAt: new Date().toISOString(),
      entities: this.entities
    };
    return btoa(JSON.stringify(data));
  }

  importLevelCode(base64Str) {
    try {
      const decoded = JSON.parse(atob(base64Str));
      if (decoded && Array.isArray(decoded.entities)) {
        this.entities = decoded.entities;
        sound.playPowerup();
        return true;
      }
    } catch (e) {
      console.error('Invalid level code:', e);
    }
    return false;
  }

  clear() {
    this.entities = [];
    sound.playClick();
  }

  draw() {
    this.ctx.fillStyle = '#0a0d18';
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Draw Grid
    this.ctx.strokeStyle = 'rgba(0, 255, 255, 0.08)';
    this.ctx.lineWidth = 1;
    for (let x = this.panX % this.gridSize; x < this.width; x += this.gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.height);
      this.ctx.stroke();
    }
    for (let y = 0; y < this.height; y += this.gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.width, y);
      this.ctx.stroke();
    }

    // Draw Entities
    for (const e of this.entities) {
      const sx = e.x + this.panX;
      const sy = e.y;

      if (e.type === 'platform') {
        this.ctx.fillStyle = '#1e293b';
        this.ctx.strokeStyle = '#00ffff';
        this.ctx.fillRect(sx, sy, e.width, e.height);
        this.ctx.strokeRect(sx, sy, e.width, e.height);
      } else if (e.type === 'hazard') {
        this.ctx.fillStyle = '#ff0055';
        this.ctx.fillRect(sx, sy, e.width, e.height);
      } else if (e.type === 'anchor') {
        this.ctx.fillStyle = '#ffaa00';
        this.ctx.beginPath();
        this.ctx.arc(sx + e.width / 2, sy + e.height / 2, 8, 0, Math.PI * 2);
        this.ctx.fill();
      } else if (e.type === 'coin') {
        this.ctx.fillStyle = '#00ffff';
        this.ctx.beginPath();
        this.ctx.arc(sx + e.width / 2, sy + e.height / 2, 6, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }
}
