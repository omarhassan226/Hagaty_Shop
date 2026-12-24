'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Gift,
  Heart,
  Home,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  User,
  Wand2,
} from 'lucide-react';
import {
  pickLocalized,
  type Locale,
  type PublicCategoryDto,
  type PublicProductDto,
} from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { useCart } from '../../../components/CartProvider';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

type RecipientMode = 'self' | 'her' | 'home' | 'luxury_gift';
type BudgetBand = 'under_250' | '250_500' | '500_1000' | 'any';

export default function SmartFinderPage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const router = useRouter();
  const { addItem } = useCart();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [recipient, setRecipient] = useState<RecipientMode>('her');
  const [budget, setBudget] = useState<BudgetBand>('250_500');
  const [categoryId, setCategoryId] = useState<string>('all');

  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const [categories, setCategories] = useState<PublicCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/products?limit=50&inStock=true`).then((r) => r.json()),
      fetch(`${API_URL}/categories`).then((r) => r.json()),
    ])
      .then(([pJson, cJson]) => {
        if (pJson?.success && Array.isArray(pJson.data?.items)) setProducts(pJson.data.items);
        if (cJson?.success && Array.isArray(cJson.data)) setCategories(cJson.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const recommendations = useMemo(() => {
    const scored = products.map((p) => {
      let score = 50;
      const reasonsAr: string[] = [];
      const reasonsEn: string[] = [];

      // Budget fit
      const price = p.basePrice;
      if (budget === 'under_250' && price <= 250) {
        score += 30;
        reasonsAr.push('مناسب لميزانيتك');
        reasonsEn.push('Fits your budget');
      } else if (budget === '250_500' && price >= 150 && price <= 500) {
        score += 30;
        reasonsAr.push('أنسب قيمة مقابل السعر');
        reasonsEn.push('Best value in range');
      } else if (budget === '500_1000' && price >= 350 && price <= 1000) {
        score += 30;
        reasonsAr.push('فئة مميزة');
        reasonsEn.push('Premium tier');
      } else if (budget === 'any') {
        score += 15;
      } else {
        score -= 15;
      }

      // Category match
      if (categoryId !== 'all' && p.categoryIds.includes(categoryId)) {
        score += 25;
        reasonsAr.push('مطابق للقسم المختار');
        reasonsEn.push('Matches your category');
      }

      // Featured & savings boost
      if (p.isFeatured) {
        score += 10;
        reasonsAr.push('من اختيارات حاجاتي');
        reasonsEn.push('HAGATY Pick');
      }
      if (p.compareAtPrice && p.compareAtPrice > p.basePrice) {
        score += 10;
        reasonsAr.push('عليه عرض حاليًا');
        reasonsEn.push('On offer now');
      }

      // Recipient keyword hint
      const text = `${p.name.ar} ${p.name.en ?? ''} ${p.tags.join(' ')}`.toLowerCase();
      if (recipient === 'home' && /(بيت|مطبخ|تنظيم|home|kitchen)/i.test(text)) {
        score += 15;
      } else if (recipient === 'her' && /(شعر|تجميل|بشرة|إكسسوار|beauty|hair|fashion)/i.test(text)) {
        score += 15;
      }

      return {
        product: p,
        score: Math.min(99, Math.max(40, score)),
        reason: locale === 'ar' ? reasonsAr[0] || 'متوفر للشحن الفوري' : reasonsEn[0] || 'Ready to ship',
      };
    });

    return scored.sort((a, b) => b.score - a.score).slice(0, 6);
  }, [products, budget, categoryId, recipient, locale]);

  function handleQuickAdd(p: PublicProductDto) {
    const firstVar =
      p.hasVariants && p.variants.length > 0
        ? p.variants.find((v) => v.inStock) ?? p.variants[0]
        : undefined;
    addItem({
      itemType: 'product',
      productId: p.id,
      variantId: firstVar?.id,
      quantity: 1,
      nameAr: p.name.ar,
      nameEn: p.name.en,
      variantLabel: firstVar?.labelAr,
      unitPriceHint: firstVar?.priceOverride ?? p.basePrice,
      imageUrl: p.images[0]?.url,
    });
    setAddedId(p.id);
    window.setTimeout(() => setAddedId(null), 1500);
  }

  function addTopThreeAsBox() {
    for (const r of recommendations.slice(0, 3)) {
      handleQuickAdd(r.product);
    }
    router.push(`/${locale}/checkout`);
  }

  return (
    <ClientPageShell locale={locale}>
      <div className="hagaty-container hagaty-page max-w-4xl space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-brand-soft text-brand-dark px-3 py-1 rounded-full">
            <Wand2 className="w-3.5 h-3.5 text-brand-primary" />
            <span>{locale === 'ar' ? 'مساعد حاجاتي الذكي' : 'HAGATY Smart Finder'}</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            {locale === 'ar'
              ? 'محتار تشتري إيه؟ جاوب 3 أسئلة ونرشحلك الأنسب فورًا'
              : 'Not sure what to pick? Answer 3 quick taps for instant matches'}
          </h1>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-2 rounded-full transition-all ${
                step === s
                  ? 'w-10 bg-brand-primary'
                  : step > s
                    ? 'w-6 bg-teal-400'
                    : 'w-6 bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="bg-surface border border-line rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-ink">
                {locale === 'ar' ? '1. بتشتري لمين النهاردة؟' : '1. Who are you shopping for?'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { id: 'self' as const, ar: 'لنفسي (تدليع وتجديد)', en: 'For Myself', Icon: User },
                  { id: 'her' as const, ar: 'هدية لبنت / أخت / صديقة', en: 'Gift for Her', Icon: Heart },
                  { id: 'home' as const, ar: 'تنظيم وتجديد البيت والمطبخ', en: 'Home & Kitchen', Icon: Home },
                  { id: 'luxury_gift' as const, ar: 'مفاجأة وبوكس هدية شيك', en: 'Luxury Gift Surprise', Icon: Gift },
                ].map(({ id, ar, en, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setRecipient(id);
                      setStep(2);
                    }}
                    className={`p-4 rounded-2xl border text-start flex items-center gap-3 transition-all hover:border-brand-primary ${
                      recipient === id ? 'border-brand-primary bg-brand-soft/60' : 'border-line'
                    }`}
                  >
                    <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-primary flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="font-bold text-sm text-ink">
                      {locale === 'ar' ? ar : en}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-ink">
                {locale === 'ar' ? '2. الميزانية التقريبية كام؟' : '2. What is your target budget?'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { id: 'under_250' as const, ar: 'أقل من 250 ج.م', en: 'Under 250 EGP' },
                  { id: '250_500' as const, ar: 'من 250 إلى 500 ج.م', en: '250 – 500 EGP' },
                  { id: '500_1000' as const, ar: 'من 500 إلى 1000 ج.م', en: '500 – 1000 EGP' },
                  { id: 'any' as const, ar: 'ميزانية مفتوحة للأفضل', en: 'Flexible — Show the best' },
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setBudget(b.id);
                      setStep(3);
                    }}
                    className={`p-4 rounded-2xl border text-start font-bold text-sm transition-all hover:border-brand-primary ${
                      budget === b.id ? 'border-brand-primary bg-brand-soft/60 text-brand-dark' : 'border-line text-ink'
                    }`}
                  >
                    {locale === 'ar' ? b.ar : b.en}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-bold text-ink-muted hover:text-brand-primary inline-flex items-center gap-1"
              >
                {locale === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{locale === 'ar' ? 'رجوع' : 'Back'}</span>
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-ink">
                {locale === 'ar' ? '3. أي قسم يهمك أكتر؟' : '3. Preferred category?'}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryId('all');
                    setStep(4);
                  }}
                  className="p-4 rounded-2xl border border-line hover:border-brand-primary font-bold text-sm text-ink text-center"
                >
                  {locale === 'ar' ? '✨ كل الأقسام (فاجئني)' : '✨ All Categories'}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat.id);
                      setStep(4);
                    }}
                    className="p-4 rounded-2xl border border-line hover:border-brand-primary font-bold text-sm text-ink text-center"
                  >
                    {pickLocalized(cat.name, locale)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-xs font-bold text-ink-muted hover:text-brand-primary inline-flex items-center gap-1"
              >
                {locale === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{locale === 'ar' ? 'رجوع' : 'Back'}</span>
              </button>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-ink inline-flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-500" />
                    <span>
                      {locale === 'ar' ? 'أفضل الترشيحات ليك الآن' : 'Your Top Curated Matches'}
                    </span>
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {locale === 'ar'
                      ? 'كل المنتجات دي متوفرة فعليًا في المخزون وجاهزة للتوصيل لجميع محافظات مصر.'
                      : 'All matches are currently in stock and ready for nationwide delivery across Egypt.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-bold border border-line px-3 py-1.5 rounded-full hover:border-brand-primary inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'إعادة الاختيار' : 'Start Over'}</span>
                </button>
              </div>

              {loading ? (
                <div className="py-10 text-center text-sm text-ink-muted flex items-center justify-center gap-2">
                  <Spinner className="w-4 h-4 text-brand-primary" />
                  <span>{locale === 'ar' ? 'جاري التجهيز...' : 'Preparing matches...'}</span>
                </div>
              ) : recommendations.length === 0 ? (
                <div className="py-8 text-center text-sm text-ink-muted">
                  {locale === 'ar' ? 'لا توجد منتجات متاحة حاليًا.' : 'No in-stock products found.'}
                </div>
              ) : (
                <>
                  {recommendations.length >= 3 && (
                    <div className="rounded-2xl bg-brand-soft border border-brand-primary/20 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs sm:text-sm font-bold text-brand-dark">
                        {locale === 'ar'
                          ? '🎁 تقدر تطلب أول 3 ترشيحات مع بعض كبوكس هدية وتاخد خصم 10% تلقائي!'
                          : '🎁 Bundle the top 3 matches together and unlock 10% OFF automatically!'}
                      </div>
                      <button
                        type="button"
                        onClick={addTopThreeAsBox}
                        className="bg-brand-primary hover:bg-brand-dark text-white text-xs font-bold px-4 py-2 rounded-xl inline-flex items-center gap-1.5"
                      >
                        <Gift className="w-4 h-4" />
                        <span>{locale === 'ar' ? 'اطلبهم كبوكس بخصم 10%' : 'Order Top 3 (10% OFF)'}</span>
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {recommendations.map(({ product, score, reason }) => {
                      const title = pickLocalized(product.name, locale);
                      return (
                        <div
                          key={product.id}
                          className="border border-line rounded-2xl overflow-hidden flex flex-col bg-surface hover:border-brand-primary transition-colors"
                        >
                          <Link
                            href={`/${locale}/products/${product.slug}`}
                            className="relative aspect-square bg-slate-100 block"
                          >
                            {product.images[0]?.url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={product.images[0].url}
                                alt={title}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <span className="absolute top-2.5 start-2.5 bg-slate-950/85 text-amber-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                              {score}% {locale === 'ar' ? 'توافق' : 'Match'}
                            </span>
                          </Link>
                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                            <div>
                              <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                                {reason}
                              </span>
                              <Link
                                href={`/${locale}/products/${product.slug}`}
                                className="block font-bold text-sm text-ink mt-1.5 line-clamp-2 hover:text-brand-primary"
                              >
                                {title}
                              </Link>
                              <div className="text-base font-bold text-brand-primary mt-1">
                                {product.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(product)}
                              className="w-full py-2 rounded-xl bg-brand-primary hover:bg-brand-dark text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>
                                {addedId === product.id
                                  ? locale === 'ar'
                                    ? 'تمت الإضافة ✓'
                                    : 'Added ✓'
                                  : locale === 'ar'
                                    ? 'أضف للسلة'
                                    : 'Add to Cart'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </ClientPageShell>
  );
}
