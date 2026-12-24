'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Bot,
  Camera,
  Check,
  Gift,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  X,
} from 'lucide-react';
import {
  pickLocalized,
  type AiConciergeResponseDto,
  type AiCuratedBoxDto,
  type AiStatusDto,
  type Locale,
  type PublicProductDto,
} from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { useCart } from '../../../components/CartProvider';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  response?: AiConciergeResponseDto;
}

const STARTER_PROMPTS_AR = [
  'عايز هدية لعيد ميلاد أختي في حدود 400 جنيه وبتحب الحاجات الشيك',
  'رشحلي حاجات عملية لتنظيم المطبخ والبيت بسعر مناسب',
  'جهّزلي بوكس هدية فاخر بخصم 15% واكتبلي رسالة كارت إهداء',
  'إيه أفضل منتجات العناية بالشعر والتجميل المتوفرة الآن؟',
];

const STARTER_PROMPTS_EN = [
  'Birthday gift for my sister under 400 EGP who loves chic accessories',
  'Practical kitchen & home organizers at a great price',
  'Curate a luxury gift box with 15% OFF and a personalized card message',
  'What are your best in-stock beauty & hair care picks right now?',
];

export default function AiConciergePage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const router = useRouter();
  const { addItem, setGiftCard } = useCart();

  const [status, setStatus] = useState<AiStatusDto | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [budget, setBudget] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<
    'image/jpeg' | 'image/png' | 'image/webp' | undefined
  >(undefined);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`${API_URL}/ai/status`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data) setStatus(json.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, sending]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(
        locale === 'ar'
          ? 'يرجى اختيار ملف صورة صالح'
          : 'Please select a valid image file',
      );
      return;
    }
    setError(null);
    // Compress & resize mobile camera photos on canvas (max 1024px JPEG ~120KB)
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          setImageBase64(compressed);
          setImageMimeType('image/jpeg');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback to raw FileReader if browser can't draw image on canvas
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImageBase64(reader.result);
          setImageMimeType('image/jpeg');
        }
      };
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  }

  async function sendPrompt(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    if (!text && !imageBase64) return;
    if (sending) return;

    setError(null);
    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text:
        text ||
        (locale === 'ar'
          ? 'حلل هذه الصورة ورشحلي أقرب منتجات مناسبة من حاجاتي'
          : 'Analyze this photo and recommend the best matching HAGATY items'),
      imagePreview: imageBase64,
    };

    const historyPayload = turns.slice(-6).map((t) => ({
      role: t.role,
      text: t.text.slice(0, 500),
    }));

    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    const attachedImg = imageBase64;
    const attachedMime = imageMimeType;
    setImageBase64(undefined);
    setImageMimeType(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSending(true);

    try {
      const res = await fetch(`${API_URL}/ai/concierge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          locale,
          budgetEgp: budget ? Number(budget) : undefined,
          imageBase64: attachedImg,
          imageMimeType: attachedMime,
          history: historyPayload,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(
          json?.error?.message ||
            (locale === 'ar' ? 'تعذر التواصل مع المستشار الذكي' : 'AI request failed'),
        );
        return;
      }
      const data = json.data as AiConciergeResponseDto;
      setTurns((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          response: data,
        },
      ]);
    } catch {
      setError(
        locale === 'ar'
          ? 'تعذر الاتصال بالخادم، تأكد من تشغيل الـ API'
          : 'Network error — please ensure the API server is running',
      );
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt();
  }

  function handleAddSingle(p: PublicProductDto) {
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
    setAddedProductId(p.id);
    window.setTimeout(() => setAddedProductId(null), 1500);
  }

  function handleOrderCuratedBox(box: AiCuratedBoxDto) {
    for (const p of box.items) {
      handleAddSingle(p);
    }
    setGiftCard({
      giftWrap: true,
      giftRecipientName: '',
      giftCardMessage: box.suggestedGiftCardMessage || '',
      giftCardTheme: box.suggestedGiftTheme || 'rose_gold',
    });
    router.push(`/${locale}/checkout`);
  }

  const starters = locale === 'ar' ? STARTER_PROMPTS_AR : STARTER_PROMPTS_EN;

  return (
    <ClientPageShell locale={locale}>
      <div className="hagaty-container hagaty-page max-w-5xl space-y-5">
        {/* Luxury AI Studio Header */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white p-6 sm:p-8 shadow-md border border-teal-800/40">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-teal-500/20 border border-teal-400/30 text-teal-200 px-3 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {status
                      ? locale === 'ar'
                        ? status.engineLabelAr
                        : status.engineLabelEn
                      : locale === 'ar'
                        ? 'مستشار التسوق الذكي — HAGATY AI'
                        : 'HAGATY AI Shopping Concierge'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/10 text-slate-200 px-2.5 py-1 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {locale === 'ar'
                      ? 'دقة 100% — مربوط بالمخزون والأسعار الحقيقية'
                      : '100% Grounded in Real Live Inventory'}
                  </span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
                <Bot className="w-7 h-7 text-amber-300 shrink-0" />
                <span>
                  {locale === 'ar'
                    ? 'مستشار حاجاتي الذكي والبحث بالصورة'
                    : 'HAGATY AI Personal Shopper & Visual Stylist'}
                </span>
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                {locale === 'ar'
                  ? 'احكيلي بتدور على إيه بالعامية المصرية أو ارفع صورة لأي ستايل/هدية تعجبك — هحلل ذوقك وميزانيتك وأرشحلك أدق المنتجات المتوفرة وأجهزلك بوكس هدية بخصم حتى 15% وكارت إهداء مكتوب مخصوص ليك!'
                  : 'Describe what you need in natural language or upload any inspiration photo — I will analyze your style & budget, match real in-stock items, and craft a discounted Gift Box with a custom card!'}
              </p>
            </div>
          </div>
        </section>

        {/* Main Chat Studio */}
        <section className="bg-surface border border-line rounded-3xl shadow-sm overflow-hidden flex flex-col min-h-[520px]">
          <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[68vh]">
            {turns.length === 0 ? (
              <div className="py-6 space-y-6 text-center max-w-2xl mx-auto">
                <div className="w-14 h-14 rounded-2xl bg-brand-soft text-brand-primary flex items-center justify-center mx-auto shadow-sm">
                  <Sparkles className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-ink">
                    {locale === 'ar'
                      ? 'ابدأ بسؤال سريع أو ارفع صورة من زر الكاميرا تحت'
                      : 'Start with a quick prompt or upload a photo below'}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {locale === 'ar'
                      ? 'جرّب واحدة من الأفكار دي بضغطة واحدة:'
                      : 'Try one of these instant prompts:'}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-start">
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendPrompt(prompt)}
                      className="p-3.5 rounded-2xl border border-line bg-surface-muted/60 hover:bg-brand-soft/60 hover:border-brand-primary text-xs sm:text-sm font-semibold text-ink transition-all text-start"
                    >
                      ✨ {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col gap-3 ${
                    turn.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {/* Bubble */}
                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                      turn.role === 'user'
                        ? 'bg-brand-primary text-white rounded-be-sm'
                        : 'bg-surface-muted border border-line text-ink rounded-bs-sm'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-80">
                      {turn.role === 'user' ? (
                        <>
                          <User className="w-3.5 h-3.5" />
                          <span>{locale === 'ar' ? 'أنت' : 'You'}</span>
                        </>
                      ) : (
                        <>
                          <Bot className="w-3.5 h-3.5 text-brand-primary" />
                          <span>
                            {locale === 'ar' ? 'مستشار حاجاتي الذكي' : 'HAGATY AI Concierge'}
                          </span>
                          {turn.response && (
                            <span className="ms-1 text-[10px] px-2 py-0.5 rounded-full bg-brand-soft text-brand-dark">
                              {turn.response.engine === 'gemini' ? 'Gemini AI' : 'Live Catalog AI'}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {turn.imagePreview && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={turn.imagePreview}
                        alt="Uploaded style inspiration"
                        className="w-36 h-36 rounded-xl object-cover border border-white/20"
                      />
                    )}

                    <p>{turn.text}</p>

                    {turn.response?.visualAnalysis && (
                      <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-xl p-2.5 text-xs">
                        <span className="font-bold">
                          {locale === 'ar' ? 'تحليل الصورة الذكي: ' : 'Visual Style Analysis: '}
                        </span>
                        {turn.response.visualAnalysis}
                      </div>
                    )}
                  </div>

                  {/* Verified Real Recommendations */}
                  {turn.response && turn.response.recommendations.length > 0 && (
                    <div className="w-full space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {turn.response.recommendations.map(({ product, matchScore, reason }) => {
                          const title = pickLocalized(product.name, locale);
                          return (
                            <div
                              key={product.id}
                              className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col hover:border-brand-primary transition-colors shadow-sm"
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
                                <span className="absolute top-2 start-2 bg-slate-950/85 text-amber-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  {matchScore}% {locale === 'ar' ? 'دقة' : 'Match'}
                                </span>
                              </Link>
                              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                                <div className="space-y-1">
                                  <Link
                                    href={`/${locale}/products/${product.slug}`}
                                    className="font-bold text-xs sm:text-sm text-ink line-clamp-2 hover:text-brand-primary"
                                  >
                                    {title}
                                  </Link>
                                  <p className="text-[11px] text-teal-700 font-medium leading-snug">
                                    {reason}
                                  </p>
                                  <div className="text-sm font-bold text-brand-primary pt-0.5">
                                    {product.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={!product.inStock}
                                  onClick={() => handleAddSingle(product)}
                                  className="w-full py-2 rounded-xl bg-brand-primary hover:bg-brand-dark disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                                >
                                  {addedProductId === product.id ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {addedProductId === product.id
                                      ? locale === 'ar' ? 'تمت الإضافة' : 'Added'
                                      : locale === 'ar' ? 'أضف للسلة' : 'Add to Cart'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* AI Curated Gift Box */}
                      {turn.response.curatedBox && (
                        <div className="rounded-3xl bg-gradient-to-br from-brand-soft via-amber-50/60 to-surface border border-teal-200 p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h3 className="font-bold text-base text-brand-dark inline-flex items-center gap-2">
                                <Gift className="w-5 h-5 text-amber-600" />
                                <span>{turn.response.curatedBox.title}</span>
                              </h3>
                              <p className="text-xs text-ink-muted mt-0.5">
                                {turn.response.curatedBox.subtitle}
                              </p>
                            </div>
                            <div className="text-end">
                              <div className="text-xs line-through text-slate-400">
                                {turn.response.curatedBox.rawSubtotal}{' '}
                                {locale === 'ar' ? 'ج.م' : 'EGP'}
                              </div>
                              <div className="text-xl font-bold text-brand-primary">
                                {turn.response.curatedBox.finalTotal}{' '}
                                <span className="text-xs">{locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            {turn.response.curatedBox.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-2 bg-surface border border-line rounded-xl p-2 shrink-0"
                              >
                                {item.images[0]?.url && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={item.images[0].url}
                                    alt={item.name.ar}
                                    className="w-10 h-10 rounded-lg object-cover"
                                  />
                                )}
                                <div className="text-xs max-w-[140px]">
                                  <div className="font-bold text-ink truncate">
                                    {pickLocalized(item.name, locale)}
                                  </div>
                                  <div className="text-brand-primary font-semibold">
                                    {item.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          {turn.response.curatedBox.suggestedGiftCardMessage && (
                            <div className="bg-surface/90 border border-amber-200 rounded-2xl p-3 text-xs text-slate-700">
                              <span className="font-bold text-amber-800">
                                💌 {locale === 'ar' ? 'رسالة كارت الإهداء المقترحة: ' : 'Suggested Gift Card: '}
                              </span>
                              “{turn.response.curatedBox.suggestedGiftCardMessage}”
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                              <span className="bg-emerald-100 px-2.5 py-1 rounded-full">
                                {locale === 'ar'
                                  ? `توفير ${turn.response.curatedBox.bundleDiscount} ج.م`
                                  : `Save ${turn.response.curatedBox.bundleDiscount} EGP`}
                              </span>
                              {turn.response.curatedBox.freeShippingUnlocked && (
                                <span className="inline-flex items-center gap-1 bg-teal-100 text-teal-800 px-2.5 py-1 rounded-full">
                                  <Truck className="w-3.5 h-3.5" />
                                  <span>{locale === 'ar' ? 'شحن مجاني!' : 'FREE Shipping!'}</span>
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOrderCuratedBox(turn.response!.curatedBox!)}
                              className="bg-brand-primary hover:bg-brand-dark text-white text-xs sm:text-sm font-bold px-5 py-2.5 rounded-2xl inline-flex items-center gap-2 shadow-sm transition-colors"
                            >
                              <Gift className="w-4 h-4" />
                              <span>
                                {locale === 'ar'
                                  ? 'اطلب البوكس الكامل بكارت الإهداء'
                                  : 'Order Complete Box with Gift Card'}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Follow-Up Chips */}
                      {turn.response.followUpSuggestions.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {turn.response.followUpSuggestions.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => void sendPrompt(s)}
                              className="text-xs font-semibold px-3 py-1.5 rounded-full border border-line bg-surface hover:border-brand-primary hover:bg-brand-soft/50 text-ink transition-colors"
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="inline-flex items-center gap-2 bg-surface-muted border border-line rounded-2xl px-4 py-2.5 text-xs font-semibold text-ink-muted">
                <Spinner className="w-4 h-4 text-brand-primary" />
                <span>
                  {locale === 'ar'
                    ? 'المستشار الذكي يحلل طلبك ومخزون حاجاتي الحقيقي...'
                    : 'Analyzing your request against live HAGATY inventory...'}
                </span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer Footer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-line bg-surface-muted/70 p-3 sm:p-4 space-y-2.5"
          >
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold px-3 py-2 rounded-xl">
                {error}
              </div>
            )}

            {imageBase64 && (
              <div className="inline-flex items-center gap-2 bg-surface border border-line rounded-xl p-1.5 pe-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageBase64}
                  alt="Attached preview"
                  className="w-10 h-10 rounded-lg object-cover"
                />
                <span className="text-xs font-semibold text-ink">
                  {locale === 'ar' ? 'صورة مرفقة للتحليل الذكي' : 'Photo attached for AI analysis'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(undefined);
                    setImageMimeType(undefined);
                  }}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={locale === 'ar' ? 'ارفع صورة للبحث بالستايل' : 'Upload inspiration photo'}
                className="w-10 h-10 rounded-xl border border-line bg-surface hover:border-brand-primary hover:text-brand-primary text-ink flex items-center justify-center shrink-0 transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>

              <input
                type="number"
                min={50}
                max={50000}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder={locale === 'ar' ? 'ميزانية (ج.م)' : 'Budget (EGP)'}
                className="w-28 sm:w-32 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              />

              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'اكتب طلبك بالعامية أو ارفع صورة...'
                    : 'Ask anything or upload a style photo...'
                }
                className="flex-1 min-w-[180px] rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              />

              <button
                type="submit"
                disabled={sending || (!input.trim() && !imageBase64)}
                className="bg-brand-primary hover:bg-brand-dark disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl text-sm inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {sending ? (
                  <Spinner className="w-4 h-4 text-white" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">{locale === 'ar' ? 'اسأل AI' : 'Ask AI'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </ClientPageShell>
  );
}
