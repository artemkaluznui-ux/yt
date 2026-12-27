import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBoxRewards,
  calculateMatchRewards,
  circleRectOverlap,
  claimMilestone,
  createInitialProfile,
  encodeUsernameKey,
  getShopItems,
  isDevUsername,
  isUsernameTakenByOther,
  rollBoxRewards,
} from './rules';
import { hasLineOfSight, predictAimAngle } from './engine';
import { generateArena, isWallTile } from './mapGen';
import { ALL_BRAWLER_IDS } from './brawlers';
import {
  advanceQuestsAfterMatch,
  applyCreditsWithFameOverflow,
  calculateTokenGain,
  createInitialQuests,
  getFameRankInfo,
  purchaseBrawlPassTier,
} from './progression';

test('isDevUsername checks exact dev match ignoring spaces and case', () => {
  assert.equal(isDevUsername('dev'), true);
  assert.equal(isDevUsername('  dev  '), true);
  assert.equal(isDevUsername('DEV'), true);
  assert.equal(isDevUsername('developer'), false);
  assert.equal(isDevUsername('player1'), false);
});

test('encodeUsernameKey creates deterministic Firestore-safe ASCII IDs for Cyrillic and Latin', () => {
  const k1 = encodeUsernameKey('ВоронPro');
  const k2 = encodeUsernameKey('  воронpro  ');
  assert.equal(k1, k2);
  assert.match(k1, /^[a-zA-Z0-9_-]+$/);
  assert.notEqual(encodeUsernameKey('Ворон'), encodeUsernameKey('Спайк'));
});

test('isUsernameTakenByOther rejects duplicate ownership by a different UID', () => {
  assert.equal(isUsernameTakenByOther(null, 'uid_a'), false);
  assert.equal(isUsernameTakenByOther('uid_a', 'uid_a'), false);
  assert.equal(isUsernameTakenByOther('uid_b', 'uid_a'), true);
});

test('calculateMatchRewards awards positive trophies for Showdown 1st place and negative for last', () => {
  const win = calculateMatchRewards('showdown', 1, 6, 3, true);
  assert.equal(win.trophiesDelta, 10);
  assert.equal(win.boxesEarned, 1);
  assert.ok(win.coinsEarned > 80);

  const loss = calculateMatchRewards('showdown', 6, 6, 0, false);
  assert.equal(loss.trophiesDelta, -4);
  assert.equal(loss.boxesEarned, 0);
});

test('rollBoxRewards and applyBoxRewards unlock a new brawler when RNG hits threshold', () => {
  const profile = createInitialProfile('u1', 'Tester');
  const rewards = rollBoxRewards('mega', profile.unlockedBrawlers, () => 0.1);
  assert.ok(rewards.some((r) => r.kind === 'brawler'));
  const updated = applyBoxRewards(profile, rewards);
  assert.ok(updated.unlockedBrawlers.length > profile.unlockedBrawlers.length);
  assert.ok(updated.coins > profile.coins);
});

test('claimMilestone grants reward once and rejects duplicate claim', () => {
  const profile = createInitialProfile('u1', 'Hero');
  profile.trophies = 30;
  const once = claimMilestone(profile, 10);
  assert.ok(once);
  assert.equal(once.coins, profile.coins + 80);
  const twice = claimMilestone(once, 10);
  assert.equal(twice, null);
});

test('getShopItems sets prices to zero when freeAll is enabled and includes active custom offer', () => {
  const profile = createInitialProfile('u1', 'Shopper');
  const now = 100000;
  const items = getShopItems(
    profile,
    {
      freeAll: true,
      customOffer: {
        id: 'promo1',
        title: 'Мега Акция',
        description: 'Подарок от dev',
        priceGems: 99,
        priceCoins: 0,
        rewardType: 'megaBox',
        rewardAmount: 3,
        rewardBrawlerId: null,
        expiresAt: now + 60000,
        active: true,
      },
    },
    now
  );
  assert.equal(items[0].title, 'Мега Акция');
  assert.ok(items.every((it) => it.priceCoins === 0 && it.priceGems === 0));
});

test('generateArena creates clear spawn zones with no walls inside spawns', () => {
  const { tiles, spawnPoints } = generateArena('showdown', 4242);
  assert.equal(spawnPoints.length, 6);
  for (const sp of spawnPoints) {
    const r = Math.floor(sp.y / 64);
    const c = Math.floor(sp.x / 64);
    assert.equal(isWallTile(tiles[r][c]), false);
  }
});

