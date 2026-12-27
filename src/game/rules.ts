import { ALL_BRAWLER_IDS, BRAWLER_MAP, TROPHY_ROAD } from './brawlers';
import {
  applyCreditsWithFameOverflow,
  createInitialQuests,
  SKIN_CATALOG,
} from './progression';
import type {
  BrawlerId,
  BoxRewardItem,
  BoxType,
  GameMode,
  PlayerProfile,
  RarityId,
  ShopConfig,
  ShopItem,
} from './types';

export const DEFAULT_PROFILE_ID = 'local-player';

export function isDevUsername(username: string): boolean {
  return username.trim().toLowerCase() === 'dev';
}

export function normalizeUsername(username: string): string {
  return username.trim().slice(0, 24);
}

/**
 * Deterministically encodes any Unicode/Cyrillic username (lowercased & trimmed)
 * into a Firestore-safe document ID matching ^[a-zA-Z0-9_-]+$.
 */
export function encodeUsernameKey(username: string): string {
  const lower = normalizeUsername(username).toLowerCase();
  if (!lower) return 'u_empty';
  let hex = 'u_';
  for (let i = 0; i < lower.length; i++) {
    hex += lower.charCodeAt(i).toString(16).padStart(4, '0');
  }
  return hex.slice(0, 120);
}

export function isUsernameTakenByOther(
  existingOwnerUid: string | null | undefined,
  currentUid: string
): boolean {
  if (!existingOwnerUid) return false;
  return existingOwnerUid !== currentUid;
}

export function createInitialProfile(uid: string, username: string): PlayerProfile {
  const cleanName = normalizeUsername(username) || 'Боец';
  return {
    uid,
    username: cleanName,
    usernameLower: cleanName.toLowerCase(),
    trophies: 0,
    coins: 250,
    gems: 40,
    powerPoints: 50,
    credits: 0,
    famePoints: 0,
    unlockedBrawlers: ['shelly'],
    selectedBrawler: 'shelly',
    brawlerLevels: { shelly: 1 },
    boxes: { regular: 2, big: 1, mega: 0, starrDrop: 1 },
    claimedTrophyMilestones: [],
    infiniteBoxes: false,
    wins: 0,
    passTokens: 0,
    passTierLevel: 0,
    claimedPassFree: [],
    claimedPassPaid: [],
    claimedPassPlus: [],
    quests: createInitialQuests(),
    unlockedSkins: [],
    unlockedPins: [],
    unlockedTitles: [],
    selectedTitle: '',
    tutorialCompleted: false,
  };
}

export function getBrawlerStatMultiplier(level: number, powerCubes: number): number {
  const safeLevel = Math.max(1, Math.min(11, Math.floor(level || 1)));
  const safeCubes = Math.max(0, Math.floor(powerCubes || 0));
  return (1 + (safeLevel - 1) * 0.1) * (1 + safeCubes * 0.12);
}

export function getUpgradeCost(level: number): { coins: number; powerPoints: number } {
  const lvl = Math.max(1, Math.floor(level));
  return {
    coins: 40 * lvl,
    powerPoints: 25 * lvl,
  };
}

export function calculateMatchRewards(
  mode: GameMode,
  rank: number,
  totalPlayers: number,
  kills: number,
  victory: boolean
): {
  trophiesDelta: number;
  coinsEarned: number;
  powerPointsEarned: number;
  gemsEarned: number;
  boxesEarned: number;
} {
  let trophiesDelta = 0;
  let coinsEarned = 0;
  let powerPointsEarned = 0;
  let gemsEarned = 0;
  let boxesEarned = 0;

  if (mode === 'tutorial') {
    return {
      trophiesDelta: 0,
      coinsEarned: 50,
      powerPointsEarned: 25,
      gemsEarned: 5,
      boxesEarned: 0,
    };
  }

  if (mode === 'showdown') {
    if (rank === 1) trophiesDelta = 10;
    else if (rank === 2) trophiesDelta = 8;
    else if (rank === 3) trophiesDelta = 5;
    else if (rank === 4) trophiesDelta = 2;
    else if (rank === totalPlayers) trophiesDelta = -4;
    else trophiesDelta = -1;

    coinsEarned = Math.max(15, (totalPlayers - rank + 1) * 14 + kills * 12);
    powerPointsEarned = Math.max(6, (totalPlayers - rank + 1) * 6 + kills * 5);
    if (rank === 1) {
      gemsEarned = 3;
      boxesEarned = 1;
    }
  } else {
    trophiesDelta = victory ? 8 : -3;
    coinsEarned = victory ? 45 + kills * 10 : 18 + kills * 6;
    powerPointsEarned = victory ? 22 + kills * 4 : 8 + kills * 2;
    if (victory) {
      gemsEarned = 2;
      boxesEarned = 1;
    }
  }

  return { trophiesDelta, coinsEarned, powerPointsEarned, gemsEarned, boxesEarned };
}

