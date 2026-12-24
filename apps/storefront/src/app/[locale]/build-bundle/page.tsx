'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Check,
  Gift,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  pickLocalized,
  type GiftCardTheme,
  type Locale,
  type PublicCategoryDto,
  type PublicProductDto,
} from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { useCart } from '../../../components/CartProvider';
import { Spinner } from '../../../components/Spinner';
import { LuxuryLazyImage } from '../../../components/LuxuryMotion';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

const CARD_THEMES: Record<
  GiftCardTheme,
  { labelAr: string; labelEn: string; bg: string; accent: string; border: string }
> = {
  rose_gold: {
    labelAr: 'روز جولد فاخر',
    labelEn: 'Rose Gold',
    bg: 'bg-gradient-to-br from-rose-50 via-amber-50 to-rose-100 text-rose-950',
    accent: 'text-rose-700',
    border: 'border-rose-200',
  },
  emerald: {
    labelAr: 'زمردي حاجاتي',
    labelEn: 'HAGATY Emerald',
    bg: 'bg-gradient-to-br from-teal-900 via-emerald-900 to-slate-950 text-white',
    accent: 'text-teal-300',
    border: 'border-teal-700',
  },
  midnight: {
    labelAr: 'ليلي ذهبي',
    labelEn: 'Midnight Gold',
    bg: 'bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950 text-amber-50',
    accent: 'text-amber-300',
    border: 'border-amber-500/40',
  },
};

