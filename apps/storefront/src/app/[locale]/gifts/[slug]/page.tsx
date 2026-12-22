import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { pickLocalized, type Locale } from '@hagaty/shared-types';
import {
  buildAlternates,
  getPublicBundleBySlug,
  getPublicCategories,
} from '../../../../lib/api';
import { getStoreText } from '../../../../lib/i18n';
import { StoreFooter, StoreHeader } from '../../../../components/StoreChrome';
import { BundleAddToCart } from '../../../../components/AddToCartControls';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const data = await getPublicBundleBySlug(slug);
  if (!data?.bundle) return { title: 'HAGATY' };
  return {
    title: pickLocalized(data.bundle.name, locale),
    description: pickLocalized(data.bundle.description, locale),
    alternates: buildAlternates(`/gifts/${data.bundle.slug}`),
  };
}

export default async function BundleDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const t = getStoreText(locale);
  const [data, categories] = await Promise.all([
    getPublicBundleBySlug(slug),
    getPublicCategories(),
  ]);

  if (data?.redirectToSlug) {
    permanentRedirect(`/${locale}/gifts/${data.redirectToSlug}`);
  }
  if (!data?.bundle) {
    notFound();
  }

  const bundle = data.bundle;

  return (
    <div className="flex-1 flex flex-col">
      <StoreHeader
        locale={locale}
        categories={categories ?? []}
        currentPath={`/gifts/${bundle.slug}`}
      />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-10 space-y-6">
        <div className="bg-surface border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {pickLocalized(bundle.name, locale)}
          </h1>
          <p className="text-slate-600">{pickLocalized(bundle.description, locale)}</p>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-brand-primary">
              {bundle.bundlePrice} {t.egp}
            </span>
            {bundle.compareAtPrice && (
              <span className="text-lg line-through text-slate-400">
                {bundle.compareAtPrice} {t.egp}
              </span>
            )}
          </div>

          <BundleAddToCart bundle={bundle} locale={locale} />

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h2 className="font-bold text-slate-900">{t.bundleContents}</h2>
            <ul className="space-y-2">
              {bundle.items.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  {item.productSlug ? (
                    <Link
                      href={`/${locale}/products/${item.productSlug}`}
                      className="font-semibold text-brand-primary hover:underline"
                    >
                      {pickLocalized(item.productName, locale)}
                    </Link>
                  ) : (
                    <span>{pickLocalized(item.productName, locale)}</span>
                  )}
                  <span className="font-mono text-xs text-slate-600">× {item.quantity}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
      <StoreFooter locale={locale} />
    </div>
  );
}
