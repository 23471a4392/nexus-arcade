/**
 * Dedicated Canvas2D renderer helpers for Cyber Brick Breaker bricks,
 * shields, power-ups, backgrounds, and HUD banners.
 */

import { drawPaddleSkin, drawBallTrail } from '../../engine/cosmetic-renderer.js';
import { drawBossHealthBar, drawStatusPills, drawComboBadge, drawBanner } from '../../engine/hud-renderer.js';

export function drawBreakerBackground(ctx, width, height, palette = {}) {
  const bg = palette.bg || '#060913';
  const grid = palette.grid || 'rgba(0, 255, 255, 0.055)';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); ctx.stroke();
  }
  for (let y = 0; y <= height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); ctx.stroke();
  }
  ctx.restore();
}

export function drawBreakerBrick(ctx, brick) {
  if (brick.phases && !brick.phaseSolid) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.shadowBlur = brick.solid ? 0 : 7;
  ctx.shadowColor = brick.color;
  ctx.fillStyle = brick.color;
  ctx.fillRect(brick.x, brick.y, brick.width, brick.height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(brick.x + 2, brick.y + 2, brick.width - 4, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(brick.x + 1, brick.y + brick.height - 3, brick.width - 2, 2);

  if (brick.solid) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
  } else if (brick.explosive) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', brick.x + brick.width / 2, brick.y + brick.height / 2 + 0.5);
  } else if (brick.guaranteedDrop) {
    ctx.fillStyle = '#071019';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', brick.x + brick.width / 2, brick.y + brick.height / 2 + 0.5);
  } else if (brick.dropsBonusBall) {
    ctx.fillStyle = '#071019';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('●', brick.x + brick.width / 2, brick.y + brick.height / 2 + 0.5);
  } else if (brick.regenerates) {
    ctx.fillStyle = '#052e16';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', brick.x + brick.width / 2, brick.y + brick.height / 2 + 0.5);
  } else if (brick.hp > 1) {
    ctx.fillStyle = '#071019';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(brick.hp), brick.x + brick.width / 2, brick.y + brick.height / 2 + 0.5);
  }
  ctx.restore();
}

export function drawBreakerFrame(ctx, state) {
  const { width, height, bricks, paddle, balls, powerups, lasers, boss, skinIds = {} } = state;
  drawBreakerBackground(ctx, width, height, state.palette);

  if (state.bottomShield) {
    ctx.save();
    ctx.fillStyle = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#38bdf8';
    ctx.fillRect(0, height - 5, width, 5);
    ctx.restore();
  }

  for (const brick of bricks) drawBreakerBrick(ctx, brick);
  if (boss && boss.alive) boss.draw(ctx);

  for (const p of powerups) {
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = p.color || '#facc15';
    ctx.fillStyle = p.color || '#facc15';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050810';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.label || '?', p.x, p.y + 0.5);
    ctx.restore();
  }

  for (const l of lasers) {
    ctx.save();
    ctx.fillStyle = '#ff0055';
    ctx.shadowBlur = 6;
    ctx.shadowColor = '#ff0055';
    ctx.fillRect(l.x - 2, l.y, 4, 14);
    ctx.restore();
  }

  drawPaddleSkin(ctx, paddle.x, paddle.y, paddle.width, paddle.height, skinIds.paddleSkin, {
    flashing: paddle.flashTimer > 0,
    hasLasers: paddle.hasLasers,
    sticky: paddle.stickyTimeLeft > 0
  });

  for (const b of balls) {
    drawBallTrail(ctx, b.trail || [], b.radius, skinIds.ballTrail, b.fireballTimeLeft > 0);
    ctx.save();
    ctx.shadowBlur = 12;
    ctx.shadowColor = b.fireballTimeLeft > 0 ? '#ff8800' : '#ffffff';
    ctx.fillStyle = b.fireballTimeLeft > 0 ? '#ff5500' : '#ffffff';
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (boss && boss.alive) {
    drawBossHealthBar(ctx, width, boss.name, boss.hp, boss.maxHp, boss.color);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`STAGE ${state.stage}/${state.maxStages}`, 20, 26);
  ctx.fillText(`LIVES: ${state.lives}`, 140, 26);
  drawComboBadge(ctx, 240, 26, state.combo);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE: ${state.score.toLocaleString()}`, width - 20, 26);

  if (state.pills && state.pills.length > 0) {
    drawStatusPills(ctx, 20, 38, state.pills);
  }

  if (state.banner) {
    drawBanner(ctx, width, height, state.banner.title, state.banner.subtitle, state.banner.accent);
  }
}
