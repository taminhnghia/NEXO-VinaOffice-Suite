import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface VinaBottomNavTab {
  id: string;
  label: string;
  icon: LucideIcon;
  active?: boolean;
  badgeCount?: number;
  isCenterHero?: boolean;
  hasAccentDot?: boolean;
  onClick: () => void;
}

interface VinaBottomNavBarProps {
  items: VinaBottomNavTab[];
  ariaLabel?: string;
  className?: string;
}

/**
 * Signature 5-slot VinaOffice Bottom Navigation Bar:
 * - Flush top active bar indicator above the active side tab
 * - Elevated glossy emerald-and-gold center hero orb with ambient halo
 * - Circular numeric counter badge for live pending approvals/tasks
 * - Ergonomic >= 44px touch targets with iOS/Android safe-area inset support
 */
export const VinaBottomNavBar: React.FC<VinaBottomNavBarProps> = ({
  items,
  ariaLabel = 'VinaOffice Navigation',
  className = '',
}) => {
  return (
    <nav
      aria-label={ariaLabel}
      className={`fixed inset-x-0 bottom-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/85 dark:border-slate-800 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] dark:shadow-[0_-6px_28px_rgba(0,0,0,0.45)] pb-[max(0.4rem,env(safe-area-inset-bottom))] ${className}`}
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 items-end px-1.5">
        {items.slice(0, 5).map((item) => {
          const Icon = item.icon;

          if (item.isCenterHero) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={item.active ? 'page' : undefined}
                className="group relative flex flex-col items-center justify-end pb-1 pt-0.5 min-h-[52px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/50 rounded-xl select-none"
              >
                {/* Balanced glossy emerald-and-gold center orb */}
                <span className="relative -mt-2 mb-0.5 flex items-center justify-center">
                  {/* Soft ambient halo underneath */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-emerald-600/20 dark:bg-emerald-400/20 blur-xs scale-105 transition-transform duration-200 group-hover:scale-110"
                  />
                  <span
                    className={`relative w-[34px] h-[34px] rounded-full flex items-center justify-center border-[1.5px] border-amber-300/95 dark:border-amber-300/85 shadow-[0_3px_10px_rgba(6,78,59,0.28)] transition-transform duration-200 active:scale-95 group-hover:-translate-y-0.5 overflow-hidden ${
                      item.active
                        ? 'ring-2 ring-emerald-500/40 ring-offset-1 ring-offset-white dark:ring-offset-slate-900'
                        : ''
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle at 28% 22%, #15803d 0%, #065f46 52%, #022c22 100%)',
                    }}
                  >
                    {/* Subtle diagonal sheen matching glass orb */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 -right-1.5 w-6 h-10 rotate-30 bg-gradient-to-b from-white/30 via-white/10 to-transparent"
                    />
                    <Icon className="relative z-10 w-[16px] h-[16px] text-amber-200 stroke-[2]" />
                  </span>
                </span>

                <span className="text-[10px] leading-tight font-bold tracking-tight text-emerald-900 dark:text-emerald-300 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-end gap-0.5 pt-2 pb-1 min-h-[52px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40 rounded-lg select-none ${
                item.active
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {/* Crisp top active bar flush with navigation bar top border */}
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-emerald-800 dark:bg-emerald-400"
                />
              )}

              <span className="relative inline-flex items-center justify-center">
                <Icon className={`w-[20px] h-[20px] ${item.active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />

                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white text-[9.5px] font-bold leading-none tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-xs">
                    {item.badgeCount > 99 ? '99+' : item.badgeCount}
                  </span>
                )}
              </span>

              <span
                className={`text-[10px] leading-tight whitespace-nowrap truncate max-w-full px-0.5 ${
                  item.active ? 'font-bold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