function pickSkinCandidate(
  unlockedSkins: string[],
  rng: () => number
): { skinId: string; name: string; rarity: RarityId } | null {
  const lockedSkins = Object.entries(SKIN_CATALOG).filter(
    ([id, meta]) => !unlockedSkins.includes(id) && !meta.chroma
  );
  if (lockedSkins.length === 0) return null;
  const [skinId, meta] = lockedSkins[Math.floor(rng() * lockedSkins.length)];
  return { skinId, name: meta.name, rarity: meta.rarity };
}

export function rollStarrDropRarity(rng: () => number = Math.random): RarityId {
  const roll = rng();
  if (roll < 0.08) return 'legendary';
  if (roll < 0.22) return 'mythic';
  if (roll < 0.44) return 'epic';
  if (roll < 0.72) return 'superRare';
  return 'rare';
}

export function rollBoxRewards(
  boxType: BoxType,
  unlockedBrawlers: BrawlerId[],
  rng: () => number = Math.random,
  unlockedSkins: string[] = []
): BoxRewardItem[] {
  const rewards: BoxRewardItem[] = [];
  const locked = ALL_BRAWLER_IDS.filter((id) => !unlockedBrawlers.includes(id));

  if (boxType === 'starrDrop') {
    const rarity = rollStarrDropRarity(rng);
    if (rarity === 'rare') {
      const coins = 60 + Math.floor(rng() * 50);
      const pp = 25 + Math.floor(rng() * 25);
      rewards.push({ kind: 'coins', amount: coins, rarity: 'rare', label: `+${coins} Монет` });
      rewards.push({ kind: 'powerPoints', amount: pp, rarity: 'rare', label: `+${pp} Очков силы` });
    } else if (rarity === 'superRare') {
      const coins = 120 + Math.floor(rng() * 80);
      const credits = 40 + Math.floor(rng() * 40);
      rewards.push({ kind: 'coins', amount: coins, rarity: 'rare', label: `+${coins} Монет` });
      rewards.push({ kind: 'credits', amount: credits, rarity: 'superRare', label: `+${credits} Кредитов` });
    } else if (rarity === 'epic') {
      const pp = 90 + Math.floor(rng() * 60);
      const credits = 80 + Math.floor(rng() * 60);
      const gems = 8 + Math.floor(rng() * 10);
      rewards.push({ kind: 'powerPoints', amount: pp, rarity: 'superRare', label: `+${pp} Очков силы` });
      rewards.push({ kind: 'credits', amount: credits, rarity: 'epic', label: `+${credits} Кредитов` });
      rewards.push({ kind: 'gems', amount: gems, rarity: 'epic', label: `+${gems} Гемов` });
    } else if (rarity === 'mythic') {
      const coins = 240 + Math.floor(rng() * 120);
      const gems = 15 + Math.floor(rng() * 12);
      rewards.push({ kind: 'coins', amount: coins, rarity: 'superRare', label: `+${coins} Монет` });
      rewards.push({ kind: 'gems', amount: gems, rarity: 'epic', label: `+${gems} Гемов` });
      if (locked.length > 0 && rng() < 0.55) {
        const picked = locked[Math.floor(rng() * locked.length)];
        rewards.push({
          kind: 'brawler',
          amount: 1,
          brawlerId: picked,
          rarity: 'mythic',
          label: `НОВЫЙ БОЕЦ: ${BRAWLER_MAP[picked].name}`,
        });
      } else {
        const credits = 160 + Math.floor(rng() * 90);
        rewards.push({ kind: 'credits', amount: credits, rarity: 'mythic', label: `+${credits} Кредитов` });
        rewards.push({ kind: 'pin', amount: 1, rarity: 'mythic', label: 'Мифический Пин «Молния»' });
      }
    } else {
      const coins = 400 + Math.floor(rng() * 200);
      const gems = 25 + Math.floor(rng() * 20);
      rewards.push({ kind: 'coins', amount: coins, rarity: 'superRare', label: `+${coins} Монет` });
      rewards.push({ kind: 'gems', amount: gems, rarity: 'mythic', label: `+${gems} Гемов` });
      const skin = pickSkinCandidate(unlockedSkins, rng);
      if (locked.length > 0 && rng() < 0.6) {
        const picked = locked[Math.floor(rng() * locked.length)];
        rewards.push({
          kind: 'brawler',
          amount: 1,
          brawlerId: picked,
          rarity: 'legendary',
          label: `НОВЫЙ БОЕЦ: ${BRAWLER_MAP[picked].name}`,
        });
      } else if (skin) {
        rewards.push({
          kind: 'skin',
          amount: 1,
          skinId: skin.skinId,
          brawlerId: SKIN_CATALOG[skin.skinId].brawlerId,
          rarity: 'legendary',
          label: `СКИН: ${skin.name}`,
        });
      } else {
        rewards.push({ kind: 'credits', amount: 300, rarity: 'legendary', label: '+300 Кредитов' });
      }
    }
    return rewards;
  }

  if (boxType === 'regular') {
    const coins = 25 + Math.floor(rng() * 35);
    const pp = 12 + Math.floor(rng() * 18);
    rewards.push({ kind: 'coins', amount: coins, rarity: 'rare', label: `+${coins} Монет` });
    rewards.push({ kind: 'powerPoints', amount: pp, rarity: 'rare', label: `+${pp} Очков силы` });
    if (rng() < 0.4) {
      const credits = 20 + Math.floor(rng() * 25);
      rewards.push({ kind: 'credits', amount: credits, rarity: 'superRare', label: `+${credits} Кредитов` });
    }
    if (rng() < 0.28) {
      const gems = 3 + Math.floor(rng() * 6);
      rewards.push({ kind: 'gems', amount: gems, rarity: 'epic', label: `+${gems} Гемов` });
    }
    if (locked.length > 0 && rng() < 0.22) {
      const picked = locked[Math.floor(rng() * locked.length)];
      rewards.push({
        kind: 'brawler',
        amount: 1,
        brawlerId: picked,
        rarity: 'mythic',
        label: `НОВЫЙ БОЕЦ: ${BRAWLER_MAP[picked].name}`,
      });
    }
  } else if (boxType === 'big') {
    const coins = 80 + Math.floor(rng() * 70);
    const pp = 35 + Math.floor(rng() * 40);
    const credits = 45 + Math.floor(rng() * 45);
    rewards.push({ kind: 'coins', amount: coins, rarity: 'rare', label: `+${coins} Монет` });
    rewards.push({ kind: 'powerPoints', amount: pp, rarity: 'superRare', label: `+${pp} Очков силы` });
    rewards.push({ kind: 'credits', amount: credits, rarity: 'superRare', label: `+${credits} Кредитов` });
    if (rng() < 0.55) {
      const gems = 6 + Math.floor(rng() * 10);
      rewards.push({ kind: 'gems', amount: gems, rarity: 'epic', label: `+${gems} Гемов` });
    }
    if (locked.length > 0 && rng() < 0.45) {
      const picked = locked[Math.floor(rng() * locked.length)];
      rewards.push({
        kind: 'brawler',
        amount: 1,
        brawlerId: picked,
        rarity: 'mythic',
        label: `НОВЫЙ БОЕЦ: ${BRAWLER_MAP[picked].name}`,
      });
    }
  } else {
    const coins = 220 + Math.floor(rng() * 180);
    const pp = 90 + Math.floor(rng() * 80);
    const credits = 110 + Math.floor(rng() * 90);
    const gems = 12 + Math.floor(rng() * 18);
    rewards.push({ kind: 'coins', amount: coins, rarity: 'rare', label: `+${coins} Монет` });
    rewards.push({ kind: 'powerPoints', amount: pp, rarity: 'superRare', label: `+${pp} Очков силы` });
    rewards.push({ kind: 'credits', amount: credits, rarity: 'epic', label: `+${credits} Кредитов` });
    rewards.push({ kind: 'gems', amount: gems, rarity: 'mythic', label: `+${gems} Гемов` });
    if (locked.length > 0 && rng() < 0.78) {
      const picked = locked[Math.floor(rng() * locked.length)];
      rewards.push({
        kind: 'brawler',
        amount: 1,
        brawlerId: picked,
        rarity: 'legendary',
        label: `НОВЫЙ БОЕЦ: ${BRAWLER_MAP[picked].name}`,
      });
    } else if (rng() < 0.45) {
      const skin = pickSkinCandidate(unlockedSkins, rng);
      if (skin) {
        rewards.push({
          kind: 'skin',
          amount: 1,
          skinId: skin.skinId,
          brawlerId: SKIN_CATALOG[skin.skinId].brawlerId,
          rarity: skin.rarity,
          label: `СКИН: ${skin.name}`,
        });
      }
    }
  }

  return rewards;
}

