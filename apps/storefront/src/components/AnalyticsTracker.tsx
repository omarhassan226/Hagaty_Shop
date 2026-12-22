'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { sendHeartbeat, trackEvent } from '../lib/tracker';

export function AnalyticsPageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    trackEvent('page_view');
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
