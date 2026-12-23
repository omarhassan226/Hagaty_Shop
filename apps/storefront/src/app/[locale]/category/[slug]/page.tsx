import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { pickLocalized, type Locale } from '@hagaty/shared-types';
import {
  buildAlternates,
  getPublicCategories,
  getPublicCategoryBySlug,
  getPublicProducts,
} from '../../../../lib/api';
import { getStoreText } from '../../../../lib/i18n';
import { StoreFooter, StoreHeader } from '../../../../components/StoreChrome';
import { ProductCard } from '../../../../components/ProductCard';
import { CatalogSortFilterBar } from '../../../../components/CatalogSortFilterBar';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const data = await getPublicCategoryBySlug(slug);
  if (!data?.category) return { title: 'HAGATY' };
  const cat = data.category;
  return {
    title: pickLocalized(cat.seoTitle ?? cat.name, locale),
    description: pickLocalized(cat.seoDescription ?? cat.description, locale),
    alternates: buildAlternates(`/category/${cat.slug}`),
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
  searchParams: Promise<{ sort?: string; availability?: string }>;
}) {
  const { locale, slug } = await params;
  const { sort = 'newest', availability = 'all' } = await searchParams;
  const t = getStoreText(locale);

  const [catData, allCategories] = await Promise.all([
    getPublicCategoryBySlug(slug),
    getPublicCategories(),
  ]);

  if (catData?.redirectToSlug) {
    permanentRedirect(`/${locale}/category/${catData.redirectToSlug}`);
  }
  if (!catData?.category) {
    notFound();
  }

  const productsRes = await getPublicProducts(
    `category=${encodeURIComponent(slug)}&sort=${encodeURIComponent(sort)}&availability=${encodeURIComponent(availability)}`,
  );
  const products = productsRes?.items ?? [];

  return (
    <div className="flex-1 flex flex-col">
      <StoreHeader
        locale={locale}
        categories={allCategories ?? []}
        currentPath={`/category/${slug}`}
      />
      <main className="hagaty-container hagaty-page space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {pickLocalized(catData.category.name, locale)}
          </h1>
          {catData.category.description && (
            <p className="text-slate-600 text-sm sm:text-base max-w-3xl">
              {pickLocalized(catData.category.description, locale)}
            </p>
          )}
        </div>

        <CatalogSortFilterBar
          locale={locale}
          basePath={`/${locale}/category/${slug}`}
          currentSort={sort}
          currentAvailability={availability}
          counts={productsRes?.counts}
        />

        {products.length === 0 ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
            {t.noResults}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} locale={locale} />
            ))}
          </div>
        )}
      </main>
      <StoreFooter locale={locale} />
    </div>
  );
}
