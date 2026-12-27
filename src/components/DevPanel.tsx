import { useState } from 'react';
import {
  Box,
  Coins,
  Gem,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trophy,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import { ALL_BRAWLER_IDS, BRAWLERS } from '../game/brawlers';
import type { BrawlerId, CustomOffer, PlayerProfile, ShopConfig } from '../game/types';

interface DevPanelProps {
  profile: PlayerProfile;
  shopConfig: ShopConfig;
  onGrantResources: (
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
  ) => Promise<string>;
  onUpdateShopConfig: (next: ShopConfig) => Promise<string>;
  onClose: () => void;
}

export function DevPanel({
  profile,
  shopConfig,
  onGrantResources,
  onUpdateShopConfig,
  onClose,
}: DevPanelProps) {
  const [targetNick, setTargetNick] = useState(profile.username);
  const [amountTrophies, setAmountTrophies] = useState(100);
  const [amountCoins, setAmountCoins] = useState(1000);
  const [amountGems, setAmountGems] = useState(200);
  const [amountPP, setAmountPP] = useState(300);
  const [selectedUnlock, setSelectedUnlock] = useState<BrawlerId>('spike');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Custom offer form
  const [offerTitle, setOfferTitle] = useState('Мега-сюрприз!');
  const [offerDesc, setOfferDesc] = useState('5 Мегаящиков за копейки');
  const [offerGems, setOfferGems] = useState(1);
  const [offerMinutes, setOfferMinutes] = useState(15);
  const [offerRewardType, setOfferRewardType] = useState<CustomOffer['rewardType']>('megaBox');
  const [offerRewardAmount, setOfferRewardAmount] = useState(5);

  const runAction = async (fn: () => Promise<string>) => {
    const msg = await fn();
    setStatusMsg(msg);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="brawl-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#161b2f]">
        <div className="flex items-center justify-between border-b-[3px] border-[#0b1120] bg-gradient-to-r from-red-600 to-amber-500 px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-yellow-200" />
            <h2 className="font-display brawl-text text-2xl text-white">DEV PANEL</h2>
          </div>
          <button
            type="button"
            aria-label="Закрыть DEV PANEL"
            onClick={onClose}
            className="brawl-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b1120] text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="sheet-scroll flex-1 space-y-4 overflow-y-auto p-3.5 text-white">
          {statusMsg && (
            <div className="brawl-panel rounded-xl bg-emerald-500/90 px-3 py-2 text-center text-xs font-black text-[#0b1120]">
              {statusMsg}
            </div>
          )}

          {/* Target player */}
          <div className="space-y-1.5">
            <label htmlFor="dev-target-nick" className="text-xs font-black text-amber-300">
              Кому выдать (ник игрока):
            </label>
            <input
              id="dev-target-nick"
              type="text"
              value={targetNick}
              onChange={(e) => setTargetNick(e.target.value)}
              placeholder="dev или ник игрока"
              className="w-full rounded-xl border-[3px] border-[#0b1120] bg-[#0d1324] px-3 py-2 text-sm font-bold text-white outline-none focus:border-yellow-400"
            />
          </div>

          {/* Economy grants */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-2.5">
              <div className="mb-1 flex items-center gap-1 text-xs font-black text-yellow-300">
                <Trophy className="h-4 w-4" /> Кубки
              </div>
              <input
                type="number"
                value={amountTrophies}
                onChange={(e) => setAmountTrophies(Number(e.target.value) || 0)}
                className="mb-1.5 w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
              />
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { trophies: amountTrophies }))}
                className="brawl-btn w-full rounded-lg bg-yellow-400 py-1.5 text-xs font-black text-[#0b1120]"
              >
                + ВЫДАТЬ
              </button>
            </div>

            <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-2.5">
              <div className="mb-1 flex items-center gap-1 text-xs font-black text-amber-300">
                <Coins className="h-4 w-4" /> Монеты
              </div>
              <input
                type="number"
                value={amountCoins}
                onChange={(e) => setAmountCoins(Number(e.target.value) || 0)}
                className="mb-1.5 w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
              />
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { coins: amountCoins }))}
                className="brawl-btn w-full rounded-lg bg-amber-400 py-1.5 text-xs font-black text-[#0b1120]"
              >
                + ВЫДАТЬ
              </button>
            </div>

            <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-2.5">
              <div className="mb-1 flex items-center gap-1 text-xs font-black text-emerald-300">
                <Gem className="h-4 w-4" /> Гемы
              </div>
              <input
                type="number"
                value={amountGems}
                onChange={(e) => setAmountGems(Number(e.target.value) || 0)}
                className="mb-1.5 w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
              />
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { gems: amountGems }))}
                className="brawl-btn w-full rounded-lg bg-emerald-400 py-1.5 text-xs font-black text-[#0b1120]"
              >
                + ВЫДАТЬ
              </button>
            </div>

            <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-2.5">
              <div className="mb-1 flex items-center gap-1 text-xs font-black text-pink-300">
                <Zap className="h-4 w-4" /> Очки силы
              </div>
              <input
                type="number"
                value={amountPP}
                onChange={(e) => setAmountPP(Number(e.target.value) || 0)}
                className="mb-1.5 w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
              />
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { powerPoints: amountPP }))}
                className="brawl-btn w-full rounded-lg bg-pink-500 py-1.5 text-xs font-black text-white"
              >
                + ВЫДАТЬ
              </button>
            </div>
          </div>

          {/* Brawlers Unlock */}
          <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-sky-300">
              <Unlock className="h-4 w-4" /> Разблокировка бойцов ({ALL_BRAWLER_IDS.length})
            </div>
            <button
              type="button"
              onClick={() => runAction(() => onGrantResources(targetNick, { unlockAll: true }))}
              className="brawl-btn w-full rounded-xl bg-sky-400 py-2 text-xs font-black text-[#0b1120]"
            >
              РАЗБЛОКИРОВАТЬ ВСЕХ БОЙЦОВ
            </button>
            <div className="flex gap-2">
              <select
                value={selectedUnlock}
                onChange={(e) => setSelectedUnlock(e.target.value as BrawlerId)}
                className="flex-1 rounded-xl border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1.5 text-xs font-bold"
              >
                {BRAWLERS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { unlockBrawler: selectedUnlock }))}
                className="brawl-btn rounded-xl bg-indigo-400 px-3 py-1.5 text-xs font-black text-[#0b1120]"
              >
                ВЫДАТЬ
              </button>
            </div>
          </div>

          {/* Boxes */}
          <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-orange-300">
              <Box className="h-4 w-4" /> Управление ящиками
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { regularBoxes: 10 }))}
                className="brawl-btn rounded-xl bg-blue-500 py-2 text-xs font-black text-white"
              >
                +10 Обычных
              </button>
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { megaBoxes: 10 }))}
                className="brawl-btn rounded-xl bg-orange-500 py-2 text-xs font-black text-[#0b1120]"
              >
                +10 Мегаящиков
              </button>
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { starrDrops: 5 }))}
                className="brawl-btn rounded-xl bg-yellow-300 py-2 text-xs font-black text-[#0b1120]"
              >
                +5 Старр-дропов
              </button>
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { credits: 500 }))}
                className="brawl-btn rounded-xl bg-sky-400 py-2 text-xs font-black text-[#0b1120]"
              >
                +500 Кредитов/Славы
              </button>
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { passTokens: 1000 }))}
                className="brawl-btn rounded-xl bg-fuchsia-400 py-2 text-xs font-black text-[#0b1120]"
              >
                +1000 Токенов БП
              </button>
              <button
                type="button"
                onClick={() => runAction(() => onGrantResources(targetNick, { resetTutorial: true }))}
                className="brawl-btn rounded-xl bg-teal-400 py-2 text-xs font-black text-[#0b1120]"
              >
                Сбросить обучение
              </button>
            </div>
            <button
              type="button"
              onClick={() => runAction(() => onGrantResources(targetNick, { toggleInfiniteBoxes: true }))}
              className={`brawl-btn flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-black ${
                profile.infiniteBoxes ? 'bg-emerald-400 text-[#0b1120]' : 'bg-slate-600 text-white'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Бесконечные ящики: {profile.infiniteBoxes ? 'ВКЛ' : 'ВЫКЛ'}
            </button>
          </div>

          {/* Shop Live Manager */}
          <div className="rounded-2xl border-2 border-[#0b1120] bg-[#1f2947] p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
              <ShoppingBag className="h-4 w-4" /> Магазин (синхронизация Firebase)
            </div>
            <button
              type="button"
              onClick={() =>
                runAction(() => onUpdateShopConfig({ ...shopConfig, freeAll: !shopConfig.freeAll }))
              }
              className={`brawl-btn w-full rounded-xl py-2 text-xs font-black ${
                shopConfig.freeAll ? 'bg-emerald-400 text-[#0b1120]' : 'bg-slate-600 text-white'
              }`}
            >
              Все товары бесплатно: {shopConfig.freeAll ? 'ВКЛ' : 'ВЫКЛ'}
            </button>

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <div className="text-[11px] font-black text-yellow-300">Запустить лимитированную акцию:</div>
              <input
                type="text"
                value={offerTitle}
                onChange={(e) => setOfferTitle(e.target.value)}
                placeholder="Название акции"
                className="w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2.5 py-1.5 text-xs font-bold"
              />
              <input
                type="text"
                value={offerDesc}
                onChange={(e) => setOfferDesc(e.target.value)}
                placeholder="Описание награды"
                className="w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2.5 py-1.5 text-xs font-bold"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={offerGems}
                  onChange={(e) => setOfferGems(Number(e.target.value) || 0)}
                  placeholder="Гемы"
                  className="rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
                />
                <input
                  type="number"
                  value={offerMinutes}
                  onChange={(e) => setOfferMinutes(Math.max(1, Number(e.target.value) || 1))}
                  placeholder="Мин"
                  className="rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
                />
                <input
                  type="number"
                  value={offerRewardAmount}
                  onChange={(e) => setOfferRewardAmount(Math.max(1, Number(e.target.value) || 1))}
                  placeholder="Кол-во"
                  className="rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1 text-xs font-black tabular-nums"
                />
              </div>
              <select
                value={offerRewardType}
                onChange={(e) => setOfferRewardType(e.target.value as CustomOffer['rewardType'])}
                className="w-full rounded-lg border-2 border-[#0b1120] bg-[#0d1324] px-2 py-1.5 text-xs font-bold"
              >
                <option value="megaBox">Награда: Мегаящики</option>
                <option value="gems">Награда: Гемы</option>
                <option value="coins">Награда: Монеты</option>
                <option value="powerPoints">Награда: Очки силы</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      onUpdateShopConfig({
                        ...shopConfig,
                        customOffer: {
                          id: `offer_${Date.now()}`,
                          title: offerTitle.trim() || 'Акция DEV',
                          description: offerDesc.trim() || 'Ограниченное предложение',
                          priceGems: Math.max(0, offerGems),
                          priceCoins: 0,
                          rewardType: offerRewardType,
                          rewardAmount: Math.max(1, offerRewardAmount),
                          rewardBrawlerId: null,
                          expiresAt: Date.now() + offerMinutes * 60 * 1000,
                          active: true,
                        },
                      })
                    )
                  }
                  className="brawl-btn flex-1 rounded-xl bg-amber-400 py-2 text-xs font-black text-[#0b1120]"
                >
                  ЗАПУСТИТЬ АКЦИЮ
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction(() => onUpdateShopConfig({ freeAll: false, customOffer: null }))
                  }
                  className="brawl-btn flex items-center justify-center rounded-xl bg-red-500 px-3 py-2 text-xs font-black text-white"
                  title="Сбросить магазин"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
