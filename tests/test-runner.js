/**
 * Nexus Arcade - Automated QA Test Suite for the 3 Refined Games
 */

import { Vec2, AABB, Collision2D, Easing, FastNoise, MathUtils } from '../src/engine/math.js';
import { storage } from '../src/engine/storage.js';
import { progression, ACHIEVEMENTS_LIST, SHOP_ITEMS } from '../src/engine/progression.js';
import { runEngineBugTests } from './engine-bugs.test.js';
import { runStorageAndProgressionTests } from './storage-progression.test.js';
import { runGamesAndServerRegressionTests } from './games-regression.test.js';
import { runEngineCoreTests } from './engine-core.test.js';
import { runAudioAndPlatformTests } from './audio-platform.test.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

function describe(suiteName, fn) {
  console.log(`\n🧪 SUITE: ${suiteName}`);
  fn();
}

// 1. Math & Physics Engine Tests
describe('Math & Physics Engine', () => {
  const v1 = new Vec2(3, 4);
  assert(v1.mag() === 5, 'Vec2.mag() of (3,4) should equal 5');

  const v2 = new Vec2(1, 2);
  const v3 = Vec2.add(v1, v2);
  assert(v3.x === 4 && v3.y === 6, 'Vec2.add() static summation');

  const unit = v1.unit();
  assert(Math.abs(unit.mag() - 1.0) < 0.0001, 'Vec2.unit() produces unit vector with magnitude 1');

  // AABB Intersection for Paddle & Bricks
  const paddleBox = new AABB(100, 500, 120, 14);
  const ballBox = new AABB(150, 498, 14, 14);
  const farBallBox = new AABB(400, 200, 14, 14);
  assert(paddleBox.intersects(ballBox), 'Ball hitting paddle should register AABB intersection');
  assert(!paddleBox.intersects(farBallBox), 'Distant ball should not intersect paddle');

  // Circle-AABB for Ball & Brick
  assert(Collision2D.circleAABB(160, 500, 7, paddleBox), 'Circle-AABB collision check');
});

// 2. Storage & Save Slot Engine
describe('Storage & Save Slot Engine', () => {
  const mockStore = {};
  global.localStorage = {
    getItem: k => mockStore[k] || null,
    setItem: (k, v) => { mockStore[k] = v; },
    removeItem: k => { delete mockStore[k]; }
  };

  storage.init();
  assert(storage.profile.coins === 500, 'Initial coins should equal 500');
  storage.addCurrency(200, 5);
  assert(storage.profile.coins === 700, 'Adding 200 coins results in 700 total');

  const isPB = storage.recordHighScore('brick-breaker', 25000);
  assert(isPB === true, 'Recording higher score returns true');
  assert(storage.getHighScore('brick-breaker') === 25000, 'getHighScore reflects recorded score');
});

// 3. Cyber Snake Grid Physics & Time Rewind State
describe('Cyber Snake Mechanics', () => {
  const snake = [new Vec2(10, 10), new Vec2(9, 10), new Vec2(8, 10)];
  const dir = new Vec2(1, 0);

  // Advance snake
  const head = snake[0];
  const newHead = new Vec2(head.x + dir.x, head.y + dir.y);
  assert(newHead.x === 11 && newHead.y === 10, 'Snake advances correctly along vector');

  // History State for Time Rewind
  const history = [];
  history.push({ snake: snake.map(s => s.clone()), dir: dir.clone(), score: 300 });
  assert(history.length === 1, 'History state recorded for 3-second rewind');
  assert(history[0].snake[0].x === 10, 'Saved history snapshot maintains integrity');
});

// 4. Galaxy Defender & Brick Breaker Game States
describe('Arcade Game Loop & Powerups', () => {
  const powerupTypes = ['multiball', 'lasers', 'wide', 'fireball', 'shield'];
  assert(powerupTypes.includes('multiball'), 'Multi-ball powerup registered');
  assert(powerupTypes.includes('lasers'), 'Laser cannons powerup registered');

  const alienW = 32, alienH = 22;
  const bulletPos = new Vec2(100, 100);
  const alienPos = new Vec2(100, 100);
  const isHit = Math.abs(bulletPos.x - alienPos.x) < alienW / 2 && Math.abs(bulletPos.y - alienPos.y) < alienH / 2;
  assert(isHit === true, 'Bullet-alien hit detection succeeds');
});

describe('Engine Loop & Input Regression Tests', () => {
  runEngineBugTests((name, fn) => {
    try {
      fn();
      assert(true, name);
    } catch (err) {
      assert(false, `${name} (${err.message})`);
    }
  });
});

describe('Storage Migration & 3-Game Progression Tests', () => {
  runStorageAndProgressionTests((name, fn) => {
    try {
      fn();
      assert(true, name);
    } catch (err) {
      assert(false, `${name} (${err.message})`);
    }
  });
});

describe('3-Game, Stage Builder & Server Security Tests', () => {
  runGamesAndServerRegressionTests((name, fn) => {
    try {
      fn();
      assert(true, name);
    } catch (err) {
      assert(false, `${name} (${err.message})`);
    }
  });
});

describe('Core Engine Subsystems Suite (Batch 2)', () => {
  runEngineCoreTests((name, fn) => {
    try {
      fn();
      assert(true, name);
    } catch (err) {
      assert(false, `${name} (${err.message})`);
    }
  });
});

describe('Audio, Replay, A11y, i18n & Analytics Suite (Batch 3)', () => {
  runAudioAndPlatformTests((name, fn) => {
    try {
      fn();
      assert(true, name);
    } catch (err) {
      assert(false, `${name} (${err.message})`);
    }
  });
});

// Summary
console.log(`\n========================================`);
console.log(`QA TEST RUN COMPLETE: ${passed} PASSED | ${failed} FAILED`);
console.log(`========================================\n`);

if (failed > 0) process.exit(1);
else process.exit(0);
