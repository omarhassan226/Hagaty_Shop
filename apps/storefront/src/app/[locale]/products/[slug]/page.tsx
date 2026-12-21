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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <StoreHeader
        locale={locale}
        categories={categories ?? []}
        currentPath={`/products/${product.slug}`}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-10">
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
            </div>

            {product.shortDescription && (
              <p className="text-slate-700 text-sm sm:text-base leading-relaxed">
                {pickLocalized(product.shortDescription, locale)}
              </p>
            )}

            {product.hasVariants && product.variants.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">{t.variants}</div>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <span
                      key={v.id}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                        v.inStock
                          ? 'border-brand-primary bg-brand-soft text-brand-dark'
                          : 'border-slate-200 text-slate-400 line-through'
                      }`}
                    >
                      {locale === 'en' && v.labelEn ? v.labelEn : v.labelAr}
                    </span>
                  ))}
                </div>
              </div>
            )}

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
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
