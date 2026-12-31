'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, Copy, Gift, RefreshCw, Share2, TicketPercent, Truck } from 'lucide-react';
import {
  CANAL_GOVERNORATE_LABELS_AR,
  type CanalGovernorate,
  type CheckoutQuoteDto,
  type GiftCardTheme,
  type Locale,
  type PaymentMethod,
} from '@hagaty/shared-types';
import { useCart } from '../../../components/CartProvider';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { StoreImageUploader } from '../../../components/ImageUploader';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { Spinner } from '../../../components/Spinner';
import {
  PaymentMethodSelector,
  type PublicPaymentConfig,
} from '../../../components/PaymentMethodSelector';
import { getAnonymousSessionId, trackEvent } from '../../../lib/tracker';
import { fieldBorderClass, validateCheckoutFields } from '../../../lib/live-validation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

interface DeliveryZonePublic {
  governorate: CanalGovernorate;
  areas: string[];
  customerShippingFee: number;
  estimatedDeliveryTextAr: string;
}

interface OrderConfirmation {
  orderNumber: string;
  trackingToken?: string;
  grandTotal: number;
  shippingFee: number;
  subtotal: number;
  estimatedDeliveryTextAr?: string;
}

export default function CheckoutPage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { items, clearCart, attribution, giftCard, setGiftCard } = useCart();
  const { user, refreshAuth } = useCustomerAuth();

  const [zones, setZones] = useState<DeliveryZonePublic[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig>({
    vodafoneCashNumber: '01066035716',
    instapayNumber: '01066035716',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [governorate, setGovernorate] = useState<CanalGovernorate>('Ismailia');
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('');
  const [apartment, setApartment] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [customerAttachmentUrl, setCustomerAttachmentUrl] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emailUpdatesOptIn, setEmailUpdatesOptIn] = useState(true);
  const [acceptedPolicies, setAcceptedPolicies] = useState(true);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [verifiedClicks, setVerifiedClicks] = useState(0);
  const [refreshingRef, setRefreshingRef] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  async function refreshReferralStatus(code: string) {
    if (!code) return;
    setRefreshingRef(true);
    try {
      const res = await fetch(`${API_URL}/referrals/${encodeURIComponent(code)}`);
      const json = await res.json();
      if (json?.success && json.data) {
        setVerifiedClicks(Number(json.data.uniqueClicks || 0));
      }
    } catch {
      // ignore
    } finally {
      setRefreshingRef(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function initReferral() {
      try {
        const savedCode = window.localStorage.getItem('hagaty_my_referral_code_v1');
        if (savedCode) {
          if (active) setReferralCode(savedCode);
          await refreshReferralStatus(savedCode);
          return;
        }
        const res = await fetch(`${API_URL}/referrals/create`, { method: 'POST' });
        const json = await res.json();
        if (active && json?.success && json.data?.code) {
          setReferralCode(json.data.code);
          setVerifiedClicks(Number(json.data.uniqueClicks || 0));
          window.localStorage.setItem('hagaty_my_referral_code_v1', json.data.code);
        }
      } catch {
        // ignore
      }
    }
    void initReferral();
    return () => {
      active = false;
    };
  }, []);

  // Poll server every 8s while < 5 verified friends so unlock happens live automatically
  useEffect(() => {
    if (!referralCode || verifiedClicks >= 5) return;
    const timer = window.setInterval(() => {
      void refreshReferralStatus(referralCode);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [referralCode, verifiedClicks]);

  const personalReferralUrl =
    typeof window !== 'undefined' && referralCode
      ? `${window.location.origin}/${locale}?ref=${referralCode}`
      : `https://hagaty.shop/${locale}${referralCode ? `?ref=${referralCode}` : ''}`;

  function openSocialShare(platform: 'whatsapp' | 'facebook' | 'telegram' | 'x' | 'copy') {
    const msg =
      locale === 'ar'
        ? `اكتشفت متجر حاجاتي HAGATY لمنتجات الجمال والبيت والهدايا في مصر — افتح الرابط وشوفه!`
        : `Check out HAGATY curated store in Egypt — open my link!`;
    if (platform === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${msg} ${personalReferralUrl}`)}`, '_blank', 'noopener');
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(personalReferralUrl)}`, '_blank', 'noopener');
    } else if (platform === 'telegram') {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(personalReferralUrl)}&text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    } else if (platform === 'x') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}&url=${encodeURIComponent(personalReferralUrl)}`, '_blank', 'noopener');
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(`${msg} ${personalReferralUrl}`);
    }
    setShareToast(
      locale === 'ar'
        ? 'تم فتح المشاركة! العداد سيزيد تلقائيًا بمجرد أن يفتح أصدقاؤك الرابط من أجهزتهم.'
        : 'Link ready! The counter updates automatically as each unique friend opens your link.',
    );
    window.setTimeout(() => setShareToast(null), 4000);
  }

  const checkoutErrors = validateCheckoutFields({ name, phone, area, street });
  const hasCheckoutErrors = Object.keys(checkoutErrors).length > 0;
  const showField = (k: keyof typeof checkoutErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  const [quickPassword, setQuickPassword] = useState('');
  const [quickRegistering, setQuickRegistering] = useState(false);
  const [quickRegMsg, setQuickRegMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      if (!name) setName(user.name);
      if (!phone) setPhone(user.phone);
      if (!email && user.email) setEmail(user.email);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const [quote, setQuote] = useState<CheckoutQuoteDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  // Unique idempotency key per checkout session to prevent duplicate orders
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `idem_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  );

  useEffect(() => {
    if (items.length > 0) {
      trackEvent('begin_checkout', {
        value: items.reduce((s, i) => s + i.unitPriceHint * i.quantity, 0),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/store-settings/public`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data?.paymentConfig) {
          setPaymentConfig(json.data.paymentConfig);
        }
        if (json?.success && Array.isArray(json.data?.deliveryZones)) {
          setZones(json.data.deliveryZones);
          const first = json.data.deliveryZones[0];
          if (first) {
            setGovernorate(first.governorate);
            if (first.areas[0]) setArea(first.areas[0]);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (items.length === 0) return;
    fetch(`${API_URL}/checkout/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        governorate,
        couponCode: appliedCoupon || undefined,
        referralCode: referralCode || undefined,
        items: items.map((i) => ({
          itemType: i.itemType,
          productId: i.productId,
          variantId: i.variantId,
          bundleId: i.bundleId,
          quantity: i.quantity,
        })),
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success) setQuote(json.data);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, governorate, appliedCoupon, referralCode, verifiedClicks]);

  const currentZone = zones.find((z) => z.governorate === governorate);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({ name: true, phone: true, area: true, street: true });
    if (hasCheckoutErrors) {
      setError(locale === 'ar' ? 'يرجى تصحيح الحقول المحددة باللون الأحمر أولًا' : 'Please fix the highlighted fields');
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          items: items.map((i) => ({
            itemType: i.itemType,
            productId: i.productId,
            variantId: i.variantId,
            bundleId: i.bundleId,
            quantity: i.quantity,
          })),
          customer: { name, phone, email: email.trim() || undefined },
          deliveryAddress: {
            governorate,
            area,
            street,
            building: building || undefined,
            floor: floor || undefined,
            apartment: apartment || undefined,
            deliveryNotes: deliveryNotes || undefined,
          },
          acceptedPolicies,
          couponCode: quote?.appliedCouponCode || undefined,
          referralCode: referralCode || undefined,
          customerAttachmentUrl: customerAttachmentUrl || undefined,
          paymentMethod,
          paymentProofUrl: paymentMethod !== 'cod' ? paymentProofUrl || undefined : undefined,
          paymentReference: paymentMethod !== 'cod' ? paymentReference || undefined : undefined,
          giftWrap: giftCard.giftWrap || undefined,
          giftRecipientName: giftCard.giftWrap ? giftCard.giftRecipientName || undefined : undefined,
          giftCardMessage: giftCard.giftWrap ? giftCard.giftCardMessage || undefined : undefined,
          giftCardTheme: giftCard.giftWrap ? giftCard.giftCardTheme : undefined,
          emailUpdatesOptIn: Boolean(emailUpdatesOptIn && email.trim()),
          visitorSessionId: getAnonymousSessionId() || undefined,
          attribution,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'تعذر إتمام الطلب، يرجى مراجعة البيانات');
        return;
      }
      setConfirmation(json.data);
      clearCart();
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickRegister(e: FormEvent) {
    e.preventDefault();
    setQuickRegistering(true);
    setQuickRegMsg(null);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, phone, password: quickPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setQuickRegMsg(json?.error?.message || 'تعذر إنشاء الحساب');
        return;
      }
      await refreshAuth();
      setQuickRegMsg(
        locale === 'ar'
          ? 'تم إنشاء حسابك وربط هذا الطلب به بنجاح ✓ ستصلك إشعارات فورية بكل تحديث!'
          : 'Account created & linked to this order ✓ You will now receive live notifications!',
      );
    } catch {
      setQuickRegMsg('تعذر الاتصال بالخادم');
    } finally {
      setQuickRegistering(false);
    }
  }

  if (confirmation) {
    const trackHref = confirmation.trackingToken
      ? `/${locale}/track?order=${encodeURIComponent(confirmation.orderNumber)}&token=${encodeURIComponent(confirmation.trackingToken)}`
      : `/${locale}/track?order=${encodeURIComponent(confirmation.orderNumber)}`;

    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-surface border border-emerald-200 rounded-3xl p-8 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 font-bold text-2xl mx-auto flex items-center justify-center">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {locale === 'ar' ? 'تم استلام طلبك بنجاح!' : 'Order Received Successfully!'}
          </h1>
          <div className="bg-slate-50 rounded-2xl p-4 space-y-2 text-sm">
            <div className="text-slate-500">
              {locale === 'ar' ? 'رقم الطلب' : 'Order Number'}
            </div>
            <div className="text-xl font-mono font-bold text-brand-primary">
              {confirmation.orderNumber}
            </div>
            <div className="text-slate-700 font-semibold pt-1">
              {locale === 'ar'
                ? `المبلغ المطلوب عند الاستلام: ${confirmation.grandTotal} ج.م`
                : `Cash on Delivery Total: ${confirmation.grandTotal} EGP`}
            </div>
          </div>

          {!user && (
            <form
              onSubmit={handleQuickRegister}
              className="bg-brand-soft border border-teal-200 rounded-2xl p-4 text-start space-y-3"
            >
              <div className="font-bold text-sm text-brand-dark">
                {locale === 'ar'
                  ? 'اختياري: احفظ حسابك لمتابعة طلبك واستلام الإشعارات الفورية'
                  : 'Optional: Save an account to track this order & get live updates'}
              </div>
              <p className="text-xs text-slate-600">
                {locale === 'ar'
                  ? `سنستخدم بياناتك (${name} — ${phone})، فقط اختر كلمة مرور:`
                  : `We'll use (${name} — ${phone}). Just pick a password:`}
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  placeholder={locale === 'ar' ? 'كلمة مرور (6+ أحرف)' : 'Password (6+ chars)'}
                  value={quickPassword}
                  onChange={(e) => setQuickPassword(e.target.value)}
                  className="flex-1 border border-slate-300 bg-white rounded-xl px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={quickRegistering}
                  className="bg-brand-primary hover:bg-brand-dark text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shrink-0"
                >
                  {quickRegistering && <Spinner size="sm" />}
                  <span>{locale === 'ar' ? 'إنشاء حساب' : 'Save'}</span>
                </button>
              </div>
              {quickRegMsg && (
                <p className="text-xs font-semibold text-teal-800">{quickRegMsg}</p>
              )}
            </form>
          )}

          {user && quickRegMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-xs font-semibold">
              {quickRegMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              href={trackHref}
              className="bg-brand-primary hover:bg-brand-dark text-white font-bold px-6 py-3 rounded-xl text-sm"
            >
              {locale === 'ar' ? 'تتبع حالة الطلب الآن' : 'Track Your Order Now'}
            </Link>
            <Link
              href={`/${locale}`}
              className="border border-slate-300 text-slate-700 font-semibold px-6 py-3 rounded-xl text-sm"
            >
              {locale === 'ar' ? 'العودة للمتجر' : 'Back to Store'}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <ClientPageShell locale={locale}>
      <div>
        <h1 className="text-2xl font-bold text-ink mb-6">
          {locale === 'ar' ? 'إتمام الطلب كزائر (الدفع عند الاستلام)' : 'Guest COD Checkout'}
        </h1>

        {items.length === 0 ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-slate-600">
              {locale === 'ar' ? 'السلة فارغة.' : 'Your cart is empty.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-surface border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {locale === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                  </label>
                  <input
                    required
                    value={name}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, name: true }));
                      setName(e.target.value);
                    }}
                    className={fieldBorderClass(Boolean(checkoutErrors.name), showField('name', name))}
                  />
                  {showField('name', name) && checkoutErrors.name && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{checkoutErrors.name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {locale === 'ar' ? 'رقم الموبايل المصري *' : 'Egyptian Mobile Number *'}
                  </label>
                  <input
                    required
                    dir="ltr"
                    placeholder="01012345678"
                    value={phone}
                    onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, phone: true }));
                      setPhone(e.target.value);
                    }}
                    className={fieldBorderClass(Boolean(checkoutErrors.phone), showField('phone', phone))}
                  />
                  {showField('phone', phone) && checkoutErrors.phone && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{checkoutErrors.phone}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {locale === 'ar' ? 'المحافظة *' : 'Governorate *'}
                  </label>
                  <select
                    value={governorate}
                    onChange={(e) => {
                      const nextGov = e.target.value as CanalGovernorate;
                      setGovernorate(nextGov);
                      const z = zones.find((x) => x.governorate === nextGov);
                      setArea(z?.areas[0] ?? '');
                    }}
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {(['Ismailia', 'Suez', 'Port Said'] as CanalGovernorate[]).map((gov) => (
                      <option key={gov} value={gov}>
                        {locale === 'ar' ? CANAL_GOVERNORATE_LABELS_AR[gov] : gov}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {locale === 'ar' ? 'المنطقة / الحي *' : 'Area / District *'}
                  </label>
                  <input
                    required
                    list="canal-areas"
                    value={area}
                    onBlur={() => setTouched((t) => ({ ...t, area: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, area: true }));
                      setArea(e.target.value);
                    }}
                    className={fieldBorderClass(Boolean(checkoutErrors.area), showField('area', area))}
                  />
                  <datalist id="canal-areas">
                    {(currentZone?.areas ?? []).map((a) => (
                      <option key={a} value={a} />
                    ))}
                  </datalist>
                  {showField('area', area) && checkoutErrors.area && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{checkoutErrors.area}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'ar' ? 'العنوان بالتفصيل (الشارع / علامة مميزة) *' : 'Detailed Street Address *'}
                </label>
                <input
                  required
                  value={street}
                  onBlur={() => setTouched((t) => ({ ...t, street: true }))}
                  onChange={(e) => {
                    setTouched((t) => ({ ...t, street: true }));
                    setStreet(e.target.value);
                  }}
                  className={fieldBorderClass(Boolean(checkoutErrors.street), showField('street', street))}
                />
                {showField('street', street) && checkoutErrors.street && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{checkoutErrors.street}</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <input
                  placeholder={locale === 'ar' ? 'عمارة (اختياري)' : 'Building'}
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
                <input
                  placeholder={locale === 'ar' ? 'الدور' : 'Floor'}
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
                <input
                  placeholder={locale === 'ar' ? 'شقة' : 'Apt'}
                  value={apartment}
                  onChange={(e) => setApartment(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {locale === 'ar' ? 'ملاحظات للمندوب (اختياري)' : 'Delivery Notes (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <StoreImageUploader
                folder="orders"
                value={customerAttachmentUrl}
                onChange={setCustomerAttachmentUrl}
                label={
                  locale === 'ar'
                    ? 'إرفاق صورة مع الطلب (اختياري — مثال: صورة العمارة أو تغليف هدية)'
                    : 'Attach a Photo to Your Order (Optional — e.g. landmark or gift note)'
                }
                buttonText={locale === 'ar' ? 'إرفاق صورة' : 'Attach Photo'}
              />

              {/* Luxury Gift Wrap & Card Option */}
              <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 space-y-3">
                <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={giftCard.giftWrap}
                    onChange={(e) => setGiftCard({ ...giftCard, giftWrap: e.target.checked })}
                  />
                  <Gift className="w-4 h-4 text-amber-600" />
                  <span>
                    {locale === 'ar'
                      ? 'تغليف هدية فاخر + كارت إهداء مطبوع برسالتك (مجانًا)'
                      : 'Luxury Gift Wrapping + Printed Gift Card (Free)'}
                  </span>
                </label>
                {giftCard.giftWrap && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        value={giftCard.giftRecipientName}
                        onChange={(e) =>
                          setGiftCard({ ...giftCard, giftRecipientName: e.target.value })
                        }
                        maxLength={80}
                        placeholder={
                          locale === 'ar' ? 'اسم المُهدى إليه (اختياري)' : 'Recipient Name (optional)'
                        }
                        className="w-full border border-amber-200 bg-surface rounded-xl px-3 py-2 text-xs"
                      />
                      <select
                        value={giftCard.giftCardTheme}
                        onChange={(e) =>
                          setGiftCard({
                            ...giftCard,
                            giftCardTheme: e.target.value as GiftCardTheme,
                          })
                        }
                        className="w-full border border-amber-200 bg-surface rounded-xl px-3 py-2 text-xs"
                      >
                        <option value="rose_gold">
                          {locale === 'ar' ? 'ثيم كارت: روز جولد فاخر' : 'Theme: Rose Gold'}
                        </option>
                        <option value="emerald">
                          {locale === 'ar' ? 'ثيم كارت: زمردي حاجاتي' : 'Theme: HAGATY Emerald'}
                        </option>
                        <option value="midnight">
                          {locale === 'ar' ? 'ثيم كارت: ليلي ذهبي' : 'Theme: Midnight Gold'}
                        </option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={280}
                      value={giftCard.giftCardMessage}
                      onChange={(e) =>
                        setGiftCard({ ...giftCard, giftCardMessage: e.target.value })
                      }
                      placeholder={
                        locale === 'ar'
                          ? 'اكتب رسالتك الخاصة للطباعة على كارت الهدية...'
                          : 'Write your personal gift message...'
                      }
                      className="w-full border border-amber-200 bg-surface rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="bg-surface-muted/60 border border-line rounded-2xl p-4 space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar'
                      ? 'البريد الإلكتروني / Gmail (اختياري لاستلام التحديثات)'
                      : 'Gmail / Email (Optional for updates)'}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full border border-slate-300 bg-surface rounded-xl px-3.5 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailUpdatesOptIn}
                    onChange={(e) => setEmailUpdatesOptIn(e.target.checked)}
                  />
                  <span>
                    {locale === 'ar'
                      ? 'أرسل لي تحديثات الطلب والعروض الجديدة على Gmail'
                      : 'Send order updates and new offers to my Gmail'}
                  </span>
                </label>
              </div>

              <PaymentMethodSelector
                locale={locale}
                paymentMethod={paymentMethod}
                onChangeMethod={setPaymentMethod}
                paymentProofUrl={paymentProofUrl}
                onChangeProofUrl={setPaymentProofUrl}
                paymentReference={paymentReference}
                onChangeReference={setPaymentReference}
                grandTotal={quote?.grandTotal}
                paymentConfig={paymentConfig}
              />

              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={acceptedPolicies}
                  onChange={(e) => setAcceptedPolicies(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {locale === 'ar'
                    ? 'أؤكد صحة بيانات الطلب وأوافق على سياسة الشحن والاستبدال (الدفع نقدًا عند الاستلام).'
                    : 'I confirm my order details and agree to the Shipping & Returns policy (Cash on Delivery).'}
                </span>
              </label>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
                  {error}
                </div>
              )}
            </div>

            <div className="bg-surface border border-slate-200 rounded-2xl p-6 space-y-4 h-fit">
              <h2 className="font-bold text-slate-900">
                {locale === 'ar' ? 'مراجعة الفاتورة' : 'Order Review'}
              </h2>
              <div className="space-y-2 border-b border-slate-100 pb-3">
                {items.map((it) => (
                  <div key={it.key} className="flex items-center gap-2.5 text-xs">
                    {it.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={it.imageUrl}
                        alt={it.nameAr}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-100 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-800 truncate">
                        {locale === 'en' && it.nameEn ? it.nameEn : it.nameAr}
                      </div>
                      <div className="text-slate-500">× {it.quantity}</div>
                    </div>
                  </div>
                ))}
              </div>
              {/* Promo Coupon Box with 5-Friend Social Share Unlock */}
              <div className="space-y-2.5 border-b border-slate-100 pb-3">
                <label className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                  <TicketPercent className="w-3.5 h-3.5 text-brand-primary" />
                  <span>{locale === 'ar' ? 'لديك كود خصم؟' : 'Have a promo code?'}</span>
                </label>

                {verifiedClicks < 5 ? (
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-950">
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          {locale === 'ar'
                            ? 'شارك رابطك الخاص حتى يفتحه 5 أشخاص مختلفين لفتح كود الخصم'
                            : 'Share your personal link until 5 unique friends visit to unlock promos'}
                        </span>
                      </span>
                      <span className="font-mono bg-amber-200/80 px-2 py-0.5 rounded-full shrink-0">
                        {verifiedClicks}/5
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-amber-200/60 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 transition-all duration-300"
                        style={{ width: `${Math.min(100, (verifiedClicks / 5) * 100)}%` }}
                      />
                    </div>

                    {referralCode && (
                      <div className="flex items-center gap-1.5 bg-white border border-amber-200 rounded-xl px-2.5 py-1.5">
                        <input
                          readOnly
                          dir="ltr"
                          value={personalReferralUrl}
                          className="flex-1 text-[11px] font-mono text-slate-700 bg-transparent outline-none truncate"
                        />
                        <button
                          type="button"
                          onClick={() => openSocialShare('copy')}
                          className="text-brand-primary hover:text-brand-dark p-1 shrink-0"
                          title={locale === 'ar' ? 'نسخ رابط الدعوة' : 'Copy Referral Link'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'whatsapp', label: 'WhatsApp', cls: 'bg-emerald-600 text-white' },
                          { id: 'facebook', label: 'Facebook', cls: 'bg-blue-600 text-white' },
                          { id: 'telegram', label: 'Telegram', cls: 'bg-sky-500 text-white' },
                          { id: 'x', label: 'X', cls: 'bg-slate-900 text-white' },
                        ] as const
                      ).map((btn) => (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => openSocialShare(btn.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${btn.cls} hover:opacity-90`}
                        >
                          {btn.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={refreshingRef}
                        onClick={() => void refreshReferralStatus(referralCode)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-surface border border-line text-ink inline-flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3 h-3 ${refreshingRef ? 'animate-spin' : ''}`} />
                        <span>{locale === 'ar' ? 'تحديث العداد' : 'Check'}</span>
                      </button>
                    </div>
                    {shareToast && (
                      <p className="text-[11px] font-semibold text-amber-900">{shareToast}</p>
                    )}
                  </div>
                ) : (
                  <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1.5 w-full">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {locale === 'ar'
                        ? 'تم التحقق من زيارة 5 أصدقاء لرابطك ✓ كود الخصم مفتوح الآن!'
                        : '5 unique friend visits verified ✓ Promo codes unlocked!'}
                    </span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    placeholder="WELCOME10"
                    disabled={verifiedClicks < 5}
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    className="flex-1 border border-slate-300 disabled:bg-slate-100 rounded-xl px-3 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={verifiedClicks < 5 || !couponInput.trim()}
                    onClick={() => setAppliedCoupon(couponInput.trim())}
                    className="bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl"
                  >
                    {locale === 'ar' ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
                {quote?.appliedCouponCode && (
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    {locale === 'ar'
                      ? `تم تطبيق الكود ${quote.appliedCouponCode} (خصم ${quote.discountTotal} ج.م) ✓`
                      : `Coupon ${quote.appliedCouponCode} applied (-${quote.discountTotal} EGP) ✓`}
                  </p>
                )}
                {quote?.couponError && (
                  <p className="text-[11px] text-red-600 font-semibold">{quote.couponError}</p>
                )}
              </div>

              <div className="space-y-2 text-sm border-b border-slate-100 pb-3">
                <div className="flex justify-between">
                  <span className="text-slate-600">{locale === 'ar' ? 'المنتجات' : 'Subtotal'}</span>
                  <span className="font-semibold">{quote ? `${quote.subtotal} EGP` : '...'}</span>
                </div>
                {quote && quote.bundleDiscount > 0 && (
                  <div className="flex justify-between text-teal-700 font-semibold">
                    <span>
                      {locale === 'ar'
                        ? `خصم البوكس التلقائي (${quote.bundleDiscountTierPct}%)`
                        : `Auto Box Discount (${quote.bundleDiscountTierPct}%)`}
                    </span>
                    <span>-{quote.bundleDiscount} EGP</span>
                  </div>
                )}
                {quote && quote.discountTotal - (quote.bundleDiscount ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>{locale === 'ar' ? 'خصم الكوبون' : 'Coupon Discount'}</span>
                    <span>-{quote.discountTotal - (quote.bundleDiscount ?? 0)} EGP</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600 inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'إجمالي الشحن' : 'Total Delivery'}</span>
                  </span>
                  <span className="font-semibold">
                    {quote
                      ? quote.shippingFee === 0 && quote.freeShippingUnlocked
                        ? locale === 'ar' ? 'مجاني 🎉' : 'FREE 🎉'
                        : `${quote.shippingFee} EGP`
                      : '...'}
                  </span>
                </div>
                {quote?.shippingBreakdown && quote.shippingBreakdown.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5 text-[11px]">
                    <div className="font-bold text-slate-700">
                      {locale === 'ar' ? 'تفصيل الشحن حسب البائع:' : 'Shipping Breakdown by Seller:'}
                    </div>
                    {quote.shippingBreakdown.map((sb, idx) => (
                      <div key={`${sb.vendorId || 'platform'}-${idx}`} className="flex items-center justify-between gap-2 text-slate-600">
                        <span className="truncate">
                          {sb.vendorStoreName} ({sb.itemsCount} {locale === 'ar' ? 'قطعة' : 'pcs'})
                          {sb.shippingResponsibility === 'vendor' && (
                            <span className="ms-1 text-[10px] text-teal-700 font-semibold">
                              • {locale === 'ar' ? 'شحن التاجر' : 'Vendor shipping'}
                            </span>
                          )}
                        </span>
                        <span className="font-bold text-slate-900 shrink-0">
                          {sb.shippingFee === 0
                            ? locale === 'ar' ? 'مجاني' : 'Free'
                            : `${sb.shippingFee} EGP`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span>{locale === 'ar' ? 'الإجمالي عند الاستلام' : 'Total (COD)'}</span>
                <span className="text-brand-primary">
                  {quote ? `${quote.grandTotal} ${locale === 'ar' ? 'ج.م' : 'EGP'}` : '...'}
                </span>
              </div>
              {quote?.estimatedDeliveryTextAr && (
                <p className="text-xs text-teal-800 bg-brand-soft rounded-xl px-3 py-2">
                  {quote.estimatedDeliveryTextAr}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-brand-primary hover:bg-brand-dark disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
              >
                {submitting && <Spinner size="sm" />}
                <span>
                  {submitting
                    ? locale === 'ar' ? 'جاري تأكيد الطلب...' : 'Placing Order...'
                    : locale === 'ar' ? 'تأكيد الطلب الآن' : 'Place COD Order'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </ClientPageShell>
  );
}
