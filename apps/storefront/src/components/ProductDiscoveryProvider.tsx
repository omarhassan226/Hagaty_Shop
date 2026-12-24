'use client';

import { createContext, useContext, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Eye,
  Scale,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { pickLocalized, type Locale, type PublicProductDto } from '@hagaty/shared-types';
import { useCart } from './CartProvider';
import { useStoreDrawers } from './StoreDrawersProvider';
import { BackInStockAlert } from './BackInStockAlert';

interface DiscoveryContextValue {
  openQuickView: (product: PublicProductDto, locale: Locale) => void;
  compareList: PublicProductDto[];
  isCompared: (productId: string) => boolean;
  toggleCompare: (product: PublicProductDto, locale: Locale) => void;
  clearCompare: () => void;
}

const DiscoveryContext = createContext<DiscoveryContextValue>({
  openQuickView: () => {},
  compareList: [],
  isCompared: () => false,
  toggleCompare: () => {},
  clearCompare: () => {},
});

export function useProductDiscovery() {
  return useContext(DiscoveryContext);
}

export function ProductDiscoveryProvider({ children }: { children: React.ReactNode }) {
  const { addItem } = useCart();
  const [quickView, setQuickView] = useState<{ product: PublicProductDto; locale: Locale } | null>(
    null,
  );
  const [qvClosing, setQvClosing] = useState(false);
  const [compareClosing, setCompareClosing] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [compareList, setCompareList] = useState<PublicProductDto[]>([]);
  const [compareLocale, setCompareLocale] = useState<Locale>('ar');
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  function closeQuickView() {
    if (!quickView || qvClosing) return;
    setQvClosing(true);
    window.setTimeout(() => {
      setQuickView(null);
      setQvClosing(false);
    }, 210);
  }

  function closeCompareModal() {
    if (!compareModalOpen || compareClosing) return;
    setCompareClosing(true);
    window.setTimeout(() => {
      setCompareModalOpen(false);
      setCompareClosing(false);
    }, 210);
  }

  function openQuickView(product: PublicProductDto, locale: Locale) {
    setQvClosing(false);
    setQuickView({ product, locale });
    setAddedFeedback(false);
    if (product.hasVariants && product.variants.length > 0) {
      const firstInStock = product.variants.find((v) => v.inStock) ?? product.variants[0];
      setSelectedVariantId(firstInStock?.id);
    } else {
      setSelectedVariantId(undefined);
    }
  }

  function isCompared(productId: string) {
    return compareList.some((p) => p.id === productId);
  }

  function toggleCompare(product: PublicProductDto, locale: Locale) {
    setCompareLocale(locale);
    setCompareList((prev) => {
      if (prev.some((p) => p.id === product.id)) {
        return prev.filter((p) => p.id !== product.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), product];
      }
      return [...prev, product];
    });
  }

  function clearCompare() {
    setCompareList([]);
    setCompareModalOpen(false);
  }

  function handleQuickAdd(product: PublicProductDto, variantId?: string) {
    const chosenVariant = product.hasVariants
      ? product.variants.find((v) => v.id === variantId) ??
        product.variants.find((v) => v.inStock) ??
        product.variants[0]
      : undefined;
    addItem({
      itemType: 'product',
      productId: product.id,
      variantId: chosenVariant?.id,
      quantity: 1,
      nameAr: product.name.ar,
      nameEn: product.name.en,
      variantLabel: chosenVariant?.labelAr,
      unitPriceHint: chosenVariant?.priceOverride ?? product.basePrice,
      imageUrl: chosenVariant?.imageUrl || product.images[0]?.url,
    });
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  }

  const qvProduct = quickView?.product;
  const qvLocale = quickView?.locale ?? 'ar';
  const qvVariant = qvProduct?.hasVariants
    ? qvProduct.variants.find((v) => v.id === selectedVariantId)
    : undefined;
  const qvPrice = qvVariant?.priceOverride ?? qvProduct?.basePrice ?? 0;

  return (
    <DiscoveryContext.Provider
      value={{
        openQuickView,
        compareList,
        isCompared,
        toggleCompare,
        clearCompare,
      }}
    >
      {children}

      {/* Quick-View Modal */}
      {qvProduct && (
        <div
          className={`${qvClosing ? 'hagaty-backdrop-exit' : 'hagaty-backdrop-enter'} fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4`}
          onClick={closeQuickView}
        >
          <div
            className={`${qvClosing ? 'hagaty-modal-exit' : 'hagaty-modal-enter'} bg-surface border border-line rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-5 sm:p-6`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-primary bg-brand-soft px-3 py-1 rounded-full">
                <Eye className="w-3.5 h-3.5" />
                <span>{qvLocale === 'ar' ? 'معاينة سريعة' : 'Quick View'}</span>
              </span>
              <button
                type="button"
                onClick={closeQuickView}
                className="w-8 h-8 rounded-full border border-line flex items-center justify-center hover:bg-surface-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="aspect-square rounded-2xl overflow-hidden bg-slate-100 border border-line">
                {qvProduct.images[0]?.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qvVariant?.imageUrl || qvProduct.images[0].url}
                    alt={pickLocalized(qvProduct.name, qvLocale)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                    HAGATY
                  </div>
                )}
              </div>

              <div className="space-y-3.5 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <h3 className="text-lg font-bold text-ink">
                    {pickLocalized(qvProduct.name, qvLocale)}
                  </h3>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl font-bold text-brand-primary">
                      {qvPrice} {qvLocale === 'ar' ? 'ج.م' : 'EGP'}
                    </span>
                    {qvProduct.compareAtPrice && qvProduct.compareAtPrice > qvPrice && (
                      <span className="text-sm line-through text-slate-400">
                        {qvProduct.compareAtPrice} {qvLocale === 'ar' ? 'ج.م' : 'EGP'}
                      </span>
                    )}
                  </div>
                  {qvProduct.shortDescription && (
                    <p className="text-xs text-ink-muted leading-relaxed">
                      {pickLocalized(qvProduct.shortDescription, qvLocale)}
                    </p>
                  )}

                  {qvProduct.hasVariants && qvProduct.variants.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-xs font-bold text-ink">
                        {qvLocale === 'ar' ? 'اختر النوع / اللون:' : 'Select Variant:'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {qvProduct.variants.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            disabled={!v.inStock}
                            onClick={() => setSelectedVariantId(v.id)}
                            className={`px-3 py-1 rounded-xl text-xs font-bold border transition-colors ${
                              selectedVariantId === v.id
                                ? 'bg-brand-primary text-white border-brand-primary'
                                : 'bg-surface border-line text-ink hover:border-brand-primary disabled:opacity-40'
                            }`}
                          >
                            {qvLocale === 'en' ? v.labelEn || v.labelAr : v.labelAr}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-2">
                  {qvProduct.inStock ? (
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(qvProduct, selectedVariantId)}
                      className="w-full bg-brand-primary hover:bg-brand-dark text-white font-bold py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                      <span>
                        {addedFeedback
                          ? qvLocale === 'ar' ? 'تمت الإضافة للسلة ✓' : 'Added to Cart ✓'
                          : qvLocale === 'ar' ? 'أضف للسلة فورًا' : 'Add to Cart'}
                      </span>
                    </button>
                  ) : (
                    <BackInStockAlert productId={qvProduct.id} locale={qvLocale} />
                  )}

                  <Link
                    href={`/${qvLocale}/products/${qvProduct.slug}`}
                    onClick={() => setQuickView(null)}
                    className="block w-full text-center text-xs font-bold text-brand-primary hover:underline py-1.5"
                  >
                    {qvLocale === 'ar' ? 'عرض صفحة المنتج الكاملة ←' : 'View Full Product Page →'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Compare Bar */}
      {compareList.length > 0 && (
        <div className="fixed bottom-4 start-4 z-40 max-w-[calc(100vw-6rem)] bg-slate-950/95 text-white backdrop-blur-md border border-slate-800 rounded-2xl shadow-2xl px-3.5 py-2.5 flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-bold whitespace-nowrap">
              {compareLocale === 'ar'
                ? `مقارنة (${compareList.length}/3)`
                : `Compare (${compareList.length}/3)`}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5">
            {compareList.map((p) => (
              <div key={p.id} className="relative">
                {p.images[0]?.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.images[0].url}
                    alt={p.name.ar}
                    className="w-8 h-8 rounded-lg object-cover border border-slate-700"
                  />
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCompareModalOpen(true)}
            className="bg-brand-primary hover:bg-teal-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl whitespace-nowrap"
          >
            {compareLocale === 'ar' ? 'قارن الآن' : 'Compare Now'}
          </button>
          <button
            type="button"
            onClick={clearCompare}
            className="text-slate-400 hover:text-rose-400 p-1"
            title="Clear"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Matrix Modal */}
      {compareModalOpen && compareList.length > 0 && (
        <div
          className={`${compareClosing ? 'hagaty-backdrop-exit' : 'hagaty-backdrop-enter'} fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4`}
          onClick={closeCompareModal}
        >
          <div
            className={`${compareClosing ? 'hagaty-modal-exit' : 'hagaty-modal-enter'} bg-surface border border-line rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-auto shadow-2xl p-5 sm:p-6 space-y-4`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-bold text-ink inline-flex items-center gap-2">
                <Scale className="w-5 h-5 text-brand-primary" />
                <span>
                  {compareLocale === 'ar' ? 'مقارنة المنتجات جنبًا إلى جنب' : 'Side-by-Side Product Comparison'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="w-8 h-8 rounded-full border border-line flex items-center justify-center hover:bg-surface-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto" onClick={(e) => e.stopPropagation()}>
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="p-3 text-start text-ink-muted font-bold border-b border-line w-32">
                      {compareLocale === 'ar' ? 'المواصفة' : 'Feature'}
                    </th>
                    {compareList.map((p) => (
                      <th key={p.id} className="p-3 text-start border-b border-line min-w-[180px]">
                        <div className="space-y-2">
                          {p.images[0]?.url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.images[0].url}
                              alt={p.name.ar}
                              className="w-24 h-24 rounded-xl object-cover border border-line"
                            />
                          )}
                          <Link
                            href={`/${compareLocale}/products/${p.slug}`}
                            onClick={() => setCompareModalOpen(false)}
                            className="block font-bold text-ink hover:text-brand-primary"
                          >
                            {pickLocalized(p.name, compareLocale)}
                          </Link>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-3 font-bold text-ink-muted">
                      {compareLocale === 'ar' ? 'السعر' : 'Price'}
                    </td>
                    {compareList.map((p) => (
                      <td key={p.id} className="p-3 font-bold text-brand-primary text-base">
                        {p.basePrice} {compareLocale === 'ar' ? 'ج.م' : 'EGP'}
                        {p.compareAtPrice && p.compareAtPrice > p.basePrice && (
                          <span className="ms-2 text-xs line-through text-slate-400">
                            {p.compareAtPrice}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-ink-muted">
                      {compareLocale === 'ar' ? 'التوفر' : 'Availability'}
                    </td>
                    {compareList.map((p) => (
                      <td key={p.id} className="p-3 font-semibold">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs ${
                            p.inStock
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {p.inStock
                            ? compareLocale === 'ar' ? 'متوفر' : 'In Stock'
                            : compareLocale === 'ar' ? 'نفذت الكمية' : 'Out of Stock'}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-ink-muted">
                      {compareLocale === 'ar' ? 'أبرز المميزات' : 'Key Benefits'}
                    </td>
                    {compareList.map((p) => {
                      const benefits =
                        compareLocale === 'en' && p.benefitsEn.length > 0
                          ? p.benefitsEn
                          : p.benefitsAr;
                      return (
                        <td key={p.id} className="p-3 align-top text-xs text-ink-muted">
                          {benefits.length > 0 ? (
                            <ul className="space-y-1">
                              {benefits.slice(0, 3).map((b, i) => (
                                <li key={i} className="flex items-start gap-1">
                                  <Sparkles className="w-3 h-3 text-teal-600 mt-0.5 shrink-0" />
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-ink-muted">
                      {compareLocale === 'ar' ? 'الإجراء' : 'Action'}
                    </td>
                    {compareList.map((p) => (
                      <td key={p.id} className="p-3">
                        <button
                          type="button"
                          disabled={!p.inStock}
                          onClick={() => handleQuickAdd(p)}
                          className="w-full bg-brand-primary hover:bg-brand-dark disabled:opacity-40 text-white text-xs font-bold py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{compareLocale === 'ar' ? 'أضف للسلة' : 'Add to Cart'}</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DiscoveryContext.Provider>
  );
}

export function ProductCardDiscoveryButtons({
  product,
  locale,
}: {
  product: PublicProductDto;
  locale: Locale;
}) {
  const { openQuickView, isCompared, toggleCompare } = useProductDiscovery();
  const compared = isCompared(product.id);

  return (
    <div className="absolute bottom-2 end-2 z-10 flex items-center gap-1">
      <button
        type="button"
        title={locale === 'ar' ? 'معاينة سريعة' : 'Quick View'}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openQuickView(product, locale);
        }}
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 hover:bg-brand-primary hover:text-white text-slate-700 border border-slate-200 shadow-sm flex items-center justify-center transition-all hover:scale-110"
      >
        <Eye className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        title={locale === 'ar' ? 'مقارنة المنتج' : 'Compare'}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleCompare(product, locale);
        }}
        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border shadow-sm flex items-center justify-center transition-all hover:scale-110 ${
          compared
            ? 'bg-amber-500 border-amber-500 text-white'
            : 'bg-white/95 hover:bg-amber-500 hover:text-white text-slate-700 border-slate-200'
        }`}
      >
        <Scale className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function ProductCardQuickAddButton({
  product,
  locale,
}: {
  product: PublicProductDto;
  locale: Locale;
}) {
  const { addItem } = useCart();
  const { openCartDrawer } = useStoreDrawers();
  const [added, setAdded] = useState(false);

  if (!product.inStock) {
    return (
      <div className="w-full py-2 rounded-xl bg-slate-100 text-slate-400 text-xs font-bold text-center">
        {locale === 'ar' ? 'نفذت الكمية' : 'Sold Out'}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const firstVar =
          product.hasVariants && product.variants.length > 0
            ? product.variants.find((v) => v.inStock) ?? product.variants[0]
            : undefined;
        addItem({
          itemType: 'product',
          productId: product.id,
          variantId: firstVar?.id,
          quantity: 1,
          nameAr: product.name.ar,
          nameEn: product.name.en,
          variantLabel: firstVar?.labelAr,
          unitPriceHint: firstVar?.priceOverride ?? product.basePrice,
          imageUrl: firstVar?.imageUrl || product.images[0]?.url,
        });
        setAdded(true);
        openCartDrawer(locale);
        window.setTimeout(() => setAdded(false), 1500);
      }}
      className={`w-full py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
        added
          ? 'bg-emerald-600 text-white'
          : 'bg-brand-soft hover:bg-brand-primary text-brand-dark hover:text-white border border-brand-primary/20'
      }`}
    >
      {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
      <span>
        {added
          ? locale === 'ar' ? 'تمت الإضافة ✓' : 'Added ✓'
          : locale === 'ar' ? 'أضف للسلة فورًا' : 'Quick Add'}
      </span>
    </button>
  );
}