export function applyBoxRewards(profile: PlayerProfile, rewards: BoxRewardItem[]): PlayerProfile {
  let next: PlayerProfile = {
    ...profile,
    unlockedBrawlers: [...profile.unlockedBrawlers],
    brawlerLevels: { ...profile.brawlerLevels },
    boxes: { ...profile.boxes },
    unlockedSkins: [...(profile.unlockedSkins || [])],
    unlockedPins: [...(profile.unlockedPins || [])],
  };
  for (const r of rewards) {
    if (r.kind === 'coins') next.coins += r.amount;
    else if (r.kind === 'powerPoints') next.powerPoints += r.amount;
    else if (r.kind === 'gems') next.gems += r.amount;
    else if (r.kind === 'credits') {
      const overflow = applyCreditsWithFameOverflow(next, r.amount, ALL_BRAWLER_IDS);
      next = overflow.profile;
    } else if (r.kind === 'brawler' && r.brawlerId && !next.unlockedBrawlers.includes(r.brawlerId)) {
      next.unlockedBrawlers.push(r.brawlerId);
      next.brawlerLevels[r.brawlerId] = next.brawlerLevels[r.brawlerId] || 1;
    } else if (r.kind === 'skin' && r.skinId && !next.unlockedSkins.includes(r.skinId)) {
      next.unlockedSkins.push(r.skinId);
    } else if (r.kind === 'pin' && !next.unlockedPins.includes(r.label)) {
      next.unlockedPins.push(r.label);
    }
  }
  return next;
}

