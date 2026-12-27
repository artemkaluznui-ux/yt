import type {
  BrawlerId,
  FamePlanetId,
  FameRankInfo,
  PassReward,
  PassTierDef,
  PlayerProfile,
  QuestItem,
  RarityId,
} from './types';

export const RARITY_META: Record<
  RarityId,
  { name: string; color: string; bg: string; glow: string; rank: number }
> = {
  rare: {
    name: 'РЕДКИЙ',
    color: '#22c55e',
    bg: 'from-emerald-400 to-green-700',
    glow: 'rgba(34, 197, 94, 0.72)',
    rank: 1,
  },
  superRare: {
    name: 'СВЕРХРЕДКИЙ',
    color: '#38bdf8',
    bg: 'from-sky-400 to-blue-700',
    glow: 'rgba(56, 189, 248, 0.75)',
    rank: 2,
  },
  epic: {
    name: 'ЭПИЧЕСКИЙ',
    color: '#c084fc',
    bg: 'from-purple-400 to-violet-800',
    glow: 'rgba(192, 132, 252, 0.8)',
    rank: 3,
  },
  mythic: {
    name: 'МИФИЧЕСКИЙ',
    color: '#ef4444',
    bg: 'from-rose-500 to-red-800',
    glow: 'rgba(239, 68, 68, 0.84)',
    rank: 4,
  },
  legendary: {
    name: 'ЛЕГЕНДАРНЫЙ',
    color: '#facc15',
    bg: 'from-yellow-300 via-amber-400 to-orange-600',
    glow: 'rgba(250, 204, 21, 0.92)',
    rank: 5,
  },
};

export interface FamePlanetMeta {
  id: FamePlanetId;
  name: string;
  color: string;
  accent: string;
  costPerSubTier: number;
}

export const FAME_PLANETS: FamePlanetMeta[] = [
  { id: 'earth', name: 'Земная', color: '#22c55e', accent: '#38bdf8', costPerSubTier: 120 },
  { id: 'lunar', name: 'Лунная', color: '#cbd5e1', accent: '#64748b', costPerSubTier: 200 },
  { id: 'martian', name: 'Марсианская', color: '#ef4444', accent: '#fb923c', costPerSubTier: 320 },
  { id: 'saturnian', name: 'Сатурновская', color: '#f59e0b', accent: '#fde047', costPerSubTier: 480 },
  { id: 'solar', name: 'Солнечная', color: '#facc15', accent: '#f97316', costPerSubTier: 700 },
  { id: 'meteoric', name: 'Метеоритная', color: '#a855f7', accent: '#f43f5e', costPerSubTier: 1000 },
];

const ROMANS: Array<'I' | 'II' | 'III'> = ['I', 'II', 'III'];

export function getFameRankInfo(famePoints: number): FameRankInfo {
  let remaining = Math.max(0, Math.floor(famePoints || 0));
  let idx = 0;

  for (const planet of FAME_PLANETS) {
    for (const roman of ROMANS) {
      const req = planet.costPerSubTier;
      if (remaining < req) {
        return {
          planetId: planet.id,
          planetName: planet.name,
          tierRoman: roman,
          label: `${planet.name} ${roman}`,
          levelIndex: idx,
          progressInLevel: remaining,
          requiredForLevel: req,
          color: planet.color,
          accent: planet.accent,
          isMax: false,
        };
      }
      remaining -= req;
      idx += 1;
    }
  }

  const last = FAME_PLANETS[FAME_PLANETS.length - 1];
  return {
    planetId: last.id,
    planetName: last.name,
    tierRoman: 'III',
    label: `${last.name} III`,
    levelIndex: 17,
    progressInLevel: last.costPerSubTier,
    requiredForLevel: last.costPerSubTier,
    color: last.color,
    accent: last.accent,
    isMax: true,
  };
}

export const PASS_PRICE_GEMS = 169;
export const PASS_PLUS_PRICE_GEMS = 299;
export const PASS_UPGRADE_TO_PLUS_GEMS = 150;
export const TOKENS_PER_PASS_TIER = 100;
export const PASS_TOTAL_TIERS = 30;

export const SKIN_CATALOG: Record<string, { name: string; brawlerId: BrawlerId; rarity: RarityId; chroma?: boolean }> = {
  crow_phoenix: { name: 'Феникс Ворон', brawlerId: 'crow', rarity: 'legendary' },
  crow_gold_chroma: { name: 'Неон-Феникс Ворон', brawlerId: 'crow', rarity: 'legendary', chroma: true },
  spike_sakura: { name: 'Сакура Спайк', brawlerId: 'spike', rarity: 'epic' },
  max_hermes: { name: 'Гермес Макс', brawlerId: 'max', rarity: 'mythic' },
  brock_ranger: { name: 'Космо-Брок', brawlerId: 'brock', rarity: 'superRare' },
  shelly_star: { name: 'Звёздная Шелли', brawlerId: 'shelly', rarity: 'legendary' },
  shelly_nova_chroma: { name: 'Нова Шелли (Хрома)', brawlerId: 'shelly', rarity: 'legendary', chroma: true },
};

