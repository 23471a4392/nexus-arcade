import assert from 'node:assert/strict';
import { BaseGame, Camera2D, GameState } from '../src/engine/game-engine.js';
import { InputManager, input } from '../src/engine/input.js';
import { storage } from '../src/engine/storage.js';

export function runEngineBugTests(test) {
  test('High-refresh frames do not drop justPressed before physics step runs', () => {
    const mockStore = {};
    globalThis.localStorage = {
      getItem: k => mockStore[k] || null,
      setItem: (k, v) => { mockStore[k] = v; },
      removeItem: k => { delete mockStore[k]; }
    };
    storage.init();

    let sawTap = false;
    class TapGame extends BaseGame {
      update() {
        if (input.isActionJustPressed('action1')) sawTap = true;
      }
    }

    const game = new TapGame('brick-breaker', { width: 800, height: 600, getContext: () => null });
    game.state = GameState.PLAYING;
    input.resetTransient();
    input.justPressedKeys.add('Space');

    // Simulate a 144Hz monitor frame (0.007s < 1/60s = 0.0167s)
    game.stepFrame(0.007);
    assert.equal(input.isActionJustPressed('action1'), true, 'Tap must remain queued until substep consumes it');
    game.stepFrame(0.012);
    assert.equal(sawTap, true, 'Tap must be observed inside the physics step');
    assert.equal(input.isActionJustPressed('action1'), false, 'Tap must be cleared after substep runs');
  });

  test('setGameOver and setVictory only fire once per run', () => {
    let overCount = 0;
    const game = new BaseGame('galaxy-defender', { width: 800, height: 600, getContext: () => null }, {
      uiCallbacks: { onGameOver: () => { overCount++; } }
    });
    game.state = GameState.PLAYING;
    game.score = 1200;
    game.setGameOver();
    game.setGameOver();
    game.setVictory();
    assert.equal(overCount, 1);
    assert.equal(game.state, GameState.GAMEOVER);
  });

  test('Camera2D honors reducedMotion and resets shake', () => {
    const cam = new Camera2D(800, 600);
    cam.addTrauma(0.8);
    cam.update(1 / 60);
    assert.ok(cam.trauma > 0);
    cam.setReducedMotion(true);
    assert.equal(cam.trauma, 0);
    assert.equal(cam.shakeOffset.x, 0);
    assert.equal(cam.shakeAngle, 0);
    cam.addTrauma(1.0);
    assert.equal(cam.trauma, 0);
  });

  test('InputManager mouse guard prevents idle cursor from overriding keyboard', () => {
    const mgr = new InputManager();
    mgr.mouse.active = true;
    mgr.mouse.insideCanvas = true;
    assert.equal(mgr.isMouseControlling(), true);
    mgr.keyboardOverrideUntil = Date.now() + 5000;
    assert.equal(mgr.isMouseControlling(), false);
  });

  test('InputManager swipe consumption and rebinding', () => {
    const mgr = new InputManager();
    mgr.touch.swipeQueue.push('left', 'up');
    assert.equal(mgr.consumeSwipe(), 'left');
    assert.equal(mgr.consumeSwipe(), 'up');
    assert.equal(mgr.consumeSwipe(), null);
    assert.equal(mgr.setBinding('action1', ['KeyF']), true);
    assert.deepEqual(mgr.getBindings().action1, ['KeyF']);
    assert.equal(mgr.setBinding('action1', []), false);
  });

  test('InputManager releases gamepad D-pad keys cleanly when disconnected', () => {
    const mgr = new InputManager();
    mgr.keys.set('ArrowRight', true);
    mgr.prevGamepadDpad.ArrowRight = true;
    mgr._releaseGamepadDpad();
    assert.equal(mgr.keys.get('ArrowRight'), false);
    assert.equal(mgr.prevGamepadDpad.ArrowRight, false);
  });

  test('BaseGame combo multiplier caps cleanly and tracks run accuracy', () => {
    const game = new BaseGame('galaxy-defender', { width: 800, height: 600, getContext: () => null });
    game.state = GameState.PLAYING;
    game.runMetrics.shotsFired = 10;
    game.runMetrics.shotsHit = 7;
    game.incrementCombo(5);
    game.addScore(100);
    assert.equal(game.score, 150);
    assert.equal(game.buildSummary().accuracy, 70);
    assert.equal(game.maxCombo, 5);
  });
}
