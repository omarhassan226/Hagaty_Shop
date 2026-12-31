import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Banknote,
  Bot,
  Gift,
  LayoutGrid,
  RefreshCw,
  Sparkles,
  Star,
  Truck,
  Wand2,
} from 'lucide-react';
import { pickLocalized, type Locale } from '@hagaty/shared-types';
import {
  buildAlternates,
  getPublicBundles,
  getPublicCategories,
  getPublicProducts,
  SITE_URL,
} from '../../lib/api';
import { getStoreText } from '../../lib/i18n';
import { StoreFooter, StoreHeader } from '../../components/StoreChrome';
import { ProductCard } from '../../components/ProductCard';
import { RecentlyViewedShelf } from '../../components/CompetitiveFeatures';
import { LuxuryLazyImage, ScrollReveal } from '../../components/LuxuryMotion';
import { SeasonalHeroBanner } from '../../components/SeasonalHeroBanner';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getStoreText(locale);
  const fullTitle =
    locale === 'ar'
      ? 'حاجاتي HAGATY | متجر منتجات منتقاة وهدايا في مصر'
      : 'HAGATY | Curated Lifestyle & Gift Store in Egypt';
  return {
    title: { absolute: fullTitle },
    description: t.heroSubtitle,
    alternates: buildAlternates('/'),
    openGraph: {
      title: fullTitle,
      description: t.heroSubtitle,
      url: `${SITE_URL}/${locale}`,
      siteName: 'حاجاتي HAGATY',
      type: 'website',
    },
  };
}

