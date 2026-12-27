import { useState } from 'react';
import { Award, Check, Coins, Crown, Gem, Lock, Package, Sparkles, Star, X, Zap } from 'lucide-react';
import {
  BRAWL_PASS_TIERS,
  getPassCurrentTier,
  PASS_PLUS_PRICE_GEMS,
  PASS_PRICE_GEMS,
  PASS_UPGRADE_TO_PLUS_GEMS,
  RARITY_META,
  TOKENS_PER_PASS_TIER,
} from '../game/progression';
import type { PassReward, PlayerProfile } from '../game/types';

interface BrawlPassModalProps {
  profile: PlayerProfile;
  initialTab?: 'pass' | 'quests';
  onClose: () => void;
  onClaimPassReward: (tier: number, track: 'free' | 'paid' | 'plus') => void;
  onBuyPassTier: (targetLevel: 1 | 2) => void;
  onClaimQuest: (questId: string) => void;
}

function RewardMiniIcon({ reward }: { reward: PassReward }) {
  if (reward.kind === 'coins') return <Coins className="w-4 h-4 text-yellow-300" />;
  if (reward.kind === 'gems') return <Gem className="w-4 h-4 text-emerald-300" />;
  if (reward.kind === 'powerPoints') return <Zap className="w-4 h-4 text-pink-400" />;
  if (reward.kind === 'credits') return <Star className="w-4 h-4 text-sky-300" fill="#38bdf8" />;
  if (reward.kind === 'starrDrop') return <Sparkles className="w-4 h-4 text-yellow-300" />;
  if (reward.kind === 'box') return <Package className="w-4 h-4 text-amber-300" />;
  if (reward.kind === 'skin') return <Crown className="w-4 h-4 text-yellow-300" />;
  return <Award className="w-4 h-4 text-fuchsia-300" />;
}

