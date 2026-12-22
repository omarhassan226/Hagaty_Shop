'use client';

import type { AnalyticsEventType } from '@hagaty/shared-types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const SID_KEY = 'hagaty_sid_v1';
const UTM_KEY = 'hagaty_utm_v1';

export function getAnonymousSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let sid = window.sessionStorage.getItem(SID_KEY);
    if (!sid) {
      sid =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : '00000000-0000-4000-8000-000000000000';
      window.sessionStorage.setItem(SID_KEY, sid);
    }
    return sid;
  } catch {
    return '';
  }
}

export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'mobile';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function readUtm(): Record<string, string | undefined> {
  try {
    const raw = window.sessionStorage.getItem(UTM_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function trackEvent(
  eventType: AnalyticsEventType,
  extra: {
    productId?: string;
    categoryId?: string;
    bundleId?: string;
    searchQuery?: string;
    searchResultsCount?: number;
    quantity?: number;
    value?: number;
  } = {},
): void {
  if (typeof window === 'undefined') return;
  const sessionId = getAnonymousSessionId();
  if (!sessionId) return;

  const utm = readUtm();
  const payload = {
    sessionId,
    eventType,
    path: window.location.pathname,
    deviceType: detectDeviceType(),
    referrerDomain: utm.referrerDomain,
    utmSource: utm.utmSource,
    utmMedium: utm.utmMedium,
    utmCampaign: utm.utmCampaign,
    utmContent: utm.utmContent,
    utmTerm: utm.utmTerm,
    ...extra,
  };

  // Non-blocking fire-and-forget; never affects storefront UX
  fetch(`${API_URL}/analytics/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}

export function sendHeartbeat(): void {
  if (typeof window === 'undefined' || document.visibilityState !== 'visible') return;
  const sessionId = getAnonymousSessionId();
  if (!sessionId) return;

  fetch(`${API_URL}/analytics/heartbeat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      path: window.location.pathname,
      deviceType: detectDeviceType(),
    }),
    keepalive: true,
  }).catch(() => {});
}
