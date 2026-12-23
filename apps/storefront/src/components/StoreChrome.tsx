import Link from 'next/link';
import {
  Bot,
  Gift,
  LayoutGrid,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
  Wand2,
} from 'lucide-react';
import type { Locale, PublicCategoryDto } from '@hagaty/shared-types';
import { pickLocalized } from '@hagaty/shared-types';
import { getStoreText } from '../lib/i18n';
import { CartBadgeLink } from './CartBadgeLink';
import { LiveSearchBar } from './LiveSearchBar';
import { GmailUpdatesBox } from './GmailUpdatesBox';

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

        <LiveSearchBar
          locale={locale}
          placeholder={t.searchPlaceholder}
          searchLabel={t.searchBtn}
        />

        <CartBadgeLink locale={locale} switchHref={`/${otherLocale}${currentPath}`} />
      </div>

      <nav className="border-t border-slate-100 bg-surface overflow-x-auto">
        <div className="hagaty-container flex items-center gap-5 h-11 text-sm whitespace-nowrap">
          <Link
            href={`/${locale}/ai-concierge`}
            className="inline-flex items-center gap-1.5 text-white bg-gradient-to-r from-slate-900 to-teal-800 hover:from-teal-800 hover:to-slate-900 px-3 py-1 rounded-full text-xs font-bold shadow-sm transition-all"
          >
            <Bot className="w-3.5 h-3.5 text-amber-300" />
            <span>{locale === 'ar' ? 'مستشار حاجاتي AI' : 'HAGATY AI Stylist'}</span>
          </Link>
          <Link
            href={`/${locale}/build-bundle`}
            className="inline-flex items-center gap-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1 rounded-full text-xs font-bold transition-colors"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'صمّم بوكس هديتك (خصم 15%)' : 'Build Gift Box (15% OFF)'}</span>
          </Link>
          <Link
            href={`/${locale}/finder`}
            className="inline-flex items-center gap-1.5 text-brand-dark bg-brand-soft hover:bg-teal-100 border border-teal-200 px-3 py-1 rounded-full text-xs font-bold transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'مساعد الاختيار الذكي' : 'Smart Finder'}</span>
          </Link>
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
          <Link
            href={`/${locale}/search`}
            className="inline-flex items-center gap-1.5 text-ink-muted hover:text-brand-primary font-semibold transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-brand-primary/70" />
            <span>{locale === 'ar' ? 'كل المنتجات' : 'Shop All'}</span>
          </Link>
          <Link
            href={`/${locale}/contact`}
            className="inline-flex items-center gap-1.5 text-ink-muted hover:text-brand-primary font-semibold transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5 text-brand-primary/70" />
            <span>{locale === 'ar' ? 'تواصل معنا' : 'Contact Us'}</span>
          </Link>
        </div>
      </nav>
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
      <div className="hagaty-container grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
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
                  href={slug === 'contact' ? `/${locale}/contact` : `/${locale}/pages/${slug}`}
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
        <GmailUpdatesBox locale={locale} />
      </div>
      <div className="hagaty-container border-t border-slate-800 mt-8 pt-5 text-xs text-slate-500 text-center">
        © {new Date().getFullYear()} HAGATY — {t.canalBadge}
      </div>
    </footer>
  );
}
