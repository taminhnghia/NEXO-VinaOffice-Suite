import React from 'react';

interface NexoBrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'dark' | 'light';
  showDomain?: boolean;
  className?: string;
}

/**
 * High-contrast, vector-sharp NEXO geometric monogram + wordmark.
 * Designed to stay luminous and unmistakable on both light and dark surfaces.
 */
export const NexoBrandMark: React.FC<NexoBrandMarkProps> = ({
  size = 'md',
  tone = 'auto',
  showDomain = true,
  className = '',
}) => {
  const iconBox =
    size === 'lg'
      ? 'w-11 h-11 rounded-xl'
      : size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : 'w-10 h-10 rounded-xl';
  const wordSize =
    size === 'lg'
      ? 'text-2xl'
      : size === 'sm'
      ? 'text-base'
      : 'text-xl';

  const wordColor =
    tone === 'dark'
      ? 'text-white'
      : tone === 'light'
      ? 'text-slate-950'
      : 'text-slate-950 dark:text-white';

  const domainColor =
    tone === 'dark'
      ? 'text-emerald-400'
      : tone === 'light'
      ? 'text-indigo-600'
      : 'text-indigo-600 dark:text-emerald-400';

  return (
    <span className={`inline-flex items-center gap-3 shrink-0 select-none ${className}`}>
      <span
        className={`${iconBox} relative inline-flex items-center justify-center bg-gradient-to-br from-[#0B132B] via-[#111C3D] to-[#060B14] ring-1 ring-indigo-400/55 shadow-md shadow-indigo-600/25 overflow-hidden shrink-0`}
      >
        <svg
          viewBox="0 0 48 48"
          className="w-[78%] h-[78%]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="nexoRibbonGrad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="52%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
          </defs>
          {/* Left vertical pillar */}
          <path
            d="M10 38V10H16.5L31.5 29.5V10H38V38H31.5L16.5 18.5V38H10Z"
            fill="url(#nexoRibbonGrad)"
          />
          {/* Crisp diagonal precision accent highlight */}
          <path
            d="M16.5 10L31.5 29.5"
            stroke="#FFFFFF"
            strokeOpacity="0.55"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-display ${wordSize} font-black tracking-[0.04em] ${wordColor}`}>
          NEXO
        </span>
        {showDomain && (
          <span className={`font-mono-num text-[10px] sm:text-[11px] font-bold tracking-wider mt-0.5 ${domainColor}`}>
            nexoerp.asia
          </span>
        )}
      </span>
    </span>
  );
};
