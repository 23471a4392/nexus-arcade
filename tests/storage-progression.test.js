import assert from 'node:assert/strict';
import {
  storage,
  ACTIVE_GAMES,
  computeProfileChecksum,
  validateAndMigrateProfile
} from '../src/engine/storage.js';
import { progression, ACHIEVEMENTS_LIST, SHOP_ITEMS } from '../src/engine/progression.js';

export function runStorageAndProgressionTests(test) {
  const mockStore = {};
  globalThis.localStorage = {
    getItem: k => mockStore[k] || null,
    setItem: (k, v) => { mockStore[k] = v; },
    removeItem: k => { delete mockStore[k]; }
  };

  test('Profile migration strips legacy games and prototype pollution keys', () => {
    const dirty = JSON.parse(
      '{"username":"<b>Ace</b>","coins":999999999,"__proto__":{"polluted":true},"highScores":{"vortex-odyssey":9999,"brick-breaker":1234.6}}'
    );
    const clean = validateAndMigrateProfile(dirty);
    assert.equal(clean.username, 'bAce/b');
    assert.equal(clean.coins, 1e8);
    assert.deepEqual(Object.keys(clean.highScores).sort(), [...ACTIVE_GAMES].sort());
    assert.equal(clean.highScores['brick-breaker'], 1235);
    assert.equal(({}).polluted, undefined);
    assert.equal(clean.checksum, computeProfileChecksum(clean));
  });

  test('Multi-slot save and restore round-trips profile cleanly', () => {
    storage.resetAllData();
    storage.profile.coins = 1234;
    storage.recordHighScore('cyber-snake', 4200);
    assert.equal(storage.saveToSlot('slot1'), true);
    storage.profile.coins = 10;
    assert.equal(storage.restoreFromSlot('slot1'), true);
    assert.equal(storage.profile.coins, 1234);
    assert.equal(storage.getHighScore('cyber-snake'), 4200);
  });

  test('Daily quests guarantee one quest for each of the 3 active games', () => {
    storage.resetAllData();
    const quests = progression.getDailyQuests();
    assert.equal(quests.length, 3);
    assert.deepEqual(quests.map(q => q.gameId).sort(), [...ACTIVE_GAMES].sort());
    const target = quests[0];
    progression.updateQuestProgress(target.id, target.target + 50);
    assert.equal(target.completed, true);
    assert.equal(target.current, target.target);
  });

  test('Shop purchase and equip reject unowned cosmetics and unlock customizer', () => {
    storage.resetAllData();
    storage.profile.coins = 5000;
    const paddle = SHOP_ITEMS.find(i => i.type === 'paddleSkin');
    assert.equal(progression.equipCosmetic('paddleSkin', paddle.id), false);
    const res = progression.buyShopItem(paddle.id);
    assert.equal(res.success, true);
    assert.equal(progression.equipCosmetic('paddleSkin', paddle.id), true);
    assert.equal(storage.profile.equippedCosmetics.paddleSkin, paddle.id);
    assert.equal(progression.hasAchievement('customizer'), true);
  });

  test('Corrupted localStorage falls back safely to defaults', () => {
    mockStore.NEXUS_ARCADE_SAVE_V2 = '{bad-json';
    storage.loadFromStorage();
    assert.equal(storage.lastIntegrityStatus, 'recovered_default');
    assert.equal(storage.profile.coins, 500);
    assert.ok(ACHIEVEMENTS_LIST.length >= 30);
  });
}