export const BRAWL_PASS_TIERS: PassTierDef[] = Array.from({ length: PASS_TOTAL_TIERS }, (_, idx) => {
  const tier = idx + 1;
  const free: PassReward =
    tier % 10 === 0
      ? { kind: 'box', amount: 1, boxType: 'mega', label: 'Мегаящик', rarity: 'legendary' }
      : tier % 5 === 0
        ? { kind: 'gems', amount: 10, label: '+10 Гемов', rarity: 'epic' }
        : tier % 3 === 0
          ? { kind: 'starrDrop', amount: 1, boxType: 'starrDrop', label: 'Старр-дроп', rarity: 'superRare' }
          : tier % 2 === 0
            ? { kind: 'credits', amount: 60, label: '+60 Кредитов', rarity: 'rare' }
            : { kind: 'coins', amount: 120 + tier * 5, label: `+${120 + tier * 5} Монет`, rarity: 'rare' };

  const paid: PassReward =
    tier === 30
      ? { kind: 'skin', amount: 1, skinId: 'crow_phoenix', label: 'Феникс Ворон', rarity: 'legendary' }
      : tier === 15
        ? { kind: 'skin', amount: 1, skinId: 'spike_sakura', label: 'Сакура Спайк', rarity: 'epic' }
        : tier === 10 || tier === 20
          ? { kind: 'pin', amount: 1, label: `Пин «Звезда ${tier}»`, rarity: 'epic' }
          : tier % 4 === 0
            ? { kind: 'box', amount: 1, boxType: 'big', label: 'Большой ящик', rarity: 'mythic' }
            : tier % 3 === 0
              ? { kind: 'gems', amount: 15, label: '+15 Гемов', rarity: 'epic' }
              : { kind: 'powerPoints', amount: 90 + tier * 4, label: `+${90 + tier * 4} Очков`, rarity: 'superRare' };

  const plus: PassReward =
    tier === 30
      ? { kind: 'title', amount: 1, titleText: 'Легенда Арены', label: 'Титул «Легенда Арены»', rarity: 'legendary' }
      : tier === 25
        ? { kind: 'skin', amount: 1, skinId: 'crow_gold_chroma', label: 'Неон-Феникс (Хрома)', rarity: 'legendary' }
        : tier === 12
          ? { kind: 'skin', amount: 1, skinId: 'shelly_nova_chroma', label: 'Нова Шелли (Хрома)', rarity: 'legendary' }
          : tier % 5 === 0
            ? { kind: 'box', amount: 1, boxType: 'mega', label: 'Мегаящик', rarity: 'legendary' }
            : tier % 3 === 0
              ? { kind: 'gems', amount: 25, label: '+25 Гемов', rarity: 'mythic' }
              : { kind: 'coins', amount: 260 + tier * 10, label: `+${260 + tier * 10} Монет`, rarity: 'superRare' };

  return {
    tier,
    tokensRequired: tier * TOKENS_PER_PASS_TIER,
    free,
    paid,
    plus,
  };
});

export function getPassCurrentTier(passTokens: number): number {
  return Math.min(PASS_TOTAL_TIERS, Math.floor(Math.max(0, passTokens) / TOKENS_PER_PASS_TIER));
}

export function applyCreditsWithFameOverflow(
  profile: PlayerProfile,
  creditsAmount: number,
  allBrawlerIds: BrawlerId[]
): { profile: PlayerProfile; wentToFame: number } {
  const amount = Math.max(0, Math.floor(creditsAmount));
  const ownsAll = allBrawlerIds.every((id) => profile.unlockedBrawlers.includes(id));
  if (ownsAll) {
    return {
      profile: {
        ...profile,
        famePoints: (profile.famePoints || 0) + amount,
      },
      wentToFame: amount,
    };
  }
  return {
    profile: {
      ...profile,
      credits: (profile.credits || 0) + amount,
    },
    wentToFame: 0,
  };
}

export function applyPassReward(
  profile: PlayerProfile,
  reward: PassReward,
  allBrawlerIds: BrawlerId[]
): { profile: PlayerProfile; wentToFame: number } {
  let next: PlayerProfile = {
    ...profile,
    boxes: { ...profile.boxes },
    unlockedSkins: [...(profile.unlockedSkins || [])],
    unlockedPins: [...(profile.unlockedPins || [])],
    unlockedTitles: [...(profile.unlockedTitles || [])],
  };
  let wentToFame = 0;

  if (reward.kind === 'coins') next.coins += reward.amount;
  else if (reward.kind === 'powerPoints') next.powerPoints += reward.amount;
  else if (reward.kind === 'gems') next.gems += reward.amount;
  else if (reward.kind === 'credits') {
    const res = applyCreditsWithFameOverflow(next, reward.amount, allBrawlerIds);
    next = res.profile;
    wentToFame = res.wentToFame;
  } else if (reward.kind === 'box' && reward.boxType) {
    next.boxes[reward.boxType] = (next.boxes[reward.boxType] || 0) + reward.amount;
  } else if (reward.kind === 'starrDrop') {
    next.boxes.starrDrop = (next.boxes.starrDrop || 0) + reward.amount;
  } else if (reward.kind === 'skin' && reward.skinId) {
    if (!next.unlockedSkins.includes(reward.skinId)) next.unlockedSkins.push(reward.skinId);
  } else if (reward.kind === 'pin') {
    if (!next.unlockedPins.includes(reward.label)) next.unlockedPins.push(reward.label);
  } else if (reward.kind === 'title' && reward.titleText) {
    if (!next.unlockedTitles.includes(reward.titleText)) next.unlockedTitles.push(reward.titleText);
    next.selectedTitle = reward.titleText;
  }

  return { profile: next, wentToFame };
}

