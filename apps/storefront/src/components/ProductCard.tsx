import Link from 'next/link';
import Image from 'next/image';
import { Star } from 'lucide-react';
import { pickLocalized, type Locale, type PublicProductDto } from '@hagaty/shared-types';
import { getStoreText } from '../lib/i18n';
import { QuickZoomButton } from './QuickZoomButton';
import { WishlistCardButton } from './CompetitiveFeatures';
import { ProductCardDiscoveryButtons } from './ProductDiscoveryProvider';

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

  return (
    <Link
      href={`/${locale}/products/${product.slug}`}
      className="group bg-surface border border-slate-200 rounded-2xl overflow-hidden hover:border-brand-primary hover:shadow-sm transition-all flex flex-col"
    >
      <div className="relative aspect-square bg-slate-100 overflow-hidden">
        {img ? (
          <>
            <Image
              src={img.url}
              alt={locale === 'en' ? img.altEn || title : img.altAr || title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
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
        {product.badge && (
          <span className="absolute top-2.5 start-2.5 bg-amber-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
            {pickLocalized(product.badge, locale)}
          </span>
        )}
        {!product.inStock && (
          <span className="absolute bottom-2.5 start-2.5 bg-slate-900/80 text-white text-xs font-semibold px-2.5 py-0.5 rounded-full">
            {t.outOfStock}
          </span>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <h3 className="font-bold text-slate-900 text-sm sm:text-base line-clamp-2 group-hover:text-brand-primary">
            {title}
          </h3>
          {product.reviewCount && product.reviewCount > 0 ? (
            <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              <span>{(product.averageRating ?? 0).toFixed(1)}</span>
              <span className="text-slate-400 font-normal">({product.reviewCount})</span>
            </div>
          ) : null}
        </div>
        <div className="flex items-baseline justify-between gap-2 pt-1">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-brand-primary">
              {product.basePrice} <span className="text-xs">{t.egp}</span>
            </span>
            {product.compareAtPrice && (
              <span className="text-xs line-through text-slate-400">
                {product.compareAtPrice} {t.egp}
              </span>
            )}
          </div>
          <span
            className={`text-xs font-semibold ${
              product.inStock ? 'text-emerald-700' : 'text-slate-400'
            }`}
          >
            {product.inStock ? t.inStock : t.outOfStock}
          </span>
        </div>
      </div>
    </Link>
  );
}
