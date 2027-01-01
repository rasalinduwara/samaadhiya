interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** The Samaadhiya lotus mark — eight lens petals within a dashed and solid circle. */
export function LogoMark({ size = 40, className }: LogoMarkProps) {
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="samaadhiya-petal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E9A06B" />
          <stop offset="100%" stopColor="#C8553D" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill="none" stroke="#A88A6E" strokeWidth="2" />
      <circle cx="50" cy="50" r="38" fill="none" stroke="#B5523E" strokeWidth="1.4" strokeDasharray="3 4" opacity="0.8" />
      <g fill="none" stroke="url(#samaadhiya-petal)" strokeWidth="2.2" strokeLinejoin="round">
        {petals.map((deg) => (
          <path key={deg} d="M50 50 Q42 34 50 18 Q58 34 50 50 Z" transform={`rotate(${deg} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="3" fill="#E9A06B" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2 sm:gap-3">
      <LogoMark size={compact ? 34 : 36} className={compact ? '' : 'sm:h-[42px] sm:w-[42px]'} />
      <span className="flex flex-col leading-none">
        <span className={`font-serif font-semibold tracking-wide text-ink ${compact ? 'text-xl' : 'text-lg sm:text-2xl'}`}>
          Samaadhiya
        </span>
        {!compact && (
          <span className="mt-1 hidden text-[9px] font-medium uppercase tracking-[0.32em] text-muted sm:block">
            Mindful Mandala Arts
          </span>
        )}
      </span>
    </span>
  );
}
