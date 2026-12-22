'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Locale } from '@hagaty/shared-types';
import { getStoreText } from '../lib/i18n';
import { CartBadgeLink } from './CartBadgeLink';

/**
 * Unified shell for all client storefront pages (Cart, Checkout, Track, Account, Notifications)
 * guaranteeing identical header alignment, :root colors, horizontal margins, and footer.
 */
export function ClientPageShell({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || `/${locale}`;
  const t = getStoreText(locale);
  const otherLocale: Locale = locale === 'ar' ? 'en' : 'ar';
  const switchedPath = pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${otherLocale}`);

  return (
    <div className="flex-1 flex flex-col">
      <header className="bg-surface border-b border-line sticky top-0 z-30">
        <div className="bg-brand-dark text-white text-xs py-1.5 px-4 text-center font-semibold">
          {t.canalBadge} • {t.tagline}
        </div>
        <div className="hagaty-container py-3 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}`}
            className="text-2xl font-bold text-brand-primary tracking-tight shrink-0"
          >
            {t.brand}{' '}
            <span className="text-xs font-semibold text-ink-muted">
              {locale === 'ar' ? 'HAGATY' : 'حاجاتي'}
            </span>
          </Link>

          <div className="flex items-center gap-2 flex-wrap">
            <CartBadgeLink locale={locale} />
            <Link
              href={switchedPath}
              className="text-xs font-bold border border-line hover:border-brand-primary px-3 py-1.5 rounded-xl text-ink"
            >
              {t.switchLang}
            </Link>
          </div>
        </div>
      </header>

      <main className="hagaty-container hagaty-page">{children}</main>

      <footer className="bg-slate-900 text-slate-300 py-8 mt-14">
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
