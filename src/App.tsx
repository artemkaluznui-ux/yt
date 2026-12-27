/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Box,
  Coins,
  Crown,
  Gem,
  ListChecks,
  LogOut,
  Pause,
  Play,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import lobbyArenaBg from './assets/images/lobby_arena_bg_1798372190140.jpg';
import { auth, signInWithGoogle, signOutFirebase, testConnection } from './firebase';
import { BoxOpeningOverlay } from './components/BoxOpeningOverlay';
import { BrawlerAvatar } from './components/BrawlerAvatar';
import { BrawlPassModal } from './components/BrawlPassModal';
import { DevPanel } from './components/DevPanel';
import { FameBadge, FamePlanetIcon } from './components/FameBadge';
import { FameModal } from './components/FameModal';
import { GameCanvas } from './components/GameCanvas';
import {
  BoxesModal,
  BrawlersModal,
  OnlineRoomsModal,
  ShopModal,
  TrophyRoadModal,
} from './components/LobbyModals';
import { SettingsModal } from './components/SettingsModal';
import { VirtualControls } from './components/VirtualControls';
import { sound } from './game/audio';
import { ALL_BRAWLER_IDS, BRAWLER_MAP, TROPHY_ROAD } from './game/brawlers';
import { ArenaEngine } from './game/engine';
import {
  advanceQuestsAfterMatch,
  applyPassReward,
  BRAWL_PASS_TIERS,
  calculateTokenGain,
  getFameRankInfo,
  getPassCurrentTier,
  purchaseBrawlPassTier,
  TOKENS_PER_PASS_TIER,
} from './game/progression';
import {
  applyBoxRewards,
  claimMilestone,
  getUpgradeCost,
  isDevUsername,
  normalizeUsername,
  rollBoxRewards,
} from './game/rules';
import {
  claimAndLoadProfile,
  getLastUsername,
  grantByUsername,
  loadLocalProfileByUsername,
  loadLocalShopConfig,
  loadOrCreateCloudProfile,
  saveProfile,
  saveShopConfig,
  setLastUsername,
  subscribeShopConfig,
} from './game/storage';
import type {
  AppScreen,
  BrawlerId,
  BoxRewardItem,
  BoxType,
  GameMode,
  HudSnapshot,
  LobbyModal,
  MatchSummary,
  OnlineRoomInfo,
  PlayerProfile,
  ShopConfig,
  ShopItem,
} from './game/types';

const LOBBY_BG = lobbyArenaBg;

const INITIAL_HUD: HudSnapshot = {
  hp: 3800,
  maxHp: 3800,
  ammo: 3,
  superCharge: 0,
  powerCubes: 0,
  aliveCount: 6,
  totalCount: 6,
  kills: 0,
  timeRemaining: 120,
  blueScore: 0,
  redScore: 0,
  stormRadiusPct: 100,
  inPoison: false,
  playerInBush: false,
  killFeed: null,
  tutorialStep: 0,
  tutorialHint: null,
  tutorialHighlight: null,
};

