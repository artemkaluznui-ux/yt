import { Star, X } from 'lucide-react';
import { ALL_BRAWLER_IDS } from '../game/brawlers';
import { FAME_PLANETS, getFameRankInfo } from '../game/progression';
import type { PlayerProfile } from '../game/types';
import { FamePlanetIcon } from './FameBadge';

interface FameModalProps {
  profile: PlayerProfile;
  onClose: () => void;
}

export function FameModal({ profile, onClose }: FameModalProps) {
  const rank = getFameRankInfo(profile.famePoints || 0);
  const ownsAll = ALL_BRAWLER_IDS.every((id) => profile.unlockedBrawlers.includes(id));
  const pct = rank.isMax ? 100 : Math.min(100, Math.round((rank.progressInLevel / rank.requiredForLevel) * 100));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2">
      <div className="brawl-panel w-full max-w-4xl max-h-[95vh] flex flex-col rounded-3xl bg-gradient-to-b from-[#17204d] to-[#0a1026] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2 bg-[#0e1538] border-b-[3px] border-[#0b1120] shrink-0">
          <div className="flex items-center gap-2">
            <FamePlanetIcon planetId={rank.planetId} size={28} />
            <div>
              <h2 className="font-display text-lg text-yellow-300 brawl-text leading-none">
                СЛАВА (FAME)
              </h2>
              <div className="text-[10px] font-bold text-sky-200/85 leading-tight">
                {ownsAll
                  ? 'Все бойцы открыты! Кредиты автоматически идут в Славу.'
                  : `Кредиты: ${profile.credits || 0} · Открой всех бойцов (${profile.unlockedBrawlers.length}/${ALL_BRAWLER_IDS.length}), чтобы копить Славу автоматически.`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="brawl-btn w-8 h-8 rounded-xl bg-red-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Body */}
        <div className="sheet-scroll overflow-y-auto p-2.5 flex flex-col gap-2">
          {/* Active Cosmic Rank Hero Banner */}
          <div
            className="brawl-card rounded-2xl p-2.5 flex items-center gap-3 shrink-0"
            style={{
              background: `linear-gradient(120deg, ${rank.color}44 0%, #10193d 65%, ${rank.accent}33 100%)`,
            }}
          >
            <div className="w-12 h-12 rounded-2xl border-[3px] border-[#0b1120] bg-[#0b1120]/60 flex items-center justify-center shrink-0">
              <FamePlanetIcon planetId={rank.planetId} size={36} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="font-display text-xl text-white brawl-text-lg truncate leading-tight">
                  {rank.label}
                </div>
                <div className="brawl-skew inline-flex items-center gap-1 bg-[#0b1120] px-2 py-0.5 rounded-lg border-2 border-white/20">
                  <div className="brawl-skew-reset flex items-center gap-1 text-[11px] font-black text-sky-300">
                    <Star className="w-3 h-3 text-sky-300" fill="#38bdf8" />
                    <span>{profile.famePoints || 0}</span>
                  </div>
                </div>
              </div>
              <div className="w-full h-3.5 rounded-full bg-[#0b1120] border-2 border-[#0b1120] overflow-hidden relative">
                <div
                  className="h-full transition-all duration-700 animate-token-shimmer"
                  style={{
                    width: `${pct}%`,
                    backgroundImage: `linear-gradient(90deg, ${rank.color}, ${rank.accent}, ${rank.color})`,
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white brawl-text">
                  {rank.isMax
                    ? 'МАКСИМАЛЬНЫЙ РАНГ!'
                    : `${rank.progressInLevel} / ${rank.requiredForLevel}`}
                </span>
              </div>
            </div>
          </div>

          {/* All 6 Cosmic Planets Grid (2x3) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {FAME_PLANETS.map((planet, pIdx) => {
              const currentPlanetIdx = Math.floor(rank.levelIndex / 3);
              const isUnlocked = pIdx < currentPlanetIdx || pIdx === currentPlanetIdx;
              const isCurrent = pIdx === currentPlanetIdx;
              return (
                <div
                  key={planet.id}
                  className={`brawl-card rounded-2xl p-2 flex flex-col gap-1 ${
                    isCurrent
                      ? 'ring-2 ring-yellow-300 bg-[#1c2860]'
                      : isUnlocked
                        ? 'bg-[#141f4b]'
                        : 'bg-[#0e1533] opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FamePlanetIcon planetId={planet.id} size={24} />
                    <div className="min-w-0">
                      <div
                        className="font-display text-xs brawl-text leading-tight truncate"
                        style={{ color: planet.color }}
                      >
                        {planet.name}
                      </div>
                      <div className="text-[9px] font-bold text-white/65 leading-tight">
                        {planet.costPerSubTier} очк. / ранг
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['I', 'II', 'III'] as const).map((roman, rIdx) => {
                      const absIdx = pIdx * 3 + rIdx;
                      const reached = absIdx < rank.levelIndex || (absIdx === rank.levelIndex && rank.isMax);
                      const active = absIdx === rank.levelIndex && !rank.isMax;
                      return (
                        <div
                          key={roman}
                          className={`rounded-lg border-2 border-[#0b1120] py-0.5 text-center font-display text-[11px] leading-tight brawl-text ${
                            reached
                              ? 'text-white'
                              : active
                                ? 'bg-yellow-400 text-white'
                                : 'bg-[#0b1120]/60 text-white/40'
                          }`}
                          style={reached ? { backgroundColor: planet.color } : undefined}
                        >
                          {roman}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
