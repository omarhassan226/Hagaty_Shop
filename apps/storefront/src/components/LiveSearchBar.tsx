'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpLeft, Search, X } from 'lucide-react';
import { pickLocalized, type Locale, type PublicProductDto } from '@hagaty/shared-types';
import { Spinner } from './Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function LiveSearchBar({
  locale,
  placeholder,
  searchLabel,
}: {
  locale: Locale;
  placeholder: string;
  searchLabel: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PublicProductDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `${API_URL}/search?q=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        const json = await res.json();
        if (json?.success && Array.isArray(json.data?.items)) {
          setResults(json.data.items);
          setOpen(true);
        }
      } catch {
        // aborted or network error
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    router.push(`/${locale}/search${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ''}`);
  }

  return (
    <div ref={containerRef} className="order-3 w-full md:order-none md:flex-1 md:max-w-md relative">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onFocus={() => {
              if (results.length > 0) setOpen(true);
            }}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-full border border-line bg-surface-muted ps-10 pe-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40 focus:bg-surface transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                setOpen(false);
              }}
              className="absolute top-1/2 -translate-y-1/2 end-3 text-slate-400 hover:text-slate-700"
              aria-label="Clear"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="bg-brand-primary hover:bg-brand-dark text-white px-4 py-2 rounded-full text-sm font-semibold shrink-0 inline-flex items-center gap-1.5 shadow-sm transition-colors"
        >
          {loading ? <Spinner className="w-3.5 h-3.5 text-white" /> : <Search className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{searchLabel}</span>
        </button>
      </form>

      {open && query.trim().length >= 2 && (
        <div className="hagaty-dropdown-enter absolute top-full mt-2 start-0 end-0 bg-surface border border-line rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.16)] overflow-hidden z-50">
          {loading && results.length === 0 ? (
            <div className="p-4 text-xs text-ink-muted flex items-center justify-center gap-2">
              <Spinner className="w-4 h-4 text-brand-primary" />
              <span>{locale === 'ar' ? 'جاري البحث الفوري...' : 'Searching...'}</span>
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-xs text-ink-muted text-center">
              {locale === 'ar' ? 'لا توجد نتائج مطابقة حاليًا' : 'No matching products yet'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {results.map((p) => (
                <Link
                  key={p.id}
                  href={`/${locale}/products/${p.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 p-2.5 hover:bg-surface-muted transition-colors"
                >
                  {p.images[0]?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.images[0].url}
                      alt={p.name.ar}
                      className="w-11 h-11 rounded-xl object-cover shrink-0 border border-line"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-slate-100 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-ink truncate">
                      {pickLocalized(p.name, locale)}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs font-bold text-brand-primary">
                        {p.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          p.inStock ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {p.inStock
                          ? locale === 'ar' ? 'متوفر' : 'In Stock'
                          : locale === 'ar' ? 'نفذت الكمية' : 'Out of Stock'}
                      </span>
                    </div>
                  </div>
                  <ArrowUpLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </Link>
              ))}
              <Link
                href={`/${locale}/search?q=${encodeURIComponent(query.trim())}`}
                onClick={() => setOpen(false)}
                className="block text-center text-xs font-bold text-brand-primary py-2.5 bg-brand-soft/50 hover:bg-brand-soft"
              >
                {locale === 'ar'
                  ? `عرض كل النتائج لـ "${query.trim()}"`
                  : `View all results for "${query.trim()}"`}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
