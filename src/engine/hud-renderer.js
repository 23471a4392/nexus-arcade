/**
 * Shared Canvas2D HUD widgets for all 3 games: bars, boss meters,
 * active power-up pills, combo badges, and centered callout banners.
 */

export function drawProgressBar(ctx, x, y, width, height, ratio, options = {}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const bg = options.bgColor || 'rgba(10, 16, 30, 0.72)';
  const fill = options.fillColor || '#00ffff';
  const border = options.borderColor || 'rgba(255, 255, 255, 0.4)';

  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * clamped), Math.max(0, height - 2));
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  if (options.label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.label, x + width / 2, y + height / 2 + 0.5);
  }
  ctx.restore();
}

export function drawBossHealthBar(ctx, width, name, hp, maxHp, color = '#ff0055') {
  const barW = Math.min(420, width - 120);
  const barH = 14;
  const x = (width - barW) / 2;
  const y = 44;
  const ratio = maxHp > 0 ? hp / maxHp : 0;

  ctx.save();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(name.toUpperCase(), width / 2, y - 6);
  drawProgressBar(ctx, x, y, barW, barH, ratio, {
    fillColor: color,
    borderColor: color,
    label: `${Math.max(0, Math.round(hp))} / ${maxHp}`
  });
  ctx.restore();
}

export function drawStatusPills(ctx, x, y, pills = []) {
  ctx.save();
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let cursorX = x;
  for (const pill of pills) {
    if (!pill || !pill.label) continue;
    const textW = ctx.measureText(pill.label).width;
    const pillW = textW + 14;
    ctx.fillStyle = 'rgba(10, 16, 30, 0.8)';
    ctx.strokeStyle = pill.color || '#00ffff';
    ctx.lineWidth = 1;
    ctx.fillRect(cursorX, y, pillW, 20);
    ctx.strokeRect(cursorX + 0.5, y + 0.5, pillW - 1, 19);
    ctx.fillStyle = pill.color || '#00ffff';
    ctx.fillText(pill.label, cursorX + 7, y + 10.5);
    cursorX += pillW + 8;
  }
  ctx.restore();
}

export function drawBanner(ctx, width, height, title, subtitle = '', accent = '#39ff14') {
  ctx.save();
  const boxW = Math.min(480, width - 60);
  const boxH = subtitle ? 86 : 58;
  const x = (width - boxW) / 2;
  const y = (height - boxH) / 2;

  ctx.fillStyle = 'rgba(6, 10, 22, 0.86)';
  ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, boxW, boxH);

  ctx.fillStyle = accent;
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? y + 32 : y + boxH / 2);

  if (subtitle) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.fillText(subtitle, width / 2, y + 62);
  }
  ctx.restore();
}

export function drawComboBadge(ctx, x, y, combo) {
  if (!combo || combo < 2) return;
  const color = combo >= 15 ? '#ff007f' : combo >= 8 ? '#facc15' : '#39ff14';
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowBlur = 10;
  ctx.shadowColor = color;
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`COMBO x${combo}`, x, y);
  ctx.restore();
}

export function drawRadialTimer(ctx, cx, cy, radius, ratio, color = '#00ffff') {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + clamped * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
