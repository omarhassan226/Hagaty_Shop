'use client';

import { useRouter } from 'next/navigation';
import { ArrowDownWideNarrow, CheckCircle2, Filter, Flame, PackageX, Sparkles, Tag } from 'lucide-react';
import type { Locale, ProductSortOption, StockFilterOption } from '@hagaty/shared-types';

const SORT_OPTIONS: Array<{
  value: ProductSortOption;
  labelAr: string;
  labelEn: string;
}> = [
  { value: 'newest', labelAr: 'وصل حديثًا (New Collection)', labelEn: 'New Collection' },
  { value: 'most_popular', labelAr: 'الأكثر رواجًا (Most Popular)', labelEn: 'Most Popular' },
  { value: 'best_selling', labelAr: 'الأكثر مبيعًا (Best Selling)', labelEn: 'Best Selling' },
  { value: 'price_desc', labelAr: 'السعر: من الأعلى للأقل', labelEn: 'Prices: High to Low' },
  { value: 'price_asc', labelAr: 'السعر: من الأقل للأعلى', labelEn: 'Prices: Low to High' },
  { value: 'offers', labelAr: 'العروض والخصومات (Offers)', labelEn: 'Offers' },
];

export function CatalogSortFilterBar({
  locale,
  basePath,
  currentSort = 'newest',
  currentAvailability = 'all',
  counts,
  extraQuery = {},
}: {
  locale: Locale;
  basePath: string;
  currentSort?: string;
  currentAvailability?: string;
  counts?: { all: number; inStock: number; soldOut: number };
  extraQuery?: Record<string, string | undefined>;
}) {
  const router = useRouter();

  function navigate(nextSort: string, nextAvail: string) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(extraQuery)) {
      if (v) params.set(k, v);
    }
    if (nextSort && nextSort !== 'newest') params.set('sort', nextSort);
    if (nextAvail && nextAvail !== 'all') params.set('availability', nextAvail);
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  const allCount = counts?.all ?? 0;
  const inStockCount = counts?.inStock ?? 0;
  const soldOutCount = counts?.soldOut ?? 0;

  const filterButtons: Array<{
    key: StockFilterOption;
    label: string;
    count: number;
    Icon: typeof Filter;
  }> = [
    {
      key: 'all',
      label: locale === 'ar' ? 'الكل' : 'All',
      count: allCount,
      Icon: Sparkles,
    },
    {
      key: 'in_stock',
      label: locale === 'ar' ? 'المتوفر في المتجر' : 'In Stock',
      count: inStockCount,
      Icon: CheckCircle2,
    },
    {
      key: 'sold_out',
      label: locale === 'ar' ? 'نفذت الكمية' : 'Sold Out',
      count: soldOutCount,
      Icon: PackageX,
    },
  ];

  return (
    <div className="bg-surface border border-line rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-sm">
      {/* Availability Filter with Live Store Counts */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted me-1">
          <Filter className="w-3.5 h-3.5 text-brand-primary" />
          <span>{locale === 'ar' ? 'تصفية:' : 'Filter:'}</span>
        </span>
        {filterButtons.map(({ key, label, count, Icon }) => {
          const active = currentAvailability === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigate(currentSort, key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                active
                  ? 'bg-brand-primary text-white border-brand-primary shadow-sm'
                  : 'bg-surface-muted/70 text-ink border-line hover:border-brand-primary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-mono ${
                  active ? 'bg-white/20 text-white' : 'bg-surface text-brand-dark'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => navigate(currentSort === 'offers' ? 'newest' : 'offers', currentAvailability)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
            currentSort === 'offers'
              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          <span>{locale === 'ar' ? 'العروض' : 'Offers'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            navigate(currentSort === 'best_selling' ? 'newest' : 'best_selling', currentAvailability)
          }
          className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
            currentSort === 'best_selling'
              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>{locale === 'ar' ? 'الأكثر مبيعًا' : 'Best Selling'}</span>
        </button>
      </div>

      {/* Sort Select */}
      <div className="flex items-center gap-2 shrink-0">
        <label
          htmlFor="catalog-sort-select"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted whitespace-nowrap"
        >
          <ArrowDownWideNarrow className="w-4 h-4 text-brand-primary" />
          <span>{locale === 'ar' ? 'ترتيب حسب:' : 'Sort by:'}</span>
        </label>
        <select
          id="catalog-sort-select"
          value={currentSort}
          onChange={(e) => navigate(e.target.value, currentAvailability)}
          className="rounded-xl border border-line bg-surface-muted px-3 py-2 text-xs sm:text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {locale === 'ar' ? opt.labelAr : opt.labelEn}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
