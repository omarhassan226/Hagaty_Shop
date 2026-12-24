'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const INITIAL_MIN_VISIBLE_MS = 1250;
const NAV_MIN_VISIBLE_MS = 850;
const SAFETY_MAX_MS = 2800;

/**
 * Full-screen luxury splash loader tailored to HAGATY's teal & gold design tokens.
 * - Plays jelly-bounce emblem + 3 concentric teal ripples + 3 bouncing dots.
 * - Enforces a graceful minimum display duration so the animation is clearly visible
 *   on initial load (1.25s) and route transitions (0.85s), then dissolves smoothly (550ms).
 */
export function HagatySplashLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [hidden, setHidden] = useState(false);
  const shownAtRef = useRef<number>(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasMountedRef = useRef(false);

  const clearTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (safetyRef.current) {
      clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }
  };

  const scheduleHideAfterMin = (minMs: number) => {
    clearTimers();
    const elapsed = Date.now() - shownAtRef.current;
    const remaining = Math.max(0, minMs - elapsed);
    timerRef.current = setTimeout(() => {
      setHidden(true);
    }, remaining);
  };

  // Initial page load dismissal (respects INITIAL_MIN_VISIBLE_MS so user sees the full animation)
  useEffect(() => {
    shownAtRef.current = Date.now();
    if (document.readyState === 'complete') {
      scheduleHideAfterMin(INITIAL_MIN_VISIBLE_MS);
    } else {
      const onLoad = () => scheduleHideAfterMin(INITIAL_MIN_VISIBLE_MS);
      window.addEventListener('load', onLoad, { once: true });
      safetyRef.current = setTimeout(() => setHidden(true), SAFETY_MAX_MS);
      return () => {
        window.removeEventListener('load', onLoad);
        clearTimers();
      };
    }

    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dismiss smoothly whenever Next.js completes a route transition
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    scheduleHideAfterMin(NAV_MIN_VISIBLE_MS);
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  // Re-show on internal link clicks + handle bfcache pageshow
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        clearTimers();
        setHidden(true);
      }
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-no-loader]')) return;

      const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
          return;
        }
      } catch {
        return;
      }

      clearTimers();
      shownAtRef.current = Date.now();
      setHidden(false);
      safetyRef.current = setTimeout(() => {
        setHidden(true);
      }, SAFETY_MAX_MS);
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  return (
    <div
      id="hagaty-splash"
      className={`hagaty-splash${hidden ? ' is-hidden' : ''}`}
      aria-hidden={hidden}
      role="status"
      aria-label="جاري التحميل"
    >
      <div className="hagaty-splash__wrap">
        <span className="hagaty-splash__ring" />
        <span className="hagaty-splash__ring hagaty-splash__ring--2" />
        <span className="hagaty-splash__ring hagaty-splash__ring--3" />
        <div className="hagaty-splash__logo">
          <svg
            viewBox="0 0 88 88"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hagatySplashBg" x1="8" y1="6" x2="80" y2="82" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#14b8a6" />
                <stop offset="52%" stopColor="#0f766e" />
                <stop offset="100%" stopColor="#115e59" />
              </linearGradient>
              <linearGradient id="hagatySplashGold" x1="20" y1="16" x2="68" y2="64" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            <rect x="4" y="4" width="80" height="80" rx="24" fill="url(#hagatySplashBg)" />
            <rect
              x="7"
              y="7"
              width="74"
              height="74"
              rx="21"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
            />
            <path
              d="M32 34V30C32 23.3726 37.3726 18 44 18C50.6274 18 56 23.3726 56 30V34"
              stroke="#ffffff"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <rect
              x="24"
              y="34"
              width="40"
              height="34"
              rx="10"
              fill="rgba(255,255,255,0.14)"
              stroke="#ffffff"
              strokeWidth="3.6"
            />
            <path
              d="M44 41.5L46.1 47.4L52 49.5L46.1 51.6L44 57.5L41.9 51.6L36 49.5L41.9 47.4L44 41.5Z"
              fill="url(#hagatySplashGold)"
            />
            <circle cx="55.5" cy="42.5" r="2.2" fill="#fde68a" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-extrabold tracking-wide text-brand-dark">
          <span>حاجاتي</span>
          <span className="w-1 h-1 rounded-full bg-amber-500" />
          <span className="text-xs tracking-[0.22em] text-brand-primary/80">HAGATY</span>
        </div>
        <div className="hagaty-splash__dots">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
