'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bot,
  ChevronDown,
  Flame,
  Gift,
  LayoutGrid,
  PhoneCall,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Wand2,
  X,
} from 'lucide-react';
import { pickLocalized, type Locale, type PublicCategoryDto } from '@hagaty/shared-types';

export function StoreNavBar({
  locale,
  categories,
}: {
  locale: Locale;
  categories: PublicCategoryDto[];
}) {
  const pathname = usePathname();
  const [openDropdown, setOpenDropdown] = useState<'categories' | 'smart' | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOpenDropdown(null);
    setMobileDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileDrawerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileDrawerOpen]);

  const smartTools = [
    {
      href: `/${locale}/ai-concierge`,
      title: locale === 'ar' ? 'مستشار حاجاتي AI والبحث بالصورة' : 'HAGATY AI & Photo Stylist',
      desc:
        locale === 'ar'
          ? 'احكيله بالعامية أو ارفع صورة ويرشحلك من مخزوننا الحقيقي'
          : 'Chat naturally or upload a photo for grounded matches',
      Icon: Bot,
      accent: 'bg-slate-900 text-amber-300',
    },
    {
      href: `/${locale}/build-bundle`,
      title: locale === 'ar' ? 'صمّم بوكس هديتك (خصم حتى 15%)' : 'Build Gift Box (Up to 15% OFF)',
      desc:
        locale === 'ar'
          ? 'اختر 3+ منتجات + كارت إهداء مطبوع برسالتك الخاصة'
          : 'Mix 3+ items + a luxury printed gift card',
      Icon: Gift,
      accent: 'bg-amber-100 text-amber-700',
    },
    {
      href: `/${locale}/finder`,
      title: locale === 'ar' ? 'مساعد الاختيار السريع' : 'Quick Gift Finder',
      desc:
        locale === 'ar'
          ? '3 ضغطات سريعة لترشيح الأنسب لميزانيتك'
          : '3 quick taps to find the perfect match',
      Icon: Wand2,
      accent: 'bg-brand-soft text-brand-primary',
    },
  ];

  return (
    <nav ref={navRef} className="border-t border-line bg-surface relative z-20">
      <div className="hagaty-container h-12 flex items-center justify-between gap-3">
        {/* Desktop Clean Bar */}
        <div className="hidden md:flex items-center gap-2">
          {/* Categories Mega-Menu Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenDropdown((d) => (d === 'categories' ? null : 'categories'))
              }
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border transition-all ${
                openDropdown === 'categories'
                  ? 'bg-brand-primary text-white border-brand-primary shadow-sm'
                  : 'bg-surface-muted/80 text-ink border-line hover:border-brand-primary'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'أقسام المتجر' : 'Shop Categories'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  openDropdown === 'categories' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'categories' && (
              <div className="hagaty-dropdown-enter absolute top-full mt-2 start-0 w-[520px] max-w-[90vw] rounded-3xl bg-surface border border-line shadow-[0_20px_50px_rgba(15,23,42,0.16)] p-5 z-50 space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-2.5">
                  <span className="text-xs font-bold text-ink-muted">
                    {locale === 'ar' ? 'تصفح حسب القسم' : 'Browse by Category'}
                  </span>
                  <Link
                    href={`/${locale}/search`}
                    className="text-xs font-bold text-brand-primary hover:underline"
                  >
                    {locale === 'ar' ? 'عرض كل المنتجات ←' : 'View All Products →'}
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/${locale}/category/${cat.slug}`}
                      className="flex items-center gap-3 p-2.5 rounded-2xl border border-transparent hover:border-brand-primary/30 hover:bg-brand-soft/40 transition-all"
                    >
                      {cat.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cat.imageUrl}
                          alt={pickLocalized(cat.name, locale)}
                          data-no-lightbox="true"
                          className="w-10 h-10 rounded-xl object-cover border border-line shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-primary flex items-center justify-center shrink-0">
                          <Tag className="w-4 h-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-ink truncate">
                          {pickLocalized(cat.name, locale)}
                        </div>
                        {cat.description && (
                          <div className="text-[11px] text-ink-muted truncate">
                            {pickLocalized(cat.description, locale)}
                          </div>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line text-xs">
                  <Link
                    href={`/${locale}/search?sort=newest`}
                    className="px-3 py-1.5 rounded-full bg-surface-muted hover:bg-brand-soft text-ink font-semibold"
                  >
                    ✨ {locale === 'ar' ? 'وصل حديثًا' : 'New Arrivals'}
                  </Link>
                  <Link
                    href={`/${locale}/search?sort=best_selling`}
                    className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                  >
                    🔥 {locale === 'ar' ? 'الأكثر مبيعًا' : 'Best Selling'}
                  </Link>
                  <Link
                    href={`/${locale}/search?sort=offers`}
                    className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold"
                  >
                    🏷️ {locale === 'ar' ? 'العروض والخصومات' : 'Offers'}
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Smart AI & Gift Studio Dropdown Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((d) => (d === 'smart' ? null : 'smart'))}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold transition-all shadow-sm ${
                openDropdown === 'smart'
                  ? 'bg-slate-950 text-amber-300 ring-2 ring-amber-400/40'
                  : 'bg-gradient-to-r from-slate-900 to-teal-800 text-white hover:from-teal-800 hover:to-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{locale === 'ar' ? 'أدوات حاجاتي الذكية' : 'Smart Experiences'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  openDropdown === 'smart' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'smart' && (
              <div className="hagaty-dropdown-enter absolute top-full mt-2 start-0 w-[390px] max-w-[90vw] rounded-3xl bg-surface border border-line shadow-[0_20px_50px_rgba(15,23,42,0.16)] p-3.5 z-50 space-y-2">
                {smartTools.map(({ href, title, desc, Icon, accent }) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-start gap-3 p-3 rounded-2xl hover:bg-surface-muted transition-colors"
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-ink">{title}</div>
                      <div className="text-[11px] text-ink-muted mt-0.5 leading-snug">{desc}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <span className="h-5 w-px bg-line mx-1" />

          {/* 3 Clean Quick Links */}
          <Link
            href={`/${locale}/search`}
            className="px-3 py-1.5 rounded-full text-xs font-semibold text-ink-muted hover:text-brand-primary hover:bg-surface-muted transition-colors"
          >
            {locale === 'ar' ? 'كل المنتجات' : 'Shop All'}
          </Link>
          <Link
            href={`/${locale}/search?sort=offers`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold text-amber-700 hover:bg-amber-50 transition-colors"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'العروض' : 'Offers'}</span>
          </Link>
          <Link
            href={`/${locale}/contact`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-ink-muted hover:text-brand-primary hover:bg-surface-muted transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'تواصل معنا' : 'Contact Us'}</span>
          </Link>
        </div>

        {/* Mobile Clean Bar */}
        <div className="flex md:hidden items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-muted border border-line text-xs font-bold text-ink"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-brand-primary" />
            <span>{locale === 'ar' ? 'الأقسام والخدمات' : 'Browse & Tools'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
          </button>

          <div className="flex items-center gap-1.5">
            <Link
              href={`/${locale}/ai-concierge`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-bold shadow-sm"
            >
              <Bot className="w-3.5 h-3.5 text-amber-300" />
              <span>AI</span>
            </Link>
            <Link
              href={`/${locale}/build-bundle`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'بوكس 15%' : 'Box'}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Full-Height Mobile Navigation Slide-Over Drawer */}
      {mounted && mobileDrawerOpen && createPortal(
        <div
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          className="hagaty-backdrop-enter fixed inset-0 z-[999] md:hidden flex justify-start bg-slate-950/50 backdrop-blur-[3px]"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="hagaty-drawer-start-enter h-full w-full max-w-sm bg-surface shadow-2xl border-e border-line flex flex-col"
          >
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <div className="inline-flex items-center gap-2 font-bold text-base text-brand-primary">
                <Sparkles className="w-5 h-5" />
                <span>{locale === 'ar' ? 'أقسام وخدمات حاجاتي' : 'Explore HAGATY'}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-9 h-9 rounded-full border border-line flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Smart Experiences */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  {locale === 'ar' ? 'أدوات حاجاتي الذكية' : 'Smart Experiences'}
                </div>
                <div className="space-y-2">
                  {smartTools.map(({ href, title, desc, Icon, accent }) => (
                    <Link
                      key={href}
                      href={href}
                      className="flex items-start gap-3 p-3 rounded-2xl border border-line bg-surface-muted/50 hover:border-brand-primary transition-colors"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accent}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-ink">{title}</div>
                        <div className="text-[11px] text-ink-muted mt-0.5">{desc}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Categories */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  {locale === 'ar' ? 'أقسام المتجر' : 'Categories'}
                </div>
                <div className="space-y-1.5">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/${locale}/category/${cat.slug}`}
                      className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-surface-muted transition-colors"
                    >
                      {cat.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cat.imageUrl}
                          alt={pickLocalized(cat.name, locale)}
                          data-no-lightbox="true"
                          className="w-9 h-9 rounded-xl object-cover border border-line shrink-0"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-xl bg-brand-soft text-brand-primary flex items-center justify-center shrink-0">
                          <Tag className="w-4 h-4" />
                        </span>
                      )}
                      <span className="text-sm font-bold text-ink">
                        {pickLocalized(cat.name, locale)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Quick Links */}
              <div className="border-t border-line pt-4 grid grid-cols-2 gap-2">
                <Link
                  href={`/${locale}/search`}
                  className="p-3 rounded-2xl bg-brand-soft text-brand-dark text-xs font-bold text-center"
                >
                  {locale === 'ar' ? 'كل المنتجات' : 'Shop All'}
                </Link>
                <Link
                  href={`/${locale}/search?sort=offers`}
                  className="p-3 rounded-2xl bg-amber-50 text-amber-800 text-xs font-bold text-center"
                >
                  {locale === 'ar' ? 'العروض' : 'Offers'}
                </Link>
                <Link
                  href={`/${locale}/contact`}
                  className="col-span-2 p-3 rounded-2xl border border-line text-ink text-xs font-bold text-center inline-flex items-center justify-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-brand-primary" />
                  <span>{locale === 'ar' ? 'تواصل معنا' : 'Contact Us'}</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>,
        document.body,
      )}
    </nav>
  );
}
