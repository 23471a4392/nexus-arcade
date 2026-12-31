import assert from 'node:assert/strict';
import { EventBus } from '../src/engine/event-bus.js';
import { StateMachine } from '../src/engine/state-machine.js';
import { EntityPool } from '../src/engine/entity-pool.js';
import { CommandStack, createGridEditCommand } from '../src/engine/command-stack.js';
import { GameScheduler } from '../src/engine/scheduler.js';
import { SeededRNG, ShuffleBag, ValueNoise2D, Xoshiro128 } from '../src/engine/rng.js';
import { SpringDamper, RollingWindow, lerpAngle, safeDiv, remap } from '../src/engine/fixed-math.js';
import { Vec3 } from '../src/engine/vec3.js';
import { Mat3, Mat4 } from '../src/engine/matrix.js';
import { SpatialHash } from '../src/engine/spatial-hash.js';
import { Quadtree } from '../src/engine/quadtree.js';
import { SplinePath, evalCubicBezier, mirrorPathHorizontally } from '../src/engine/spline.js';
import { rayAABB, sweptCircleAABB, sweptCircleCircle, reflectVelocity } from '../src/engine/continuous-collision.js';
import { measureBitmapText, listSupportedGlyphs } from '../src/engine/bitmap-font.js';
import { Lighting2D } from '../src/engine/lighting-2d.js';
import { TransitionFX } from '../src/engine/transition-fx.js';
import { listShaderPresets } from '../src/engine/shader-presets.js';

