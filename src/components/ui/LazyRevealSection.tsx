import React, { Suspense, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

export const ScrollProgressRail: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[60] bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-400 pointer-events-none"
    />
  );
};

interface SectionSkeletonProps {
  tone?: 'dark' | 'light';
  minHeight?: number;
}

export const ArchitecturalSectionSkeleton: React.FC<SectionSkeletonProps> = ({
  tone = 'light',
  minHeight = 420,
}) => {
  const isDark = tone === 'dark';
  return (
    <div
      style={{ minHeight }}
      className={`w-full py-16 lg:py-24 border-b ${
        isDark
          ? 'bg-[#060B14] border-slate-800/80'
          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 animate-pulse">
        <div className="space-y-3 max-w-2xl">
          <div
            className={`h-3 w-40 rounded-full ${
              isDark ? 'bg-slate-800' : 'bg-slate-200 dark:bg-slate-800'
            }`}
          />
          <div
            className={`h-9 w-3/4 rounded-xl ${
              isDark ? 'bg-slate-800/90' : 'bg-slate-200 dark:bg-slate-800'
            }`}
          />
          <div
            className={`h-4 w-2/3 rounded-lg ${
              isDark ? 'bg-slate-900' : 'bg-slate-100 dark:bg-slate-900'
            }`}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`h-56 rounded-2xl border ${
                isDark
                  ? 'border-slate-800/80 bg-slate-900/60'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

interface LazyMountSectionProps {
  id?: string;
  tone?: 'dark' | 'light';
  minHeight?: number;
  rootMargin?: string;
  children: React.ReactNode;
}

/**
 * Progressive viewport lazy-loader + smooth editorial scroll reveal.
 * Preserves the outer anchor `id` so smooth nav scrolling works before mount.
 */
export const LazyMountSection: React.FC<LazyMountSectionProps> = ({
  id,
  tone = 'light',
  minHeight = 420,
  rootMargin = '220px 0px',
  children,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (mounted) return;
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setMounted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [mounted, rootMargin]);

  return (
    <div id={id} ref={hostRef}>
      {mounted ? (
        <Suspense fallback={<ArchitecturalSectionSkeleton tone={tone} minHeight={minHeight} />}>
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </Suspense>
      ) : (
        <ArchitecturalSectionSkeleton tone={tone} minHeight={minHeight} />
      )}
    </div>
  );
};

interface RevealBlockProps {
  delay?: number;
  className?: string;
  children: React.ReactNode;
}

export const RevealBlock: React.FC<RevealBlockProps> = ({
  delay = 0,
  className = '',
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
