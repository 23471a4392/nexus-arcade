/**
 * Cyber Brick Breaker catalog: brick archetypes, power-up metadata,
 * difficulty presets, and level descriptor parser/validator.
 */

export const BRICK_ARCHETYPES = {
  '.': { code: '.', name: 'Empty', hp: 0, breakable: false, color: null, points: 0 },
  '1': { code: '1', name: 'Neon Cell', hp: 1, breakable: true, color: '#00ffff', points: 100 },
  '2': { code: '2', name: 'Pulse Plate', hp: 2, breakable: true, color: '#00ffcc', points: 180 },
  '3': { code: '3', name: 'Amber Armor', hp: 3, breakable: true, color: '#facc15', points: 260 },
  '4': { code: '4', name: 'Titan Block', hp: 4, breakable: true, color: '#ff8800', points: 360 },
  '5': { code: '5', name: 'Apex Core', hp: 5, breakable: true, color: '#ff007f', points: 480 },
  T: { code: 'T', name: 'TNT Charge', hp: 1, breakable: true, color: '#ff3b30', points: 220, explosive: true, blastRadius: 104 },
  X: { code: 'X', name: 'Steel Bumper', hp: 999, breakable: false, color: '#64748b', points: 0, solid: true },
  M: { code: 'M', name: 'Moving Rail', hp: 2, breakable: true, color: '#a855f7', points: 300, moving: true },
  R: { code: 'R', name: 'Regen Cell', hp: 2, breakable: true, color: '#22c55e', points: 280, regenerates: true, regenDelay: 6.5 },
  P: { code: 'P', name: 'Prism Split', hp: 1, breakable: true, color: '#e879f9', points: 240, dropsBonusBall: true },
  S: { code: 'S', name: 'Phase Brick', hp: 2, breakable: true, color: '#38bdf8', points: 260, phases: true },
  G: { code: 'G', name: 'Gold Crate', hp: 1, breakable: true, color: '#fbbf24', points: 500, guaranteedDrop: true },
  B: { code: 'B', name: 'Boss Node', hp: 6, breakable: true, color: '#f43f5e', points: 650, bossNode: true }
};

export const BREAKER_POWERUPS = [
  { id: 'multiball', code: 'M', title: 'MULTI-BALL x3', color: '#00ffff', weight: 18, duration: 0, desc: 'Splits active ball into a triple volley.' },
  { id: 'lasers', code: 'L', title: 'LASER CANNONS', color: '#ff0055', weight: 14, duration: 10, desc: 'Mounts dual auto-firing cannons on paddle.' },
  { id: 'wide', code: 'W', title: 'WIDE PADDLE', color: '#39ff14', weight: 18, duration: 14, desc: 'Expands paddle catch surface by 45%.' },
  { id: 'fireball', code: 'F', title: 'FIREBALL BURST', color: '#ff8800', weight: 12, duration: 8, desc: 'Balls pierce through breakable bricks.' },
  { id: 'shield', code: 'S', title: 'SAFETY SHIELD', color: '#38bdf8', weight: 14, duration: 0, desc: 'Deploys a one-bounce bottom plasma guard.' },
  { id: 'slow', code: 'T', title: 'SLOW MOTION', color: '#a855f7', weight: 14, duration: 8, desc: 'Slows ball speed to 62% for precision.' },
  { id: 'sticky', code: 'C', title: 'CATCH PADDLE', color: '#facc15', weight: 10, duration: 12, desc: 'Catches ball on contact for aimed re-launch.' },
  { id: 'doubleScore', code: '2', title: 'DOUBLE SCORE', color: '#4ade80', weight: 10, duration: 10, desc: 'Doubles all brick points while active.' },
  { id: 'life', code: '+', title: 'EXTRA LIFE', color: '#fb7185', weight: 4, duration: 0, desc: 'Grants one spare ball (up to 6 lives).' },
  { id: 'narrow', code: 'N', title: 'RISK BONUS 3X', color: '#e879f9', weight: 3, duration: 8, desc: 'Shrinks paddle briefly for 3x points.' }
];

export const BREAKER_DIFFICULTY = {
  easy: { ballSpeedMul: 0.84, paddleWidthMul: 1.18, dropChance: 0.28, lives: 4, scoreMul: 0.85 },
  normal: { ballSpeedMul: 1.0, paddleWidthMul: 1.0, dropChance: 0.21, lives: 3, scoreMul: 1.0 },
  hard: { ballSpeedMul: 1.18, paddleWidthMul: 0.88, dropChance: 0.16, lives: 3, scoreMul: 1.35 },
  arcade: { ballSpeedMul: 1.28, paddleWidthMul: 0.82, dropChance: 0.14, lives: 2, scoreMul: 1.6 }
};

