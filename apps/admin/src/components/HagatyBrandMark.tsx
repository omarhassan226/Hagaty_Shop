'use client';

import { useId } from 'react';

/**
 * Official HAGATY Luxury Brand Emblem (matches Storefront Splash Loader & Invoices).
 */
export function HagatyBrandMark({
  className = 'w-8 h-8',
}: {
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const bgId = `hagatyAdminBg-${uid}`;
  const goldId = `hagatyAdminGold-${uid}`;

  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="80" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="52%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#115e59" />
        </linearGradient>
        <linearGradient id={goldId} x1="20" y1="16" x2="68" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="80" height="80" rx="24" fill={`url(#${bgId})`} />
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
        fill={`url(#${goldId})`}
      />
      <circle cx="55.5" cy="42.5" r="2.2" fill="#fde68a" />
    </svg>
  );
}
