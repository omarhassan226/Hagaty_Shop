'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownWideNarrow,
  Check,
  CheckCircle2,
  ChevronDown,
  Filter,
  Flame,
  PackageX,
  Sparkles,
  Tag,
} from 'lucide-react';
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
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setSortOpen(false);
    }
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  function navigate(nextSort: string, nextAvail: string) {
    setSortOpen(false);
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

  const activeSortObj =
    SORT_OPTIONS.find((o) => o.value === currentSort) ?? SORT_OPTIONS[0]!;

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
          onClick={() =>
            navigate(currentSort === 'offers' ? 'newest' : 'offers', currentAvailability)
          }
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
            navigate(
              currentSort === 'best_selling' ? 'newest' : 'best_selling',
              currentAvailability,
            )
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

      {/* Custom Luxury Sort Dropdown */}
      <div ref={sortRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setSortOpen((o) => !o)}
          className={`w-full lg:w-auto inline-flex items-center justify-between gap-2.5 rounded-full border px-4 py-2 text-xs font-bold transition-all ${
            sortOpen
              ? 'border-brand-primary bg-brand-soft/60 text-brand-dark ring-2 ring-brand-primary/20'
              : 'border-line bg-surface-muted/80 text-ink hover:border-brand-primary'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <ArrowDownWideNarrow className="w-4 h-4 text-brand-primary" />
            <span>
              {locale === 'ar' ? activeSortObj.labelAr : activeSortObj.labelEn}
            </span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-ink-muted transition-transform ${
              sortOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {sortOpen && (
          <div className="hagaty-dropdown-enter absolute top-full mt-2 end-0 w-64 rounded-2xl bg-surface border border-line shadow-[0_20px_50px_rgba(15,23,42,0.16)] p-2 z-40 space-y-1">
            {SORT_OPTIONS.map((opt) => {
              const selected = opt.value === currentSort;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => navigate(opt.value, currentAvailability)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-start transition-colors ${
                    selected
                      ? 'bg-brand-soft text-brand-dark'
                      : 'text-ink hover:bg-surface-muted'
                  }`}
                >
                  <span>{locale === 'ar' ? opt.labelAr : opt.labelEn}</span>
                  {selected && <Check className="w-4 h-4 text-brand-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