export default async function StoreHomePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const t = getStoreText(locale);

  const [categoriesData, productsData, bundlesData] = await Promise.all([
    getPublicCategories(),
    getPublicProducts('limit=8&sort=featured'),
    getPublicBundles(),
  ]);

  const categories = categoriesData ?? [];
  const products = productsData?.items ?? [];
  const bundles = bundlesData ?? [];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'حاجاتي HAGATY',
      alternateName: ['حاجاتي', 'HAGATY', 'Hagaty Shop'],
      url: `${SITE_URL}/${locale}`,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/${locale}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'OnlineStore',
      name: 'حاجاتي HAGATY',
      url: `${SITE_URL}/${locale}`,
      logo: `${SITE_URL}/icon.svg`,
      areaServed: 'EG',
      currenciesAccepted: 'EGP',
    },
  ];

  return (
    <div className="flex-1 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StoreHeader locale={locale} categories={categories} currentPath="" />

      <main className="flex-1">
        {/* Dynamic Seasonal Hero (Winter Snow / Summer Breeze) + Luxury Marquee */}
        <SeasonalHeroBanner locale={locale} />

        {/* Trust Bar */}
        <section className="hagaty-container pt-6">
          <ScrollReveal delayMs={80}>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-surface border border-line rounded-2xl p-4 shadow-sm">
              {[
                { title: t.codTitle, desc: t.codDesc, Icon: Banknote },
                { title: t.deliveryTitle, desc: t.deliveryDesc, Icon: Truck },
                { title: t.curatedTitle, desc: t.curatedDesc, Icon: Sparkles },
                { title: t.returnsTitle, desc: t.returnsDesc, Icon: RefreshCw },
              ].map(({ title, desc, Icon }) => (
                <div key={title} className="p-2 flex items-start gap-2.5 group">
                  <span className="w-9 h-9 rounded-xl bg-brand-soft text-brand-primary flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="font-bold text-sm text-brand-dark">{title}</div>
                    <div className="text-xs text-ink-muted mt-0.5">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </section>

        {/* Interactive Experiences Showcase */}
        <section className="hagaty-container pt-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <ScrollReveal delayMs={0} className="h-full">
              <Link
                href={`/${locale}/ai-concierge`}
                className="group hagaty-luxury-card h-full rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white p-6 flex items-center justify-between gap-4 shadow-sm border border-teal-800/40"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-teal-500/20 px-2.5 py-0.5 rounded-full text-amber-300">
                    <Bot className="w-3 h-3" />
                    <span>{locale === 'ar' ? 'ذكاء اصطناعي + بحث بالصورة' : 'AI + Photo Search'}</span>
                  </span>
                  <h2 className="text-lg font-bold">
                    {locale === 'ar' ? 'مستشار حاجاتي AI' : 'HAGATY AI Concierge'}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {locale === 'ar'
                      ? 'احكيله بالعامية أو ارفع صورة ويرشحلك بدقة من مخزوننا الحقيقي.'
                      : 'Chat naturally or upload a photo for 100% inventory-grounded matches.'}
                  </p>
                </div>
                <span className="w-12 h-12 rounded-2xl bg-teal-500/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-300">
                  <Bot className="w-6 h-6 text-amber-300" />
                </span>
              </Link>
            </ScrollReveal>

            <ScrollReveal delayMs={90} className="h-full">
              <Link
                href={`/${locale}/build-bundle`}
                className="group hagaty-luxury-card h-full rounded-3xl bg-gradient-to-br from-brand-dark via-brand-primary to-teal-700 text-white p-6 flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-white/15 px-2.5 py-0.5 rounded-full text-amber-200">
                    <Sparkles className="w-3 h-3" />
                    <span>{locale === 'ar' ? 'خصم تلقائي حتى 15%' : 'Auto Discount up to 15%'}</span>
                  </span>
                  <h2 className="text-lg font-bold">
                    {locale === 'ar' ? 'صمّم بوكس هديتك بنفسك' : 'Build Your Own Gift Box'}
                  </h2>
                  <p className="text-xs text-teal-50/90 leading-relaxed">
                    {locale === 'ar'
                      ? 'اختر 3 منتجات فأكثر + كارت إهداء فاخر برسالتك الخاصة.'
                      : 'Mix 3+ items + a luxury printed gift card with your message.'}
                  </p>
                </div>
                <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-300">
                  <Gift className="w-6 h-6 text-amber-300" />
                </span>
              </Link>
            </ScrollReveal>

            <ScrollReveal delayMs={180} className="h-full">
              <Link
                href={`/${locale}/finder`}
                className="group hagaty-luxury-card h-full rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white p-6 flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-400/20 px-2.5 py-0.5 rounded-full text-amber-300">
                    <Wand2 className="w-3 h-3" />
                    <span>{locale === 'ar' ? 'في 3 خطوات سريعة' : '3 Quick Taps'}</span>
                  </span>
                  <h2 className="text-lg font-bold">
                    {locale === 'ar' ? 'مساعد الاختيار السريع' : 'Quick Gift Finder'}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {locale === 'ar'
                      ? 'حدد ميزانيتك ولمين الهدية ونرشحلك الأنسب فورًا.'
                      : 'Pick your budget & vibe for instant curated matches.'}
                  </p>
                </div>
                <span className="w-12 h-12 rounded-2xl bg-amber-400/15 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-300">
                  <Wand2 className="w-6 h-6 text-amber-300" />
                </span>
              </Link>
            </ScrollReveal>
          </div>
        </section>

        {/* Categories */}
        <section className="hagaty-container pt-10">
          <ScrollReveal>
            <h2 className="text-xl font-bold text-ink mb-5 inline-flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-brand-primary" />
              <span>{t.categoriesTitle}</span>
            </h2>
          </ScrollReveal>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {categories.map((cat, idx) => (
              <ScrollReveal key={cat.id} delayMs={Math.min(idx * 65, 300)} className="h-full">
                <Link
                  href={`/${locale}/category/${cat.slug}`}
                  className="group hagaty-luxury-card h-full bg-surface border border-slate-200 rounded-2xl p-4 hover:border-brand-primary flex flex-col gap-2"
                >
                  {cat.imageUrl && (
                    <div className="relative w-full h-24 rounded-xl overflow-hidden bg-slate-100">
                      <LuxuryLazyImage
                        src={cat.imageUrl}
                        alt={pickLocalized(cat.name, locale)}
                        sizes="(max-width: 640px) 50vw, 20vw"
                      />
                    </div>
                  )}
                  <div className="font-bold text-slate-900 text-sm sm:text-base group-hover:text-brand-primary transition-colors">
                    {pickLocalized(cat.name, locale)}
                  </div>
                  {cat.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {pickLocalized(cat.description, locale)}
                    </p>
                  )}
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Featured Products */}
        <section id="featured-products" className="hagaty-container pt-12 scroll-mt-24">
          <ScrollReveal>
            <h2 className="text-xl font-bold text-ink mb-5 inline-flex items-center gap-2">
              <Star className="w-5 h-5 text-brand-accent" />
              <span>{t.featuredTitle}</span>
            </h2>
          </ScrollReveal>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((product, idx) => (
              <ProductCard key={product.id} product={product} locale={locale} index={idx} />
            ))}
          </div>
        </section>

        {/* Curated Bundles */}
        {bundles.length > 0 && (
          <section className="hagaty-container pt-12">
            <ScrollReveal>
              <h2 className="text-xl font-bold text-ink mb-5 inline-flex items-center gap-2">
                <Gift className="w-5 h-5 text-brand-primary" />
                <span>{t.bundlesTitle}</span>
              </h2>
            </ScrollReveal>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bundles.map((b, idx) => (
                <ScrollReveal key={b.id} delayMs={Math.min(idx * 90, 270)} className="h-full">
                  <Link
                    href={`/${locale}/gifts/${b.slug}`}
                    className="group hagaty-luxury-card h-full bg-surface border border-amber-200 rounded-2xl p-5 flex gap-4 items-center hover:border-amber-400"
                  >
                    {b.image && (
                      <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-slate-100">
                        <LuxuryLazyImage
                          src={b.image.url}
                          alt={pickLocalized(b.name, locale)}
                          sizes="96px"
                        />
                      </div>
                    )}
                    <div className="space-y-1 flex-1">
                      <div className="font-bold text-slate-900 group-hover:text-brand-primary transition-colors">
                        {pickLocalized(b.name, locale)}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {pickLocalized(b.description, locale)}
                      </p>
                      <div className="flex items-baseline gap-2 pt-1">
                        <span className="text-lg font-bold text-brand-primary">
                          {b.bundlePrice} {t.egp}
                        </span>
                        {b.compareAtPrice && (
                          <span className="text-xs line-through text-slate-400">
                            {b.compareAtPrice} {t.egp}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          </section>
        )}
        <RecentlyViewedShelf locale={locale} />

        {/* Marketplace Vendor CTA Banner */}
        <section className="hagaty-container pt-12">
          <ScrollReveal>
            <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white p-6 sm:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-teal-800/40 shadow-lg">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-amber-400/20 text-amber-300 px-3 py-1 rounded-full">
                  <span>{locale === 'ar' ? 'منصة حاجاتي للتجار والمصانع' : 'HAGATY Marketplace for Sellers'}</span>
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold">
                  {locale === 'ar'
                    ? 'هل لديك منتجات؟ افتح متجرك وبع جملة وقطاعي لكل محافظات مصر'
                    : 'Have products to sell? Open your store for Wholesale & Retail across Egypt'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {locale === 'ar'
                    ? 'لوحة تحكم مستقلة لمنتجاتك وطلباتك، أسعار جملة متدرجة، شحنك الخاص، وتواصل مباشر مع العملاء.'
                    : 'Dedicated vendor dashboard, tiered wholesale pricing, your own shipping policy, and direct customer reach.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href={`/${locale}/sell-with-us`}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm px-5 py-3 rounded-2xl transition-colors shadow-md"
                >
                  {locale === 'ar' ? 'افتح متجرك الآن' : 'Open Your Store'}
                </Link>
                <a
                  href={`${(process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001').replace(/\/$/, '')}/vendor/login`}
                  className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-2xl transition-colors"
                >
                  {locale === 'ar' ? 'دخول بوابة التجار' : 'Vendor Portal Login'}
                </a>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
