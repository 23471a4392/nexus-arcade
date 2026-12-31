/**
 * Optional attract-mode autopilot / assist bot for Cyber Brick Breaker.
 * Predicts where the lowest descending ball intersects the paddle plane
 * with wall reflections taken into account.
 */

export function predictBallLandingX(ball, paddleY, arenaWidth = 800) {
  if (!ball || !ball.vel || ball.vel.y <= 1e-4) {
    return ball?.pos?.x ?? arenaWidth / 2;
  }
  const dy = paddleY - ball.pos.y;
  if (dy <= 0) return ball.pos.x;

  const t = dy / ball.vel.y;
  const rawX = ball.pos.x + ball.vel.x * t;
  const minX = ball.radius || 7;
  const maxX = arenaWidth - minX;
  const span = Math.max(1, maxX - minX);

  // Reflect horizontally across [minX, maxX] using triangle wave fold.
  const shifted = rawX - minX;
  const period = span * 2;
  const wrapped = ((shifted % period) + period) % period;
  return wrapped <= span ? minX + wrapped : maxX - (wrapped - span);
}

export class BreakerBotAI {
  constructor(options = {}) {
    this.skill = options.skill || 'normal'; // 'rookie' | 'normal' | 'ace'
    this.aimJitter = 0;
    this.recalcTimer = 0;
  }

  _skillConfig() {
    if (this.skill === 'rookie') return { maxSpeed: 360, jitter: 36, powerupBias: 0.35 };
    if (this.skill === 'ace') return { maxSpeed: 640, jitter: 6, powerupBias: 0.9 };
    return { maxSpeed: 490, jitter: 18, powerupBias: 0.65 };
  }

  chooseTargetX(game, dt = 1 / 60) {
    const cfg = this._skillConfig();
    this.recalcTimer -= dt;
    if (this.recalcTimer <= 0) {
      this.recalcTimer = 0.25;
      this.aimJitter = (Math.random() * 2 - 1) * cfg.jitter;
    }

    // Track most urgent falling ball first.
    const falling = (game.balls || [])
      .filter(b => !b.attached && b.vel.y > 0)
      .sort((a, b) => b.pos.y - a.pos.y);

    if (falling.length > 0) {
      const targetBall = falling[0];
      const landingX = predictBallLandingX(targetBall, game.paddle.y - game.paddle.height / 2, game.width);
      return landingX + this.aimJitter;
    }

    // Otherwise safely grab falling power-ups if no ball is threatening the bottom.
    const capsules = (game.powerups || []).sort((a, b) => b.y - a.y);
    if (capsules.length > 0 && Math.random() <= cfg.powerupBias) {
      return capsules[0].x;
    }

    const rising = (game.balls || []).filter(b => !b.attached);
    if (rising.length > 0) return rising[0].pos.x;
    return game.width / 2;
  }

  computeSteering(game, dt = 1 / 60) {
    const cfg = this._skillConfig();
    const targetX = this.chooseTargetX(game, dt);
    const diff = targetX - game.paddle.x;
    const maxStep = cfg.maxSpeed * dt;
    if (Math.abs(diff) <= maxStep) {
      return { moveDelta: diff, launch: Boolean(game.ballAttached) };
    }
    return {
      moveDelta: Math.sign(diff) * maxStep,
      launch: Boolean(game.ballAttached)
    };
  }
}