export default function App() {
  const engineRef = useRef<ArenaEngine>(new ArenaEngine());

  const [screen, setScreen] = useState<AppScreen>('title');
  const [modal, setModal] = useState<LobbyModal>('none');
  const [usernameInput, setUsernameInput] = useState(() => getLastUsername() || 'Боец');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<PlayerProfile>(() =>
    loadLocalProfileByUsername(getLastUsername() || 'Боец')
  );
  const [shopConfig, setShopConfig] = useState<ShopConfig>(() => loadLocalShopConfig());

  const [mode, setMode] = useState<GameMode>('showdown');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomInfo | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [passInitialTab, setPassInitialTab] = useState<'pass' | 'quests'>('pass');
  const [returnToLobbyAfterBox, setReturnToLobbyAfterBox] = useState(false);
  const [openingState, setOpeningState] = useState<{
    boxType: BoxType;
    rewards: BoxRewardItem[];
  } | null>(null);

  // Track screen orientation strictly so gameplay pauses when vertical
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  // Sync body state attribute for reliable testing & state inspection
  useEffect(() => {
    document.body.dataset.state =
      screen === 'lobby' ? 'lobby' : screen === 'playing' ? 'playing' : screen === 'paused' ? 'paused' : screen === 'gameover' ? 'gameover' : 'title';
  }, [screen]);

  // Firebase connection test + auth state listener
  useEffect(() => {
    void testConnection();
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const preferred = getLastUsername() || user.displayName || 'Боец';
        const loaded = await loadOrCreateCloudProfile(preferred);
        setProfile(loaded);
        setUsernameInput(loaded.username);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe live shop config (synced from Firebase when signed in, else local)
  useEffect(() => {
    if (!authReady) return;
    return subscribeShopConfig((cfg) => setShopConfig(cfg));
  }, [authReady, firebaseUser?.uid]);

  // Support ?autostart=1 to jump straight into combat
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setScreen('playing');
    }
  }, []);

  // Keyboard pause (Escape / P) during match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen === 'playing' && (e.code === 'Escape' || e.code === 'KeyP')) {
        setScreen('paused');
      } else if (screen === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.muted = next;
  };

  const commitProfile = (next: PlayerProfile) => {
    setProfile(next);
    void saveProfile(next);
  };

  const handleEnterLobby = async (e?: React.FormEvent) => {
    e?.preventDefault();
    sound.unlock();
    sound.playButton();
    setUsernameError(null);
    const clean = normalizeUsername(usernameInput);
    if (!clean) {
      setUsernameError('Введите ник (от 1 до 24 символов).');
      return;
    }
    const res = await claimAndLoadProfile(clean);
    if (!res.ok) {
      setUsernameError(res.error);
      return;
    }
    setLastUsername(res.profile.username);
    setProfile(res.profile);
    const params = new URLSearchParams(window.location.search);
    if (!res.profile.tutorialCompleted && params.get('skipTutorial') !== '1' && !isDevUsername(res.profile.username)) {
      setMode('tutorial');
      setScreen('playing');
    } else {
      setScreen('lobby');
    }
  };

  const handleGoogleLogin = async () => {
    sound.unlock();
    sound.playButton();
    setUsernameError(null);
    try {
      const user = await signInWithGoogle();
      const name = normalizeUsername(usernameInput) || user.displayName || 'Боец';
      const res = await claimAndLoadProfile(name);
      if (!res.ok) {
        setUsernameError(res.error);
        return;
      }
      setLastUsername(res.profile.username);
      setProfile(res.profile);
      setUsernameInput(res.profile.username);
      if (!res.profile.tutorialCompleted && !isDevUsername(res.profile.username)) {
        setMode('tutorial');
        setScreen('playing');
      } else {
        setScreen('lobby');
      }
      showToast('Облачное сохранение Firebase активно');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Вход через Google отменён');
    }
  };

  const handleStartMatch = (room: OnlineRoomInfo | null = null, overrideMode?: GameMode) => {
    sound.unlock();
    sound.playButton();
    setOnlineRoom(room);
    if (overrideMode) setMode(overrideMode);
    else if (room) setMode(room.mode);
    else if (mode === 'tutorial') setMode('showdown');
    setModal('none');
    setSummary(null);
    setScreen('playing');
  };

  const handleStartTutorial = () => {
    sound.unlock();
    sound.playButton();
    setOnlineRoom(null);
    setMode('tutorial');
    setModal('none');
    setSummary(null);
    setScreen('playing');
  };

  const handleSkipTutorial = () => {
    commitProfile({ ...profile, tutorialCompleted: true });
    setMode('showdown');
    setScreen('lobby');
  };

  const handleMatchEnd = (result: MatchSummary) => {
    if (result.mode === 'tutorial') {
      // Step 4: Grant & launch free Starr Drop multi-tap opening right after completing the tutorial!
      const tutRewards = rollBoxRewards('starrDrop', profile.unlockedBrawlers, Math.random, profile.unlockedSkins);
      setProfile((prev) => {
        const updated = applyBoxRewards(
          {
            ...prev,
            tutorialCompleted: true,
            coins: prev.coins + result.coinsEarned,
            powerPoints: prev.powerPoints + result.powerPointsEarned,
            gems: prev.gems + result.gemsEarned,
          },
          tutRewards
        );
        void saveProfile(updated);
        return updated;
      });
      setMode('showdown');
      setScreen('lobby');
      setReturnToLobbyAfterBox(true);
      setOpeningState({ boxType: 'starrDrop', rewards: tutRewards });
      return;
    }

    setSummary(result);
    setScreen('gameover');
    setProfile((prev) => {
      const tokenGain = calculateTokenGain(result.victory ? 75 : 35, prev.passTierLevel);
      const updatedQuests = advanceQuestsAfterMatch(prev.quests || [], {
        victory: result.victory,
        rank: result.rank,
        damageDealt: result.damageDealt,
        cratesBroken: result.cratesBroken,
        supersUsed: result.supersUsed,
        brawlerId: result.brawlerId,
        mode: result.mode,
      });
      const next: PlayerProfile = {
        ...prev,
        trophies: Math.max(0, prev.trophies + result.trophiesDelta),
        coins: prev.coins + result.coinsEarned,
        powerPoints: prev.powerPoints + result.powerPointsEarned,
        gems: prev.gems + result.gemsEarned,
        passTokens: (prev.passTokens || 0) + tokenGain,
        quests: updatedQuests,
        boxes: {
          ...prev.boxes,
          regular: prev.boxes.regular + result.boxesEarned,
        },
        wins: prev.wins + (result.victory ? 1 : 0),
      };
      void saveProfile(next);
      return next;
    });
  };

  const handleSelectBrawler = (bId: BrawlerId) => {
    sound.playButton();
    commitProfile({ ...profile, selectedBrawler: bId });
    showToast(`Выбран боец: ${BRAWLER_MAP[bId].name}`);
  };

  const handleUpgradeBrawler = (bId: BrawlerId) => {
    const level = profile.brawlerLevels[bId] || 1;
    if (level >= 11) return;
    const cost = getUpgradeCost(level);
    if (profile.coins < cost.coins || profile.powerPoints < cost.powerPoints) {
      showToast('Недостаточно монет или очков силы');
      return;
    }
    sound.playPickup();
    commitProfile({
      ...profile,
      coins: profile.coins - cost.coins,
      powerPoints: profile.powerPoints - cost.powerPoints,
      brawlerLevels: { ...profile.brawlerLevels, [bId]: level + 1 },
    });
    showToast(`${BRAWLER_MAP[bId].name} улучшен до ${level + 1} ур.!`);
  };

  const handleOpenBox = (boxType: BoxType) => {
    if (!profile.infiniteBoxes && (profile.boxes[boxType] || 0) <= 0) return;
    sound.unlock();
    sound.playBoxPop();
    const rewards = rollBoxRewards(
      boxType,
      profile.unlockedBrawlers,
      Math.random,
      profile.unlockedSkins || []
    );
    setReturnToLobbyAfterBox(false);
    setOpeningState({ boxType, rewards });

    const decremented: PlayerProfile = {
      ...profile,
      boxes: {
        ...profile.boxes,
        [boxType]: profile.infiniteBoxes
          ? profile.boxes[boxType]
          : Math.max(0, (profile.boxes[boxType] || 0) - 1),
      },
    };
    const finalProfile = applyBoxRewards(decremented, rewards);
    commitProfile(finalProfile);
  };

  const handleClaimPassReward = (tier: number, track: 'free' | 'paid' | 'plus') => {
    const def = BRAWL_PASS_TIERS.find((t) => t.tier === tier);
    if (!def) return;
    const reward = track === 'free' ? def.free : track === 'paid' ? def.paid : def.plus;
    const res = applyPassReward(profile, reward, ALL_BRAWLER_IDS);
    const next: PlayerProfile = {
      ...res.profile,
      claimedPassFree:
        track === 'free' ? [...(res.profile.claimedPassFree || []), tier] : res.profile.claimedPassFree,
      claimedPassPaid:
        track === 'paid' ? [...(res.profile.claimedPassPaid || []), tier] : res.profile.claimedPassPaid,
      claimedPassPlus:
        track === 'plus' ? [...(res.profile.claimedPassPlus || []), tier] : res.profile.claimedPassPlus,
    };
    sound.playPickup();
    commitProfile(next);
    showToast(
      res.wentToFame > 0
        ? `+${res.wentToFame} к Славе!`
        : `Получено: ${reward.label}`
    );
  };

  const handleBuyPassTier = (targetLevel: 1 | 2) => {
    const res = purchaseBrawlPassTier(profile, targetLevel);
    if (!res.ok || !res.profile) {
      showToast(res.error || 'Недостаточно гемов');
      return;
    }
    sound.playBoxPop();
    commitProfile(res.profile);
    showToast(
      targetLevel === 2
        ? 'Brawl Pass Plus активирован! +500 токенов и +20% буст!'
        : 'Brawl Pass активирован!'
    );
  };

  const handleClaimQuest = (questId: string) => {
    const q = (profile.quests || []).find((item) => item.id === questId);
    if (!q || q.claimed || q.progress < q.target) return;
    const tokenGain = calculateTokenGain(q.tokenReward, profile.passTierLevel);
    const next: PlayerProfile = {
      ...profile,
      passTokens: (profile.passTokens || 0) + tokenGain,
      quests: (profile.quests || []).map((item) =>
        item.id === questId ? { ...item, claimed: true } : item
      ),
    };
    sound.playPickup();
    commitProfile(next);
    showToast(`+${tokenGain} токенов Brawl Pass!`);
  };

  const handleBuyItem = (item: ShopItem) => {
    if (item.priceGems > 0 && profile.gems < item.priceGems) {
      showToast('Недостаточно гемов');
      return;
    }
    if (item.priceCoins > 0 && profile.coins < item.priceCoins) {
      showToast('Недостаточно монет');
      return;
    }
    sound.playPickup();
    let next: PlayerProfile = {
      ...profile,
      gems: profile.gems - item.priceGems,
      coins: profile.coins - item.priceCoins,
      unlockedBrawlers: [...profile.unlockedBrawlers],
      brawlerLevels: { ...profile.brawlerLevels },
      boxes: { ...profile.boxes },
    };

    if (item.kind === 'coins') next.coins += item.rewardAmount;
    else if (item.kind === 'powerPoints') next.powerPoints += item.rewardAmount;
    else if (item.kind === 'box' && item.boxType) next.boxes[item.boxType] += item.rewardAmount;
    else if (item.kind === 'brawler' && item.brawlerId) {
      if (!next.unlockedBrawlers.includes(item.brawlerId)) {
        next.unlockedBrawlers.push(item.brawlerId);
        next.brawlerLevels[item.brawlerId] = 1;
      }
    } else if (item.kind === 'custom' && shopConfig.customOffer) {
      const o = shopConfig.customOffer;
      if (o.rewardType === 'coins') next.coins += o.rewardAmount;
      else if (o.rewardType === 'gems') next.gems += o.rewardAmount;
      else if (o.rewardType === 'powerPoints') next.powerPoints += o.rewardAmount;
      else if (o.rewardType === 'megaBox') next.boxes.mega += o.rewardAmount;
    }

    commitProfile(next);
    showToast(`Получено: ${item.title}`);
  };

  const handleClaimMilestone = (threshold: number) => {
    const next = claimMilestone(profile, threshold);
    if (!next) return;
    sound.playPickup();
    commitProfile(next);
    showToast(`Награда за ${threshold} кубков получена!`);
  };

  const handleDevGrant = async (
    targetNick: string,
    payload: {
      trophies?: number;
      coins?: number;
      gems?: number;
      powerPoints?: number;
      regularBoxes?: number;
      megaBoxes?: number;
      starrDrops?: number;
      credits?: number;
      passTokens?: number;
      resetTutorial?: boolean;
      unlockAll?: boolean;
      unlockBrawler?: BrawlerId;
      toggleInfiniteBoxes?: boolean;
    }
  ): Promise<string> => {
    const mutator = (p: PlayerProfile): PlayerProfile => {
      const next: PlayerProfile = {
        ...p,
        unlockedBrawlers: [...p.unlockedBrawlers],
        brawlerLevels: { ...p.brawlerLevels },
        boxes: { ...p.boxes },
      };
      if (payload.trophies) next.trophies = Math.max(0, next.trophies + payload.trophies);
      if (payload.coins) next.coins = Math.max(0, next.coins + payload.coins);
      if (payload.gems) next.gems = Math.max(0, next.gems + payload.gems);
      if (payload.powerPoints) next.powerPoints = Math.max(0, next.powerPoints + payload.powerPoints);
      if (payload.regularBoxes) next.boxes.regular += payload.regularBoxes;
      if (payload.megaBoxes) next.boxes.mega += payload.megaBoxes;
      if (payload.starrDrops) next.boxes.starrDrop = (next.boxes.starrDrop || 0) + payload.starrDrops;
      if (payload.credits) {
        const ownsAll = ALL_BRAWLER_IDS.every((id) => next.unlockedBrawlers.includes(id));
        if (ownsAll) next.famePoints = (next.famePoints || 0) + payload.credits;
        else next.credits = (next.credits || 0) + payload.credits;
      }
      if (payload.passTokens) next.passTokens = (next.passTokens || 0) + payload.passTokens;
      if (payload.resetTutorial) next.tutorialCompleted = false;
      if (payload.unlockAll) {
        next.unlockedBrawlers = [...ALL_BRAWLER_IDS];
        for (const id of ALL_BRAWLER_IDS) {
          next.brawlerLevels[id] = next.brawlerLevels[id] || 1;
        }
      }
      if (payload.unlockBrawler && !next.unlockedBrawlers.includes(payload.unlockBrawler)) {
        next.unlockedBrawlers.push(payload.unlockBrawler);
        next.brawlerLevels[payload.unlockBrawler] = 1;
      }
      if (payload.toggleInfiniteBoxes) {
        next.infiniteBoxes = !next.infiniteBoxes;
      }
      return next;
    };

    const res = await grantByUsername(targetNick, mutator);
    if (res.ok && targetNick.trim().toLowerCase() === profile.usernameLower && res.updatedSelf) {
      setProfile(res.updatedSelf);
      void saveProfile(res.updatedSelf);
    }
    return res.message;
  };

  const handleUpdateShop = async (next: ShopConfig): Promise<string> => {
    setShopConfig(next);
    const res = await saveShopConfig(next);
    return res.syncedCloud
      ? 'Магазин обновлён и синхронизирован в Firebase!'
      : 'Магазин обновлён (локально; войдите под admin email для глобальной синхронизации)';
  };

  const activeBrawler = BRAWLER_MAP[profile.selectedBrawler] || BRAWLER_MAP.shelly;
  const activeLevel = profile.brawlerLevels[activeBrawler.id] || 1;
  const fameRank = getFameRankInfo(profile.famePoints || 0);
  const passTier = getPassCurrentTier(profile.passTokens || 0);
  const passProgressPct =
    passTier >= 30 ? 100 : Math.round((((profile.passTokens || 0) % TOKENS_PER_PASS_TIER) / TOKENS_PER_PASS_TIER) * 100);
  const claimableQuests = (profile.quests || []).filter((q) => !q.claimed && q.progress >= q.target).length;
  const claimablePassRewards = BRAWL_PASS_TIERS.reduce((acc, t) => {
    if (passTier < t.tier) return acc;
    if (!(profile.claimedPassFree || []).includes(t.tier)) acc += 1;
    if (profile.passTierLevel >= 1 && !(profile.claimedPassPaid || []).includes(t.tier)) acc += 1;
    if (profile.passTierLevel >= 2 && !(profile.claimedPassPlus || []).includes(t.tier)) acc += 1;
    return acc;
  }, 0);
  const totalBoxes =
    (profile.boxes.regular || 0) +
    (profile.boxes.big || 0) +
    (profile.boxes.mega || 0) +
    (profile.boxes.starrDrop || 0);
  const claimableTrophies = TROPHY_ROAD.filter(
    (m) => profile.trophies >= m.trophies && !profile.claimedTrophyMilestones.includes(m.trophies)
  ).length;
  const isDev = isDevUsername(profile.username);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#060f26]">
      {/* Full-screen landscape container */}
      <div className="relative h-full w-full overflow-hidden bg-[#0b1938]">
        {/* Fullscreen Rotate-Screen Overlay (shown in portrait mode via CSS + JS pause) */}
        <div
          data-testid="portrait-overlay"
          className={`portrait-warning-overlay fixed inset-0 z-[100] flex-col items-center justify-center bg-[#060f26] px-8 text-center ${
            isPortrait ? '!flex' : ''
          }`}
        >
          <div className="brawl-panel mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-[#102a63]">
            <Smartphone className="animate-phone-rotate h-12 w-12 text-yellow-400" />
          </div>
          <h2 className="font-display brawl-text-lg text-3xl text-yellow-300">
            Поверните экран горизонтально
          </h2>
          <p className="mt-3 max-w-xs text-sm font-bold text-sky-200">
            Brawl Arena Mobile работает строго в альбомном режиме — игра поставлена на паузу.
          </p>
        </div>

        {/* Global toast notification */}
        {toast && (
          <div className="brawl-panel pointer-events-none fixed left-1/2 top-16 z-[60] -translate-x-1/2 rounded-2xl bg-yellow-400 px-4 py-2 text-center text-xs font-black text-[#0b1120] shadow-xl">
            {toast}
          </div>
        )}

        {/* TITLE / LOGIN SCREEN (Horizontal landscape split) */}
        {screen === 'title' && (
          <div className="relative flex h-full w-full items-center justify-center gap-6 px-8 py-4 md:gap-14 md:px-16">
            <img
              src={LOBBY_BG}
              alt="Арена"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#08122b]/82 via-[#08122b]/45 to-[#08122b]/85" />

            {/* Left side: Emblem + Hero Mascot */}
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center">
              <svg viewBox="0 0 360 144" className="w-60 sm:w-72 md:w-88 drop-shadow-[0_6px_0_#0b1120]" aria-label="Brawl Arena Mobile">
                <defs>
                  <linearGradient id="brawlGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="55%" stopColor="#facc15" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
                <polygon
                  points="180,4 189,22 209,24 194,36 198,54 180,45 162,54 166,36 151,24 171,22"
                  fill="#facc15"
                  stroke="#0b1120"
                  strokeWidth="5.5"
                />
                <text
                  x="180"
                  y="98"
                  textAnchor="middle"
                  fill="url(#brawlGold)"
                  stroke="#0b1120"
                  strokeWidth="12"
                  paintOrder="stroke fill"
                  fontFamily="Lilita One, Rubik, sans-serif"
                  fontSize="49"
                >
                  BRAWL ARENA
                </text>
                <text
                  x="180"
                  y="130"
                  textAnchor="middle"
                  fill="#38bdf8"
                  stroke="#0b1120"
                  strokeWidth="8"
                  paintOrder="stroke fill"
                  fontFamily="Lilita One, Rubik, sans-serif"
                  fontSize="26"
                >
                  MOBILE
                </text>
              </svg>
              <div className="animate-hero-bob mt-1">
                <BrawlerAvatar brawlerId={profile.selectedBrawler} size={136} />
              </div>
            </div>

            {/* Right side: Login form */}
            <form onSubmit={handleEnterLobby} className="brawl-panel relative z-10 w-full max-w-sm space-y-3 rounded-3xl bg-[#0b1938]/90 p-5">
              <div>
                <label htmlFor="username-input" className="brawl-text mb-1.5 block text-center text-sm font-black text-sky-200">
                  ВВЕДИ УНИКАЛЬНЫЙ НИК
                </label>
                <input
                  id="username-input"
                  type="text"
                  maxLength={24}
                  value={usernameInput}
                  onChange={(e) => {
                    setUsernameInput(e.target.value);
                    if (usernameError) setUsernameError(null);
                  }}
                  placeholder="Например: ВоронPro"
                  className="brawl-panel w-full rounded-2xl bg-[#08122b] px-4 py-2.5 text-center text-lg font-black text-white outline-none focus:border-yellow-400"
                />
                {usernameError && (
                  <p
                    role="alert"
                    data-testid="username-error"
                    className="mt-1.5 rounded-xl border-2 border-[#0b1120] bg-red-500/90 px-3 py-1 text-center text-xs font-black text-white"
                  >
                    {usernameError}
                  </p>
                )}
              </div>
              <button
                type="submit"
                data-start="true"
                className="brawl-btn-play font-display w-full rounded-2xl bg-gradient-to-b from-yellow-300 via-yellow-400 to-amber-500 py-3 text-2xl text-[#0b1120]"
              >
                ВОЙТИ В АРЕНУ
              </button>
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="brawl-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1d4ed8] py-2.5 text-xs font-black text-white"
              >
                <Users className="h-4 w-4" />
                {firebaseUser ? `Онлайн: ${firebaseUser.displayName || 'Аккаунт'}` : 'Войти через Google (Онлайн)'}
              </button>
            </form>
          </div>
        )}

        {/* MAIN LOBBY (Authentic Brawl Stars horizontal layout) */}
        {screen === 'lobby' && (
          <div className="relative flex h-full w-full flex-col justify-between">
            <img
              src={LOBBY_BG}
              alt="Лобби арены"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#08122b]/70 via-transparent to-[#08122b]/75" />

            {/* Top Resource Bar across full width */}
            <div className="relative z-10 flex w-full items-center justify-between gap-2 px-4 pt-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScreen('title')}
                  className="brawl-btn brawl-skew flex items-center gap-1.5 rounded-xl bg-[#102a63] px-3 py-1 text-xs font-black text-white cursor-pointer"
                  title="Сменить ник"
                >
                  <div className="brawl-skew-reset flex items-center gap-1.5">
                    <div className="flex flex-col items-start leading-tight">
                      <span className="max-w-[120px] truncate">{profile.username}</span>
                      {profile.selectedTitle && (
                        <span className="text-[8px] font-black text-yellow-300">«{profile.selectedTitle}»</span>
                      )}
                    </div>
                    <LogOut className="h-3.5 w-3.5 text-sky-300" />
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setModal('fame')}
                  className="cursor-pointer transition-transform active:scale-95"
                  title={`Слава: ${fameRank.label}`}
                >
                  <FameBadge
                    planetId={fameRank.planetId}
                    roman={fameRank.tierRoman}
                    color={fameRank.color}
                    label={fameRank.label}
                  />
                </button>
                {/* Secret DEV PANEL Button — only shown when username === 'dev' */}
                {isDev && (
                  <button
                    type="button"
                    onClick={() => setModal('devPanel')}
                    className="brawl-btn flex items-center gap-1 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-3 py-1.5 text-[11px] font-black text-white shadow-lg cursor-pointer"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    DEV
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setModal('trophyRoad')}
                  className="brawl-panel relative flex items-center gap-1 rounded-xl bg-[#0f234a]/95 px-2.5 py-1 text-xs font-black text-yellow-300 tabular-nums cursor-pointer"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  {profile.trophies}
                  {claimableTrophies > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 h-4 min-w-[16px] rounded-full border border-[#0b1120] bg-yellow-400 px-1 text-[9px] font-black text-[#0b1120] flex items-center justify-center">
                      {claimableTrophies}
                    </span>
                  )}
                </button>
                <div className="brawl-panel flex items-center gap-1 rounded-xl bg-[#0f234a]/95 px-2.5 py-1 text-xs font-black text-amber-300 tabular-nums">
                  <Coins className="h-3.5 w-3.5" />
                  {profile.coins}
                </div>
                <div className="brawl-panel flex items-center gap-1 rounded-xl bg-[#0f234a]/95 px-2.5 py-1 text-xs font-black text-emerald-300 tabular-nums">
                  <Gem className="h-3.5 w-3.5" />
                  {profile.gems}
                </div>
                <button
                  type="button"
                  aria-label="Настройки"
                  onClick={() => setModal('settings')}
                  className="brawl-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#102a63] text-white cursor-pointer"
                >
                  <Settings className="h-4 w-4 text-sky-300" />
                </button>
                <button
                  type="button"
                  aria-label="Звук"
                  onClick={toggleMute}
                  className="brawl-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#102a63] text-white cursor-pointer"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Middle horizontal showcase: Left nav dock | Center Hero | Right play controls */}
            <div className="relative z-10 flex flex-1 items-center justify-between gap-3 px-4 pb-3 pt-1.5">
              {/* Left Compact Dock (2x3 juicy Brawl buttons + Brawl Pass strip) */}
              <div className="flex w-52 flex-col gap-2">
                {/* Prominent Brawl Pass Ribbon Button */}
                <button
                  type="button"
                  onClick={() => {
                    setPassInitialTab('pass');
                    setModal('brawlPass');
                  }}
                  className="brawl-card brawl-skew relative flex w-full flex-col gap-1 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-fuchsia-600 px-3 py-2 text-left cursor-pointer"
                >
                  <div className="brawl-skew-reset flex items-center justify-between">
                    <span className="flex items-center gap-1 font-display text-sm text-white brawl-text leading-none">
                      <Crown className="h-4 w-4 text-yellow-200" />
                      BRAWL PASS
                    </span>
                    <span className="font-display text-[10px] text-yellow-100 brawl-text">
                      УР.{passTier}
                    </span>
                  </div>
                  <div className="brawl-skew-reset h-2.5 w-full overflow-hidden rounded-full border border-[#0b1120] bg-[#0b1120]/70">
                    <div
                      className="h-full bg-gradient-to-r from-yellow-200 to-emerald-300 transition-all duration-500"
                      style={{ width: `${passProgressPct}%` }}
                    />
                  </div>
                  {claimablePassRewards > 0 && (
                    <span className="brawl-skew-reset absolute -right-1.5 -top-1.5 rounded-full border-2 border-[#0b1120] bg-red-500 px-1.5 text-[10px] font-black text-white tabular-nums">
                      {claimablePassRewards}
                    </span>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModal('brawlers')}
                    className="brawl-btn flex items-center justify-center gap-1 rounded-xl bg-[#102a63] px-2 py-2 text-white cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5 text-sky-300" />
                    <span className="text-[10px] font-black">БОЙЦЫ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModal('boxes')}
                    className="brawl-btn relative flex items-center justify-center gap-1 rounded-xl bg-[#102a63] px-2 py-2 text-white cursor-pointer"
                  >
                    <Box className="h-3.5 w-3.5 text-amber-300" />
                    <span className="text-[10px] font-black">ЯЩИКИ</span>
                    {(totalBoxes > 0 || profile.infiniteBoxes) && (
                      <span className="absolute -right-1 -top-1 rounded-full border border-[#0b1120] bg-red-500 px-1 text-[9px] font-black tabular-nums">
                        {profile.infiniteBoxes ? '∞' : totalBoxes}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setModal('shop')}
                    className="brawl-btn relative flex items-center justify-center gap-1 rounded-xl bg-[#102a63] px-2 py-2 text-white cursor-pointer"
                  >
                    <ShoppingBag className="h-3.5 w-3.5 text-emerald-300" />
                    <span className="text-[10px] font-black">МАГАЗИН</span>
                    {(shopConfig.freeAll || (shopConfig.customOffer?.active ?? false)) && (
                      <span className="absolute -right-1 -top-1 rounded-full border border-[#0b1120] bg-emerald-400 px-1 text-[8px] font-black text-[#0b1120]">
                        !
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPassInitialTab('quests');
                      setModal('brawlPass');
                    }}
                    className="brawl-btn relative flex items-center justify-center gap-1 rounded-xl bg-[#102a63] px-2 py-2 text-white cursor-pointer"
                  >
                    <ListChecks className="h-3.5 w-3.5 text-sky-400" />
                    <span className="text-[10px] font-black">КВЕСТЫ</span>
                    {claimableQuests > 0 && (
                      <span className="absolute -right-1 -top-1 rounded-full border border-[#0b1120] bg-emerald-400 px-1 text-[9px] font-black text-[#0b1120] tabular-nums">
                        {claimableQuests}
                      </span>
                    )}
                  </button>
                </div>

                {/* Dedicated Cosmic Fame Button */}
                <button
                  type="button"
                  onClick={() => setModal('fame')}
                  className="brawl-card flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#211b59] to-[#12265c] px-2.5 py-1.5 text-white cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <FamePlanetIcon planetId={fameRank.planetId} size={22} />
                    <div className="text-left leading-tight">
                      <div className="font-display text-[11px] text-purple-200 brawl-text">СЛАВА</div>
                      <div className="text-[9px] font-bold text-white/80">{fameRank.label}</div>
                    </div>
                  </div>
                  <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                </button>
              </div>

              {/* Center Brawler Pedestal Showcase */}
              <div className="flex flex-1 flex-col items-center justify-center">
                <button
                  type="button"
                  onClick={() => setModal('brawlers')}
                  className="group flex flex-col items-center focus:outline-none"
                >
                  <div className="brawl-panel mb-1 rounded-xl bg-[#0b1938]/90 px-4 py-1 text-center">
                    <div className="font-display brawl-text text-xl leading-none text-white">
                      {activeBrawler.name}
                    </div>
                    <div className="mt-0.5 text-[10px] font-black text-yellow-300">
                      {activeBrawler.role} · Ур. {activeLevel}
                    </div>
                  </div>
                  <div className="animate-hero-bob transition-transform group-active:scale-95">
                    <BrawlerAvatar brawlerId={activeBrawler.id} size={185} />
                  </div>
                </button>
              </div>

              {/* Right Action Zone: Mode selector + Giant PLAY Button */}
              <div className="flex w-60 flex-col justify-end gap-2.5 self-end sm:w-68">
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'showdown' as GameMode, label: 'Showdown' },
                    { id: 'duel' as GameMode, label: '1v1' },
                    { id: 'team3v3' as GameMode, label: '3v3' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        sound.playButton();
                        setMode(m.id);
                      }}
                      className={`brawl-btn rounded-xl py-2 text-xs font-black ${
                        mode === m.id
                          ? 'bg-sky-400 text-[#0b1120]'
                          : 'bg-[#102a63]/95 text-sky-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      sound.playButton();
                      setModal('online');
                    }}
                    className="brawl-btn flex items-center justify-center gap-1 rounded-xl bg-purple-600 py-2 text-xs font-black text-white"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Онлайн
                  </button>
                </div>

                <button
                  type="button"
                  data-start="true"
                  onClick={() => handleStartMatch(null)}
                  className="brawl-btn-play font-display flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-yellow-300 via-yellow-400 to-amber-500 py-4 text-4xl text-[#0b1120]"
                >
                  <Play className="h-8 w-8 fill-current" />
                  ИГРАТЬ
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE PLAYING ARENA (Full-screen landscape) */}
        {(screen === 'playing' || screen === 'paused' || screen === 'gameover') && (
          <div className="relative h-full w-full overflow-hidden">
            <GameCanvas
              engineRef={engineRef}
              mode={mode}
              playerName={profile.username}
              playerBrawler={profile.selectedBrawler}
              playerLevel={activeLevel}
              localUid={profile.uid}
              onlineRoom={onlineRoom}
              paused={screen !== 'playing' || isPortrait}
              fameLabel={fameRank.label}
              fameColor={fameRank.color}
              onHudUpdate={setHud}
              onMatchEnd={handleMatchEnd}
            />

            {/* Low HP / Poison peripheral vignette */}
            {(hud.inPoison || hud.hp < hud.maxHp * 0.28) && screen === 'playing' && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  boxShadow: hud.inPoison
                    ? 'inset 0 0 80px rgba(34,197,94,0.65)'
                    : 'inset 0 0 80px rgba(239,68,68,0.6)',
                }}
              />
            )}

            {/* Corner-Anchored Top Arena HUD */}
            {screen === 'playing' && (
              <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex w-full items-start justify-between px-4 pt-3">
                <div className="flex flex-col gap-1">
                  <div className="brawl-panel flex items-center gap-2 rounded-xl bg-[#0b1938]/90 px-3 py-1.5">
                    {mode === 'tutorial' ? (
                      <div className="font-display text-xs text-emerald-300 brawl-text">
                        ОБУЧЕНИЕ · ШАГ {Math.min(3, hud.tutorialStep + 1)}/3
                      </div>
                    ) : mode === 'team3v3' ? (
                      <div className="font-display text-lg tabular-nums">
                        <span className="text-sky-400">{hud.blueScore}</span>
                        <span className="mx-1 text-white/60">:</span>
                        <span className="text-red-400">{hud.redScore}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-xs font-black text-white tabular-nums">
                        <Users className="h-4 w-4 text-emerald-400" />
                        <span>Живых: {hud.aliveCount}</span>
                      </div>
                    )}
                    {mode !== 'tutorial' && (
                      <>
                        <span className="text-white/30">·</span>
                        <div className="flex items-center gap-1 text-xs font-black text-yellow-300 tabular-nums">
                          <Skull className="h-3.5 w-3.5" />
                          <span>{hud.kills}</span>
                        </div>
                      </>
                    )}
                  </div>
                  {hud.killFeed && (
                    <div className="rounded-lg border-2 border-[#0b1120] bg-black/75 px-2.5 py-0.5 text-[11px] font-black text-yellow-200">
                      {hud.killFeed}
                    </div>
                  )}
                </div>

                {/* Centered Interactive Tutorial Callout Banner */}
                {mode === 'tutorial' && hud.tutorialHint && (
                  <div className="brawl-card brawl-skew bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-1.5 rounded-xl">
                    <span className="brawl-skew-reset inline-block font-display text-sm text-white brawl-text">
                      {hud.tutorialHint}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {mode === 'tutorial' ? (
                    <button
                      type="button"
                      onClick={handleSkipTutorial}
                      className="brawl-btn pointer-events-auto rounded-xl bg-slate-800/90 px-3 py-1.5 text-xs font-black text-white cursor-pointer"
                    >
                      ПРОПУСТИТЬ
                    </button>
                  ) : (
                    <div className="brawl-panel rounded-xl bg-[#0b1938]/90 px-2.5 py-1.5 text-xs font-black text-white tabular-nums">
                      {Math.floor(hud.timeRemaining / 60)}:
                      {String(hud.timeRemaining % 60).padStart(2, '0')}
                    </div>
                  )}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Пауза"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setScreen('paused');
                    }}
                    className="brawl-btn pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl bg-yellow-400 text-[#0b1120] cursor-pointer"
                  >
                    <Pause className="h-4 w-4 fill-current" />
                  </button>
                </div>
              </div>
            )}

            {/* Multi-touch Dual Joysticks + Super Button */}
            {screen === 'playing' && (
              <VirtualControls
                engineRef={engineRef}
                superCharge={hud.superCharge}
                tutorialHighlight={mode === 'tutorial' ? hud.tutorialHighlight : null}
              />
            )}

            {/* Pause Modal */}
            {screen === 'paused' && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-5">
                <div className="brawl-panel w-full max-w-[320px] space-y-3 rounded-3xl bg-[#0e224e] p-5 text-center">
                  <h2 className="font-display brawl-text-lg text-3xl text-yellow-300">ПАУЗА</h2>
                  <button
                    type="button"
                    onClick={() => setScreen('playing')}
                    className="brawl-btn-play font-display w-full rounded-2xl bg-emerald-400 py-3 text-2xl text-[#0b1120]"
                  >
                    ПРОДОЛЖИТЬ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartMatch(onlineRoom)}
                    className="brawl-btn w-full rounded-2xl bg-sky-400 py-2.5 text-base font-black text-[#0b1120]"
                  >
                    ЗАНОВО
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineRoom(null);
                      setScreen('lobby');
                    }}
                    className="brawl-btn w-full rounded-2xl bg-red-500 py-2.5 text-base font-black text-white"
                  >
                    В ЛОББИ
                  </button>
                </div>
              </div>
            )}

            {/* Match End / Results Modal */}
            {screen === 'gameover' && summary && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
                <div className="brawl-panel w-full max-w-[360px] rounded-3xl bg-[#0e224e] p-5 text-center">
                  <div
                    className={`font-display brawl-text-lg text-4xl ${
                      summary.victory ? 'text-yellow-300' : 'text-red-400'
                    }`}
                  >
                    {summary.victory ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ'}
                  </div>
                  <div className="mt-1 text-sm font-black text-sky-200 tabular-nums">
                    Место {summary.rank} / {summary.totalPlayers} · Фрагов: {summary.kills} · Урон: {summary.damageDealt}
                  </div>

                  <div className="my-4 grid grid-cols-2 gap-2.5">
                    <div className="brawl-panel rounded-2xl bg-[#17336e] p-2.5">
                      <Trophy className="mx-auto h-6 w-6 text-yellow-400" />
                      <div className={`font-display text-2xl tabular-nums ${summary.trophiesDelta >= 0 ? 'text-emerald-300' : 'text-red-400'}`}>
                        {summary.trophiesDelta >= 0 ? `+${summary.trophiesDelta}` : summary.trophiesDelta}
                      </div>
                      <div className="text-[10px] font-bold text-white/70">Кубки</div>
                    </div>
                    <div className="brawl-panel rounded-2xl bg-[#17336e] p-2.5">
                      <Coins className="mx-auto h-6 w-6 text-amber-300" />
                      <div className="font-display text-2xl text-amber-200 tabular-nums">+{summary.coinsEarned}</div>
                      <div className="text-[10px] font-bold text-white/70">Монеты</div>
                    </div>
                  </div>

                  {(summary.gemsEarned > 0 || summary.boxesEarned > 0 || summary.mode !== 'tutorial') && (
                    <div className="brawl-panel mb-4 rounded-xl bg-emerald-500/20 py-2 text-xs font-black text-emerald-300 tabular-nums">
                      Бонус: +{calculateTokenGain(summary.victory ? 75 : 35, profile.passTierLevel)} токенов БП
                      {summary.gemsEarned > 0 ? ` · +${summary.gemsEarned} 💎` : ''}
                      {summary.boxesEarned > 0 ? ` · +${summary.boxesEarned} 📦` : ''}
                    </div>
                  )}

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOnlineRoom(null);
                        setScreen('lobby');
                      }}
                      className="brawl-btn flex-1 rounded-2xl bg-sky-400 py-3 text-base font-black text-[#0b1120]"
                    >
                      В ЛОББИ
                    </button>
                    <button
                      type="button"
                      data-start="true"
                      onClick={() => handleStartMatch(null)}
                      className="brawl-btn-play font-display flex-1 rounded-2xl bg-yellow-400 py-3 text-xl text-[#0b1120]"
                    >
                      ЕЩЁ РАЗ
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Lobby Modals */}
        {modal === 'brawlers' && (
          <BrawlersModal
            profile={profile}
            onSelect={handleSelectBrawler}
            onUpgrade={handleUpgradeBrawler}
            onClose={() => setModal('none')}
          />
        )}
        {modal === 'boxes' && (
          <BoxesModal
            profile={profile}
            onOpenBox={handleOpenBox}
            onClose={() => setModal('none')}
          />
        )}
        {modal === 'shop' && (
          <ShopModal
            profile={profile}
            shopConfig={shopConfig}
            onBuy={handleBuyItem}
            onClose={() => setModal('none')}
          />
        )}
        {modal === 'trophyRoad' && (
          <TrophyRoadModal
            profile={profile}
            onClaim={handleClaimMilestone}
            onClose={() => setModal('none')}
          />
        )}
        {modal === 'fame' && (
          <FameModal profile={profile} onClose={() => setModal('none')} />
        )}
        {modal === 'brawlPass' && (
          <BrawlPassModal
            profile={profile}
            initialTab={passInitialTab}
            onClose={() => setModal('none')}
            onClaimPassReward={handleClaimPassReward}
            onBuyPassTier={handleBuyPassTier}
            onClaimQuest={handleClaimQuest}
          />
        )}
        {modal === 'settings' && (
          <SettingsModal
            profile={profile}
            soundEnabled={!muted}
            onToggleSound={toggleMute}
            onStartTutorial={handleStartTutorial}
            onSelectTitle={(title) => {
              commitProfile({ ...profile, selectedTitle: title });
              showToast(title ? `Титул: «${title}»` : 'Титул скрыт');
            }}
            onOpenFame={() => setModal('fame')}
            onClose={() => setModal('none')}
          />
        )}
        {modal === 'online' && (
          <OnlineRoomsModal
            mode={mode}
            onJoinRoom={(room) => handleStartMatch(room)}
            onClose={() => setModal('none')}
          />
        )}
        {modal === 'devPanel' && isDev && (
          <DevPanel
            profile={profile}
            shopConfig={shopConfig}
            onGrantResources={handleDevGrant}
            onUpdateShopConfig={handleUpdateShop}
            onClose={() => setModal('none')}
          />
        )}

        {/* Fullscreen Juicy Multi-Tap Box / Starr Drop Opening Overlay */}
        {openingState && (
          <BoxOpeningOverlay
            boxType={openingState.boxType}
            rewards={openingState.rewards}
            onClaimAndClose={() => {
              sound.playPickup();
              setOpeningState(null);
              if (returnToLobbyAfterBox) {
                setReturnToLobbyAfterBox(false);
                setScreen('lobby');
                showToast('Обучение пройдено! Удачи на арене!');
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
