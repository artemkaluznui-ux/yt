import { useMemo, useState } from 'react';
import { Award, Coins, Gem, Sparkles, Star, Zap } from 'lucide-react';
import boxBigImg from '../assets/images/box_big_1798372193021.jpg';
import boxMegaImg from '../assets/images/box_mega_1798372191417.jpg';
import boxRegularImg from '../assets/images/box_regular_1798372190342.jpg';
import { RARITY_META, SKIN_CATALOG } from '../game/progression';
import type { BoxRewardItem, BoxType } from '../game/types';
import { BrawlerAvatar } from './BrawlerAvatar';

interface BoxOpeningOverlayProps {
  boxType: BoxType;
  rewards: BoxRewardItem[];
  onClaimAndClose: () => void;
}

const BOX_TITLES: Record<BoxType, string> = {
  regular: 'ОБЫЧНЫЙ ЯЩИК',
  big: 'БОЛЬШОЙ ЯЩИК',
  mega: 'МЕГАЯЩИК',
  starrDrop: 'СТАРР-ДРОП',
};

const BOX_IMAGES: Partial<Record<BoxType, string>> = {
  regular: boxRegularImg,
  big: boxBigImg,
  mega: boxMegaImg,
};

interface SparkParticle {
  id: number;
  dx: string;
  dy: string;
  color: string;
  size: number;
}

