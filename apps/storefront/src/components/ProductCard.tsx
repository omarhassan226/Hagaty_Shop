import Link from 'next/link';
import Image from 'next/image';
import { Star } from 'lucide-react';
import { pickLocalized, type Locale, type PublicProductDto } from '@hagaty/shared-types';
import { getStoreText } from '../lib/i18n';
import { QuickZoomButton } from './QuickZoomButton';
import { WishlistCardButton } from './CompetitiveFeatures';
import {
  ProductCardDiscoveryButtons,
  ProductCardQuickAddButton,
} from './ProductDiscoveryProvider';

export function ProductCard({
  product,
  locale,
}: {
  product: PublicProductDto;
  locale: Locale;
}) {
  const t = getStoreText(locale);
  const title = pickLocalized(product.name, locale);
  const img = product.images[0];
  const hoverImg = product.images[1];

  return (
    <Link
      href={`/${locale}/products/${product.slug}`}
      className="group hagaty-fade-in-up bg-surface border border-slate-200 rounded-2xl overflow-hidden hover:border-brand-primary hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col"
    >
      <div className="relative aspect-square bg-slate-100 overflow-hidden">
        {img ? (
          <>
            <Image
              src={img.url}
              alt={locale === 'en' ? img.altEn || title : img.altAr || title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={`object-cover hagaty-img-zoom ${
                hoverImg
                  ? 'lg:group-hover:opacity-0 group-hover:scale-105'
                  : 'group-hover:scale-110'
              }`}
            />
            {hoverImg && (
              <Image
                src={hoverImg.url}
                alt={locale === 'en' ? hoverImg.altEn || title : hoverImg.altAr || title}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="hidden lg:block object-cover hagaty-img-zoom opacity-0 lg:group-hover:opacity-100 lg:group-hover:scale-110"
              />
            )}
            <QuickZoomButton src={img.url} alt={title} />
            <WishlistCardButton
              product={{
                id: product.id,
                slug: product.slug,
                nameAr: product.name.ar,
                nameEn: product.name.en,
                basePrice: product.basePrice,
                compareAtPrice: product.compareAtPrice,
                imageUrl: img.url,
                inStock: product.inStock,
              }}
            />
            <ProductCardDiscoveryButtons product={product} locale={locale} />
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
            HAGATY
          </div>
        )}
        {/* Top-Start Badges Stack — Zero collision with bottom action buttons */}
        <div className="absolute top-2 start-2 z-10 flex flex-col items-start gap-1 max-w-[68%]">
          {product.badge && (
            <span className="bg-amber-500 text-white text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full shadow-sm truncate max-w-full">
              {pickLocalized(product.badge, locale)}
            </span>
          )}
          {!product.inStock ? (
            <span className="bg-slate-900/90 text-white text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full">
              {t.outOfStock}
            </span>
          ) : product.stockQuantity <= 5 ? (
            <span className="bg-rose-600 text-white text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm whitespace-nowrap">
              {locale === 'ar'
                ? `متبقي ${product.stockQuantity} فقط`
                : `Only ${product.stockQuantity} left`}
            </span>
          ) : null}
        </div>
      </div>

      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <h3 className="font-bold text-slate-900 text-xs sm:text-sm md:text-base line-clamp-2 leading-snug group-hover:text-brand-primary">
            {title}
          </h3>
          {product.reviewCount && product.reviewCount > 0 ? (
            <div className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-amber-600">
              <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-amber-400 text-amber-500" />
              <span>{(product.averageRating ?? 0).toFixed(1)}</span>
              <span className="text-slate-400 font-normal">({product.reviewCount})</span>
            </div>
          ) : null}
        </div>

        <div className="space-y-2 pt-1">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-base sm:text-lg font-bold text-brand-primary whitespace-nowrap">
                {product.basePrice}{' '}
                <span className="text-[11px] sm:text-xs font-semibold">{t.egp}</span>
              </span>
              {product.compareAtPrice && (
                <span className="text-[11px] sm:text-xs line-through text-slate-400 whitespace-nowrap">
                  {product.compareAtPrice} {t.egp}
                </span>
              )}
            </div>
            <div
              className={`text-[11px] font-bold whitespace-nowrap ${
                !product.inStock
                  ? 'text-slate-400'
                  : product.stockQuantity <= 5
                    ? 'text-rose-600'
                    : 'text-emerald-700'
              }`}
            >
              {product.inStock
                ? locale === 'ar'
                  ? `متوفر (${product.stockQuantity})`
                  : `In Stock (${product.stockQuantity})`
                : t.outOfStock}
            </div>
          </div>
          <ProductCardQuickAddButton product={product} locale={locale} />
        </div>
      </div>
    </Link>
  );
}
