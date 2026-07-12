import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = '', size = 120, showText = true }) => {
  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* SVG Neon Logo Emblem */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 500 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_0_8px_rgba(168,85,247,0.5)]"
      >
        <defs>
          {/* Neon Purple Glow Filter */}
          <filter id="glow-purple" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="15" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          
          {/* Neon Blue Glow Filter */}
          <filter id="glow-blue" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Gradients */}
          <linearGradient id="purple-blue" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a855f7" />
            <stop offset="50%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>

          <linearGradient id="neon-circle-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ec4899" />
            <stop offset="50%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>

        {/* 1. Dark background circle */}
        <circle cx="250" cy="250" r="235" fill="#030712" stroke="url(#purple-blue)" strokeWidth="2" />

        {/* 2. Molecular peptide lattice structure (background) */}
        <g stroke="#3b82f6" strokeWidth="1.5" strokeOpacity="0.2">
          {/* Hexagons in the background */}
          <polygon points="250,75 293,100 293,150 250,175 207,150 207,100" fill="none" />
          <polygon points="250,175 293,200 293,250 250,275 207,250 207,200" fill="none" />
          <polygon points="250,325 293,350 293,400 250,425 207,400 207,350" fill="none" />
          <polygon points="120,250 163,275 163,325 120,350 77,325 77,275" fill="none" />
          <polygon points="380,250 423,275 423,325 380,350 337,325 337,275" fill="none" />
          
          {/* Connection lines */}
          <line x1="250" y1="175" x2="250" y2="325" />
          <line x1="163" y1="300" x2="207" y2="300" />
          <line x1="293" y1="300" x2="337" y2="300" />
        </g>

        {/* 3. Tiny glowing atomic nodes */}
        <g fill="#ec4899" opacity="0.6">
          <circle cx="250" cy="75" r="5" />
          <circle cx="293" cy="100" r="4" />
          <circle cx="250" cy="175" r="5" />
          <circle cx="207" cy="150" r="4" />
          <circle cx="293" cy="250" r="5" />
          <circle cx="250" cy="275" r="5" />
          <circle cx="250" cy="325" r="4" />
          <circle cx="380" cy="250" r="5" />
          <circle cx="120" cy="250" r="5" />
        </g>

        {/* 4. Glowing Neon Outer Ring */}
        <circle
          cx="250"
          cy="250"
          r="215"
          stroke="url(#neon-circle-grad)"
          strokeWidth="6"
          fill="none"
          filter="url(#glow-purple)"
          opacity="0.85"
        />
        <circle
          cx="250"
          cy="250"
          r="215"
          stroke="#ffffff"
          strokeWidth="1.5"
          fill="none"
          opacity="0.9"
        />

        {/* 5. Crescent Arc Highlights (top & bottom inside boundaries) */}
        <path
          d="M 120 120 A 180 180 0 0 1 380 120"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.75"
        />
        <path
          d="M 120 380 A 180 180 0 0 0 380 380"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* 6. GLOW text */}
        <text
          x="250"
          y="245"
          textAnchor="middle"
          fill="#ffffff"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontWeight="300"
          fontSize="82"
          letterSpacing="18"
          filter="url(#glow-blue)"
        >
          GLOW
        </text>

        {/* Star Sparkle on 'W' */}
        <path
          d="M 388 175 L 391 185 L 401 188 L 391 191 L 388 201 L 385 191 L 375 188 L 385 185 Z"
          fill="#ffffff"
          opacity="0.9"
        />

        {/* 7. STATE text */}
        <text
          x="250"
          y="310"
          textAnchor="middle"
          fill="#ffffff"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontWeight="400"
          fontSize="34"
          letterSpacing="14"
        >
          — STATE —
        </text>
      </svg>
      
      {showText && (
        <div className="flex flex-col">
          <span className="font-display font-bold text-xl tracking-wider bg-gradient-to-r from-purple-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent leading-none uppercase">
            Glow State
          </span>
          <span className="font-sans font-medium text-[10px] tracking-widest text-slate-400 uppercase mt-1">
            Peptides • Brisbane
          </span>
        </div>
      )}
    </div>
  );
};
