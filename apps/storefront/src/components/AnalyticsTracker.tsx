'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { sendHeartbeat, trackEvent } from '../lib/tracker';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function AnalyticsPageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    trackEvent('page_view');
    // Record real verified referral visits when a friend opens ?ref=CODE
    try {
      const refCode = new URLSearchParams(window.location.search).get('ref')?.trim();
      if (refCode && /^[A-Za-z0-9_-]{4,24}$/.test(refCode)) {
        const key = `hagaty_ref_visited_${refCode.toUpperCase()}`;
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          void fetch(`${API_URL}/referrals/${encodeURIComponent(refCode)}/visit`, {
            method: 'POST',
          }).catch(() => {});
        }
      }
    } catch {
      // ignore
    }
  }, [pathname]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      sendHeartbeat();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}

export function TrackProductView({ productId }: { productId: string }) {
  useEffect(() => {
    trackEvent('view_item', { productId });
  }, [productId]);
  return null;
}

export function TrackSearch({
  query,
  resultsCount,
}: {
  query: string;
  resultsCount: number;
}) {
  useEffect(() => {
    if (query.trim()) {
      trackEvent('search', { searchQuery: query.trim(), searchResultsCount: resultsCount });
    }
  }, [query, resultsCount]);
  return null;
}