export function getBrickArchetype(code) {
  return BRICK_ARCHETYPES[code] || BRICK_ARCHETYPES['.'];
}

export function validateBrickLevel(level) {
  const errors = [];
  if (!level || typeof level !== 'object') return { valid: false, errors: ['Missing level object'] };
  if (!level.id) errors.push('Missing level id');
  if (!level.name) errors.push('Missing level name');
  if (!Array.isArray(level.grid) || level.grid.length === 0) {
    errors.push('Grid must be a non-empty array of row strings');
    return { valid: false, errors };
  }
  const cols = level.grid[0].length;
  let breakable = 0;
  for (let r = 0; r < level.grid.length; r++) {
    const row = level.grid[r];
    if (typeof row !== 'string' || row.length !== cols) {
      errors.push(`Row ${r} width mismatch`);
      continue;
    }
    for (const ch of row) {
      const def = BRICK_ARCHETYPES[ch];
      if (!def) errors.push(`Unknown brick code "${ch}" at row ${r}`);
      else if (def.breakable) breakable++;
    }
  }
  if (breakable === 0) errors.push('Level contains zero breakable bricks');
  return { valid: errors.length === 0, errors, breakableCount: breakable };
}

export function compileBrickGrid(level, canvasWidth = 800, startY = 62) {
  const grid = level.grid || [];
  const rows = grid.length;
  const cols = grid[0]?.length || 12;
  const gap = cols >= 12 ? 5 : 7;
  const usableW = canvasWidth - 64;
  const brickW = Math.floor((usableW - (cols - 1) * gap) / cols);
  const brickH = rows >= 9 ? 18 : 20;
  const totalW = cols * brickW + (cols - 1) * gap;
  const startX = Math.floor((canvasWidth - totalW) / 2);

  const bricks = [];
  for (let r = 0; r < rows; r++) {
    const rowStr = grid[r];
    for (let c = 0; c < rowStr.length; c++) {
      const def = getBrickArchetype(rowStr[c]);
      if (!def.code || def.code === '.') continue;
      const x = startX + c * (brickW + gap);
      const y = startY + r * (brickH + gap);
      bricks.push({
        row: r,
        col: c,
        x,
        y,
        width: brickW,
        height: brickH,
        type: def.code,
        name: def.name,
        hp: def.hp,
        maxHp: def.hp,
        color: level.palette?.[r % level.palette.length] && def.code === '1'
          ? level.palette[r % level.palette.length]
          : def.color,
        points: def.points,
        breakable: def.breakable,
        solid: Boolean(def.solid),
        explosive: Boolean(def.explosive),
        blastRadius: def.blastRadius || 0,
        moving: Boolean(def.moving),
        moveDir: c % 2 === 0 ? 1 : -1,
        moveMinX: Math.max(20, x - 36),
        moveMaxX: Math.min(canvasWidth - brickW - 20, x + 36),
        regenerates: Boolean(def.regenerates),
        regenDelay: def.regenDelay || 0,
        regenTimer: 0,
        dropsBonusBall: Boolean(def.dropsBonusBall),
        phases: Boolean(def.phases),
        phaseTimer: (r * 0.6 + c * 0.35) % 4,
        phaseSolid: true,
        guaranteedDrop: Boolean(def.guaranteedDrop),
        bossNode: Boolean(def.bossNode)
      });
    }
  }
  return bricks;
}

export function calculateStarRating(level, score, elapsedSec, livesLost) {
  let stars = 1;
  const parScore = level.targetScore || 2500;
  const parTime = level.parTimeSec || 90;
  if (score >= parScore) stars++;
  if (score >= parScore * 1.35 || (elapsedSec <= parTime && livesLost === 0)) stars++;
  return Math.min(3, stars);
}

export function getLevelMetadataSummary(level) {
  const validation = validateBrickLevel(level);
  const counts = {};
  for (const row of level.grid || []) {
    for (const ch of row) {
      if (ch === '.') continue;
      counts[ch] = (counts[ch] || 0) + 1;
    }
  }
  return {
    id: level.id,
    name: level.name,
    world: level.world || 1,
    stage: level.stage || 1,
    breakableCount: validation.breakableCount || 0,
    hasBoss: Boolean(level.boss),
    parTimeSec: level.parTimeSec || 90,
    targetScore: level.targetScore || 2500,
    composition: counts,
    valid: validation.valid
  };
}
