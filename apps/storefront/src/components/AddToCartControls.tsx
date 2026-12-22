'use client';

import { useState } from 'react';
import Link from 'next/link';
import type {
  Locale,
  PublicBundleDto,
  PublicProductDto,
} from '@hagaty/shared-types';
import { useCart } from './CartProvider';
import { trackEvent } from '../lib/tracker';

export function ProductAddToCart({
  product,
  locale,
}: {
  product: PublicProductDto;
  locale: Locale;
}) {
  const { addItem } = useCart();
  const activeVariants = product.hasVariants ? product.variants : [];
  const firstInStock =
    activeVariants.find((v) => v.inStock) ?? activeVariants[0] ?? null;

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    firstInStock?.id,
  );
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId);
  const activePrice = selectedVariant?.priceOverride ?? product.basePrice;
  const activeStock = selectedVariant ? selectedVariant.stockQuantity : product.stockQuantity;
  const canBuy = activeStock > 0;

  function handleAdd() {
    if (!canBuy) return;
    addItem({
      itemType: 'product',
      productId: product.id,
      variantId: selectedVariant?.id,
      quantity,
      nameAr: product.name.ar,
      nameEn: product.name.en,
      variantLabel: selectedVariant
        ? locale === 'en' && selectedVariant.labelEn
          ? selectedVariant.labelEn
          : selectedVariant.labelAr
        : undefined,
      unitPriceHint: activePrice,
      imageUrl: selectedVariant?.imageUrl || product.images[0]?.url,
    });
    trackEvent('add_to_cart', {
      productId: product.id,
      quantity,
      value: activePrice * quantity,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 3500);
  }

  return (
    <div className="space-y-4">
      {activeVariants.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700">
            {locale === 'ar' ? 'اختر النوع / اللون' : 'Select Option / Color'}
          </div>
          <div className="flex flex-wrap gap-2">
            {activeVariants.map((v) => {
              const selected = v.id === selectedVariantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={!v.inStock}
                  onClick={() => {
                    setSelectedVariantId(v.id);
                    setQuantity(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    !v.inStock
                      ? 'border-slate-200 text-slate-400 line-through cursor-not-allowed'
                      : selected
                        ? 'border-brand-primary bg-brand-soft text-brand-dark ring-2 ring-brand-primary/30'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-brand-primary'
                  }`}
                >
                  {locale === 'en' && v.labelEn ? v.labelEn : v.labelAr}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="px-3.5 py-2.5 text-base font-bold text-slate-700 hover:bg-slate-100"
          >
            −
          </button>
          <span className="px-4 py-2 text-sm font-bold">{quantity}</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
            className="px-3.5 py-2.5 text-base font-bold text-slate-700 hover:bg-slate-100"
          >
            +
          </button>
        </div>

        <button
          type="button"
          disabled={!canBuy}
          onClick={handleAdd}
          className="flex-1 bg-brand-primary hover:bg-brand-dark disabled:bg-slate-300 text-white font-bold py-3 px-6 rounded-xl text-sm transition-colors"
        >
          {canBuy
            ? locale === 'ar'
              ? `أضف إلى السلة — ${activePrice * quantity} ج.م`
              : `Add to Cart — ${activePrice * quantity} EGP`
            : locale === 'ar'
              ? 'نفد المخزون حاليًا'
              : 'Currently Out of Stock'}
        </button>
      </div>

      {added && (
        <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs font-semibold">
          <span>
            {locale === 'ar' ? 'تمت الإضافة إلى السلة بنجاح ✓' : 'Added to cart ✓'}
          </span>
          <Link href={`/${locale}/cart`} className="underline font-bold">
            {locale === 'ar' ? 'عرض السلة وإتمام الطلب' : 'View Cart & Checkout'}
          </Link>
        </div>
      )}
    </div>
  );
}

export function BundleAddToCart({
  bundle,
  locale,
}: {
  bundle: PublicBundleDto;
  locale: Locale;
}) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    if (!bundle.inStock) return;
    addItem({
      itemType: 'bundle',
      bundleId: bundle.id,
      quantity: 1,
      nameAr: bundle.name.ar,
      nameEn: bundle.name.en,
      unitPriceHint: bundle.bundlePrice,
      imageUrl: bundle.image?.url,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 3500);
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={!bundle.inStock}
        onClick={handleAdd}
        className="w-full sm:w-auto bg-brand-primary hover:bg-brand-dark disabled:bg-slate-300 text-white font-bold py-3 px-8 rounded-xl text-sm transition-colors"
      >
        {bundle.inStock
          ? locale === 'ar'
            ? `أضف الباقة للسلة — ${bundle.bundlePrice} ج.م`
            : `Add Bundle to Cart — ${bundle.bundlePrice} EGP`
          : locale === 'ar'
            ? 'الباقة غير متوفرة حاليًا'
            : 'Bundle Out of Stock'}
      </button>

      {added && (
        <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs font-semibold">
          <span>{locale === 'ar' ? 'تمت إضافة الباقة للسلة ✓' : 'Bundle added to cart ✓'}</span>
          <Link href={`/${locale}/cart`} className="underline font-bold">
            {locale === 'ar' ? 'إتمام الطلب' : 'Checkout'}
          </Link>
        </div>
      )}
    </div>
  );
}
