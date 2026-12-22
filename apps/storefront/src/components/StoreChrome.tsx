import Link from 'next/link';
import {
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import type { Locale, PublicCategoryDto } from '@hagaty/shared-types';
import { pickLocalized } from '@hagaty/shared-types';
import { getStoreText } from '../lib/i18n';
import { CartBadgeLink } from './CartBadgeLink';

export function StoreHeader({
  locale,
  categories,
  currentPath = '',
}: {
  locale: Locale;
  categories: PublicCategoryDto[];
  currentPath?: string;
}) {
  const t = getStoreText(locale);
  const otherLocale: Locale = locale === 'ar' ? 'en' : 'ar';

  return (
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

      <div className="hagaty-container py-3 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${locale}`}
          className="inline-flex items-center gap-2 text-2xl font-bold text-brand-primary tracking-tight shrink-0"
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

        <form
          action={`/${locale}/search`}
          method="GET"
          className="order-3 w-full md:order-none md:flex-1 md:max-w-md flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="search"
              name="q"
              placeholder={t.searchPlaceholder}
              className="w-full rounded-full border border-line bg-surface-muted ps-10 pe-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40 focus:bg-surface transition-all"
            />
          </div>
          <button
            type="submit"
            className="bg-brand-primary hover:bg-brand-dark text-white px-4 py-2 rounded-full text-sm font-semibold shrink-0 inline-flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.searchBtn}</span>
          </button>
        </form>

        <CartBadgeLink locale={locale} switchHref={`/${otherLocale}${currentPath}`} />
      </div>

      {categories.length > 0 && (
        <nav className="border-t border-slate-100 bg-surface overflow-x-auto">
          <div className="hagaty-container flex items-center gap-5 h-11 text-sm whitespace-nowrap">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/${locale}/category/${cat.slug}`}
                className="inline-flex items-center gap-1.5 text-ink-muted hover:text-brand-primary font-semibold transition-colors"
              >
                <Tag className="w-3.5 h-3.5 text-brand-primary/70" />
                <span>{pickLocalized(cat.name, locale)}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

export function StoreFooter({ locale }: { locale: Locale }) {
  const t = getStoreText(locale);
  const policySlugs = [
    'about',
    'shipping',
    'returns',
    'faq',
    'privacy',
    'terms',
    'contact',
  ] as const;

  return (
    <footer className="bg-slate-950 text-slate-300 py-10 mt-14">
      <div className="hagaty-container grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xl font-bold text-white">
            <Sparkles className="w-5 h-5 text-teal-400" />
            <span>حاجاتي HAGATY</span>
          </div>
          <p className="text-slate-400 text-xs leading-relaxed">{t.heroSubtitle}</p>
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 font-bold text-white">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            <span>{locale === 'ar' ? 'روابط مهمة' : 'Information'}</span>
          </div>
          <ul className="grid grid-cols-2 gap-2 text-xs">
            {policySlugs.map((slug) => (
              <li key={slug}>
                <Link
                  href={`/${locale}/pages/${slug}`}
                  className="hover:text-teal-400 transition-colors"
                >
                  {t.policies[slug]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 font-bold text-white">
            <MapPin className="w-4 h-4 text-amber-400" />
            <span>{t.deliveryTitle}</span>
          </div>
          <p className="text-slate-400 text-xs leading-relaxed">{t.deliveryInfo}</p>
        </div>
      </div>
      <div className="hagaty-container border-t border-slate-800 mt-8 pt-5 text-xs text-slate-500 text-center">
        © {new Date().getFullYear()} HAGATY — {t.canalBadge}
      </div>
    </footer>
  );
}
