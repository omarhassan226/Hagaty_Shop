import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { pickLocalized, type Locale } from '@hagaty/shared-types';
import {
  buildAlternates,
  getPublicCategories,
  getPublicProductBySlug,
  SITE_URL,
} from '../../../../lib/api';
import { getStoreText } from '../../../../lib/i18n';
import { StoreFooter, StoreHeader } from '../../../../components/StoreChrome';
import { ProductCard } from '../../../../components/ProductCard';
import { ProductAddToCart } from '../../../../components/AddToCartControls';
import { TrackProductView } from '../../../../components/AnalyticsTracker';
import {
  ProductCompetitiveActions,
  RecentlyViewedShelf,
} from '../../../../components/CompetitiveFeatures';
import { BackInStockAlert } from '../../../../components/BackInStockAlert';
import { ProductReviewsSection } from '../../../../components/ProductReviewsSection';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const data = await getPublicProductBySlug(slug);
  if (!data?.product) return { title: 'HAGATY' };
  const p = data.product;
  return {
    title: pickLocalized(p.seoTitle ?? p.name, locale),
    description: pickLocalized(p.seoDescription ?? p.shortDescription, locale),
    alternates: buildAlternates(`/products/${p.slug}`),
    openGraph: {
      title: pickLocalized(p.name, locale),
      description: pickLocalized(p.shortDescription, locale),
      images: p.images[0]?.url ? [{ url: p.images[0].url }] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const t = getStoreText(locale);

  const [data, categories] = await Promise.all([
    getPublicProductBySlug(slug),
    getPublicCategories(),
  ]);

  if (data?.redirectToSlug) {
    permanentRedirect(`/${locale}/products/${data.redirectToSlug}`);
  }
  if (!data?.product) {
    notFound();
  }

  const product = data.product;
  const related = data.relatedProducts ?? [];
  const title = pickLocalized(product.name, locale);
  const benefits = locale === 'en' && product.benefitsEn.length > 0
    ? product.benefitsEn
    : product.benefitsAr;

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: title,
    sku: product.sku,
    description: pickLocalized(product.shortDescription ?? product.description, locale),
    image: product.images.map((i) => i.url),
    brand: { '@type': 'Brand', name: 'HAGATY' },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/${locale}/products/${product.slug}`,
      priceCurrency: 'EGP',
      price: product.basePrice,
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="flex-1 flex flex-col">
      <TrackProductView productId={product.id} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <StoreHeader
        locale={locale}
        categories={categories ?? []}
        currentPath={`/products/${product.slug}`}
      />

      <main className="hagaty-container hagaty-page space-y-10">
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <Link href={`/${locale}`} className="hover:text-brand-primary">
            {t.home}
          </Link>
          <span>/</span>
          <span className="text-slate-700 font-semibold">{title}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-surface border border-slate-200 rounded-3xl p-5 sm:p-8">
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-100">
            {product.images[0] ? (
              <Image
                src={product.images[0].url}
                alt={title}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400">
                HAGATY
              </div>
            )}
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono text-slate-500">SKU: {product.sku}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold ${
                    product.inStock
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {product.inStock ? t.inStock : t.outOfStock}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{title}</h1>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold text-brand-primary">
                {product.basePrice} {t.egp}
              </span>
              {product.compareAtPrice && (
                <span className="text-lg line-through text-slate-400">
                  {product.compareAtPrice} {t.egp}
                </span>
              )}
              <span className="text-xs font-semibold text-slate-500">
                {locale === 'ar' ? '(سعر القطعة — قطاعي)' : '(Retail / unit)'}
              </span>
            </div>

            {/* Tiered Wholesale Pricing Table (Retail + Wholesale Transparency) */}
            {product.pricingTiers && product.pricingTiers.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
                <div className="text-xs font-extrabold text-amber-900">
                  {locale === 'ar'
                    ? '📦 أسعار الجملة والتجار (خصم تلقائي حسب الكمية):'
                    : '📦 Wholesale Tiered Pricing:'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {product.pricingTiers.map((tier) => (
                    <div
                      key={tier.minQty}
                      className="bg-white border border-amber-200 rounded-xl px-3 py-2 text-center"
                    >
                      <div className="text-[11px] font-bold text-slate-600">
                        {locale === 'ar' ? `${tier.minQty}+ قطعة` : `${tier.minQty}+ pcs`}
                      </div>
                      <div className="text-sm font-extrabold text-brand-primary">
                        {tier.unitPrice} {t.egp}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Vendor Store Card + Direct WhatsApp Contact */}
            {product.vendor && (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] text-slate-500">
                    {locale === 'ar' ? 'يُباع ويُشحن بواسطة:' : 'Sold & shipped by:'}
                  </div>
                  <Link
                    href={`/${locale}/stores/${product.vendor.slug}`}
                    className="font-extrabold text-sm text-brand-dark hover:underline"
                  >
                    {pickLocalized(product.vendor.storeName, locale)}
                  </Link>
                  <div className="text-[11px] text-slate-600">
                    {locale === 'ar'
                      ? `شحن التاجر: ${product.vendor.shippingFee} ج.م • ${product.vendor.estimatedDeliveryTextAr}`
                      : `Vendor shipping: ${product.vendor.shippingFee} EGP`}
                  </div>
                </div>
                <a
                  href={`https://wa.me/${product.vendor.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                    locale === 'ar'
                      ? `أهلاً، أستفسر عن منتج «${title}» المعروض على حاجاتي.`
                      : `Hello, inquiring about "${title}" on HAGATY.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                >
                  {locale === 'ar' ? 'تواصل مع التاجر (واتساب)' : 'WhatsApp Vendor'}
                </a>
              </div>
            )}

            {product.shortDescription && (
              <p className="text-slate-700 text-sm sm:text-base leading-relaxed">
                {pickLocalized(product.shortDescription, locale)}
              </p>
            )}

            <ProductAddToCart product={product} locale={locale} />

            {!product.inStock && (
              <BackInStockAlert productId={product.id} locale={locale} />
            )}

            <ProductCompetitiveActions product={product} locale={locale} />

            <div className="p-3.5 rounded-2xl bg-brand-soft border border-teal-200 text-xs sm:text-sm text-brand-dark font-semibold">
              {t.deliveryInfo}
            </div>

            {benefits.length > 0 && (
              <div className="space-y-2 pt-2">
                <h2 className="text-sm font-bold text-slate-900">{t.benefits}</h2>
                <ul className="list-disc list-inside space-y-1 text-sm text-slate-700">
                  {benefits.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            )}

            {product.description && (
              <p className="text-sm text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                {pickLocalized(product.description, locale)}
              </p>
            )}
          </div>
        </div>

        <ProductReviewsSection productId={product.id} locale={locale} />

        {related.length > 0 && (
          <section className="space-y-5">
            <h2 className="text-xl font-bold text-slate-900">{t.relatedProducts}</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} locale={locale} />
              ))}
            </div>
          </section>
        )}
        <RecentlyViewedShelf locale={locale} />
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
