import type { Metadata } from 'next';
import type { Locale } from '@hagaty/shared-types';
import { getPublicCategories, searchPublicProducts } from '../../../lib/api';
import { getStoreText } from '../../../lib/i18n';
import { StoreFooter, StoreHeader } from '../../../components/StoreChrome';
import { ProductCard } from '../../../components/ProductCard';
import { TrackSearch } from '../../../components/AnalyticsTracker';

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const { q = '' } = await searchParams;
  const t = getStoreText(locale);

  const [categories, results] = await Promise.all([
    getPublicCategories(),
    q.trim() ? searchPublicProducts(q.trim()) : Promise.resolve(null),
  ]);

  const items = results?.items ?? [];

  return (
    <div className="flex-1 flex flex-col">
      <TrackSearch query={q} resultsCount={items.length} />
      <StoreHeader
        locale={locale}
        categories={categories ?? []}
        currentPath={`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`}
      />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {locale === 'ar' ? `نتائج البحث عن: "${q}"` : `Search results for: "${q}"`}
        </h1>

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
