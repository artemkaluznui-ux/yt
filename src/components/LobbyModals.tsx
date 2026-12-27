import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  Gem,
  Lock,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import boxBigImg from '../assets/images/box_big_1798372193021.jpg';
import boxMegaImg from '../assets/images/box_mega_1798372191417.jpg';
import boxRegularImg from '../assets/images/box_regular_1798372190342.jpg';
import { BRAWLERS, BRAWLER_MAP, TROPHY_ROAD } from '../game/brawlers';
import {
  getShopItems,
  getUpgradeCost,
} from '../game/rules';
import { canUseCloudSync, createOnlineRoom, listOnlineRooms } from '../game/storage';
import type {
  BrawlerId,
  BoxType,
  GameMode,
  OnlineRoomInfo,
  PlayerProfile,
  ShopConfig,
  ShopItem,
} from '../game/types';
import { BrawlerAvatar } from './BrawlerAvatar';

const BOX_IMAGES: Partial<Record<BoxType, string>> = {
  regular: boxRegularImg,
  big: boxBigImg,
  mega: boxMegaImg,
};

function StarrDropIcon({ className = 'h-20 w-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`${className} drop-shadow-[0_4px_0_#0b1120]`}>
      <polygon
        points="50,6 63,34 94,38 71,59 77,90 50,74 23,90 29,59 6,38 37,34"
        fill="#facc15"
        stroke="#0b1120"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <polygon
        points="50,18 59,37 80,40 64,55 68,76 50,65 32,76 36,55 20,40 41,37"
        fill="#fef08a"
      />
      <circle cx="40" cy="48" r="4.5" fill="#0b1120" />
      <circle cx="60" cy="48" r="4.5" fill="#0b1120" />
      <path d="M42 59 Q50 65 58 59" stroke="#0b1120" strokeWidth="3.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const BOX_META: Record<BoxType, { name: string; desc: string; bg: string }> = {
  starrDrop: { name: 'Старр-дроп', desc: 'Редкий → Легендарный приз!', bg: 'from-yellow-400 via-amber-500 to-orange-600' },
  regular: { name: 'Обычный ящик', desc: 'Монеты, кредиты и шанс бойца', bg: 'from-sky-500 to-blue-700' },
  big: { name: 'Большой ящик', desc: 'Х3 наград и высокий шанс', bg: 'from-purple-500 to-indigo-800' },
  mega: { name: 'Мегаящик', desc: 'Огромный дроп + гемы и скин', bg: 'from-rose-500 to-red-700' },
};

function ModalShell({
  title,
  accentClass,
  onClose,
  children,
}: {
  title: string;
  accentClass: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="brawl-panel flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[#0e224e]">
        <div className={`flex items-center justify-between border-b-[3px] border-[#0b1120] px-5 py-2.5 ${accentClass}`}>
          <h2 className="font-display brawl-text text-2xl text-white">{title}</h2>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={onClose}
            className="brawl-btn flex h-10 w-10 items-center justify-center rounded-xl bg-red-500 text-white"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>
        </div>
        <div className="sheet-scroll flex-1 overflow-y-auto p-3">{children}</div>
      </div>
    </div>
  );
}

export function BrawlersModal({
  profile,
  onSelect,
  onUpgrade,
  onClose,
}: {
  profile: PlayerProfile;
  onSelect: (id: BrawlerId) => void;
  onUpgrade: (id: BrawlerId) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell title="БОЙЦЫ" accentClass="bg-gradient-to-r from-sky-600 to-blue-700" onClose={onClose}>
      <div className="grid grid-cols-3 gap-3">
        {BRAWLERS.map((b) => {
          const unlocked = profile.unlockedBrawlers.includes(b.id);
          const selected = profile.selectedBrawler === b.id;
          const level = profile.brawlerLevels[b.id] || 1;
          const cost = getUpgradeCost(level);
          const canUpgrade =
            unlocked && level < 11 && profile.coins >= cost.coins && profile.powerPoints >= cost.powerPoints;

          return (
            <div
              key={b.id}
              className={`brawl-panel relative flex flex-col items-center rounded-2xl p-2.5 text-center ${
                selected ? 'bg-yellow-500/20 ring-2 ring-yellow-400' : unlocked ? 'bg-[#17336e]' : 'bg-slate-900/80'
              }`}
            >
              <div className="flex w-full items-center justify-between text-[11px] font-black">
                <span style={{ color: b.rarityColor }}>{b.role}</span>
                {unlocked ? (
                  <span className="rounded bg-[#0b1120] px-1.5 py-0.5 text-yellow-300 tabular-nums">
                    Ур. {level}
                  </span>
                ) : (
                  <Lock className="h-4 w-4 text-slate-400" />
                )}
              </div>

              <div className={`my-1 ${!unlocked ? 'opacity-45 grayscale' : ''}`}>
                <BrawlerAvatar brawlerId={b.id} size={82} />
              </div>

              <div className="font-display brawl-text text-lg leading-tight text-white">{b.name}</div>
              <div className="mt-0.5 text-[10px] font-bold text-sky-200">
                HP {Math.round(b.maxHp * (1 + (level - 1) * 0.1))} · Урон {Math.round(b.damage * b.pellets * (1 + (level - 1) * 0.1))}
              </div>

              {unlocked ? (
                <div className="mt-2 flex w-full flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelect(b.id)}
                    className={`brawl-btn w-full rounded-xl py-1.5 text-xs font-black ${
                      selected ? 'bg-emerald-400 text-[#0b1120]' : 'bg-sky-400 text-[#0b1120]'
                    }`}
                  >
                    {selected ? 'ВЫБРАН' : 'ВЫБРАТЬ'}
                  </button>
                  <button
                    type="button"
                    disabled={!canUpgrade}
                    onClick={() => onUpgrade(b.id)}
                    className={`brawl-btn flex w-full items-center justify-center gap-1 rounded-xl py-1 text-[10px] font-black ${
                      canUpgrade
                        ? 'bg-pink-500 text-white'
                        : 'bg-slate-700 text-slate-300 opacity-70'
                    }`}
                  >
                    <Zap className="h-3 w-3" />
                    <span>
                      {level >= 11 ? 'МАКС' : `${cost.powerPoints}⚡ ${cost.coins}💰`}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="mt-2 w-full rounded-xl bg-black/40 py-1.5 text-[11px] font-black text-slate-300">
                  Из ящика / {b.unlockPriceGems}💎
                </div>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function BoxesModal({
  profile,
  onOpenBox,
  onClose,
}: {
  profile: PlayerProfile;
  onOpenBox: (boxType: BoxType) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell title="ЯЩИКИ И СТАРР-ДРОПЫ" accentClass="bg-gradient-to-r from-amber-500 to-orange-600" onClose={onClose}>
      {profile.infiniteBoxes && (
        <div className="brawl-card mb-3 flex items-center justify-center gap-2 rounded-2xl bg-yellow-400 py-1.5 text-xs font-black text-[#0b1120]">
          <Sparkles className="h-4 w-4" />
          БЕСКОНЕЧНЫЕ ЯЩИКИ АКТИВНЫ (DEV)
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(['starrDrop', 'regular', 'big', 'mega'] as BoxType[]).map((bt) => {
          const count = profile.boxes[bt] || 0;
          const canOpen = profile.infiniteBoxes || count > 0;
          const meta = BOX_META[bt];
          return (
            <div
              key={bt}
              className={`brawl-card flex flex-col items-center gap-2 rounded-2xl bg-gradient-to-br p-3 text-center ${meta.bg}`}
            >
              {bt === 'starrDrop' ? (
                <div className="h-20 w-20 flex items-center justify-center animate-hero-bob">
                  <StarrDropIcon className="h-20 w-20" />
                </div>
              ) : (
                <img
                  src={BOX_IMAGES[bt]}
                  alt={meta.name}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 shrink-0 rounded-2xl border-[3px] border-[#0b1120] object-cover bg-[#0d1f47]"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-display brawl-text text-lg leading-tight text-white">{meta.name}</div>
                <div className="mt-0.5 text-[10px] font-bold text-white/90 leading-snug">{meta.desc}</div>
                <div className="mt-1 text-xs font-black text-yellow-200 tabular-nums">
                  В наличии: {profile.infiniteBoxes ? '∞' : count}
                </div>
              </div>
              <button
                type="button"
                disabled={!canOpen}
                onClick={() => onOpenBox(bt)}
                className={`brawl-btn brawl-skew w-full rounded-xl px-3 py-1.5 text-sm font-display cursor-pointer ${
                  canOpen ? 'bg-yellow-300 text-[#0b1120]' : 'bg-slate-700 text-slate-300 opacity-60'
                }`}
              >
                <span className="brawl-skew-reset inline-block">ОТКРЫТЬ</span>
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function ShopModal({
  profile,
  shopConfig,
  onBuy,
  onClose,
}: {
  profile: PlayerProfile;
  shopConfig: ShopConfig;
  onBuy: (item: ShopItem) => void;
  onClose: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const items = getShopItems(profile, shopConfig, now);
  const formatTime = (exp: number) => {
    const diff = Math.max(0, Math.floor((exp - now) / 1000));
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    return `${h > 0 ? `${h}ч ` : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <ModalShell title="МАГАЗИН" accentClass="bg-gradient-to-r from-emerald-500 to-teal-700" onClose={onClose}>
      {shopConfig.freeAll && (
        <div className="brawl-panel mb-3 flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-2 text-xs font-black text-[#0b1120]">
          <ShoppingBag className="h-4 w-4" />
          ВСЕ ТОВАРЫ БЕСПЛАТНО! (АКЦИЯ DEV)
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((item) => {
          const isFree = item.priceCoins === 0 && item.priceGems === 0;
          const canAfford =
            isFree || (item.priceGems > 0 ? profile.gems >= item.priceGems : profile.coins >= item.priceCoins);
          return (
            <div
              key={item.id}
              className={`brawl-panel flex flex-col justify-between rounded-2xl p-3 ${
                item.isLimited
                  ? 'col-span-2 md:col-span-4 bg-gradient-to-r from-amber-500/90 to-red-600/90'
                  : 'bg-[#17336e]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display brawl-text text-lg leading-tight text-white">
                    {item.title}
                  </span>
                  {item.expiresAt && (
                    <span className="flex shrink-0 items-center gap-1 rounded bg-[#0b1120] px-1.5 py-0.5 text-[10px] font-black text-yellow-300 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {formatTime(item.expiresAt)}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs font-bold text-white/90">{item.subtitle}</p>
              </div>

              <div className="my-2 flex items-center justify-center">
                {item.kind === 'brawler' && item.brawlerId ? (
                  <BrawlerAvatar brawlerId={item.brawlerId} size={74} />
                ) : item.kind === 'box' && item.boxType === 'starrDrop' ? (
                  <StarrDropIcon className="h-16 w-16" />
                ) : item.kind === 'box' && item.boxType && BOX_IMAGES[item.boxType] ? (
                  <img
                    src={BOX_IMAGES[item.boxType]}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-xl border-2 border-[#0b1120] object-cover"
                  />
                ) : item.kind === 'coins' ? (
                  <Coins className="h-12 w-12 text-yellow-300" />
                ) : item.kind === 'powerPoints' ? (
                  <Zap className="h-12 w-12 text-pink-300" />
                ) : (
                  <Sparkles className="h-12 w-12 text-yellow-200" />
                )}
              </div>

              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuy(item)}
                className={`brawl-btn flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-black tabular-nums ${
                  isFree
                    ? 'bg-emerald-400 text-[#0b1120]'
                    : canAfford
                      ? 'bg-yellow-400 text-[#0b1120]'
                      : 'bg-slate-700 text-slate-300 opacity-65'
                }`}
              >
                {isFree ? (
                  'БЕСПЛАТНО'
                ) : item.priceGems > 0 ? (
                  <>
                    <Gem className="h-4 w-4 text-emerald-700" />
                    {item.priceGems}
                  </>
                ) : (
                  <>
                    <Coins className="h-4 w-4 text-amber-700" />
                    {item.priceCoins}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function TrophyRoadModal({
  profile,
  onClaim,
  onClose,
}: {
  profile: PlayerProfile;
  onClaim: (threshold: number) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell title="ПУТЬ К СЛАВЕ" accentClass="bg-gradient-to-r from-yellow-500 to-amber-600" onClose={onClose}>
      <div className="brawl-panel mb-3 flex items-center justify-between rounded-2xl bg-[#17336e] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="h-6 w-6 text-yellow-400" />
          <span className="text-sm font-black text-white">Ваши кубки</span>
        </div>
        <span className="font-display brawl-text text-2xl text-yellow-300 tabular-nums">
          {profile.trophies}
        </span>
      </div>
      <div className="flex flex-col gap-2.5">
        {TROPHY_ROAD.map((m) => {
          const claimed = profile.claimedTrophyMilestones.includes(m.trophies);
          const unlocked = profile.trophies >= m.trophies;
          return (
            <div
              key={m.trophies}
              className={`brawl-panel flex items-center justify-between rounded-2xl px-3.5 py-2.5 ${
                claimed
                  ? 'bg-emerald-900/50'
                  : unlocked
                    ? 'bg-gradient-to-r from-yellow-500/30 to-amber-500/20'
                    : 'bg-[#132959]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-14 flex-col items-center justify-center rounded-xl border-2 border-[#0b1120] bg-[#0b1120] text-yellow-300">
                  <span className="font-display text-base leading-none tabular-nums">{m.trophies}</span>
                  <span className="text-[9px] font-bold text-white/70">🏆</span>
                </div>
                <div>
                  <div className="font-display text-base text-white">{m.label}</div>
                  {m.brawlerId && (
                    <div className="text-[11px] font-bold text-sky-200">
                      Боец: {BRAWLER_MAP[m.brawlerId].name}
                    </div>
                  )}
                </div>
              </div>
              {claimed ? (
                <span className="flex items-center gap-1 rounded-xl bg-emerald-500/30 px-3 py-1.5 text-xs font-black text-emerald-300">
                  <Check className="h-4 w-4" />
                  ВЗЯТО
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onClaim(m.trophies)}
                  className={`brawl-btn rounded-xl px-3.5 py-1.5 text-xs font-black ${
                    unlocked ? 'bg-yellow-400 text-[#0b1120]' : 'bg-slate-700 text-slate-300 opacity-60'
                  }`}
                >
                  {unlocked ? 'ЗАБРАТЬ' : 'ЗАКРЫТО'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function OnlineRoomsModal({
  mode,
  onJoinRoom,
  onClose,
}: {
  mode: GameMode;
  onJoinRoom: (room: OnlineRoomInfo) => void;
  onClose: () => void;
}) {
  const cloudReady = canUseCloudSync();
  const [rooms, setRooms] = useState<OnlineRoomInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!cloudReady) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listOnlineRooms();
      setRooms(list);
    } catch {
      setError('Не удалось загрузить комнаты');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [cloudReady]);

  const handleCreate = async () => {
    if (!cloudReady) return;
    setLoading(true);
    setError(null);
    try {
      const room = await createOnlineRoom(mode);
      if (room) onJoinRoom(room);
    } catch {
      setError('Не удалось создать комнату');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell title="ОНЛАЙН КОМНАТЫ" accentClass="bg-gradient-to-r from-indigo-500 to-purple-700" onClose={onClose}>
      {!cloudReady ? (
        <div className="brawl-panel rounded-2xl bg-[#17336e] p-4 text-center">
          <Users className="mx-auto h-10 w-10 text-sky-300" />
          <div className="font-display mt-2 text-xl text-white">Offline-режим активен</div>
          <p className="mt-1 text-xs font-semibold text-sky-100">
            Для реального онлайн-мультиплеера через Firebase войдите через Google на стартовом экране. Сейчас все бои работают без задержек против умных ботов!
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleCreate}
              className="brawl-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-yellow-400 py-2.5 text-sm font-black text-[#0b1120]"
            >
              <Plus className="h-4 w-4 stroke-[3]" />
              СОЗДАТЬ КОМНАТУ
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={refresh}
              aria-label="Обновить список комнат"
              className="brawl-btn flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500 text-white"
            >
              <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          {error && <div className="rounded-xl bg-red-500/30 p-2 text-center text-xs font-bold">{error}</div>}
          {rooms.length === 0 ? (
            <div className="rounded-2xl bg-black/25 p-5 text-center text-xs font-bold text-sky-200">
              Открытых комнат пока нет. Создайте первую!
            </div>
          ) : (
            rooms.map((r) => (
              <div
                key={r.roomId}
                className="brawl-panel flex items-center justify-between rounded-2xl bg-[#17336e] px-3 py-2.5"
              >
                <div>
                  <div className="font-display text-base text-white">
                    {r.mode === 'showdown' ? 'Showdown' : r.mode === 'duel' ? '1v1 Дуэль' : '3v3 Битва'}
                  </div>
                  <div className="text-[11px] font-bold text-sky-200 tabular-nums">
                    Игроков: {r.playerCount}/{r.maxPlayers} · {r.status}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJoinRoom(r)}
                  className="brawl-btn rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#0b1120]"
                >
                  ВОЙТИ
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </ModalShell>
  );
}