export function claimMilestone(profile: PlayerProfile, threshold: number): PlayerProfile | null {
  const milestone = TROPHY_ROAD.find((m) => m.trophies === threshold);
  if (!milestone) return null;
  if (profile.trophies < threshold) return null;
  if (profile.claimedTrophyMilestones.includes(threshold)) return null;

  const next: PlayerProfile = {
    ...profile,
    unlockedBrawlers: [...profile.unlockedBrawlers],
    brawlerLevels: { ...profile.brawlerLevels },
    boxes: { ...profile.boxes },
    claimedTrophyMilestones: [...profile.claimedTrophyMilestones, threshold],
  };

  if (milestone.rewardType === 'coins') next.coins += milestone.amount;
  else if (milestone.rewardType === 'gems') next.gems += milestone.amount;
  else if (milestone.rewardType === 'powerPoints') next.powerPoints += milestone.amount;
  else if (milestone.rewardType === 'box' && milestone.boxType) {
    next.boxes[milestone.boxType] += milestone.amount;
  } else if (milestone.rewardType === 'brawler' && milestone.brawlerId) {
    if (!next.unlockedBrawlers.includes(milestone.brawlerId)) {
      next.unlockedBrawlers.push(milestone.brawlerId);
      next.brawlerLevels[milestone.brawlerId] = 1;
    } else {
      next.coins += 200;
    }
  }

  return next;
}

