'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Heart, MessageCircle, Share2 } from 'lucide-react';
import type { Locale, PublicProductDto } from '@hagaty/shared-types';
import { pickLocalized } from '@hagaty/shared-types';
import { useWishlist, type SavedProductPreview } from './WishlistProvider';

export function WishlistCardButton({ product }: { product: SavedProductPreview }) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const active = isWishlisted(product.id);

  return (
    <button
      type="button"
      title={active ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlist(product);
      }}
      className={`absolute top-10 sm:top-12 end-2 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full shadow-sm border flex items-center justify-center transition-transform hover:scale-110 ${
        active
          ? 'bg-rose-500 border-rose-500 text-white'
          : 'bg-white/95 hover:bg-white border-slate-200 text-slate-700'
      }`}
    >
      <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${active ? 'fill-current' : ''}`} />
    </button>
  );
}

export function ProductCompetitiveActions({
  product,
  locale,
}: {
  product: PublicProductDto;
  locale: Locale;
}) {
  const { isWishlisted, toggleWishlist, recordViewed } = useWishlist();
  const [copied, setCopied] = useState(false);
  const title = pickLocalized(product.name, locale);
  const saved = isWishlisted(product.id);

  const preview: SavedProductPreview = {
    id: product.id,
    slug: product.slug,
    nameAr: product.name.ar,
    nameEn: product.name.en,
    basePrice: product.basePrice,
    compareAtPrice: product.compareAtPrice,
    imageUrl: product.images[0]?.url,
    inStock: product.inStock,
  };

  useEffect(() => {
    recordViewed(preview);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  }

  const whatsappText = encodeURIComponent(
    locale === 'ar'
      ? `مرحبًا حاجاتي، أريد الاستفسار عن المنتج: ${title} (${product.sku}) بسعر ${product.basePrice} ج.م`
      : `Hi HAGATY, I'd like to ask about: ${title} (${product.sku}) — ${product.basePrice} EGP`,
  );

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <button
        type="button"
        onClick={() => toggleWishlist(preview)}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
          saved
            ? 'bg-rose-50 border-rose-300 text-rose-600'
            : 'bg-surface border-line text-ink hover:border-rose-300'
        }`}
      >
        <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
        <span>
          {saved
            ? locale === 'ar' ? 'في المفضلة' : 'Saved'
            : locale === 'ar' ? 'أضف للمفضلة' : 'Save'}
        </span>
      </button>

      <a
        href={`https://wa.me/?text=${whatsappText}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors"
      >
        <MessageCircle className="w-4 h-4" />
        <span>{locale === 'ar' ? 'اطلب / استفسر واتساب' : 'WhatsApp Inquiry'}</span>
      </a>

      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-surface hover:border-brand-primary text-ink text-xs font-bold transition-colors"
      >
        {copied ? (
          <Check className="w-4 h-4 text-emerald-600" />
        ) : (
          <Share2 className="w-4 h-4 text-brand-primary" />
        )}
        <span>
          {copied
            ? locale === 'ar' ? 'تم نسخ الرابط' : 'Link Copied'
            : locale === 'ar' ? 'مشاركة' : 'Share'}
        </span>
      </button>
    </div>
  );
}

export function RecentlyViewedShelf({ locale }: { locale: Locale }) {
  const { recentlyViewed } = useWishlist();
  if (recentlyViewed.length === 0) return null;

  return (
    <section className="hagaty-container pt-12">
      <h2 className="text-xl font-bold text-ink mb-5 inline-flex items-center gap-2">
        <Clock className="w-5 h-5 text-brand-primary" />
        <span>{locale === 'ar' ? 'منتجات شاهدتها مؤخرًا' : 'Recently Viewed'}</span>
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {recentlyViewed.map((item) => (
          <Link
            key={item.id}
            href={`/${locale}/products/${item.slug}`}
            className="bg-surface border border-line rounded-2xl p-2.5 hover:border-brand-primary transition-colors flex flex-col gap-2"
          >
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.imageUrl}
                alt={item.nameAr}
                className="w-full aspect-square rounded-xl object-cover"
              />
            ) : (
              <div className="w-full aspect-square rounded-xl bg-slate-100" />
            )}
            <div className="text-xs font-bold text-ink line-clamp-2">
              {locale === 'en' && item.nameEn ? item.nameEn : item.nameAr}
            </div>
            <div className="text-xs font-bold text-brand-primary">
              {item.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
