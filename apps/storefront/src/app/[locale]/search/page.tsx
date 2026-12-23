import type { Metadata } from 'next';
import type { Locale } from '@hagaty/shared-types';
import { getPublicCategories, searchPublicProducts } from '../../../lib/api';
import { getStoreText } from '../../../lib/i18n';
import { StoreFooter, StoreHeader } from '../../../components/StoreChrome';
import { ProductCard } from '../../../components/ProductCard';
import { TrackSearch } from '../../../components/AnalyticsTracker';
import { CatalogSortFilterBar } from '../../../components/CatalogSortFilterBar';

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ q?: string; sort?: string; availability?: string }>;
}) {
  const { locale } = await params;
  const { q = '', sort = 'newest', availability = 'all' } = await searchParams;
  const t = getStoreText(locale);

  const [categories, results] = await Promise.all([
    getPublicCategories(),
    searchPublicProducts(
      q.trim(),
      `sort=${encodeURIComponent(sort)}&availability=${encodeURIComponent(availability)}`,
    ),
  ]);

  const items = results?.items ?? [];

  return (
    <div className="flex-1 flex flex-col">
      {q.trim() && <TrackSearch query={q} resultsCount={items.length} />}
      <StoreHeader
        locale={locale}
        categories={categories ?? []}
        currentPath={`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`}
      />
      <main className="hagaty-container hagaty-page space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {q.trim()
            ? locale === 'ar'
              ? `نتائج البحث عن: "${q}"`
              : `Search results for: "${q}"`
            : locale === 'ar'
              ? 'تصفح كل منتجات حاجاتي'
              : 'Browse All HAGATY Products'}
        </h1>

        <CatalogSortFilterBar
          locale={locale}
          basePath={`/${locale}/search`}
          currentSort={sort}
          currentAvailability={availability}
          counts={results?.counts}
          extraQuery={q.trim() ? { q: q.trim() } : {}}
        />

        {items.length === 0 ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
            {t.noResults}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} locale={locale} />
            ))}
          </div>
        )}
      </main>
      <StoreFooter locale={locale} />
    </div>
  );
}