export function getShopItems(
  profile: PlayerProfile,
  shopConfig: ShopConfig,
  nowMs: number = Date.now()
): ShopItem[] {
  const items: ShopItem[] = [];
  const freeAll = shopConfig.freeAll;

  if (shopConfig.customOffer && shopConfig.customOffer.active && shopConfig.customOffer.expiresAt > nowMs) {
    const o = shopConfig.customOffer;
    items.push({
      id: `custom:${o.id}`,
      title: o.title,
      subtitle: o.description,
      kind: 'custom',
      priceCoins: freeAll ? 0 : o.priceCoins,
      priceGems: freeAll ? 0 : o.priceGems,
      rewardAmount: o.rewardAmount,
      brawlerId: o.rewardBrawlerId ?? undefined,
      accent: '#f59e0b',
      expiresAt: o.expiresAt,
      isLimited: true,
    });
  }

  items.push(
    {
      id: 'shop-starr-drop',
      title: 'Старр-дроп',
      subtitle: 'Шанс на Легендарку и скин!',
      kind: 'box',
      boxType: 'starrDrop',
      priceCoins: 0,
      priceGems: freeAll ? 0 : 19,
      rewardAmount: 1,
      accent: '#facc15',
      isLimited: true,
    },
    {
      id: 'shop-mega-box',
      title: 'Мегаящик',
      subtitle: 'Максимальный дроп',
      kind: 'box',
      boxType: 'mega',
      priceCoins: 0,
      priceGems: freeAll ? 0 : 59,
      rewardAmount: 1,
      accent: '#ef4444',
      expiresAt: nowMs + 1000 * 60 * 60 * 6,
      isLimited: true,
    },
    {
      id: 'daily-coins',
      title: 'Мешочек монет',
      subtitle: '150 Монет',
      kind: 'coins',
      priceCoins: 0,
      priceGems: freeAll ? 0 : 10,
      rewardAmount: 150,
      accent: '#facc15',
    },
    {
      id: 'daily-pp',
      title: 'Очки силы',
      subtitle: '80 Очков силы',
      kind: 'powerPoints',
      priceCoins: freeAll ? 0 : 120,
      priceGems: 0,
      rewardAmount: 80,
      accent: '#ec4899',
    },
    {
      id: 'shop-regular-box',
      title: 'Обычный ящик',
      subtitle: 'Монеты и очки силы',
      kind: 'box',
      boxType: 'regular',
      priceCoins: freeAll ? 0 : 90,
      priceGems: 0,
      rewardAmount: 1,
      accent: '#38bdf8',
    },
    {
      id: 'shop-big-box',
      title: 'Большой ящик',
      subtitle: 'Х3 наград и шанс бойца',
      kind: 'box',
      boxType: 'big',
      priceCoins: 0,
      priceGems: freeAll ? 0 : 25,
      rewardAmount: 1,
      accent: '#a855f7',
    }
  );

  for (const bId of ALL_BRAWLER_IDS) {
    if (!profile.unlockedBrawlers.includes(bId)) {
      const def = BRAWLER_MAP[bId];
      items.push({
        id: `brawler:${bId}`,
        title: def.name,
        subtitle: `${def.rarity} · ${def.role}`,
        kind: 'brawler',
        brawlerId: bId,
        priceCoins: 0,
        priceGems: freeAll ? 0 : def.unlockPriceGems,
        rewardAmount: 1,
        accent: def.primaryColor,
      });
    }
  }

  return items;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function circleRectOverlap(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const nearestX = clamp(cx, rx, rx + rw);
  const nearestY = clamp(cy, ry, ry + rh);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

export function resolveCircleRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { x: number; y: number } {
  const nearestX = clamp(cx, rx, rx + rw);
  const nearestY = clamp(cy, ry, ry + rh);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) return { x: cx, y: cy };

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
    };
  }
  // Center inside rect — push out via shortest axis
  const left = cx - rx;
  const right = rx + rw - cx;
  const top = cy - ry;
  const bottom = ry + rh - cy;
  const minPen = Math.min(left, right, top, bottom);
  if (minPen === left) return { x: rx - radius, y: cy };
  if (minPen === right) return { x: rx + rw + radius, y: cy };
  if (minPen === top) return { x: cx, y: ry - radius };
  return { x: cx, y: ry + rh + radius };
}