test('hasLineOfSight detects solid wall blocking and clear open corridors', () => {
  const { tiles } = generateArena('showdown', 1234);
  // Make a clean horizontal lane on row 5
  for (let c = 3; c <= 9; c++) {
    tiles[5][c].type = 'empty';
  }
  assert.equal(hasLineOfSight(3.5 * 64, 5.5 * 64, 9.5 * 64, 5.5 * 64, tiles), true);
  // Place solid wall blocking the middle
  tiles[5][6].type = 'wall';
  assert.equal(hasLineOfSight(3.5 * 64, 5.5 * 64, 9.5 * 64, 5.5 * 64, tiles), false);
});

test('predictAimAngle leads moving targets in their velocity direction', () => {
  const direct = Math.atan2(0, 300); // target directly right (0 rad)
  const leadingDown = predictAimAngle(0, 0, 300, 0, 0, 220, 700, 0.7);
  assert.ok(leadingDown > direct, 'predicted angle should lead downward when target moves down');
});

test('circleRectOverlap detects collision accurately', () => {
  assert.equal(circleRectOverlap(50, 50, 20, 40, 40, 30, 30), true);
  assert.equal(circleRectOverlap(10, 10, 5, 40, 40, 30, 30), false);
});

test('getFameRankInfo progresses across cosmic planets from Earth I to Meteoric III', () => {
  const start = getFameRankInfo(0);
  assert.equal(start.label, 'Земная I');
  assert.equal(start.planetId, 'earth');
  const lunar = getFameRankInfo(360);
  assert.equal(lunar.label, 'Лунная I');
  const max = getFameRankInfo(999999);
  assert.equal(max.label, 'Метеоритная III');
  assert.equal(max.isMax, true);
});

test('applyCreditsWithFameOverflow sends excess credits to famePoints when all brawlers unlocked', () => {
  const base = createInitialProfile('u1', 'Collector');
  const toCredits = applyCreditsWithFameOverflow(base, 150, ALL_BRAWLER_IDS);
  assert.equal(toCredits.wentToFame, 0);
  assert.equal(toCredits.profile.credits, 150);

  const ownsAll = { ...base, unlockedBrawlers: [...ALL_BRAWLER_IDS] };
  const toFame = applyCreditsWithFameOverflow(ownsAll, 150, ALL_BRAWLER_IDS);
  assert.equal(toFame.wentToFame, 150);
  assert.equal(toFame.profile.famePoints, 150);
});

test('purchaseBrawlPassTier handles Pass (169), direct Plus (299 +500 tokens), and upgrade (150)', () => {
  const p = { ...createInitialProfile('u1', 'Vip'), gems: 400 };
  const passRes = purchaseBrawlPassTier(p, 1);
  assert.equal(passRes.ok, true);
  assert.equal(passRes.profile?.gems, 400 - 169);
  assert.equal(passRes.profile?.passTierLevel, 1);

  const upRes = purchaseBrawlPassTier(passRes.profile!, 2);
  assert.equal(upRes.ok, true);
  assert.equal(upRes.profile?.gems, 400 - 169 - 150);
  assert.equal(upRes.profile?.passTokens, 500);

  const directPlus = purchaseBrawlPassTier(p, 2);
  assert.equal(directPlus.ok, true);
  assert.equal(directPlus.profile?.gems, 400 - 299);
  assert.equal(directPlus.profile?.passTokens, 500);
});

test('calculateTokenGain grants +20% boost exclusively on Brawl Pass Plus', () => {
  assert.equal(calculateTokenGain(100, 0), 100);
  assert.equal(calculateTokenGain(100, 1), 100);
  assert.equal(calculateTokenGain(100, 2), 120);
});

test('advanceQuestsAfterMatch tracks wins, damage, crates, supers, brawler, and top3', () => {
  const q0 = createInitialQuests();
  const q1 = advanceQuestsAfterMatch(q0, {
    victory: true,
    rank: 1,
    damageDealt: 2400,
    cratesBroken: 2,
    supersUsed: 2,
    brawlerId: 'crow',
    mode: 'showdown',
  });
  assert.equal(q1.find((q) => q.id === 'd_win3')?.progress, 1);
  assert.equal(q1.find((q) => q.id === 'd_dmg5000')?.progress, 2400);
  assert.equal(q1.find((q) => q.id === 'd_crates5')?.progress, 2);
  assert.equal(q1.find((q) => q.id === 's_crow')?.progress, 1);
  assert.equal(q1.find((q) => q.id === 's_supers')?.progress, 2);
  assert.equal(q1.find((q) => q.id === 's_top3')?.progress, 1);
});

test('rollBoxRewards supports starrDrop with legendary rarity drops', () => {
  const profile = createInitialProfile('u1', 'Lucky');
  const rewards = rollBoxRewards('starrDrop', profile.unlockedBrawlers, () => 0.01);
  assert.ok(rewards.length >= 2);
  assert.ok(rewards.some((r) => r.rarity === 'legendary'));
});

