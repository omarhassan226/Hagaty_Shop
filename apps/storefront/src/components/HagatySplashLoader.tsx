'use client';

import { useEffect, useRef, useState } from 'react';

const INITIAL_MIN_VISIBLE_MS = 1250;
const SAFETY_MAX_MS = 2600;

/**
 * Full-screen luxury splash loader tailored to HAGATY's teal & gold design tokens.
 * - Shows ONLY on initial site open or browser refresh.
 * - All internal page navigations remain instant and silky-smooth without blocking.
 */
export function HagatySplashLoader() {
  const [hidden, setHidden] = useState(false);
  const [removed, setRemoved] = useState(false);
  const shownAtRef = useRef<number>(Date.now());

  useEffect(() => {
    shownAtRef.current = Date.now();
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let removeTimer: ReturnType<typeof setTimeout> | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerFadeOut = () => {
      setHidden(true);
      removeTimer = setTimeout(() => {
        setRemoved(true);
      }, 600);
    };

    const scheduleHideAfterMin = () => {
      if (hideTimer) clearTimeout(hideTimer);
      const elapsed = Date.now() - shownAtRef.current;
      const remaining = Math.max(0, INITIAL_MIN_VISIBLE_MS - elapsed);
      hideTimer = setTimeout(triggerFadeOut, remaining);
    };

    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        triggerFadeOut();
      }
    };

    window.addEventListener('pageshow', onPageShow);

    if (document.readyState === 'complete') {
      scheduleHideAfterMin();
    } else {
      window.addEventListener('load', scheduleHideAfterMin, { once: true });
      safetyTimer = setTimeout(triggerFadeOut, SAFETY_MAX_MS);
    }

    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('load', scheduleHideAfterMin);
      if (hideTimer) clearTimeout(hideTimer);
      if (removeTimer) clearTimeout(removeTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, []);

  if (removed) return null;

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
