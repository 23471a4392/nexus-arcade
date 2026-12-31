/**
 * Cosmetic skin definitions & Canvas2D renderers for equipped shop items
 * across Cyber Brick Breaker, Galaxy Defender, and Neon Cyber Snake.
 */

export const PADDLE_SKINS = {
  paddle_cyan: { fill: '#00ffff', trim: '#0b1626', glow: '#00ffff' },
  paddle_plasma: { fill: '#3b82f6', trim: '#dbeafe', glow: '#60a5fa' },
  paddle_solar: { fill: '#f59e0b', trim: '#fef08a', glow: '#fb923c' },
  paddle_emerald: { fill: '#10b981', trim: '#d1fae5', glow: '#34d399' }
};

export const SHIP_SKINS = {
  ship_viper: { hull: '#00ffff', accent: '#ffffff', engine: '#38bdf8' },
  ship_stealth: { hull: '#475569', accent: '#c084fc', engine: '#a855f7' },
  ship_phoenix: { hull: '#f59e0b', accent: '#fef08a', engine: '#ef4444' },
  ship_valkyrie: { hull: '#e2e8f0', accent: '#34d399', engine: '#22d3ee' }
};

export const SNAKE_SKINS = {
  snake_emerald: { head: '#39ff14', bodyRgb: [0, 255, 170], glow: '#39ff14' },
  snake_amber: { head: '#facc15', bodyRgb: [255, 176, 0], glow: '#facc15' },
  snake_crimson: { head: '#fb7185', bodyRgb: [255, 45, 85], glow: '#ff2d55' },
  snake_prism: { head: '#ffffff', prism: true, glow: '#00ffff' }
};

export const BALL_TRAILS = {
  trail_spark: { color: 'rgba(0, 255, 255, ', shape: 'circle' },
  trail_comet: { color: 'rgba(250, 204, 21, ', shape: 'circle' },
  trail_glitch: { color: 'rgba(232, 121, 249, ', shape: 'square' }
};

export function drawPaddleSkin(ctx, x, y, width, height, skinId = 'paddle_cyan', state = {}) {
  const skin = PADDLE_SKINS[skinId] || PADDLE_SKINS.paddle_cyan;
  const fill = state.flashing ? '#ffffff' : state.hasLasers ? '#ff0055' : state.sticky ? '#facc15' : skin.fill;
  const glow = state.flashing ? '#ffffff' : skin.glow;

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowBlur = 14;
  ctx.shadowColor = glow;
  ctx.fillStyle = fill;
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.fillStyle = skin.trim;
  ctx.fillRect(-width / 2 + 8, -2, width - 16, 4);
  if (state.hasLasers) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-width / 2 + 4, -height / 2 - 5, 5, 6);
    ctx.fillRect(width / 2 - 9, -height / 2 - 5, 5, 6);
  }
  ctx.restore();
}

export function drawShipSkin(ctx, x, y, width, height, skinId = 'ship_viper', thrusterPulse = 0) {
  const skin = SHIP_SKINS[skinId] || SHIP_SKINS.ship_viper;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowBlur = 12;
  ctx.shadowColor = skin.hull;
  ctx.fillStyle = skin.hull;
  ctx.beginPath();
  ctx.moveTo(0, -height / 2);
  ctx.lineTo(-width / 2, height / 2);
  ctx.lineTo(0, height / 4);
  ctx.lineTo(width / 2, height / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = skin.accent;
  ctx.fillRect(-3, -height * 0.18, 6, height * 0.35);

  ctx.fillStyle = skin.engine;
  const flameH = 5 + Math.sin(thrusterPulse * 20) * 2.5;
  ctx.fillRect(-4, height * 0.25, 8, flameH);
  ctx.restore();
}

export function drawSnakeSegmentSkin(ctx, seg, idx, total, cellSize, dir, skinId = 'snake_emerald') {
  const skin = SNAKE_SKINS[skinId] || SNAKE_SKINS.snake_emerald;
  const sx = seg.x * cellSize + 2;
  const sy = seg.y * cellSize + 2;
  const sz = cellSize - 4;
  ctx.save();
  if (idx === 0) {
    ctx.shadowBlur = 14;
    ctx.shadowColor = skin.glow;
    ctx.fillStyle = skin.head;
    ctx.fillRect(sx, sy, sz, sz);
    ctx.fillStyle = '#050810';
    const eyeX = dir.x > 0 ? sz - 8 : dir.x < 0 ? 4 : 6;
    const eyeY = dir.y > 0 ? sz - 8 : dir.y < 0 ? 4 : 6;
    ctx.fillRect(sx + eyeX, sy + eyeY, 4, 4);
  } else if (skin.prism) {
    const hue = (idx * 22) % 360;
    ctx.fillStyle = `hsl(${hue}, 95%, 60%)`;
    ctx.fillRect(sx, sy, sz, sz);
  } else {
    const [r, g, b] = skin.bodyRgb;
    const alpha = Math.max(0.32, 1 - (idx / Math.max(1, total)) * 0.65);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.fillRect(sx, sy, sz, sz);
  }
  ctx.restore();
}

export function drawBallTrail(ctx, trail, radius, trailId = 'trail_spark', fireball = false) {
  const def = BALL_TRAILS[trailId] || BALL_TRAILS.trail_spark;
  const prefix = fireball ? 'rgba(255, 136, 0, ' : def.color;
  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    const ratio = (i + 1) / trail.length;
    const r = radius * ratio * 0.85;
    ctx.fillStyle = `${prefix}${(ratio * 0.3).toFixed(3)})`;
    if (def.shape === 'square') {
      ctx.fillRect(pt.x - r, pt.y - r, r * 2, r * 2);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
