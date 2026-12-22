import Link from 'next/link';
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
    <header className="bg-surface border-b border-slate-200 sticky top-0 z-30">
      <div className="bg-brand-dark text-white text-xs py-1.5 px-4 text-center font-semibold">
        {t.canalBadge} • {t.tagline}
      </div>
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${locale}`}
          className="text-2xl font-bold text-brand-primary tracking-tight shrink-0"
        >
          {t.brand}{' '}
          <span className="text-xs font-semibold text-slate-500">
            {locale === 'ar' ? 'HAGATY' : 'حاجاتي'}
          </span>
        </Link>

        <form
          action={`/${locale}/search`}
          method="GET"
          className="order-3 w-full md:order-none md:flex-1 md:max-w-md flex items-center gap-2"
        >
          <input
            type="search"
            name="q"
            placeholder={t.searchPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
          />
          <button
            type="submit"
            className="bg-brand-primary hover:bg-brand-dark text-white px-4 py-2 rounded-xl text-sm font-semibold shrink-0"
          >
            {t.searchBtn}
          </button>
        </form>

        <div className="flex items-center gap-2">
          <CartBadgeLink locale={locale} />
          <Link
            href={`/${otherLocale}${currentPath}`}
            className="text-xs font-bold border border-slate-300 hover:border-brand-primary px-3 py-1.5 rounded-xl text-slate-700"
          >
            {t.switchLang}
          </Link>
        </div>
      </div>

      {categories.length > 0 && (
        <nav className="border-t border-slate-100 bg-surface overflow-x-auto">
          <div className="max-w-6xl mx-auto px-4 flex items-center gap-5 h-11 text-sm whitespace-nowrap">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/${locale}/category/${cat.slug}`}
                className="text-slate-700 hover:text-brand-primary font-semibold transition-colors"
              >
                {pickLocalized(cat.name, locale)}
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
    <footer className="bg-slate-900 text-slate-300 py-10 px-4 mt-16">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
        <div className="space-y-2">
          <div className="text-xl font-bold text-white">حاجاتي HAGATY</div>
          <p className="text-slate-400">{t.heroSubtitle}</p>
        </div>
        <div className="space-y-2">
          <div className="font-bold text-white">
            {locale === 'ar' ? 'روابط مهمة' : 'Information'}
          </div>
          <ul className="grid grid-cols-2 gap-2">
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
          <div className="font-bold text-white">{t.deliveryTitle}</div>
          <p className="text-slate-400">{t.deliveryInfo}</p>
        </div>
      </div>
      <div className="max-w-6xl mx-auto border-t border-slate-800 mt-8 pt-5 text-xs text-slate-500 text-center">
        © {new Date().getFullYear()} HAGATY — {t.canalBadge}
      </div>
    </footer>
  );
}
