'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export function Spinner({
  size = 'sm',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dims =
    size === 'lg' ? 'w-8 h-8 border-[3px]' : size === 'md' ? 'w-5 h-5 border-2' : 'w-4 h-4 border-2';
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block rounded-full border-current border-t-transparent animate-spin align-middle ${dims} ${className}`}
    />
  );
}

/**
 * Global top progress bar triggered automatically on route transitions.
 */
export function GlobalLoadingBar() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(false);
  }, [pathname]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest('a');
      if (!target) return;
      const href = target.getAttribute('href');
      if (
        !href ||
        href.startsWith('#') ||
        href.startsWith('http') ||
        target.target === '_blank' ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey
      ) {
        return;
      }
      if (href !== window.location.pathname) {
        setLoading(true);
      }
    }
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  if (!loading) return null;
  return (
    <div className="fixed top-0 inset-x-0 z-[100] h-1 bg-teal-100 overflow-hidden">
      <div className="h-full w-1/2 bg-brand-primary animate-pulse rounded-full" />
    </div>
  );
}
