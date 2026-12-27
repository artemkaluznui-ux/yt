import type { FamePlanetId } from '../game/types';

interface PlanetIconProps {
  planetId: FamePlanetId;
  size?: number;
}

export function FamePlanetIcon({ planetId, size = 28 }: PlanetIconProps) {
  if (planetId === 'earth') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0 drop-shadow-[0_2px_0_#0b1120]">
        <circle cx="18" cy="18" r="14" fill="#0ea5e9" stroke="#0b1120" strokeWidth="3" />
        <path d="M10 15c2-4 7-5 9-2 1 2 4 1 5 4 1 3-3 5-5 4-3-1-3 3-6 2-3-1-4-5-3-8Z" fill="#22c55e" stroke="#0b1120" strokeWidth="1.5" />
        <path d="M22 21c3 0 5 2 5 5-2 3-5 4-7 2-1-2 0-7 2-7Z" fill="#4ade80" />
        <circle cx="13" cy="11" r="2.5" fill="rgba(255,255,255,0.45)" />
      </svg>
    );
  }
  if (planetId === 'lunar') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0 drop-shadow-[0_2px_0_#0b1120]">
        <circle cx="18" cy="18" r="14" fill="#cbd5e1" stroke="#0b1120" strokeWidth="3" />
        <circle cx="13" cy="14" r="3" fill="#94a3b8" stroke="#475569" strokeWidth="1.2" />
        <circle cx="22" cy="21" r="3.6" fill="#94a3b8" stroke="#475569" strokeWidth="1.2" />
        <circle cx="23" cy="12" r="2" fill="#94a3b8" />
        <path d="M11 23c1.5 2 4 3 6.5 2.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.55" fill="none" />
      </svg>
    );
  }
  if (planetId === 'martian') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0 drop-shadow-[0_2px_0_#0b1120]">
        <circle cx="18" cy="18" r="14" fill="#ef4444" stroke="#0b1120" strokeWidth="3" />
        <path d="M7 19c4-3 10-2 14 0s7 2 8-1" stroke="#b91c1c" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M10 12c3-2 7-2 11 0" stroke="#fdba74" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="23" cy="23" r="2.6" fill="#991b1b" />
        <circle cx="13" cy="11" r="2" fill="rgba(255,255,255,0.4)" />
      </svg>
    );
  }
  if (planetId === 'saturnian') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 36" className="shrink-0 drop-shadow-[0_2px_0_#0b1120]">
        <ellipse cx="20" cy="19" rx="17" ry="6.5" fill="none" stroke="#fde047" strokeWidth="4" transform="rotate(-18 20 19)" />
        <circle cx="20" cy="18" r="11.5" fill="#f59e0b" stroke="#0b1120" strokeWidth="2.8" />
        <path d="M10 15c6 2 14 2 20-1" stroke="#b45309" strokeWidth="2" fill="none" />
        <path d="M3 23c7 3 23 1 34-8" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.9" />
      </svg>
    );
  }
  if (planetId === 'solar') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0 drop-shadow-[0_2px_0_#0b1120]">
        <polygon points="18,1 22,8 30,6 28,14 35,18 28,22 30,30 22,28 18,35 14,28 6,30 8,22 1,18 8,14 6,6 14,8" fill="#f97316" stroke="#0b1120" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="18" cy="18" r="10.5" fill="#fde047" stroke="#0b1120" strokeWidth="2" />
        <circle cx="14.5" cy="14.5" r="3" fill="#ffffff" opacity="0.7" />
      </svg>
    );
  }
  // meteoric
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0 drop-shadow-[0_2px_0_#0b1120]">
      <path d="M5 31L18 14L24 20L5 31Z" fill="#f43f5e" stroke="#0b1120" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M11 25L20 15" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="22" cy="14" r="9.5" fill="#a855f7" stroke="#0b1120" strokeWidth="2.8" />
      <circle cx="20" cy="11" r="2.6" fill="#e879f9" />
      <circle cx="25" cy="16" r="1.8" fill="#581c87" />
    </svg>
  );
}

interface FameBadgeProps {
  planetId: FamePlanetId;
  roman: 'I' | 'II' | 'III';
  color: string;
  size?: 'sm' | 'md';
  label?: string;
}

export function FameBadge({ planetId, roman, color, size = 'sm', label }: FameBadgeProps) {
  return (
    <div
      className="brawl-skew inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border-2 border-[#0b1120] shadow-[0_2px_0_#0b1120]"
      style={{ backgroundColor: `${color}28` }}
      title={label}
    >
      <div className="brawl-skew-reset flex items-center gap-1">
        <FamePlanetIcon planetId={planetId} size={size === 'sm' ? 18 : 26} />
        <span
          className={`font-display brawl-text leading-none ${size === 'sm' ? 'text-[10px]' : 'text-sm'}`}
          style={{ color }}
        >
          {roman}
        </span>
      </div>
    </div>
  );
}