export function BrawlPassModal({
  profile,
  initialTab = 'pass',
  onClose,
  onClaimPassReward,
  onBuyPassTier,
  onClaimQuest,
}: BrawlPassModalProps) {
  const [tab, setTab] = useState<'pass' | 'quests'>(initialTab);
  const currentTier = getPassCurrentTier(profile.passTokens || 0);
  const progressInTier = (profile.passTokens || 0) % TOKENS_PER_PASS_TIER;
  const barPct = currentTier >= 30 ? 100 : Math.round((progressInTier / TOKENS_PER_PASS_TIER) * 100);
  const claimableQuests = (profile.quests || []).filter((q) => !q.claimed && q.progress >= q.target).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2.5">
      <div className="brawl-panel w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl bg-gradient-to-b from-[#1a2252] to-[#0a1026] overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#0d1436] border-b-[3px] border-[#0b1120]">
          <div className="flex items-center gap-2">
            <Crown className="w-6 h-6 text-yellow-300 drop-shadow-[0_2px_0_#0b1120]" />
            <h2 className="font-display text-xl text-yellow-300 brawl-text leading-none">
              BRAWL PASS
            </h2>
            <div className="flex items-center gap-1 ml-2">
              <button
                type="button"
                onClick={() => setTab('pass')}
                className={`brawl-btn brawl-skew px-3 py-1 rounded-xl text-xs font-display cursor-pointer ${
                  tab === 'pass'
                    ? 'bg-gradient-to-b from-yellow-300 to-amber-500 text-white brawl-text'
                    : 'bg-[#1a2456] text-white/80'
                }`}
              >
                <span className="brawl-skew-reset inline-block">НАГРАДЫ (30)</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('quests')}
                className={`brawl-btn brawl-skew px-3 py-1 rounded-xl text-xs font-display cursor-pointer relative ${
                  tab === 'quests'
                    ? 'bg-gradient-to-b from-sky-400 to-blue-600 text-white brawl-text'
                    : 'bg-[#1a2456] text-white/80'
                }`}
              >
                <span className="brawl-skew-reset inline-block">КВЕСТЫ</span>
                {claimableQuests > 0 && (
                  <span className="brawl-skew-reset absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 border-2 border-[#0b1120] text-[10px] font-black text-white flex items-center justify-center">
                    {claimableQuests}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="brawl-skew bg-[#0b1120] border-2 border-emerald-400/50 px-2.5 py-1 rounded-lg flex items-center gap-1">
              <Gem className="brawl-skew-reset w-3.5 h-3.5 text-emerald-300" />
              <span className="brawl-skew-reset font-display text-xs text-white">{profile.gems}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="brawl-btn w-8 h-8 rounded-xl bg-red-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* Token Progress Strip + Buy Pass Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#121a44] border-b-2 border-[#0b1120]">
          <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
            <div className="brawl-skew bg-amber-400 border-2 border-[#0b1120] px-2.5 py-0.5 rounded-lg shadow-[0_2px_0_#0b1120]">
              <span className="brawl-skew-reset inline-block font-display text-sm text-white brawl-text">
                УР. {currentTier}/30
              </span>
            </div>
            <div className="flex-1 h-4 rounded-full bg-[#0b1120] border-2 border-[#0b1120] overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500 transition-all duration-700 animate-token-shimmer"
                style={{ width: `${barPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white brawl-text">
                {profile.passTokens || 0} токенов · {progressInTier}/{TOKENS_PER_PASS_TIER}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {profile.passTierLevel === 0 && (
              <>
                <button
                  type="button"
                  onClick={() => onBuyPassTier(1)}
                  className="brawl-btn px-3 py-1 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 font-display text-xs text-white brawl-text cursor-pointer"
                >
                  BRAWL PASS · {PASS_PRICE_GEMS}💎
                </button>
                <button
                  type="button"
                  onClick={() => onBuyPassTier(2)}
                  className="brawl-btn px-3 py-1 rounded-xl bg-gradient-to-b from-fuchsia-400 to-purple-700 font-display text-xs text-white brawl-text cursor-pointer"
                >
                  PLUS (+500Т, +20%) · {PASS_PLUS_PRICE_GEMS}💎
                </button>
              </>
            )}
            {profile.passTierLevel === 1 && (
              <button
                type="button"
                onClick={() => onBuyPassTier(2)}
                className="brawl-btn px-3 py-1 rounded-xl bg-gradient-to-b from-fuchsia-400 to-purple-700 font-display text-xs text-white brawl-text cursor-pointer"
              >
                УЛУЧШИТЬ ДО PLUS · {PASS_UPGRADE_TO_PLUS_GEMS}💎
              </button>
            )}
            {profile.passTierLevel === 2 && (
              <span className="brawl-skew px-3 py-1 rounded-xl bg-gradient-to-b from-fuchsia-500 to-purple-700 border-2 border-[#0b1120] font-display text-xs text-yellow-200 brawl-text">
                <span className="brawl-skew-reset inline-block">PLUS АКТИВЕН (+20%)</span>
              </span>
            )}
          </div>
        </div>

        {/* Main Content */}
        {tab === 'pass' ? (
          <div className="flex-1 overflow-x-auto ribbon-scroll p-3">
            <div className="inline-flex gap-2 min-w-max">
              {/* Sticky Left Track Labels */}
              <div className="sticky left-0 z-10 flex flex-col gap-1.5 pr-1.5 bg-[#0e1538]/95 rounded-xl py-1">
                <div className="h-6 flex items-center justify-center font-display text-[10px] text-white/60">
                  УР.
                </div>
                <div className="h-[68px] w-20 rounded-xl bg-gradient-to-b from-sky-500 to-blue-700 border-2 border-[#0b1120] flex flex-col items-center justify-center text-center px-1">
                  <span className="font-display text-[11px] text-white brawl-text leading-tight">FREE</span>
                  <span className="text-[8px] font-bold text-sky-100">БЕСПЛАТНО</span>
                </div>
                <div className="h-[68px] w-20 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 border-2 border-[#0b1120] flex flex-col items-center justify-center text-center px-1">
                  <span className="font-display text-[10px] text-white brawl-text leading-tight">BRAWL</span>
                  <span className="font-display text-[10px] text-yellow-100 brawl-text leading-tight">PASS</span>
                </div>
                <div className="h-[68px] w-20 rounded-xl bg-gradient-to-b from-fuchsia-500 to-purple-800 border-2 border-[#0b1120] flex flex-col items-center justify-center text-center px-1">
                  <span className="font-display text-[10px] text-yellow-200 brawl-text leading-tight">PASS</span>
                  <span className="font-display text-[11px] text-white brawl-text leading-tight">PLUS</span>
                </div>
              </div>

              {/* 30 Tiers Columns */}
              {BRAWL_PASS_TIERS.map((t) => {
                const unlockedByTokens = currentTier >= t.tier;
                const renderCell = (
                  reward: PassReward,
                  track: 'free' | 'paid' | 'plus',
                  owned: boolean,
                  claimed: boolean
                ) => {
                  const canClaim = unlockedByTokens && owned && !claimed;
                  const rColor = RARITY_META[reward.rarity].color;
                  return (
                    <button
                      type="button"
                      key={track}
                      disabled={!canClaim}
                      onClick={() => canClaim && onClaimPassReward(t.tier, track)}
                      className={`h-[68px] w-[86px] rounded-xl border-[2.5px] border-[#0b1120] p-1 flex flex-col items-center justify-center text-center relative transition-transform ${
                        canClaim
                          ? 'ring-2 ring-yellow-300 cursor-pointer hover:scale-[1.04] shadow-[0_3px_0_#0b1120]'
                          : claimed
                            ? 'bg-[#0b1120]/65 opacity-70'
                            : 'bg-[#121a3e] opacity-85'
                      }`}
                      style={
                        canClaim
                          ? { backgroundImage: `linear-gradient(180deg, ${rColor}cc, #13204c)` }
                          : undefined
                      }
                    >
                      {!owned && (
                        <Lock className="w-3 h-3 text-white/45 absolute top-1 right-1" />
                      )}
                      {claimed && (
                        <div className="absolute inset-0 bg-emerald-950/55 rounded-lg flex items-center justify-center">
                          <Check className="w-6 h-6 text-emerald-400" />
                        </div>
                      )}
                      <RewardMiniIcon reward={reward} />
                      <span className="font-display text-[9px] text-white brawl-text leading-tight mt-0.5 line-clamp-2">
                        {reward.label}
                      </span>
                    </button>
                  );
                };

                return (
                  <div key={t.tier} className="flex flex-col gap-1.5 items-center">
                    <div
                      className={`h-6 w-12 rounded-lg border-2 border-[#0b1120] flex items-center justify-center font-display text-xs brawl-text ${
                        unlockedByTokens ? 'bg-yellow-400 text-white' : 'bg-[#0e1538] text-white/60'
                      }`}
                    >
                      {t.tier}
                    </div>
                    {renderCell(t.free, 'free', true, (profile.claimedPassFree || []).includes(t.tier))}
                    {renderCell(
                      t.paid,
                      'paid',
                      profile.passTierLevel >= 1,
                      (profile.claimedPassPaid || []).includes(t.tier)
                    )}
                    {renderCell(
                      t.plus,
                      'plus',
                      profile.passTierLevel >= 2,
                      (profile.claimedPassPlus || []).includes(t.tier)
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Quests Tab */
          <div className="sheet-scroll flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(profile.quests || []).map((q) => {
              const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
              const done = q.progress >= q.target;
              return (
                <div
                  key={q.id}
                  className={`brawl-card rounded-2xl p-3 flex flex-col gap-2 ${
                    done && !q.claimed
                      ? 'bg-gradient-to-r from-emerald-900/80 to-[#14204c] ring-2 ring-yellow-300'
                      : 'bg-[#121a44]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[9px] font-black text-white border border-[#0b1120] mb-1 ${
                          q.period === 'daily' ? 'bg-sky-500' : 'bg-purple-500'
                        }`}
                      >
                        {q.period === 'daily' ? 'ЕЖЕДНЕВНЫЙ' : 'СЕЗОННЫЙ'}
                      </span>
                      <div className="font-display text-sm text-white brawl-text leading-tight">
                        {q.title}
                      </div>
                    </div>
                    <div className="brawl-skew bg-[#0b1120] px-2 py-1 rounded-lg border border-yellow-400/50 shrink-0">
                      <span className="brawl-skew-reset inline-block font-display text-xs text-yellow-300">
                        +{q.tokenReward} Т
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-3.5 rounded-full bg-[#0b1120] overflow-hidden relative border border-[#0b1120]">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-lime-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white brawl-text">
                        {q.progress} / {q.target}
                      </span>
                    </div>
                    {q.claimed ? (
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-950 border-2 border-emerald-500/40 text-[10px] font-black text-emerald-300">
                        ПОЛУЧЕНО
                      </span>
                    ) : done ? (
                      <button
                        type="button"
                        onClick={() => onClaimQuest(q.id)}
                        className="brawl-btn px-3 py-1 rounded-xl bg-gradient-to-b from-yellow-300 to-amber-500 font-display text-xs text-white brawl-text cursor-pointer"
                      >
                        ЗАБРАТЬ
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
