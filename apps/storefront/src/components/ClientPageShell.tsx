'use client';

import Link from 'next/link';
import { Sparkles, Truck } from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { getStoreText } from '../lib/i18n';
import { CartBadgeLink } from './CartBadgeLink';

/**
 * Unified luxury shell for all client storefront pages (Cart, Checkout, Track, Account, Notifications)
 */
export function ClientPageShell({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const t = getStoreText(locale);

  return (
    <div className="flex-1 flex flex-col">
      <header className="bg-surface/95 backdrop-blur-md border-b border-line sticky top-0 z-30 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="bg-slate-950 text-slate-100 text-[11px] sm:text-xs py-1.5 px-4">
          <div className="hagaty-container flex items-center justify-center gap-3 flex-wrap font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-teal-400" />
              <span>{t.canalBadge}</span>
            </span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{t.tagline}</span>
            </span>
          </div>
        </div>

        <div className="hagaty-container py-3 flex items-center justify-between gap-3">
          <Link
            href={`/${locale}`}
            className="inline-flex items-center gap-2 text-xl sm:text-2xl font-bold text-brand-primary tracking-tight shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-brand-primary text-white inline-flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </span>
            <span>
              {t.brand}{' '}
              <span className="text-xs font-semibold text-ink-muted">
                {locale === 'ar' ? 'HAGATY' : 'حاجاتي'}
              </span>
            </span>
          </Link>

          <CartBadgeLink locale={locale} />
        </div>
      </header>

      <main className="hagaty-container hagaty-page">{children}</main>

      <footer className="bg-slate-950 text-slate-300 py-8 mt-14">
        <div className="hagaty-container flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} حاجاتي HAGATY — {t.canalBadge}</span>
          <div className="flex items-center gap-4">
            <Link href={`/${locale}/pages/shipping`} className="hover:text-teal-400">
              {t.policies.shipping}
            </Link>
            <Link href={`/${locale}/pages/returns`} className="hover:text-teal-400">
              {t.policies.returns}
            </Link>
            <Link href={`/${locale}/pages/privacy`} className="hover:text-teal-400">
              {t.policies.privacy}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
