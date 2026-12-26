export type BotMood = 'idle' | 'thinking' | 'listening' | 'speaking';

interface AgroBotCharacterProps {
  mood: BotMood;
  size?: 'lg' | 'sm';
  className?: string;
}

export function AgroBotCharacter({ mood, size = 'lg', className = '' }: AgroBotCharacterProps) {
  const accentColor =
    mood === 'listening'
      ? '#FB7185'
      : mood === 'thinking'
        ? '#38BDF8'
        : mood === 'speaking'
          ? '#34D399'
          : '#2DD4BF';

  const glowColor =
    mood === 'listening'
      ? 'rgba(251, 113, 133, 0.42)'
      : mood === 'thinking'
        ? 'rgba(56, 189, 248, 0.42)'
        : 'rgba(52, 211, 153, 0.42)';

  const idPrefix = size === 'lg' ? 'bot-lg' : 'bot-sm';

  if (size === 'sm') {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={`${idPrefix}-shell`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#E6F1EC" />
              <stop offset="100%" stopColor="#B8D2C6" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-visor`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0C1F1A" />
              <stop offset="100%" stopColor="#030B08" />
            </linearGradient>
          </defs>
          {/* Sprout */}
          <g className={mood === 'thinking' ? 'animate-leaf-sway' : ''}>
            <path d="M40 18 Q40 10 47 7" stroke="#10B981" strokeWidth="3" strokeLinecap="round" fill="none" />
            <ellipse cx="48" cy="7" rx="5.5" ry="3" transform="rotate(-24 48 7)" fill="#34D399" />
            <ellipse cx="35" cy="11" rx="4.5" ry="2.5" transform="rotate(28 35 11)" fill="#10B981" />
          </g>
          {/* Head */}
          <rect x="10" y="18" width="60" height="48" rx="22" fill={`url(#${idPrefix}-shell)`} stroke="#10B981" strokeWidth="1.5" strokeOpacity="0.35" />
          {/* Ears */}
          <rect x="5" y="34" width="6" height="16" rx="3" fill="#059669" />
          <rect x="69" y="34" width="6" height="16" rx="3" fill="#059669" />
          {/* Visor */}
          <rect x="17" y="27" width="46" height="29" rx="14" fill={`url(#${idPrefix}-visor)`} />
          {/* Eyes */}
          <g className="animate-bot-blink">
            <rect x="27" y="36" width="8" height="10" rx="4" fill={accentColor} />
            <rect x="45" y="36" width="8" height="10" rx="4" fill={accentColor} />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative select-none ${className}`} aria-label={`AgroBot is ${mood}`}>
      {/* Soft atmospheric radial glow behind robot */}
      <div
        aria-hidden="true"
        className="absolute inset-4 rounded-full blur-3xl transition-colors duration-500 animate-halo-pulse"
        style={{ backgroundColor: glowColor }}
      />

      {/* Delicate rotating orbital ring */}
      <svg
        viewBox="0 0 240 240"
        className="absolute inset-0 w-full h-full pointer-events-none animate-orbit-slow opacity-70"
        aria-hidden="true"
      >
        <ellipse
          cx="120"
          cy="122"
          rx="102"
          ry="44"
          fill="none"
          stroke={accentColor}
          strokeWidth="1.2"
          strokeDasharray="6 10"
          strokeOpacity="0.55"
          transform="rotate(-14 120 122)"
        />
        <circle cx="215" cy="96" r="4" fill={accentColor} />
        <circle cx="26" cy="148" r="2.8" fill="#FDE68A" />
      </svg>

      {/* Main floating 3D-shaded SVG robot */}
      <div className="relative z-10 w-full h-full animate-robot-float">
        <svg viewBox="0 0 260 280" className="w-full h-full drop-shadow-[0_18px_30px_rgba(2,24,18,0.42)]">
          <defs>
            <radialGradient id={`${idPrefix}-head`} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#EDF5F1" />
              <stop offset="88%" stopColor="#C4DBD0" />
              <stop offset="100%" stopColor="#94B8A8" />
            </radialGradient>
            <radialGradient id={`${idPrefix}-body`} cx="35%" cy="25%" r="78%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="58%" stopColor="#E6F1EC" />
              <stop offset="100%" stopColor="#A8C7B9" />
            </radialGradient>
            <linearGradient id={`${idPrefix}-visor`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E251E" />
              <stop offset="48%" stopColor="#05130F" />
              <stop offset="100%" stopColor="#020806" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-emerald`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-leaf`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#86EFAC" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <filter id={`${idPrefix}-eyeGlow`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Swaying Sprout Antenna */}
          <g className="animate-leaf-sway">
            <path
              d="M130 62 C130 46 132 34 134 26"
              stroke="#10B981"
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M134 28 C142 12 162 12 168 18 C158 30 144 33 134 28 Z"
              fill={`url(#${idPrefix}-leaf)`}
            />
            <path
              d="M132 36 C120 22 102 24 96 31 C107 42 121 43 132 36 Z"
              fill="#10B981"
            />
            <circle cx="134" cy="28" r="3" fill="#ECFDF5" opacity="0.7" />
          </g>

          {/* Left Arm */}
          <g className="animate-arm-left">
            <rect
              x="44"
              y="156"
              width="24"
              height="56"
              rx="12"
              fill={`url(#${idPrefix}-body)`}
              stroke="#059669"
              strokeOpacity="0.22"
              strokeWidth="1.2"
              transform="rotate(14 56 156)"
            />
            <ellipse cx="48" cy="200" rx="8.5" ry="5" fill={`url(#${idPrefix}-emerald)`} transform="rotate(14 48 200)" />
          </g>

          {/* Right Arm (waves playfully) */}
          <g className="animate-arm-right">
            <rect
              x="192"
              y="152"
              width="24"
              height="56"
              rx="12"
              fill={`url(#${idPrefix}-body)`}
              stroke="#059669"
              strokeOpacity="0.22"
              strokeWidth="1.2"
              transform="rotate(-22 204 152)"
            />
            <ellipse cx="218" cy="197" rx="8.5" ry="5" fill={`url(#${idPrefix}-emerald)`} transform="rotate(-22 218 197)" />
          </g>

          {/* Floating Lower Hover Thruster */}
          <ellipse cx="130" cy="228" rx="34" ry="9" fill="#064E3B" />
          <ellipse cx="130" cy="230" rx="22" ry="5.5" fill={accentColor} opacity="0.95" filter={`url(#${idPrefix}-eyeGlow)`} />

          {/* Body Torso */}
          <path
            d="M80 156 C80 144 180 144 180 156 C188 196 172 224 130 226 C88 224 72 196 80 156 Z"
            fill={`url(#${idPrefix}-body)`}
            stroke="#059669"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />

          {/* Chest Emerald Core */}
          <rect x="108" y="168" width="44" height="32" rx="12" fill="#0C241D" stroke="#10B981" strokeOpacity="0.4" strokeWidth="1.2" />
          <circle cx="130" cy="184" r="9" fill="none" stroke={accentColor} strokeWidth="2.5" opacity="0.85" />
          <circle cx="130" cy="184" r="4" fill={accentColor} filter={`url(#${idPrefix}-eyeGlow)`} />
          {/* Tiny torso seam accents */}
          <path d="M90 198 Q130 212 170 198" fill="none" stroke="#94B8A8" strokeWidth="1.4" strokeOpacity="0.55" />

          {/* Neck Collar */}
          <rect x="102" y="143" width="56" height="10" rx="5" fill="#0D3B2E" />

          {/* Head Ear Pods */}
          <rect x="47" y="90" width="16" height="36" rx="8" fill={`url(#${idPrefix}-emerald)`} />
          <circle cx="51" cy="108" r="4" fill="#ECFDF5" opacity="0.85" />
          <rect x="197" y="90" width="16" height="36" rx="8" fill={`url(#${idPrefix}-emerald)`} />
          <circle cx="209" cy="108" r="4" fill="#ECFDF5" opacity="0.85" />

          {/* Main Rounded Head */}
          <rect
            x="58"
            y="58"
            width="144"
            height="94"
            rx="44"
            fill={`url(#${idPrefix}-head)`}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />

          {/* Glossy Top Specular Reflection */}
          <ellipse cx="105" cy="72" rx="28" ry="6" fill="#FFFFFF" opacity="0.78" />

          {/* Dark Curved Glass Visor */}
          <rect
            x="76"
            y="74"
            width="108"
            height="62"
            rx="28"
            fill={`url(#${idPrefix}-visor)`}
            stroke="#10B981"
            strokeOpacity="0.3"
            strokeWidth="1.5"
          />

          {/* Curved Visor Reflection Arc */}
          <path
            d="M92 86 Q128 76 164 86"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.18"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Expressive Eyes & Mouth based on Mood */}
          <g filter={`url(#${idPrefix}-eyeGlow)`}>
            {mood === 'thinking' ? (
              <>
                <rect x="96" y="101" width="68" height="8" rx="4" fill="#0B2E3E" />
                <rect
                  x="114"
                  y="101"
                  width="32"
                  height="8"
                  rx="4"
                  fill="#38BDF8"
                  className="animate-visor-scan"
                />
              </>
            ) : mood === 'listening' ? (
              <>
                <g className="animate-bot-blink">
                  <circle cx="108" cy="102" r="9.5" fill={accentColor} />
                  <circle cx="152" cy="102" r="9.5" fill={accentColor} />
                </g>
                <rect x="116" y="118" width="4" height="8" rx="2" fill={accentColor} className="voice-bar" />
                <rect x="124" y="115" width="4" height="12" rx="2" fill={accentColor} className="voice-bar" />
                <rect x="132" y="117" width="4" height="10" rx="2" fill={accentColor} className="voice-bar" />
                <rect x="140" y="119" width="4" height="7" rx="2" fill={accentColor} className="voice-bar" />
              </>
            ) : mood === 'speaking' ? (
              <>
                <g className="animate-bot-blink">
                  <path
                    d="M98 103 Q108 92 118 103"
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M142 103 Q152 92 162 103"
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                </g>
                <ellipse cx="130" cy="119" rx="10" ry="4.5" fill={accentColor} className="animate-pulse" />
              </>
            ) : (
              <>
                {/* Warm Happy Smiling Visor Face */}
                <g className="animate-bot-blink">
                  <path
                    d="M97 104 Q108 91 119 104"
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M141 104 Q152 91 163 104"
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                </g>
                <path
                  d="M118 117 Q130 125 142 117"
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Soft blush cheeks */}
                <ellipse cx="94" cy="114" rx="5.5" ry="2.8" fill="#34D399" opacity="0.32" />
                <ellipse cx="166" cy="114" rx="5.5" ry="2.8" fill="#34D399" opacity="0.32" />
              </>
            )}
          </g>
        </svg>
      </div>

      {/* Levitation Shadow underneath */}
      <div
        aria-hidden="true"
        className="mx-auto -mt-3 w-28 h-3.5 rounded-full bg-emerald-950/45 blur-md animate-bot-shadow"
      />
    </div>
  );
}
