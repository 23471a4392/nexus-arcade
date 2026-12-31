/**
 * Cyber Brick Breaker challenge modes & modifiers:
 * Speedrun, One-Ball Ironman, Endless Surge, Zero-Drop Purist, and TNT Fiesta.
 */

export const BREAKER_CHALLENGES = [
  {
    id: 'standard_campaign',
    name: 'Standard Campaign',
    desc: 'Clear all 50 stages across 10 sectors with full power-ups and bosses.',
    modifiers: { lives: 3, speedMul: 1.0, dropChance: 0.21, timeLimitSec: 0, scoreMul: 1.0 }
  },
  {
    id: 'one_ball_ironman',
    name: 'One-Ball Ironman',
    desc: 'Single life, no extra-life drops, 2x score multiplier on every brick.',
    modifiers: { lives: 1, speedMul: 1.08, dropChance: 0.16, allowLifeDrop: false, scoreMul: 2.0 }
  },
  {
    id: 'speedrun_blitz',
    name: 'Speedrun Blitz',
    desc: 'Clear each stage within 45 seconds before the sector timer runs dry.',
    modifiers: { lives: 3, speedMul: 1.24, dropChance: 0.25, timeLimitSec: 45, scoreMul: 1.65 }
  },
  {
    id: 'zero_drop_purist',
    name: 'Purist Cabinet',
    desc: 'No power-up capsules drop — pure paddle angle skill and rebounds.',
    modifiers: { lives: 3, speedMul: 1.05, dropChance: 0.0, timeLimitSec: 0, scoreMul: 1.5 }
  },
  {
    id: 'tnt_fiesta',
    name: 'TNT Fiesta',
    desc: 'Extra explosive bricks and faster multi-ball drops for massive combos.',
    modifiers: { lives: 4, speedMul: 1.12, dropChance: 0.34, tntBoost: true, scoreMul: 1.25 }
  },
  {
    id: 'endless_surge',
    name: 'Endless Surge',
    desc: 'Stages loop infinitely with ramping ball velocity and bonus score scaling.',
    modifiers: { lives: 3, speedMul: 1.0, dropChance: 0.22, endless: true, speedStepPerStage: 0.04, scoreMul: 1.2 }
  }
];

export function getBreakerChallenge(id) {
  return BREAKER_CHALLENGES.find(c => c.id === id) || BREAKER_CHALLENGES[0];
}

export function applyChallengeModifiers(baseConfig, challengeId, stageNumber = 1) {
  const challenge = getBreakerChallenge(challengeId);
  const m = challenge.modifiers;
  const speedRamp = m.endless ? 1 + (Math.max(1, stageNumber) - 1) * (m.speedStepPerStage || 0) : 1;
  return {
    ...baseConfig,
    challengeId: challenge.id,
    lives: m.lives,
    ballSpeedMul: (baseConfig.ballSpeedMul ?? 1) * m.speedMul * speedRamp,
    dropChance: m.dropChance,
    allowLifeDrop: m.allowLifeDrop !== false,
    timeLimitSec: m.timeLimitSec || 0,
    scoreMul: (baseConfig.scoreMul ?? 1) * m.scoreMul,
    endless: Boolean(m.endless),
    tntBoost: Boolean(m.tntBoost)
  };
}

export function evaluateChallengeResult(challengeId, runSummary) {
  const challenge = getBreakerChallenge(challengeId);
  const score = runSummary?.score || 0;
  const cleared = Boolean(runSummary?.victory);
  const time = runSummary?.elapsedSec || 0;

  let medal = 'none';
  if (challengeId === 'speedrun_blitz') {
    if (cleared && time <= 180) medal = 'gold';
    else if (cleared && time <= 260) medal = 'silver';
    else if (cleared) medal = 'bronze';
  } else if (challengeId === 'one_ball_ironman') {
    if (score >= 40000) medal = 'gold';
    else if (score >= 22000) medal = 'silver';
    else if (score >= 10000) medal = 'bronze';
  } else {
    if (score >= 35000) medal = 'gold';
    else if (score >= 18000) medal = 'silver';
    else if (score >= 8000) medal = 'bronze';
  }

  return {
    challengeId: challenge.id,
    medal,
    bonusCoins: medal === 'gold' ? 500 : medal === 'silver' ? 280 : medal === 'bronze' ? 120 : 0
  };
}

export function convertBricksForTntFiesta(bricks, everyN = 5) {
  return bricks.map((b, idx) => {
    if (!b.breakable || b.solid || b.explosive) return b;
    if ((idx + 1) % everyN === 0) {
      return {
        ...b,
        type: 'T',
        name: 'TNT Charge',
        hp: 1,
        maxHp: 1,
        color: '#ff3b30',
        explosive: true,
        blastRadius: 108,
        points: 220
      };
    }
    return b;
  });
}