export function runEngineCoreTests(test) {
  test('EventBus dispatches by priority, wildcard, once, and isolates errors', () => {
    const bus = new EventBus({ onError: () => {} });
    const order = [];
    bus.on('score:add', () => order.push('low'), { priority: 1 });
    bus.on('score:add', () => order.push('high'), { priority: 10 });
    bus.on('score:*', () => order.push('wild'), { priority: 5 });
    bus.once('score:add', () => order.push('once'), { priority: 20 });
    bus.on('score:add', () => { throw new Error('boom'); }, { priority: 2 });
    bus.emit('score:add', 100);
    bus.emit('score:add', 50);
    assert.deepEqual(order, ['once', 'high', 'wild', 'low', 'high', 'wild', 'low']);
    assert.equal(bus.stats.errors, 2);
  });

  test('StateMachine enforces guards, timed transitions, and overlay stack', () => {
    const fsm = new StateMachine({ hp: 10 });
    fsm
      .addState('idle')
      .addState('run', { duration: 0.5, nextState: 'cooldown' })
      .addState('cooldown')
      .addState('paused');
    fsm.allowTransition('idle', 'run', ctx => ctx.hp > 0);
    fsm.allowTransition('run', 'cooldown');
    assert.equal(fsm.transition('idle'), true);
    assert.equal(fsm.transition('run'), true);
    fsm.pushState('paused');
    assert.equal(fsm.is('paused'), true);
    assert.equal(fsm.popState(), true);
    assert.equal(fsm.is('run'), true);
    fsm.update(0.6);
    assert.equal(fsm.is('cooldown'), true);
  });

  test('EntityPool recycles objects without exceeding maxCapacity', () => {
    const pool = new EntityPool(() => ({ x: 0 }), (o, x) => { o.x = x; }, 4, { maxCapacity: 6, growStep: 2 });
    const items = [];
    for (let i = 0; i < 8; i++) items.push(pool.acquire(i));
    const stats = pool.getStats();
    assert.equal(stats.totalCreated, 6);
    assert.equal(stats.totalEvicted, 2);
    assert.equal(stats.active, 6);
    pool.release(items[7]);
    assert.equal(pool.getStats().active, 5);
  });

  test('CommandStack supports coalescing, batching, undo, and redo', () => {
    const grid = [['.', '.']];
    const stack = new CommandStack();
    stack.execute(createGridEditCommand(grid, 0, 0, '.', '1'));
    stack.execute(createGridEditCommand(grid, 0, 0, '1', '2'));
    assert.equal(grid[0][0], '2');
    assert.equal(stack.undoStack.length, 1);
    stack.undo();
    assert.equal(grid[0][0], '.');
    stack.redo();
    assert.equal(grid[0][0], '2');
  });

  test('GameScheduler executes delay, interval, tween, and honors pause', () => {
    const sch = new GameScheduler();
    let fired = 0;
    let ticks = 0;
    let lastTween = 0;
    sch.after(0.5, () => fired++);
    sch.every(0.25, () => ticks++, { maxRuns: 3 });
    sch.tween(1.0, v => { lastTween = v; }, { from: 0, to: 100 });
    sch.setPaused(true);
    sch.update(1.0);
    assert.equal(fired, 0);
    sch.setPaused(false);
    sch.update(0.5);
    assert.equal(fired, 1);
    assert.equal(ticks, 2);
    sch.update(0.6);
    assert.equal(ticks, 3);
    assert.equal(lastTween, 100);
  });

  test('SeededRNG, Xoshiro128, ShuffleBag, and ValueNoise2D are deterministic', () => {
    const a = new SeededRNG('fit-test');
    const b = new SeededRNG('fit-test');
    assert.equal(a.next(), b.next());
    const x1 = new Xoshiro128(99);
    const x2 = new Xoshiro128(99);
    assert.equal(x1.nextUint32(), x2.nextUint32());
    const bag = new ShuffleBag(['a', 'b', 'c'], new SeededRNG(7));
    const drawn = [bag.draw(), bag.draw(), bag.draw()].sort();
    assert.deepEqual(drawn, ['a', 'b', 'c']);
    const noise = new ValueNoise2D(101);
    assert.ok(noise.fbm(1.2, 2.3) >= 0 && noise.fbm(1.2, 2.3) <= 1);
  });

  test('Fixed math helpers, SpringDamper, and RollingWindow behave accurately', () => {
    assert.equal(safeDiv(10, 0, -1), -1);
    assert.equal(remap(50, 0, 100, 0, 10), 5);
    assert.ok(Math.abs(lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5)) > 3.0);
    const sp = new SpringDamper(0, 200, 20);
    sp.target = 100;
    for (let i = 0; i < 60; i++) sp.step(1 / 60);
    assert.ok(Math.abs(sp.value - 100) < 5);
    const win = new RollingWindow(4);
    [10, 20, 30, 40, 50].forEach(v => win.push(v));
    assert.equal(win.mean, 35);
    assert.equal(win.min, 20);
    assert.equal(win.max, 50);
  });

  test('Vec3, Mat3, and Mat4 compute rotations, inverses, and projections', () => {
    const v = new Vec3(1, 0, 0).cross(new Vec3(0, 1, 0));
    assert.ok(v.equals(new Vec3(0, 0, 1)));
    const proj = new Vec3(0, 0, 420).project(420, 400, 300);
    assert.deepEqual([proj.x, proj.y, proj.scale], [400, 300, 1]);
    const trs = Mat3.fromTRS(10, 20, Math.PI / 2, 2, 2);
    const inv = trs.inverse();
    const p = trs.transformPoint(5, 0);
    const back = inv.transformPoint(p.x, p.y);
    assert.ok(Math.abs(back.x - 5) < 1e-6 && Math.abs(back.y) < 1e-6);
    const mp = Mat4.translation(3, 4, 5).transformPoint3(1, 1, 1);
    assert.deepEqual([mp.x, mp.y, mp.z], [4, 5, 6]);
  });

  test('SpatialHash and Quadtree answer broadphase queries accurately', () => {
    const hash = new SpatialHash(64);
    const a = { id: 'a' };
    const b = { id: 'b' };
    const c = { id: 'c' };
    hash.insert(a, 10, 10, 20, 20);
    hash.insert(b, 20, 20, 20, 20);
    hash.insert(c, 500, 500, 20, 20);
    assert.equal(hash.queryRect(0, 0, 50, 50).length, 2);
    assert.equal(hash.findNearbyPairs().length, 1);

    const qt = new Quadtree({ x: 0, y: 0, w: 800, h: 600 }, 2, 4);
    for (let i = 0; i < 8; i++) qt.insert({ id: i, x: i * 40, y: i * 30 }, { x: i * 40, y: i * 30, w: 10, h: 10 });
    assert.ok(qt.countNodes() > 1);
    assert.ok(qt.queryRect({ x: 0, y: 0, w: 100, h: 100 }).length >= 3);
  });

  test('SplinePath, CCD tests, bitmap font, lighting, shaders, and transitions work', () => {
    const path = new SplinePath([{ x: 0, y: 0 }, { x: 100, y: 50 }, { x: 200, y: 0 }]);
    assert.ok(path.totalLength > 200);
    assert.ok(mirrorPathHorizontally([{ x: 100, y: 20 }], 400)[0].x === 700);
    assert.ok(evalCubicBezier({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 0 }, 0.5).y > 0);

    const hit = rayAABB(0, 5, 100, 0, { x: 40, y: 0, width: 20, height: 10 });
    assert.ok(hit && Math.abs(hit.x - 40) < 1e-6 && hit.nx === -1);
    assert.ok(sweptCircleAABB(0, 5, 5, 100, 0, { x: 40, y: 0, width: 20, height: 10 }));
    assert.ok(sweptCircleCircle(0, 0, 5, 30, 0, 20, 0, 5, 0, 0));
    assert.deepEqual(reflectVelocity(10, 5, -1, 0), { vx: -10, vy: 5 });

    assert.ok(listSupportedGlyphs().length >= 36);
    assert.equal(measureBitmapText('ARCADE', 2, 1).height, 14);
    assert.ok(listShaderPresets().length >= 5);

    const light = new Lighting2D();
    light.addLight(100, 100, 40, '#00ffff', 0.8, 2);
    light.update(0.6);
    assert.equal(light.lights.length, 0);

    const fx = new TransitionFX();
    let done = false;
    fx.start('wipe', 'out', 0.2, '#000', () => { done = true; });
    fx.update(0.25);
    assert.equal(done, true);
  });
}