export function createInitialQuests(): QuestItem[] {
  return [
    {
      id: 'd_win3',
      title: 'Победи в 3 катках',
      kind: 'wins',
      period: 'daily',
      target: 3,
      progress: 0,
      tokenReward: 200,
      claimed: false,
    },
    {
      id: 'd_dmg5000',
      title: 'Нанеси 5000 урона',
      kind: 'damage',
      period: 'daily',
      target: 5000,
      progress: 0,
      tokenReward: 250,
      claimed: false,
    },
    {
      id: 'd_crates5',
      title: 'Сломай 5 ящиков',
      kind: 'crates',
      period: 'daily',
      target: 5,
      progress: 0,
      tokenReward: 150,
      claimed: false,
    },
    {
      id: 's_crow',
      title: 'Сыграй за Ворона',
      kind: 'brawler',
      period: 'seasonal',
      target: 2,
      progress: 0,
      tokenReward: 350,
      claimed: false,
      brawlerId: 'crow',
    },
    {
      id: 's_supers',
      title: 'Используй Супер 4 раза',
      kind: 'supers',
      period: 'seasonal',
      target: 4,
      progress: 0,
      tokenReward: 300,
      claimed: false,
    },
    {
      id: 's_top3',
      title: 'Займи Топ-3 в Showdown',
      kind: 'top3',
      period: 'seasonal',
      target: 3,
      progress: 0,
      tokenReward: 400,
      claimed: false,
    },
  ];
}

export function advanceQuestsAfterMatch(
  quests: QuestItem[],
  stats: {
    victory: boolean;
    rank: number;
    damageDealt: number;
    cratesBroken: number;
    supersUsed: number;
    brawlerId: BrawlerId;
    mode: string;
  }
): QuestItem[] {
  return quests.map((q) => {
    if (q.claimed || q.progress >= q.target) return q;
    let delta = 0;
    if (q.kind === 'wins' && stats.victory) delta = 1;
    else if (q.kind === 'damage') delta = stats.damageDealt;
    else if (q.kind === 'crates') delta = stats.cratesBroken;
    else if (q.kind === 'supers') delta = stats.supersUsed;
    else if (q.kind === 'brawler' && q.brawlerId === stats.brawlerId) delta = 1;
    else if (q.kind === 'top3' && stats.mode === 'showdown' && stats.rank <= 3) delta = 1;
    if (delta <= 0) return q;
    return {
      ...q,
      progress: Math.min(q.target, q.progress + delta),
    };
  });
}

export function calculateTokenGain(baseTokens: number, passTierLevel: 0 | 1 | 2): number {
  const mult = passTierLevel === 2 ? 1.2 : 1.0; // Brawl Pass Plus gives +20% token boost!
  return Math.round(baseTokens * mult);
}

export function purchaseBrawlPassTier(
  profile: PlayerProfile,
  targetLevel: 1 | 2
): { ok: boolean; profile?: PlayerProfile; error?: string } {
  if (profile.passTierLevel >= targetLevel) {
    return { ok: false, error: 'Эта ветка уже активирована' };
  }
  const cost =
    targetLevel === 1
      ? PASS_PRICE_GEMS
      : profile.passTierLevel === 1
        ? PASS_UPGRADE_TO_PLUS_GEMS
        : PASS_PRICE_GEMS;

  // In Brawl Stars Plus upgrades cost PASS_UPGRADE_TO_PLUS_GEMS, direct Plus costs PASS_PLUS_PRICE_GEMS
  const finalCost =
    targetLevel === 2 && profile.passTierLevel === 0 ? PASS_PLUS_PRICE_GEMS : cost;

  if (profile.gems < finalCost) {
    return { ok: false, error: `Нужно ${finalCost} гемов` };
  }

  return {
    ok: true,
    profile: {
      ...profile,
      gems: profile.gems - finalCost,
      passTierLevel: targetLevel,
      // Plus gives an instant progress boost of +500 tokens (5 tiers)!
      passTokens: targetLevel === 2 ? (profile.passTokens || 0) + 500 : profile.passTokens || 0,
    },
  };
}