export default function BuildBundlePage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const router = useRouter();
  const { addItem, setGiftCard } = useCart();

  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const [categories, setCategories] = useState<PublicCategoryDto[]>([]);
  const [activeCat, setActiveCat] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<Array<{ product: PublicProductDto; qty: number }>>([]);
  const [giftWrap, setGiftWrap] = useState(true);
  const [recipientName, setRecipientName] = useState('');
  const [cardMessage, setCardMessage] = useState('');
  const [cardTheme, setCardTheme] = useState<GiftCardTheme>('rose_gold');
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/products?limit=50&inStock=true`).then((r) => r.json()),
      fetch(`${API_URL}/categories`).then((r) => r.json()),
    ])
      .then(([pJson, cJson]) => {
        if (pJson?.success && Array.isArray(pJson.data?.items)) {
          setProducts(pJson.data.items);
        }
        if (cJson?.success && Array.isArray(cJson.data)) {
          setCategories(cJson.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredProducts = useMemo(() => {
    if (activeCat === 'all') return products;
    return products.filter((p) => p.categoryIds.includes(activeCat));
  }, [products, activeCat]);

  const totalUnits = selected.reduce((sum, s) => sum + s.qty, 0);
  const rawSubtotal = selected.reduce((sum, s) => sum + s.product.basePrice * s.qty, 0);
  const tierPct = totalUnits >= 4 ? 15 : totalUnits >= 3 ? 10 : 0;
  const discountAmount = Math.round((rawSubtotal * tierPct) / 100);
  const finalTotal = Math.max(0, rawSubtotal - discountAmount);
  const progressPct = Math.min(100, Math.round((totalUnits / 4) * 100));

  function incrementProduct(product: PublicProductDto) {
    setSelected((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: Math.min(10, i.qty + 1) } : i,
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  }

  function decrementProduct(productId: string) {
    setSelected((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0),
    );
  }

  function handleAddBoxToCart() {
    if (selected.length === 0) return;
    setCommitting(true);
    for (const entry of selected) {
      const firstActiveVariant =
        entry.product.hasVariants && entry.product.variants.length > 0
          ? entry.product.variants.find((v) => v.inStock) ?? entry.product.variants[0]
          : undefined;
      addItem({
        itemType: 'product',
        productId: entry.product.id,
        variantId: firstActiveVariant?.id,
        quantity: entry.qty,
        nameAr: entry.product.name.ar,
        nameEn: entry.product.name.en,
        variantLabel: firstActiveVariant?.labelAr,
        unitPriceHint: firstActiveVariant?.priceOverride ?? entry.product.basePrice,
        imageUrl: entry.product.images[0]?.url,
      });
    }
    setGiftCard({
      giftWrap,
      giftRecipientName: recipientName.trim(),
      giftCardMessage: cardMessage.trim(),
      giftCardTheme: cardTheme,
    });
    router.push(`/${locale}/checkout`);
  }

  const activeTheme = CARD_THEMES[cardTheme];

  return (
    <ClientPageShell locale={locale}>
      <div className="hagaty-container hagaty-page space-y-6">
        {/* Hero Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-brand-dark via-brand-primary to-teal-700 text-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/15 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {locale === 'ar'
                    ? 'تجربة حصرية في حاجاتي — خصم تلقائي حتى 15%'
                    : 'Exclusive to HAGATY — Auto Discount up to 15%'}
                </span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
                <Gift className="w-7 h-7 text-amber-300 shrink-0" />
                <span>
                  {locale === 'ar' ? 'صمّم بوكس هديتك بنفسك' : 'Build Your Own Gift Box'}
                </span>
              </h1>
              <p className="text-teal-50/90 text-sm">
                {locale === 'ar'
                  ? 'اختر 3 منتجات واحصل على خصم فوري 10%، أو 4 منتجات فأكثر لخصم 15% + كارت إهداء فاخر برسالتك الخاصة!'
                  : 'Pick 3 items for an instant 10% off, or 4+ items for 15% off + a luxury personalized gift card!'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs shrink-0">
              <div className={`px-3 py-2 rounded-2xl border ${totalUnits >= 3 ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold' : 'bg-white/10 border-white/20'}`}>
                3 {locale === 'ar' ? 'قطع = 10% خصم' : 'items = 10% OFF'}
              </div>
              <div className={`px-3 py-2 rounded-2xl border ${totalUnits >= 4 ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold' : 'bg-white/10 border-white/20'}`}>
                4+ {locale === 'ar' ? 'قطع = 15% خصم' : 'items = 15% OFF'}
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Product Picker */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveCat('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-colors ${
                  activeCat === 'all'
                    ? 'bg-brand-primary text-white border-brand-primary'
                    : 'bg-surface border-line text-ink-muted hover:border-brand-primary'
                }`}
              >
                {locale === 'ar' ? 'كل المنتجات المتاحة' : 'All In-Stock'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-colors ${
                    activeCat === cat.id
                      ? 'bg-brand-primary text-white border-brand-primary'
                      : 'bg-surface border-line text-ink-muted hover:border-brand-primary'
                  }`}
                >
                  {pickLocalized(cat.name, locale)}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="bg-surface border border-line rounded-2xl p-10 text-center text-sm text-ink-muted flex items-center justify-center gap-2">
                <Spinner className="w-4 h-4 text-brand-primary" />
                <span>{locale === 'ar' ? 'جاري تحميل المنتجات...' : 'Loading products...'}</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {filteredProducts.map((product) => {
                  const chosen = selected.find((s) => s.product.id === product.id);
                  const title = pickLocalized(product.name, locale);
                  return (
                    <div
                      key={product.id}
                      className={`group hagaty-luxury-card bg-surface border rounded-2xl overflow-hidden flex flex-col transition-all ${
                        chosen
                          ? 'border-brand-primary ring-2 ring-brand-primary/20 shadow-sm'
                          : 'border-line hover:border-brand-primary/60'
                      }`}
                    >
                      <div className="relative aspect-square w-full bg-slate-100 overflow-hidden shrink-0">
                        {product.images[0]?.url ? (
                          <LuxuryLazyImage
                            src={product.images[0].url}
                            alt={title}
                            hoverSrc={product.images[1]?.url}
                            sizes="(max-width: 640px) 50vw, 25vw"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                            HAGATY
                          </div>
                        )}
                        {chosen && (
                          <span className="absolute top-2 start-2 z-10 bg-brand-primary text-white text-xs font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm">
                            <Check className="w-3 h-3" />
                            <span>×{chosen.qty}</span>
                          </span>
                        )}
                      </div>
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <div className="font-bold text-xs sm:text-sm text-ink line-clamp-2">
                            {title}
                          </div>
                          <div className="text-brand-primary font-bold text-sm mt-1">
                            {product.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                          </div>
                        </div>

                        {chosen ? (
                          <div className="flex items-center justify-between bg-brand-soft rounded-xl p-1">
                            <button
                              type="button"
                              onClick={() => decrementProduct(product.id)}
                              className="w-7 h-7 rounded-lg bg-surface text-ink flex items-center justify-center hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-bold text-brand-dark">
                              {chosen.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => incrementProduct(product)}
                              className="w-7 h-7 rounded-lg bg-brand-primary text-white flex items-center justify-center hover:bg-brand-dark"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => incrementProduct(product)}
                            className="w-full py-2 rounded-xl bg-surface-muted hover:bg-brand-primary hover:text-white text-ink text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{locale === 'ar' ? 'أضف للبوكس' : 'Add to Box'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sticky Live Gift Box Summary & Card Designer */}
          <aside className="bg-surface border border-line rounded-3xl p-5 space-y-4 lg:sticky lg:top-24 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-ink inline-flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-brand-primary" />
                <span>{locale === 'ar' ? 'محتويات بوكس هديتك' : 'Your Gift Box'}</span>
              </h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-brand-soft text-brand-dark">
                {totalUnits} {locale === 'ar' ? 'قطعة' : 'items'}
              </span>
            </div>

            {/* Discount Tier Progress */}
            <div className="bg-surface-muted rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-ink">
                  {totalUnits < 3
                    ? locale === 'ar'
                      ? `أضف ${3 - totalUnits} قطعة لفتح خصم 10%`
                      : `Add ${3 - totalUnits} more for 10% OFF`
                    : totalUnits === 3
                      ? locale === 'ar'
                        ? '🎉 خصم 10% مفعّل! أضف قطعة لخصم 15%'
                        : '🎉 10% OFF unlocked! Add 1 for 15% OFF'
                      : locale === 'ar'
                        ? '✨ مبروك! تم فتح أقصى خصم 15%'
                        : '✨ Maximum 15% OFF unlocked!'}
                </span>
                <span className="text-brand-primary font-bold">{tierPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-primary to-amber-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Selected Items */}
            {selected.length === 0 ? (
              <div className="border border-dashed border-line rounded-2xl p-6 text-center text-xs text-ink-muted">
                {locale === 'ar'
                  ? 'اختر المنتجات من القائمة لبناء البوكس الخاص بك'
                  : 'Select products from the left to fill your custom box'}
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pe-1">
                {selected.map(({ product, qty }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-2 text-xs bg-surface-muted/60 rounded-xl p-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {product.images[0]?.url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.images[0].url}
                          alt={product.name.ar}
                          className="w-9 h-9 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-ink truncate">
                          {pickLocalized(product.name, locale)}
                        </div>
                        <div className="text-ink-muted">
                          {qty} × {product.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => decrementProduct(product.id)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Luxury Gift Card Designer */}
            <div className="border-t border-line pt-4 space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => setGiftWrap(e.target.checked)}
                />
                <Gift className="w-4 h-4 text-amber-500" />
                <span>
                  {locale === 'ar'
                    ? 'إضافة كارت إهداء فاخر وتغليف هدايا (مجانًا)'
                    : 'Include Luxury Gift Card & Wrapping (Free)'}
                </span>
              </label>

              {giftWrap && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    {(Object.keys(CARD_THEMES) as GiftCardTheme[]).map((themeKey) => (
                      <button
                        key={themeKey}
                        type="button"
                        onClick={() => setCardTheme(themeKey)}
                        className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                          cardTheme === themeKey
                            ? 'border-brand-primary bg-brand-soft text-brand-dark'
                            : 'border-line text-ink-muted'
                        }`}
                      >
                        {locale === 'ar'
                          ? CARD_THEMES[themeKey].labelAr
                          : CARD_THEMES[themeKey].labelEn}
                      </button>
                    ))}
                  </div>

                  <input
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    maxLength={80}
                    placeholder={locale === 'ar' ? 'اسم المُهدى إليه (مثلاً: سارة)' : 'Recipient name'}
                    className="w-full border border-line rounded-xl px-3 py-2 text-xs bg-surface"
                  />
                  <textarea
                    rows={2}
                    value={cardMessage}
                    onChange={(e) => setCardMessage(e.target.value)}
                    maxLength={280}
                    placeholder={
                      locale === 'ar'
                        ? 'اكتب رسالتك اللي هنطبعها على الكارت...'
                        : 'Write your personal gift message...'
                    }
                    className="w-full border border-line rounded-xl px-3 py-2 text-xs bg-surface"
                  />

                  {/* Live Printed Card Preview */}
                  <div
                    className={`rounded-2xl border p-4 space-y-1.5 shadow-inner transition-all ${activeTheme.bg} ${activeTheme.border}`}
                  >
                    <div className={`text-[10px] font-bold tracking-widest uppercase ${activeTheme.accent}`}>
                      HAGATY GIFT CARD ✨
                    </div>
                    <div className="text-xs font-bold">
                      {recipientName.trim()
                        ? `${locale === 'ar' ? 'إلى' : 'To'}: ${recipientName.trim()}`
                        : locale === 'ar'
                          ? 'إلى أغلى الناس'
                          : 'To Someone Special'}
                    </div>
                    <p className="text-xs opacity-90 leading-relaxed min-h-[28px]">
                      {cardMessage.trim() ||
                        (locale === 'ar'
                          ? 'هدية مختارة بعناية خصيصًا لك من حاجاتي.'
                          : 'A thoughtfully curated gift just for you from HAGATY.')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="border-t border-line pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>{locale === 'ar' ? 'قيمة المنتجات' : 'Items Value'}</span>
                <span>{rawSubtotal} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>
                    {locale === 'ar' ? `خصم البوكس (${tierPct}%)` : `Box Discount (${tierPct}%)`}
                  </span>
                  <span>-{discountAmount} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base text-brand-primary pt-1 border-t border-line">
                <span>{locale === 'ar' ? 'إجمالي البوكس' : 'Box Total'}</span>
                <span>{finalTotal} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={selected.length === 0 || committing}
              onClick={handleAddBoxToCart}
              className="w-full bg-brand-primary hover:bg-brand-dark disabled:opacity-50 text-white font-bold py-3 rounded-2xl text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              {committing ? (
                <Spinner className="w-4 h-4 text-white" />
              ) : (
                <ShoppingBag className="w-4 h-4" />
              )}
              <span>
                {locale === 'ar' ? 'أضف البوكس للسلة وكمّل الطلب' : 'Add Box & Proceed to Checkout'}
              </span>
            </button>
          </aside>
        </div>
      </div>
    </ClientPageShell>
  );
}
