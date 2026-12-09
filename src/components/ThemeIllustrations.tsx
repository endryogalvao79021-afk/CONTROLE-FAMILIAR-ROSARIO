import { useId } from 'react';

export function BrandHouseIcon({
  className = 'w-9 h-9',
  rosarioTheme = false,
}: {
  className?: string;
  rosarioTheme?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`houseGlow-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={rosarioTheme ? '#4ade80' : '#38bdf8'} />
          <stop offset="50%" stopColor={rosarioTheme ? '#16a34a' : '#4f46e5'} />
          <stop offset="100%" stopColor={rosarioTheme ? '#046c2a' : '#7c3aed'} />
        </linearGradient>
        <filter id={`houseShadow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="3"
            floodColor={rosarioTheme ? '#16a34a' : '#4f46e5'}
            floodOpacity="0.4"
          />
        </filter>
      </defs>
      <g filter={`url(#houseShadow-${uid})`}>
        <path
          d="M24 6L5 21.5h5.2V40a2.5 2.5 0 0 0 2.5 2.5h22.6a2.5 2.5 0 0 0 2.5-2.5V21.5H43L24 6Z"
          fill={`url(#houseGlow-${uid})`}
          stroke={rosarioTheme ? '#ffffff' : '#e0e7ff'}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="19.5" cy="24" r="2.4" fill="#ffffff" />
        <circle cx="28.5" cy="24" r="2.4" fill="#ffffff" />
        <path
          d="M15.8 35.5v-5.2a3.7 3.7 0 0 1 7.4 0v5.2m1.6 0v-5.2a3.7 3.7 0 0 1 7.4 0v5.2"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function HeroWalletIllustration({
  className = 'w-40 h-32',
  rosarioTheme = false,
}: {
  className?: string;
  rosarioTheme?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 220 160"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`walletBody-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={rosarioTheme ? '#22c55e' : '#3b82f6'} />
          <stop offset="50%" stopColor={rosarioTheme ? '#057a28' : '#4338ca'} />
          <stop offset="100%" stopColor={rosarioTheme ? '#022c14' : '#1e1b4b'} />
        </linearGradient>
        <linearGradient id={`walletFlap-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={rosarioTheme ? '#86efac' : '#60a5fa'} />
          <stop offset="52%" stopColor={rosarioTheme ? '#16a34a' : '#4f46e5'} />
          <stop offset="100%" stopColor={rosarioTheme ? '#044e1e' : '#6d28d9'} />
        </linearGradient>
        <linearGradient id={`coinGold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id={`cyanRing-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={rosarioTheme ? '#86efac' : '#38bdf8'} stopOpacity="0.14" />
          <stop offset="50%" stopColor={rosarioTheme ? '#22c55e' : '#818cf8'} stopOpacity="0.92" />
          <stop offset="100%" stopColor={rosarioTheme ? '#ffffff' : '#a855f7'} stopOpacity="0.22" />
        </linearGradient>
        <filter id={`softDrop-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow
            dx="0"
            dy="10"
            stdDeviation="8"
            floodColor={rosarioTheme ? '#057a28' : '#4338ca'}
            floodOpacity="0.34"
          />
        </filter>
      </defs>

      {/* Halo luminoso */}
      <ellipse
        cx="116"
        cy="86"
        rx="76"
        ry="52"
        fill={rosarioTheme ? '#22c55e' : '#38bdf8'}
        opacity="0.15"
      />

      {/* Aneis de energia */}
      <ellipse
        cx="116"
        cy="88"
        rx="82"
        ry="30"
        transform="rotate(-14 116 88)"
        fill="none"
        stroke={`url(#cyanRing-${uid})`}
        strokeWidth="3.5"
      />
      <ellipse
        cx="118"
        cy="92"
        rx="74"
        ry="24"
        transform="rotate(10 118 92)"
        fill="none"
        stroke={`url(#cyanRing-${uid})`}
        strokeWidth="2.5"
      />

      {/* Carteira 3D */}
      <g filter={`url(#softDrop-${uid})`}>
        {/* Aba traseira e cartão */}
        <rect
          x="64"
          y="36"
          width="88"
          height="52"
          rx="12"
          transform="rotate(-6 108 62)"
          fill={rosarioTheme ? '#057a28' : '#1e40af'}
          stroke={rosarioTheme ? '#dcfce7' : '#93c5fd'}
          strokeWidth="1.5"
        />
        {/* Corpo principal da carteira */}
        <rect
          x="58"
          y="46"
          width="112"
          height="74"
          rx="16"
          fill={`url(#walletBody-${uid})`}
          stroke={rosarioTheme ? '#ffffff' : '#93c5fd'}
          strokeWidth="1.8"
        />
        {/* Linha de brilho superior */}
        <path
          d="M72 52h84"
          stroke="rgba(255,255,255,0.52)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Fecho lateral */}
        <rect
          x="128"
          y="71"
          width="48"
          height="24"
          rx="12"
          fill={`url(#walletFlap-${uid})`}
          stroke={rosarioTheme ? '#ffffff' : '#bfdbfe'}
          strokeWidth="1.5"
        />
        <circle
          cx="141"
          cy="83"
          r="5.5"
          fill={rosarioTheme ? '#ffffff' : '#e0f2fe'}
          stroke={rosarioTheme ? '#044e1e' : '#1e3a8a'}
          strokeWidth="1.5"
        />
      </g>

      {/* Moedas douradas */}
      <g>
        <circle cx="88" cy="30" r="14" fill={`url(#coinGold-${uid})`} stroke="#fef9c3" strokeWidth="1.8" />
        <circle cx="88" cy="30" r="9.5" fill="none" stroke="#b45309" strokeWidth="1.2" opacity="0.45" />
        <text x="88" y="34" textAnchor="middle" fill="#92400e" fontSize="11" fontWeight="800">
          $
        </text>
      </g>

      <g>
        <circle cx="170" cy="32" r="13" fill={`url(#coinGold-${uid})`} stroke="#fef9c3" strokeWidth="1.8" />
        <path
          d="M170 25l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7L170 25Z"
          fill="#fef9c3"
        />
      </g>

      <g>
        <circle cx="92" cy="130" r="12" fill={`url(#coinGold-${uid})`} stroke="#fef9c3" strokeWidth="1.8" />
        <circle cx="92" cy="130" r="8" fill="none" stroke="#b45309" strokeWidth="1.2" opacity="0.45" />
      </g>
    </svg>
  );
}

export function AiRobotIllustration({
  className = 'w-28 h-28',
  rosarioTheme = false,
}: {
  className?: string;
  rosarioTheme?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 140 140"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`robotWhite-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor={rosarioTheme ? '#f0fdf4' : '#eff6ff'} />
          <stop offset="100%" stopColor={rosarioTheme ? '#dcfce7' : '#cbd5e1'} />
        </linearGradient>
        <linearGradient id={`robotBlue-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={rosarioTheme ? '#4ade80' : '#60a5fa'} />
          <stop offset="55%" stopColor={rosarioTheme ? '#16a34a' : '#2563eb'} />
          <stop offset="100%" stopColor={rosarioTheme ? '#044e1e' : '#1e3a8a'} />
        </linearGradient>
        <filter id={`robotGlow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="6"
            stdDeviation="5"
            floodColor={rosarioTheme ? '#15803d' : '#1d4ed8'}
            floodOpacity="0.24"
          />
        </filter>
      </defs>

      {/* Halo de fundo */}
      <circle
        cx="70"
        cy="72"
        r="52"
        fill={rosarioTheme ? '#86efac' : '#93c5fd'}
        opacity="0.24"
      />

      <g filter={`url(#robotGlow-${uid})`}>
        {/* Fone / Antena lateral */}
        <path
          d="M31 58c0-22 17-37 39-37s39 15 39 37"
          fill="none"
          stroke={`url(#robotBlue-${uid})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect x="23" y="49" width="12" height="24" rx="6" fill={`url(#robotBlue-${uid})`} />
        <rect x="105" y="49" width="12" height="24" rx="6" fill={`url(#robotBlue-${uid})`} />

        {/* Cabeça */}
        <rect
          x="34"
          y="30"
          width="72"
          height="54"
          rx="24"
          fill={`url(#robotWhite-${uid})`}
          stroke="#ffffff"
          strokeWidth="2"
        />
        {/* Visor escuro */}
        <rect
          x="44"
          y="42"
          width="52"
          height="28"
          rx="13"
          fill={rosarioTheme ? '#022c14' : '#0f172a'}
        />
        {/* Olhos brilhantes */}
        <ellipse cx="58" cy="56" rx="6" ry="7" fill={rosarioTheme ? '#4ade80' : '#38bdf8'} />
        <ellipse cx="82" cy="56" rx="6" ry="7" fill={rosarioTheme ? '#4ade80' : '#38bdf8'} />
        <circle cx="56" cy="53" r="2" fill="#ffffff" />
        <circle cx="80" cy="53" r="2" fill="#ffffff" />

        {/* Corpo */}
        <path
          d="M42 89c0-5 4-9 9-9h38c5 0 9 4 9 9l-5 32c-1 6-6 10-12 10H59c-6 0-11-4-12-10l-5-32Z"
          fill={`url(#robotWhite-${uid})`}
          stroke="#ffffff"
          strokeWidth="2"
        />
        {/* Núcleo no peito */}
        <circle
          cx="70"
          cy="103"
          r="10"
          fill={`url(#robotBlue-${uid})`}
          stroke={rosarioTheme ? '#ffffff' : '#bae6fd'}
          strokeWidth="2"
        />
        <circle cx="70" cy="103" r="4" fill={rosarioTheme ? '#86efac' : '#38bdf8'} />

        {/* Braço acenando */}
        <path
          d="M101 93c9-4 15-13 15-22"
          fill="none"
          stroke={`url(#robotWhite-${uid})`}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <circle cx="116" cy="68" r="6" fill={`url(#robotBlue-${uid})`} />
      </g>
    </svg>
  );
}
