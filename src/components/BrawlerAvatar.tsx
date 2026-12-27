import { BRAWLER_MAP } from '../game/brawlers';
import type { BrawlerId } from '../game/types';

interface BrawlerAvatarProps {
  brawlerId: BrawlerId;
  size?: number;
  className?: string;
}

export function BrawlerAvatar({ brawlerId, size = 120, className = '' }: BrawlerAvatarProps) {
  const def = BRAWLER_MAP[brawlerId];
  const isCrow = def.id === 'crow';
  const isSpike = def.id === 'spike';
  const isMax = def.id === 'max';
  const isBrock = def.id === 'brock';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={className}
      aria-label={def.name}
    >
      {/* Subtle drop shadow under feet */}
      <ellipse cx="60" cy="108" rx="34" ry="9" fill="rgba(0,0,0,0.35)" />

      {/* Back aura ring */}
      <circle cx="60" cy="60" r="46" fill={def.accentColor} opacity="0.22" />

      {/* Crow wing feathers behind torso */}
      {isCrow && (
        <g>
          <path
            d="M32 70 L8 58 L18 76 L6 80 L28 90 Z"
            fill="#1e1b4b"
            stroke="#0b1120"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path
            d="M88 70 L112 58 L102 76 L114 80 L92 90 Z"
            fill="#1e1b4b"
            stroke="#0b1120"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Boots / Legs */}
      <rect
        x="35"
        y="92"
        width="20"
        height="17"
        rx="7"
        fill={isSpike ? '#7e22ce' : isMax ? '#b91c1c' : '#1e293b'}
        stroke="#0b1120"
        strokeWidth="4.5"
      />
      <rect
        x="65"
        y="92"
        width="20"
        height="17"
        rx="7"
        fill={isSpike ? '#7e22ce' : isMax ? '#b91c1c' : '#1e293b'}
        stroke="#0b1120"
        strokeWidth="4.5"
      />

      {/* Body / Torso */}
      <rect
        x="30"
        y="64"
        width="60"
        height="34"
        rx="14"
        fill={isSpike ? '#22c55e' : isCrow ? '#1e1b4b' : def.primaryColor}
        stroke="#0b1120"
        strokeWidth="5"
      />

      {/* Spike purple shorts + cactus ribs */}
      {isSpike ? (
        <g>
          <rect x="30" y="82" width="60" height="16" rx="7" fill="#7e22ce" stroke="#0b1120" strokeWidth="4.5" />
          <line x1="48" y1="67" x2="48" y2="81" stroke="#15803d" strokeWidth="3" />
          <line x1="60" y1="66" x2="60" y2="81" stroke="#15803d" strokeWidth="3" />
          <line x1="72" y1="67" x2="72" y2="81" stroke="#15803d" strokeWidth="3" />
        </g>
      ) : isCrow ? (
        <g>
          {/* Jacket collar & X emblem */}
          <path d="M36 66 L60 80 L84 66 L76 95 L44 95 Z" fill="#4c1d95" stroke="#0b1120" strokeWidth="4" />
          <path d="M52 79 L68 91 M68 79 L52 91" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      ) : isMax ? (
        <g>
          <path d="M40 66 L80 66 L74 95 L46 95 Z" fill="#facc15" stroke="#0b1120" strokeWidth="4" />
          <path d="M62 70 L53 82 L60 82 L57 92 L69 79 L61 79 Z" fill="#dc2626" stroke="#0b1120" strokeWidth="2.2" />
        </g>
      ) : (
        <path
          d="M42 66 L78 66 L72 95 L48 95 Z"
          fill={def.secondaryColor}
          stroke="#0b1120"
          strokeWidth="4"
        />
      )}

      {/* Left arm */}
      <circle
        cx="26"
        cy="78"
        r="11"
        fill={isSpike ? '#4ade80' : isCrow ? '#1e1b4b' : isBrock ? '#92400e' : '#fde68a'}
        stroke="#0b1120"
        strokeWidth="4.5"
      />

      {/* Weapon on right side */}
      {def.weaponType === 'shotgun' && (
        <g transform="rotate(-12 88 74)">
          <rect x="74" y="64" width="38" height="14" rx="5" fill="#475569" stroke="#0b1120" strokeWidth="4.5" />
          <rect x="102" y="66" width="10" height="10" rx="2" fill="#facc15" stroke="#0b1120" strokeWidth="3" />
        </g>
      )}
      {def.weaponType === 'pistols' && (
        <g>
          <rect x="8" y="60" width="22" height="11" rx="3" fill="#64748b" stroke="#0b1120" strokeWidth="4" />
          <rect x="88" y="60" width="24" height="11" rx="3" fill="#64748b" stroke="#0b1120" strokeWidth="4" />
        </g>
      )}
      {def.weaponType === 'heavy' && (
        <rect x="74" y="60" width="40" height="19" rx="6" fill="#334155" stroke="#0b1120" strokeWidth="4.5" />
      )}
      {def.weaponType === 'rifle' && (
        <g transform="rotate(-24 88 72)">
          <rect x="68" y="65" width="48" height="11" rx="4" fill="#0284c7" stroke="#0b1120" strokeWidth="4" />
          <circle cx="114" cy="70" r="6" fill="#facc15" stroke="#0b1120" strokeWidth="3" />
        </g>
      )}
      {def.weaponType === 'bottle' && (
        <g>
          <rect x="86" y="54" width="18" height="24" rx="6" fill="#34d399" stroke="#0b1120" strokeWidth="4" />
          <rect x="91" y="45" width="8" height="10" rx="2" fill="#f59e0b" stroke="#0b1120" strokeWidth="3" />
        </g>
      )}
      {def.weaponType === 'cactus' && (
        <g>
          <circle cx="98" cy="68" r="14" fill="#4ade80" stroke="#0b1120" strokeWidth="4.5" />
          <path d="M98 52 L102 58 L94 58 Z" fill="#ec4899" stroke="#0b1120" strokeWidth="2.5" />
        </g>
      )}
      {def.weaponType === 'daggers' && (
        <g>
          <polygon points="88,68 112,50 100,72" fill="#4ade80" stroke="#0b1120" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="90,72 117,68 100,78" fill="#4ade80" stroke="#0b1120" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="88,76 112,88 96,82" fill="#4ade80" stroke="#0b1120" strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      )}
      {def.weaponType === 'blaster' && (
        <g transform="rotate(-10 92 70)">
          <rect x="78" y="60" width="34" height="17" rx="7" fill="#38bdf8" stroke="#0b1120" strokeWidth="4.5" />
          <rect x="84" y="63" width="14" height="7" rx="3" fill="#facc15" />
          <circle cx="111" cy="68" r="5" fill="#fef08a" stroke="#0b1120" strokeWidth="3" />
        </g>
      )}
      {def.weaponType === 'bazooka' && (
        <g transform="rotate(-16 86 64)">
          <rect x="64" y="48" width="52" height="20" rx="6" fill="#1e293b" stroke="#0b1120" strokeWidth="4.5" />
          <rect x="74" y="48" width="10" height="20" fill="#fb923c" stroke="#0b1120" strokeWidth="3" />
          <circle cx="113" cy="58" r="8" fill="#ef4444" stroke="#0b1120" strokeWidth="3.5" />
        </g>
      )}

      {/* Right arm */}
      <circle
        cx="94"
        cy="78"
        r="11"
        fill={isSpike ? '#4ade80' : isCrow ? '#1e1b4b' : isBrock ? '#92400e' : '#fde68a'}
        stroke="#0b1120"
        strokeWidth="4.5"
      />

      {/* Head */}
      <circle
        cx="60"
        cy="48"
        r="27"
        fill={
          isSpike
            ? '#4ade80'
            : isCrow
              ? '#1e1b4b'
              : isBrock
                ? '#92400e'
                : def.id === 'barley'
                  ? '#94a3b8'
                  : '#fed7aa'
        }
        stroke="#0b1120"
        strokeWidth="5"
      />

      {/* Hat / Hair distinct silhouettes */}
      {def.id === 'shelly' && (
        <g>
          <path d="M32 45 C30 18, 90 14, 88 45 C78 36, 44 36, 32 45 Z" fill={def.hatColor} stroke="#0b1120" strokeWidth="4.5" />
          <rect x="35" y="34" width="50" height="8" rx="4" fill="#facc15" stroke="#0b1120" strokeWidth="3" />
        </g>
      )}
      {def.id === 'colt' && (
        <path d="M32 44 C30 16, 78 8, 88 38 C76 30, 48 32, 32 44 Z" fill="#dc2626" stroke="#0b1120" strokeWidth="4.5" />
      )}
      {def.id === 'bull' && (
        <g>
          <path d="M28 42 C32 14, 92 14, 92 42 Z" fill="#111827" stroke="#0b1120" strokeWidth="4.5" />
          <circle cx="60" cy="60" r="6" fill="none" stroke="#fb923c" strokeWidth="4" />
        </g>
      )}
      {def.id === 'piper' && (
        <g>
          <path d="M30 42 C36 16, 84 16, 90 42 Z" fill="#facc15" stroke="#0b1120" strokeWidth="4.5" />
          <rect x="46" y="18" width="28" height="10" rx="5" fill="#f472b6" stroke="#0b1120" strokeWidth="3.5" />
        </g>
      )}
      {def.id === 'barley' && (
        <g>
          <rect x="42" y="10" width="36" height="22" rx="4" fill="#1d4ed8" stroke="#0b1120" strokeWidth="4.5" />
          <rect x="32" y="29" width="56" height="8" rx="4" fill="#1e3a8a" stroke="#0b1120" strokeWidth="4" />
          <path d="M40 58 Q60 66 80 58" fill="none" stroke="#f59e0b" strokeWidth="7" strokeLinecap="round" />
        </g>
      )}
      {isSpike && (
        <g>
          {/* Pink flower on head */}
          <circle cx="52" cy="20" r="7" fill="#ec4899" stroke="#0b1120" strokeWidth="3" />
          <circle cx="68" cy="20" r="7" fill="#ec4899" stroke="#0b1120" strokeWidth="3" />
          <circle cx="60" cy="14" r="7" fill="#f472b6" stroke="#0b1120" strokeWidth="3" />
          <circle cx="60" cy="21" r="5" fill="#facc15" stroke="#0b1120" strokeWidth="2.5" />
          {/* Cactus spines */}
          <polygon points="31,42 22,38 33,50" fill="#bbf7d0" stroke="#0b1120" strokeWidth="2.5" />
          <polygon points="89,42 98,38 87,50" fill="#bbf7d0" stroke="#0b1120" strokeWidth="2.5" />
        </g>
      )}
      {isCrow && (
        <g>
          {/* Head feather crest */}
          <path d="M46 24 L42 10 L56 20 L60 6 L66 20 L78 12 L74 26 Z" fill="#312e81" stroke="#0b1120" strokeWidth="3.8" strokeLinejoin="round" />
          {/* Golden beak */}
          <polygon points="48,54 72,54 60,72" fill="#f59e0b" stroke="#0b1120" strokeWidth="4" strokeLinejoin="round" />
        </g>
      )}
      {isMax && (
        <g>
          {/* Sleek red racing helmet */}
          <path d="M30 50 C30 14, 90 14, 90 50 C80 38, 40 38, 30 50 Z" fill="#dc2626" stroke="#0b1120" strokeWidth="4.8" />
          {/* Yellow lightning bolt */}
          <path d="M62 18 L52 33 L60 33 L56 44 L70 29 L62 29 Z" fill="#facc15" stroke="#0b1120" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Dark blue visor */}
          <rect x="36" y="42" width="48" height="14" rx="7" fill="#0f172a" stroke="#0b1120" strokeWidth="3.8" />
          <rect x="41" y="45" width="20" height="5" rx="2.5" fill="#38bdf8" opacity="0.85" />
        </g>
      )}
      {isBrock && (
        <g>
          {/* Flat-top dark hair */}
          <path d="M33 38 L34 18 Q60 12 86 18 L87 38 C76 32, 44 32, 33 38 Z" fill="#0f172a" stroke="#0b1120" strokeWidth="4.5" />
          {/* Cool sunglasses */}
          <rect x="36" y="42" width="21" height="13" rx="4" fill="#0f172a" stroke="#0b1120" strokeWidth="3.5" />
          <rect x="63" y="42" width="21" height="13" rx="4" fill="#0f172a" stroke="#0b1120" strokeWidth="3.5" />
          <line x1="57" y1="47" x2="63" y2="47" stroke="#0b1120" strokeWidth="4" />
          <line x1="40" y1="46" x2="48" y2="46" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="67" y1="46" x2="75" y2="46" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {/* Expressive eyes (skipped for Max visor & Brock sunglasses) */}
      {isSpike ? (
        <g>
          <polygon points="44,54 50,41 56,54" fill="#0b1120" />
          <polygon points="64,54 70,41 76,54" fill="#0b1120" />
          <polygon points="55,61 60,68 65,61" fill="#0b1120" />
        </g>
      ) : isCrow ? (
        <g>
          <polygon points="42,42 54,48 42,52" fill="#facc15" stroke="#0b1120" strokeWidth="2.8" />
          <polygon points="78,42 66,48 78,52" fill="#facc15" stroke="#0b1120" strokeWidth="2.8" />
        </g>
      ) : !isMax && !isBrock ? (
        <g>
          <circle cx="50" cy="49" r="6" fill="#ffffff" stroke="#0b1120" strokeWidth="3" />
          <circle cx="70" cy="49" r="6" fill="#ffffff" stroke="#0b1120" strokeWidth="3" />
          <circle cx="51" cy="49" r="2.8" fill="#0b1120" />
          <circle cx="71" cy="49" r="2.8" fill="#0b1120" />
        </g>
      ) : null}

      {/* Determined grin (skip for Spike/Crow) */}
      {!isSpike && !isCrow && (
        <path d="M50 61 Q60 67 70 61" fill="none" stroke="#0b1120" strokeWidth="3.5" strokeLinecap="round" />
      )}
    </svg>
  );
}
