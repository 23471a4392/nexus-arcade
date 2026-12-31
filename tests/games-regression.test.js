import assert from 'node:assert/strict';
import { BrickBreaker } from '../src/games/brick-breaker/breaker-game.js';
import { GalaxyDefender } from '../src/games/galaxy-defender/defender-game.js';
import { CyberSnake } from '../src/games/cyber-snake/snake-game.js';
import { LevelEditor } from '../src/editor/level-editor.js';
import { sanitizeUsername, resolveSafeStaticPath } from '../server.js';
import { Vec2 } from '../src/engine/math.js';

function fakeCanvas() {
  return { width: 800, height: 600, getContext: () => null };
}

export function runGamesAndServerRegressionTests(test) {
  test('BrickBreaker enforces minimum vertical bounce speed to stop horizontal loops', () => {
    const bb = new BrickBreaker(fakeCanvas());
    const ball = { pos: new Vec2(200, 200), vel: new Vec2(420, 0.5), speed: 420 };
    bb._enforceMinimumVerticalSpeed(ball);
    assert.ok(Math.abs(ball.vel.y) >= 95, `Expected |vy| >= 95, got ${ball.vel.y}`);
  });

  test('BrickBreaker lasers power-up expires cleanly after timer runs out', () => {
    const bb = new BrickBreaker(fakeCanvas());
    bb.start();
    bb._applyPowerup('lasers');
    assert.equal(bb.paddle.hasLasers, true);
    bb.ballAttached = false;
    bb.balls[0].attached = false;
    bb.balls[0].vel.set(0, -400);
    for (let i = 0; i < 650; i++) bb.update(1 / 60);
    assert.equal(bb.paddle.hasLasers, false);
    bb.destroy();
  });

  test('GalaxyDefender i-frames block back-to-back instant double damage', () => {
    const gd = new GalaxyDefender(fakeCanvas());
    gd.start();
    gd.player.invulnTimer = 0;
    gd._damagePlayer();
    const livesAfterFirst = gd.lives;
    gd._damagePlayer();
    assert.equal(gd.lives, livesAfterFirst, 'Second hit during i-frames must be ignored');
    gd.destroy();
  });

  test('GalaxyDefender EMP Smart Bomb clears the 6 closest threats', () => {
    const gd = new GalaxyDefender(fakeCanvas());
    gd.start();
    gd.aliens = [
      { pos: new Vec2(100, 50), points: 100, color: '#fff' },
      { pos: new Vec2(150, 50), points: 100, color: '#fff' },
      { pos: new Vec2(100, 480), points: 200, color: '#f00' },
      { pos: new Vec2(200, 470), points: 200, color: '#f00' },
      { pos: new Vec2(300, 460), points: 200, color: '#f00' },
      { pos: new Vec2(400, 450), points: 200, color: '#f00' },
      { pos: new Vec2(500, 440), points: 200, color: '#f00' },
      { pos: new Vec2(600, 430), points: 200, color: '#f00' }
    ];
    gd._applyPowerup('bomb');
    assert.equal(gd.aliens.length, 2);
    assert.ok(gd.aliens.every(a => a.pos.y === 50), 'Only the farthest 2 aliens should remain');
    gd.destroy();
  });

  test('CyberSnake turn queue preserves fast UP->LEFT corner taps', () => {
    const sn = new CyberSnake(fakeCanvas());
    sn.start();
    assert.equal(sn.queueDirection('up'), true);
    assert.equal(sn.queueDirection('left'), true);
    assert.equal(sn.queueDirection('right'), false, 'Cannot reverse 180° relative to queued turn');
    sn._stepSnake(false);
    assert.deepEqual([sn.dir.x, sn.dir.y], [0, -1]);
    sn._stepSnake(false);
    assert.deepEqual([sn.dir.x, sn.dir.y], [-1, 0]);
    sn.destroy();
  });

  test('CyberSnake Time Rewind clones dir Vec2 so neck-reversal cannot occur', () => {
    const sn = new CyberSnake(fakeCanvas());
    sn.start();
    for (let i = 0; i < 6; i++) sn._stepSnake(false);
    assert.equal(sn._performRewind(), true);
    assert.equal(sn.queueDirection('left'), false, 'Reversal after rewind must be rejected');
    sn.queueDirection('up');
    assert.equal(sn.dir.x, 1, 'Queueing a turn must not mutate live dir vector');
    sn.destroy();
  });

  test('LevelEditor validates, undoes, and round-trips Brick Breaker share codes', () => {
    const ed = new LevelEditor({ width: 800, height: 420, getContext: () => null });
    assert.equal(ed.compilePlayable(), null);
    assert.equal(ed.setCell(0, 0, 'T'), true);
    assert.equal(ed.setCell(0, 1, '2'), true);
    assert.equal(ed.undo(), true);
    const code = ed.exportLevelCode();
    assert.ok(code.length > 10);
    const ed2 = new LevelEditor({ width: 800, height: 420, getContext: () => null });
    assert.equal(ed2.importLevelCode(code), true);
    assert.equal(ed2.brickGrid[0][0], 'T');
  });

  test('Server blocks path traversal, dotfiles, and server source exposure', () => {
    assert.equal(resolveSafeStaticPath('/../../etc/passwd', process.cwd()), null);
    assert.equal(resolveSafeStaticPath('/.git/config', process.cwd()), null);
    assert.equal(resolveSafeStaticPath('/server.js', process.cwd()), null);
    assert.equal(resolveSafeStaticPath('/server/data/leaderboards.json', process.cwd()), null);
    assert.ok(resolveSafeStaticPath('/index.html', process.cwd()).endsWith('index.html'));
    assert.equal(sanitizeUsername('<script>Ace!</script>'), 'scriptAcescript');
  });
}
