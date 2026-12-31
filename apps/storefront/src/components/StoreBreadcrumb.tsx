'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, Home } from 'lucide-react';
import { pickLocalized, type Locale, type PublicCategoryDto } from '@hagaty/shared-types';

const SEGMENT_LABELS: Record<string, { ar: string; en: string }> = {
  products: { ar: 'المنتجات', en: 'Products' },
  category: { ar: 'الأقسام', en: 'Categories' },
  gifts: { ar: 'الهدايا والباقات', en: 'Gift Bundles' },
  'build-bundle': { ar: 'صمّم بوكس هديتك', en: 'Build Your Gift Box' },
  'ai-concierge': { ar: 'مستشار حاجاتي AI', en: 'HAGATY AI Concierge' },
  finder: { ar: 'مساعد الاختيار السريع', en: 'Quick Gift Finder' },
  cart: { ar: 'سلة المشتريات', en: 'Shopping Cart' },
  checkout: { ar: 'إتمام الطلب', en: 'Checkout' },
  track: { ar: 'تتبع حالة الطلب', en: 'Track Order' },
  account: { ar: 'حسابي', en: 'My Account' },
  wishlist: { ar: 'المفضلة', en: 'Wishlist' },
  notifications: { ar: 'الإشعارات', en: 'Notifications' },
  search: { ar: 'البحث في المتجر', en: 'Search' },
  contact: { ar: 'تواصل معنا', en: 'Contact Us' },
  'sell-with-us': { ar: 'بيع معنا كتاجر', en: 'Sell With Us' },
  stores: { ar: 'المتاجر المعتمدة', en: 'Verified Stores' },
  pages: { ar: 'معلومات المتجر', en: 'Information' },
  login: { ar: 'تسجيل الدخول', en: 'Log In' },
  register: { ar: 'إنشاء حساب جديد', en: 'Register' },
  about: { ar: 'عن حاجاتي', en: 'About HAGATY' },
  shipping: { ar: 'الشحن والتوصيل', en: 'Shipping & Delivery' },
  returns: { ar: 'الاستبدال والاسترجاع', en: 'Returns & Exchanges' },
  faq: { ar: 'الأسئلة الشائعة', en: 'FAQ' },
  privacy: { ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
  terms: { ar: 'الشروط والأحكام', en: 'Terms & Conditions' },
};

function prettifySlug(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Luxury site-wide Breadcrumb navigation bar.
 * Automatically hides on the home page and resolves localized route + category names.
 */
export function StoreBreadcrumb({
  locale,
  categories = [],
}: {
  locale: Locale;
  categories?: PublicCategoryDto[];
}) {
  const pathname = usePathname() || '';
  const parts = pathname.split('/').filter(Boolean);

  // Strip leading locale segment (/ar or /en)
  const routeSegments = parts[0] === 'ar' || parts[0] === 'en' ? parts.slice(1) : parts;

  // Hide on Home page (/ar or /en) so the hero stays full-bleed
  if (routeSegments.length === 0) return null;

  const Sep = locale === 'ar' ? ChevronLeft : ChevronRight;

  // Build crumbs
  const crumbs: Array<{ label: string; href: string; isLast: boolean }> = [];

  routeSegments.forEach((seg, idx) => {
    const isLast = idx === routeSegments.length - 1;
    const prev = routeSegments[idx - 1];

    // Map /products or /category parent to /search so clicking the middle crumb is always useful
    let href = `/${locale}/${routeSegments.slice(0, idx + 1).join('/')}`;
    if (seg === 'products' || seg === 'category' || seg === 'pages' || seg === 'gifts') {
      href = seg === 'gifts' ? `/${locale}/category/gifts-bundles` : `/${locale}/search`;
    }

    let label = SEGMENT_LABELS[seg]?.[locale];

    // Resolve real localized category name from slug
    if (!label && prev === 'category') {
      const cat = categories.find((c) => c.slug === seg);
      if (cat) label = pickLocalized(cat.name, locale);
    }

    if (!label) {
      label = prettifySlug(seg);
    }

    crumbs.push({ label, href, isLast });
  });

  return (
    <div className="bg-teal-50/70 border-t border-teal-100">
      <nav
        aria-label={locale === 'ar' ? 'مسار الصفحة' : 'Breadcrumb'}
        className="hagaty-container py-2 flex items-center gap-1.5 text-xs overflow-x-auto whitespace-nowrap"
      >
        <Link
          href={`/${locale}`}
          className="inline-flex items-center gap-1.5 text-ink-muted hover:text-brand-primary font-semibold px-2 py-1 rounded-lg hover:bg-white/80 transition-colors shrink-0"
        >
          <Home className="w-3.5 h-3.5 text-brand-primary" />
          <span>{locale === 'ar' ? 'الرئيسية' : 'Home'}</span>
        </Link>

        {crumbs.map((crumb, i) => (
          <div key={`${crumb.href}-${i}`} className="inline-flex items-center gap-1.5 min-w-0">
            <Sep className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {crumb.isLast ? (
              <span
                aria-current="page"
                className="font-bold text-brand-dark bg-white border border-teal-200/80 px-2.5 py-0.5 rounded-full shadow-[0_1px_2px_rgba(15,118,110,0.06)] truncate max-w-[220px] sm:max-w-xs"
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="text-ink-muted hover:text-brand-primary font-semibold px-2 py-1 rounded-lg hover:bg-white/80 transition-colors shrink-0"
              >
                {crumb.label}
              </Link>
            )}
          </div>
        ))}
      </nav>
    </div>
  );
}