export function BoxOpeningOverlay({
  boxType,
  rewards,
  onClaimAndClose,
}: BoxOpeningOverlayProps) {
  // phase: 'intro' (tap to pop items), 'summary' (all revealed, claim button)
  const [revealedCount, setRevealedCount] = useState(0);
  const [tapKey, setTapKey] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [sparks, setSparks] = useState<SparkParticle[]>([]);
  const [showSummary, setShowSummary] = useState(false);

  const remaining = Math.max(0, rewards.length - revealedCount);
  const currentReward = revealedCount > 0 ? rewards[revealedCount - 1] : null;
  const activeRarity = currentReward ? RARITY_META[currentReward.rarity] : RARITY_META[boxType === 'mega' ? 'legendary' : boxType === 'starrDrop' ? 'superRare' : 'rare'];
  const isSpotlight = currentReward && (currentReward.kind === 'brawler' || currentReward.kind === 'skin');

  // Pre-compute sunburst colors based on current active rarity
  const rayGradient = useMemo(() => {
    const c = currentReward ? RARITY_META[currentReward.rarity].color : '#facc15';
    return `repeating-conic-gradient(from 0deg, ${c}55 0deg 14deg, transparent 14deg 30deg)`;
  }, [currentReward]);

  const spawnSparks = (color: string) => {
    const batch: SparkParticle[] = Array.from({ length: 14 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 14 + (Math.random() - 0.5) * 0.3;
      const dist = 85 + Math.random() * 115;
      return {
        id: Date.now() + idx + Math.random(),
        dx: `${Math.round(Math.cos(angle) * dist)}px`,
        dy: `${Math.round(Math.sin(angle) * dist)}px`,
        color: idx % 3 === 0 ? '#ffffff' : color,
        size: 6 + Math.round(Math.random() * 8),
      };
    });
    setSparks(batch);
  };

  const handleTap = () => {
    if (showSummary) return;
    if (remaining > 0) {
      const nextItem = rewards[revealedCount];
      const rColor = RARITY_META[nextItem.rarity].color;
      setTapKey((k) => k + 1);
      setFlashKey((k) => k + 1);
      spawnSparks(rColor);
      setRevealedCount((c) => c + 1);
    } else {
      setShowSummary(true);
    }
  };

  const renderRewardIcon = (r: BoxRewardItem, size: 'lg' | 'sm') => {
    if (r.kind === 'brawler' && r.brawlerId) {
      return <BrawlerAvatar brawlerId={r.brawlerId} size={size === 'lg' ? 128 : 44} />;
    }
    if (r.kind === 'skin' && r.skinId) {
      const meta = SKIN_CATALOG[r.skinId];
      return (
        <div className="relative inline-flex items-center justify-center">
          <div className="rounded-full p-2 bg-gradient-to-tr from-yellow-400 via-pink-500 to-cyan-400 border-4 border-[#0b1120] shadow-[0_6px_0_#0b1120]">
            {meta ? <BrawlerAvatar brawlerId={meta.brawlerId} size={size === 'lg' ? 110 : 40} /> : <Star className="w-10 h-10 text-yellow-200" />}
          </div>
          {size === 'lg' && (
            <Sparkles className="absolute -top-2 -right-2 w-8 h-8 text-yellow-300 drop-shadow-[0_2px_0_#0b1120]" />
          )}
        </div>
      );
    }
    const dim = size === 'lg' ? 'w-20 h-20' : 'w-8 h-8';
    if (r.kind === 'coins') return <Coins className={`${dim} text-yellow-300 drop-shadow-[0_4px_0_#0b1120]`} />;
    if (r.kind === 'gems') return <Gem className={`${dim} text-emerald-300 drop-shadow-[0_4px_0_#0b1120]`} />;
    if (r.kind === 'powerPoints') return <Zap className={`${dim} text-pink-400 drop-shadow-[0_4px_0_#0b1120]`} />;
    if (r.kind === 'credits') return <Star className={`${dim} text-sky-300 drop-shadow-[0_4px_0_#0b1120]`} fill="#38bdf8" />;
    return <Award className={`${dim} text-amber-300 drop-shadow-[0_4px_0_#0b1120]`} />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden select-none"
      style={{
        backgroundColor: '#071029',
        backgroundImage: isSpotlight
          ? `radial-gradient(circle at center, ${activeRarity.color}88 0%, #090e21 72%)`
          : `radial-gradient(circle at center, ${activeRarity.color}55 0%, #071029 76%)`,
      }}
      onClick={handleTap}
    >
      {/* Spinning Sunburst Rays */}
      <div
        className="pointer-events-none absolute w-[150vmax] h-[150vmax] animate-rays-spin opacity-80"
        style={{ background: rayGradient }}
      />

      {/* Rarity Flash Pulse on Each Tap */}
      {flashKey > 0 && (
        <div
          key={`flash-${flashKey}`}
          className="pointer-events-none absolute inset-0 animate-rarity-flash"
          style={{ backgroundColor: activeRarity.color }}
        />
      )}

      {/* Top Header Banner */}
      <div className="relative z-10 mt-3 text-center">
        <div className="brawl-skew inline-block bg-[#0b1120] px-5 py-1 rounded-xl border-2 border-white/25 shadow-[0_4px_0_rgba(0,0,0,0.4)]">
          <span className="brawl-skew-reset inline-block font-display text-lg text-yellow-300 brawl-text tracking-wider">
            {showSummary ? 'ВСЕ НАГРАДЫ!' : BOX_TITLES[boxType]}
          </span>
        </div>
        {currentReward && !showSummary && (
          <div className="mt-1.5">
            <span
              className="brawl-skew inline-block px-3.5 py-0.5 rounded-lg border-2 border-[#0b1120] font-display text-xs text-white brawl-text shadow-[0_3px_0_#0b1120]"
              style={{ backgroundColor: activeRarity.color }}
            >
              <span className="brawl-skew-reset inline-block">{activeRarity.name}</span>
            </span>
          </div>
        )}
      </div>

      {/* Main Interactive Stage */}
      {!showSummary ? (
        <div className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-6">
          {/* Spark particles emitted on tap */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 w-0 h-0">
            {sparks.map((s) => (
              <span
                key={s.id}
                className="absolute rounded-full border border-[#0b1120] animate-spark-fly"
                style={{
                  width: s.size,
                  height: s.size,
                  backgroundColor: s.color,
                  '--dx': s.dx,
                  '--dy': s.dy,
                } as React.CSSProperties}
              />
            ))}
          </div>

          {!currentReward ? (
            /* Initial Closed Box / Starr Drop */
            <button
              type="button"
              key={`box-${tapKey}`}
              className="flex flex-col items-center cursor-pointer focus:outline-none"
            >
              <div className="animate-hero-bob">
                {boxType === 'starrDrop' ? (
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full bg-yellow-400/35 blur-xl" />
                    <svg viewBox="0 0 120 120" className="w-36 h-36 drop-shadow-[0_8px_0_#0b1120]">
                      <polygon
                        points="60,8 75,40 110,44 84,68 92,104 60,86 28,104 36,68 10,44 45,40"
                        fill="#facc15"
                        stroke="#0b1120"
                        strokeWidth="6"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points="60,22 70,44 94,47 76,64 81,88 60,76 39,88 44,64 26,47 50,44"
                        fill="#fef08a"
                      />
                      <circle cx="48" cy="56" r="5.5" fill="#0b1120" />
                      <circle cx="72" cy="56" r="5.5" fill="#0b1120" />
                      <path d="M51 69 Q60 76 69 69" stroke="#0b1120" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                    </svg>
                  </div>
                ) : (
                  <div className="w-36 h-36 rounded-3xl overflow-hidden border-[5px] border-[#0b1120] shadow-[0_10px_0_#0b1120] bg-slate-900">
                    <img
                      src={BOX_IMAGES[boxType]}
                      alt={BOX_TITLES[boxType]}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
              <span className="mt-4 font-display text-xl text-white brawl-text-lg tracking-wide animate-pulse">
                НАЖМИ, ЧТОБЫ ОТКРЫТЬ!
              </span>
            </button>
          ) : isSpotlight ? (
            /* Dramatic Full-Screen Spotlight for Brawler or Skin */
            <div
              key={`spot-${revealedCount}`}
              className="flex flex-col items-center text-center animate-spotlight-zoom"
            >
              <div
                className="brawl-skew px-4 py-1 rounded-xl border-[3px] border-[#0b1120] mb-2 shadow-[0_4px_0_#0b1120]"
                style={{ backgroundColor: activeRarity.color }}
              >
                <span className="brawl-skew-reset inline-block font-display text-sm text-white brawl-text">
                  {currentReward.kind === 'brawler' ? '★ НОВЫЙ БОЕЦ! ★' : '✦ НОВЫЙ СКИН! ✦'}
                </span>
              </div>
              <div className="my-2">{renderRewardIcon(currentReward, 'lg')}</div>
              <div className="font-display text-4xl text-yellow-300 brawl-text-lg tracking-wide">
                {currentReward.label.replace(/^НОВЫЙ БОЕЦ:\s*|^СКИН:\s*/i, '')}
              </div>
              <div className="mt-3 text-xs font-bold text-white/85 uppercase tracking-wider">
                {remaining > 0 ? 'Нажми для следующей награды' : 'Нажми, чтобы увидеть итог'}
              </div>
            </div>
          ) : (
            /* Standard Reward Pop */
            <div
              key={`rew-${revealedCount}`}
              className="flex flex-col items-center text-center animate-reward-pop"
            >
              <div
                className="w-32 h-32 rounded-3xl border-4 border-[#0b1120] shadow-[0_8px_0_#0b1120] flex items-center justify-center mb-3 bg-gradient-to-b"
                style={{
                  backgroundImage: `linear-gradient(180deg, ${activeRarity.color}dd, #0f172a)`,
                }}
              >
                <div className="animate-tap-bounce">{renderRewardIcon(currentReward, 'lg')}</div>
              </div>
              <div className="font-display text-3xl text-white brawl-text-lg">
                {currentReward.label}
              </div>
              <div className="mt-2 text-xs font-bold text-white/80">
                {remaining > 0 ? 'ТАПНИ ЕЩЁ РАЗ!' : 'ТАПНИ ДЛЯ СВОДКИ'}
              </div>
            </div>
          )}

          {/* Bottom-Right Iconic Counter Badge: ОСТАЛОСЬ: N */}
          <div className="absolute bottom-5 right-6 z-20">
            <div
              className={`brawl-skew px-4 py-2 rounded-2xl border-4 border-[#0b1120] shadow-[0_6px_0_#0b1120] transition-transform ${
                remaining > 0
                  ? 'bg-gradient-to-b from-red-500 to-rose-700 animate-pulse'
                  : 'bg-gradient-to-b from-yellow-300 to-amber-500'
              }`}
            >
              <div className="brawl-skew-reset flex items-center gap-2">
                <span className="font-display text-sm text-white brawl-text tracking-wide">
                  {remaining > 0 ? 'ОСТАЛОСЬ:' : 'ГОТОВО!'}
                </span>
                {remaining > 0 && (
                  <span className="font-display text-2xl text-yellow-300 brawl-text-lg leading-none">
                    {remaining}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Summary Screen with ЗАБРАТЬ Button */
        <div
          className="relative z-10 flex-1 w-full max-w-3xl flex flex-col items-center justify-center px-4 pb-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 w-full mb-5">
            {rewards.map((r, i) => {
              const meta = RARITY_META[r.rarity];
              return (
                <div
                  key={`${r.label}-${i}`}
                  className="brawl-card rounded-2xl p-2.5 flex flex-col items-center text-center bg-gradient-to-b"
                  style={{
                    backgroundImage: `linear-gradient(180deg, ${meta.color}99, #101b3a)`,
                  }}
                >
                  <div className="mb-1">{renderRewardIcon(r, 'sm')}</div>
                  <div className="font-display text-[11px] text-white brawl-text leading-tight line-clamp-2">
                    {r.label}
                  </div>
                  <span
                    className="mt-1 px-1.5 py-0.5 rounded text-[8px] font-black text-white border border-[#0b1120]"
                    style={{ backgroundColor: meta.color }}
                  >
                    {meta.name}
                  </span>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClaimAndClose}
            className="brawl-btn-play brawl-skew px-12 py-3 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 cursor-pointer"
          >
            <span className="brawl-skew-reset inline-block font-display text-2xl text-white brawl-text-lg tracking-wider">
              ЗАБРАТЬ
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
