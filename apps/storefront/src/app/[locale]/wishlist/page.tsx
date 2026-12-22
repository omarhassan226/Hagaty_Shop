'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Heart, Trash2 } from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { useWishlist } from '../../../components/WishlistProvider';

export default function WishlistPage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { wishlist, toggleWishlist } = useWishlist();

  return (
    <ClientPageShell locale={locale}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-ink inline-flex items-center gap-2">
          <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
          <span>{locale === 'ar' ? 'قائمة المفضلة' : 'My Wishlist'}</span>
        </h1>

        {wishlist.length === 0 ? (
          <div className="bg-surface border border-line rounded-2xl p-10 text-center space-y-4">
            <p className="text-sm text-ink-muted">
              {locale === 'ar'
                ? 'لم تضف أي منتجات إلى المفضلة بعد.'
                : 'Your wishlist is currently empty.'}
            </p>
            <Link
              href={`/${locale}`}
              className="inline-block bg-brand-primary text-white font-bold px-6 py-2.5 rounded-xl text-sm"
            >
              {locale === 'ar' ? 'استكشف المنتجات' : 'Explore Products'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {wishlist.map((item) => (
              <div
                key={item.id}
                className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col"
              >
                <Link href={`/${locale}/products/${item.slug}`} className="block relative aspect-square bg-slate-100">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.nameAr}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </Link>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <Link
                    href={`/${locale}/products/${item.slug}`}
                    className="font-bold text-sm text-ink line-clamp-2 hover:text-brand-primary"
                  >
                    {locale === 'en' && item.nameEn ? item.nameEn : item.nameAr}
                  </Link>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-brand-primary text-sm">
                      {item.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(item)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title={locale === 'ar' ? 'حذف' : 'Remove'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ClientPageShell>
  );
}
