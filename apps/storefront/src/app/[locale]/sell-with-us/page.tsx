'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  FileText,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import {
  EGYPT_GOVERNORATES,
  EGYPT_GOVERNORATE_LABELS_AR,
  pickLocalized,
  type EgyptGovernorate,
  type Locale,
  type SubscriptionPlanDto,
} from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { StoreImageUploader } from '../../../components/ImageUploader';
import { Spinner } from '../../../components/Spinner';
import {
  fieldBorderClass,
  validateVendorRegisterFields,
} from '../../../lib/live-validation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001';

export default function SellWithUsPage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';

  const [plans, setPlans] = useState<SubscriptionPlanDto[]>([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('early_vendor');
  const [paymentConfig, setPaymentConfig] = useState<{
    vodafoneCashNumber: string;
    instapayNumber: string;
    instapayPaymentLink?: string;
  }>({
    vodafoneCashNumber: '01066035716',
    instapayNumber: '01066035716',
  });
  const [planPaymentMethod, setPlanPaymentMethod] = useState<'vodafone_cash' | 'instapay'>(
    'vodafone_cash',
  );
  const [planPaymentReference, setPlanPaymentReference] = useState('');
  const [planPaymentProofUrl, setPlanPaymentProofUrl] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [storeNameAr, setStoreNameAr] = useState('');
  const [storeNameEn, setStoreNameEn] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [governorate, setGovernorate] = useState<EgyptGovernorate>('Cairo');
  const [address, setAddress] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [customShippingFee, setCustomShippingFee] = useState('55');
  const [estimatedDeliveryTextAr, setEstimatedDeliveryTextAr] = useState('خلال 1 إلى 3 أيام عمل');
  const [returnPolicyAr, setReturnPolicyAr] = useState('');
  const [docLabel, setDocLabel] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successStore, setSuccessStore] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const formErrors = validateVendorRegisterFields({
    name,
    email,
    phone,
    password,
    storeNameAr,
    whatsappNumber: whatsappNumber || phone,
    address,
    customShippingFee,
    estimatedDeliveryTextAr,
    docUrl,
    acceptedTerms,
  });
  const hasErrors = Object.keys(formErrors).length > 0;
  const markTouched = (k: string) => setTouched((prev) => ({ ...prev, [k]: true }));
  const showField = (k: keyof typeof formErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  const selectedPlan = plans.find((p) => p.code === selectedPlanCode);
  const isPaidPlan = Boolean(selectedPlan && selectedPlan.monthlyPriceEgp > 0);
  const planPaymentRefError =
    isPaidPlan && planPaymentReference.trim().length < 4
      ? 'يرجى إدخال رقم عملية التحويل أو آخر 4 أرقام من رقم المحول'
      : undefined;

  useEffect(() => {
    fetch(`${API_URL}/subscription-plans/public`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.data)) setPlans(j.data);
      })
      .catch(() => {});
    fetch(`${API_URL}/store-settings/public`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && j.data?.paymentConfig) {
          setPaymentConfig({
            vodafoneCashNumber: j.data.paymentConfig.vodafoneCashNumber || '01066035716',
            instapayNumber: j.data.paymentConfig.instapayNumber || '01066035716',
            instapayPaymentLink: j.data.paymentConfig.instapayPaymentLink,
          });
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setTouched({
      name: true,
      email: true,
      phone: true,
      password: true,
      storeNameAr: true,
      whatsappNumber: true,
      address: true,
      customShippingFee: true,
      estimatedDeliveryTextAr: true,
      docUrl: true,
      acceptedTerms: true,
      planPaymentReference: true,
    });
    if (hasErrors || planPaymentRefError) {
      setError(
        Object.values(formErrors)[0] ||
          planPaymentRefError ||
          (locale === 'ar'
            ? 'يرجى مراجعة الحقول المطلوبة باللون الأحمر'
            : 'Please fix the highlighted fields'),
      );
      return;
    }

    setSubmitting(true);
    try {
      const businessDocuments =
        docLabel.trim() && docUrl.trim()
          ? [{ label: docLabel.trim(), url: docUrl.trim() }]
          : [];

      const res = await fetch(`${API_URL}/vendors/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          storeName: {
            ar: storeNameAr,
            en: storeNameEn.trim() || undefined,
          },
          whatsappNumber: whatsappNumber.trim() || phone,
          governorate,
          address,
          description: descriptionAr.trim() ? { ar: descriptionAr.trim() } : undefined,
          customShippingFee: Number(customShippingFee) || 0,
          estimatedDeliveryTextAr,
          returnPolicyAr: returnPolicyAr.trim() || undefined,
          requestedPlanCode: selectedPlanCode,
          ...(isPaidPlan
            ? {
                planPaymentMethod,
                planPaymentReference: planPaymentReference.trim(),
                planPaymentProofUrl: planPaymentProofUrl.trim() || undefined,
              }
            : {}),
          businessDocuments,
          acceptedTerms: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'تعذر إرسال طلب التسجيل، يرجى مراجعة البيانات');
        return;
      }
      setSuccessStore(storeNameAr);
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ClientPageShell locale={locale}>
      <div className="space-y-8">
        {/* Hero */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white p-6 sm:p-10 space-y-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-400/20 text-amber-300 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {locale === 'ar'
                ? 'منصة حاجاتي للتجار — جملة وقطاعي لكل محافظات مصر'
                : 'HAGATY Marketplace — Wholesale & Retail Across Egypt'}
            </span>
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold">
            {locale === 'ar'
              ? 'افتح متجرك على حاجاتي ووصل لعملاء في كل مصر'
              : 'Open Your Store on HAGATY'}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            {locale === 'ar'
              ? 'سجّل بيانات متجرك بسهولة، حدّد أسعار القطاعي والجملة وسعر الشحن الخاص بك. بعد مراجعة وموافقة إدارة حاجاتي، تبدأ فورًا في عرض منتجاتك واستقبال الطلبات.'
              : 'Register your store, configure your own shipping & wholesale/retail pricing. Once approved by HAGATY admin, publish products and receive orders immediately.'}
          </p>
          <div className="pt-1">
            <a
              href={`${ADMIN_URL.replace(/\/$/, '')}/vendor/login`}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-xl transition-colors"
            >
              <Store className="w-4 h-4 text-amber-300" />
              <span>
                {locale === 'ar'
                  ? 'لديك حساب تاجر بالفعل؟ دخول بوابة التجار'
                  : 'Already a vendor? Sign in to Vendor Portal'}
              </span>
            </a>
          </div>
        </section>

        {/* Subscription Plans (Interactive Selection) */}
        {plans.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-ink">
                {locale === 'ar' ? 'اختر باقة متجرك المناسبة' : 'Choose Your Vendor Plan'}
              </h2>
              <span className="text-xs text-ink-muted">
                {locale === 'ar'
                  ? 'اضغط على أي باقة لاختيارها قبل إرسال الطلب'
                  : 'Click any plan to select it for your store'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {plans.map((p) => {
                const isSelected = selectedPlanCode === p.code;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlanCode(p.code)}
                    className={`text-start rounded-2xl border p-4 space-y-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-brand-primary bg-teal-50/70 ring-2 ring-teal-600/30 shadow-md'
                        : 'border-line bg-surface hover:border-teal-400 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-sm text-ink">{pickLocalized(p.name, locale)}</div>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-brand-primary text-white px-2 py-0.5 rounded-full shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{locale === 'ar' ? 'مختارة' : 'Selected'}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-extrabold text-brand-primary">
                      {p.monthlyPriceEgp === 0
                        ? locale === 'ar'
                          ? 'مجاني'
                          : 'Free'
                        : `${p.monthlyPriceEgp} ${locale === 'ar' ? 'ج.م / شهريًا' : 'EGP / mo'}`}
                    </div>
                    <div className="text-xs font-semibold text-slate-600">
                      {locale === 'ar' ? `حتى ${p.maxProducts} منتج` : `Up to ${p.maxProducts} products`}
                    </div>
                    {p.description && (
                      <p className="text-xs text-ink-muted leading-relaxed">
                        {pickLocalized(p.description, locale)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Onboarding Form or Success */}
        {successStore ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-8 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-xl font-extrabold text-emerald-900">
              {locale === 'ar'
                ? `تم استلام طلب انضمام متجر «${successStore}» بنجاح!`
                : `Your application for "${successStore}" has been received!`}
            </h2>
            <p className="text-sm text-emerald-800 max-w-xl mx-auto leading-relaxed">
              {locale === 'ar'
                ? 'طلبك الآن قيد المراجعة من قِبل إدارة حاجاتي. يمكنك الدخول فورًا إلى لوحة التاجر لمتابعة حالة الاعتماد واستكمال بيانات متجرك، وبمجرد الموافقة سيصلك إيميل تفعيل فورًا.'
                : 'Your store is now pending admin approval. You can open your Vendor Portal to complete your store profile while waiting.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <a
                href={`${ADMIN_URL}/vendor/dashboard`}
                className="bg-brand-primary hover:bg-brand-dark text-white font-bold px-6 py-2.5 rounded-xl text-sm"
              >
                {locale === 'ar' ? 'الذهاب إلى لوحة التاجر' : 'Open Vendor Portal'}
              </a>
              <Link
                href={`/${locale}`}
                className="bg-white border border-slate-300 text-slate-700 font-bold px-5 py-2.5 rounded-xl text-sm"
              >
                {locale === 'ar' ? 'العودة للمتجر' : 'Back to Store'}
              </Link>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={handleSubmit}
            className="bg-surface border border-line rounded-3xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-line pb-4">
              <div className="flex items-center flex-wrap gap-2.5">
                <h2 className="text-lg font-bold text-ink inline-flex items-center gap-2">
                  <Store className="w-5 h-5 text-brand-primary" />
                  <span>{locale === 'ar' ? 'نموذج تسجيل تاجر جديد' : 'Vendor Onboarding Form'}</span>
                </h2>
                {plans.find((p) => p.code === selectedPlanCode) && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 px-3 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                    <span>
                      {locale === 'ar' ? 'الباقة المختارة: ' : 'Selected Plan: '}
                      {pickLocalized(plans.find((p) => p.code === selectedPlanCode)!.name, locale)}
                    </span>
                  </span>
                )}
              </div>
              <a
                href={`${ADMIN_URL}/vendor/login`}
                className="text-xs font-bold text-brand-primary hover:underline"
              >
                {locale === 'ar' ? 'لديك حساب تاجر بالفعل؟ سجل دخول' : 'Already a vendor? Log in'}
              </a>
            </div>

            {/* Owner Account */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'اسم صاحب المتجر *' : 'Owner Full Name *'}
                </label>
                <input
                  required
                  value={name}
                  onBlur={() => markTouched('name')}
                  onChange={(e) => {
                    markTouched('name');
                    setName(e.target.value);
                  }}
                  className={fieldBorderClass(Boolean(formErrors.name), showField('name', name))}
                />
                {showField('name', name) && formErrors.name && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{formErrors.name}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}
                </label>
                <input
                  required
                  type="email"
                  dir="ltr"
                  value={email}
                  onBlur={() => markTouched('email')}
                  onChange={(e) => {
                    markTouched('email');
                    setEmail(e.target.value);
                  }}
                  className={fieldBorderClass(Boolean(formErrors.email), showField('email', email))}
                />
                {showField('email', email) && formErrors.email && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{formErrors.email}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'رقم الموبايل *' : 'Mobile Number *'}
                </label>
                <input
                  required
                  dir="ltr"
                  placeholder="01012345678"
                  value={phone}
                  onBlur={() => markTouched('phone')}
                  onChange={(e) => {
                    markTouched('phone');
                    setPhone(e.target.value);
                  }}
                  className={fieldBorderClass(Boolean(formErrors.phone), showField('phone', phone))}
                />
                {showField('phone', phone) && formErrors.phone && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{formErrors.phone}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'كلمة المرور (8 أحرف على الأقل) *' : 'Password (min 8 chars) *'}
                </label>
                <input
                  required
                  type="password"
                  minLength={8}
                  dir="ltr"
                  value={password}
                  onBlur={() => markTouched('password')}
                  onChange={(e) => {
                    markTouched('password');
                    setPassword(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.password),
                    showField('password', password),
                  )}
                />
                {showField('password', password) && formErrors.password && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{formErrors.password}</p>
                )}
              </div>
            </div>

            {/* Store Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'اسم المتجر بالعربية *' : 'Store Name (Arabic) *'}
                </label>
                <input
                  required
                  value={storeNameAr}
                  onBlur={() => markTouched('storeNameAr')}
                  onChange={(e) => {
                    markTouched('storeNameAr');
                    setStoreNameAr(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.storeNameAr),
                    showField('storeNameAr', storeNameAr),
                  )}
                />
                {showField('storeNameAr', storeNameAr) && formErrors.storeNameAr && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">
                    {formErrors.storeNameAr}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'اسم المتجر بالإنجليزية (اختياري)' : 'Store Name (English)'}
                </label>
                <input
                  dir="ltr"
                  value={storeNameEn}
                  onChange={(e) => setStoreNameEn(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'رقم واتساب للتواصل المباشر مع العملاء *' : 'WhatsApp Number *'}
                </label>
                <input
                  required
                  dir="ltr"
                  placeholder="01012345678"
                  value={whatsappNumber}
                  onBlur={() => markTouched('whatsappNumber')}
                  onChange={(e) => {
                    markTouched('whatsappNumber');
                    setWhatsappNumber(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.whatsappNumber),
                    showField('whatsappNumber', whatsappNumber),
                  )}
                />
                {showField('whatsappNumber', whatsappNumber) && formErrors.whatsappNumber && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">
                    {formErrors.whatsappNumber}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'المحافظة *' : 'Governorate *'}
                </label>
                <select
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value as EgyptGovernorate)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
                >
                  {EGYPT_GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {locale === 'ar' ? EGYPT_GOVERNORATE_LABELS_AR[g] : g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'عنوان النشاط أو المخزن *' : 'Business Address *'}
                </label>
                <input
                  required
                  value={address}
                  onBlur={() => markTouched('address')}
                  onChange={(e) => {
                    markTouched('address');
                    setAddress(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.address),
                    showField('address', address),
                  )}
                />
                {showField('address', address) && formErrors.address && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{formErrors.address}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'نبذة عن متجرك ونوع المنتجات (اختياري)' : 'Store Description (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={descriptionAr}
                  onChange={(e) => setDescriptionAr(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Vendor-Managed Shipping Policy */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-line">
              <div className="sm:col-span-3 flex items-center gap-2 text-xs font-bold text-brand-dark">
                <Truck className="w-4 h-4" />
                <span>
                  {locale === 'ar'
                    ? 'سياسة الشحن الخاصة بمتجرك (كل تاجر يحدد سعر الشحن الخاص به)'
                    : 'Your Store Shipping Policy (Vendor-Managed)'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'سعر الشحن الخاص بمتجرك (ج.م) *' : 'Shipping Fee (EGP) *'}
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={customShippingFee}
                  onBlur={() => markTouched('customShippingFee')}
                  onChange={(e) => {
                    markTouched('customShippingFee');
                    setCustomShippingFee(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.customShippingFee),
                    Boolean(touched.customShippingFee),
                  )}
                />
                {touched.customShippingFee && formErrors.customShippingFee && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">
                    {formErrors.customShippingFee}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'مدة التوصيل المتوقعة *' : 'Est. Delivery Time *'}
                </label>
                <input
                  required
                  value={estimatedDeliveryTextAr}
                  onBlur={() => markTouched('estimatedDeliveryTextAr')}
                  onChange={(e) => {
                    markTouched('estimatedDeliveryTextAr');
                    setEstimatedDeliveryTextAr(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.estimatedDeliveryTextAr),
                    Boolean(touched.estimatedDeliveryTextAr),
                  )}
                />
                {touched.estimatedDeliveryTextAr && formErrors.estimatedDeliveryTextAr && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">
                    {formErrors.estimatedDeliveryTextAr}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {locale === 'ar' ? 'سياسة الاستبدال/الاسترجاع (اختياري)' : 'Return Policy (Optional)'}
                </label>
                <input
                  value={returnPolicyAr}
                  onChange={(e) => setReturnPolicyAr(e.target.value)}
                  placeholder="مثال: استبدال خلال 7 أيام"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Optional Business Document */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line">
              <div className="sm:col-span-2 flex items-center gap-2 text-xs font-bold text-slate-700">
                <FileText className="w-4 h-4 text-brand-primary" />
                <span>
                  {locale === 'ar'
                    ? 'إثبات النشاط / سجل تجاري / رابط صفحة متجرك (اختياري لتسريع الموافقة)'
                    : 'Optional Verification Document / Business Link'}
                </span>
              </div>
              <input
                placeholder={locale === 'ar' ? 'اسم المستند (مثال: سجل تجاري أو صفحة فيسبوك)' : 'Document Label'}
                value={docLabel}
                onChange={(e) => setDocLabel(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
              />
              <div>
                <input
                  dir="ltr"
                  type="url"
                  placeholder="https://..."
                  value={docUrl}
                  onBlur={() => markTouched('docUrl')}
                  onChange={(e) => {
                    markTouched('docUrl');
                    setDocUrl(e.target.value);
                  }}
                  className={fieldBorderClass(
                    Boolean(formErrors.docUrl),
                    Boolean(docUrl.trim() && touched.docUrl),
                    'w-full border rounded-xl px-3.5 py-2 text-sm focus:outline-none transition-colors',
                  )}
                />
                {docUrl.trim() && touched.docUrl && formErrors.docUrl && (
                  <p className="text-[11px] text-red-600 mt-1 font-semibold">{formErrors.docUrl}</p>
                )}
              </div>
            </div>

            {/* Paid Subscription Payment Box (shown only for paid plans) */}
            {isPaidPlan && selectedPlan && (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-sm text-amber-950">
                      {locale === 'ar'
                        ? `دفع اشتراك الباقة المختارة (${selectedPlan.monthlyPriceEgp} ج.م / شهريًا)`
                        : `Pay for Selected Plan (${selectedPlan.monthlyPriceEgp} EGP / mo)`}
                    </h3>
                    <p className="text-xs text-amber-900 mt-0.5">
                      {locale === 'ar'
                        ? 'يرجى تحويل قيمة الباقة أولًا ثم إدخال رقم العملية ليتم مراجعة طلبك وتفعيل الباقة فورًا.'
                        : 'Transfer the plan amount first and enter your transfer reference so admin can verify and activate your plan.'}
                    </p>
                  </div>
                  <span className="text-lg font-extrabold text-amber-900 bg-white border border-amber-200 px-3 py-1 rounded-xl">
                    {selectedPlan.monthlyPriceEgp} {locale === 'ar' ? 'ج.م' : 'EGP'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPlanPaymentMethod('vodafone_cash')}
                    className={`rounded-xl border p-3 text-start transition-all ${
                      planPaymentMethod === 'vodafone_cash'
                        ? 'border-red-500 bg-white ring-2 ring-red-500/20'
                        : 'border-amber-200 bg-white/70 hover:bg-white'
                    }`}
                  >
                    <div className="font-extrabold text-xs text-red-700">فودافون كاش (Vodafone Cash)</div>
                    <div className="font-mono font-bold text-sm text-slate-900 mt-1" dir="ltr">
                      {paymentConfig.vodafoneCashNumber}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanPaymentMethod('instapay')}
                    className={`rounded-xl border p-3 text-start transition-all ${
                      planPaymentMethod === 'instapay'
                        ? 'border-purple-600 bg-white ring-2 ring-purple-600/20'
                        : 'border-amber-200 bg-white/70 hover:bg-white'
                    }`}
                  >
                    <div className="font-extrabold text-xs text-purple-800">إنستاباي (InstaPay)</div>
                    <div className="font-mono font-bold text-sm text-slate-900 mt-1" dir="ltr">
                      {paymentConfig.instapayNumber}
                    </div>
                    {paymentConfig.instapayPaymentLink && (
                      <a
                        href={paymentConfig.instapayPaymentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-purple-700 underline mt-1 inline-block"
                      >
                        {locale === 'ar' ? 'افتح رابط الدفع السريع ↗' : 'Open InstaPay Link ↗'}
                      </a>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-amber-950 mb-1">
                      {locale === 'ar'
                        ? 'رقم عملية التحويل / رقم المحول منه *'
                        : 'Transfer Reference / Sender Phone *'}
                    </label>
                    <input
                      required
                      dir="ltr"
                      value={planPaymentReference}
                      onBlur={() => markTouched('planPaymentReference')}
                      onChange={(e) => {
                        markTouched('planPaymentReference');
                        setPlanPaymentReference(e.target.value);
                      }}
                      placeholder="مثال: 010... أو رقم العملية"
                      className={fieldBorderClass(
                        Boolean(planPaymentRefError),
                        Boolean(touched.planPaymentReference || planPaymentReference.trim()),
                        'w-full bg-white border rounded-xl px-3.5 py-2 text-sm focus:outline-none transition-colors',
                      )}
                    />
                    {(touched.planPaymentReference || planPaymentReference.trim()) &&
                      planPaymentRefError && (
                        <p className="text-[11px] text-red-600 mt-1 font-semibold">
                          {planPaymentRefError}
                        </p>
                      )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-amber-950 mb-1">
                      {locale === 'ar'
                        ? 'ارفع صورة إيصال التحويل (سكرين شوت)'
                        : 'Upload Transfer Receipt Screenshot'}
                    </label>
                    <StoreImageUploader
                      folder="orders"
                      value={planPaymentProofUrl}
                      onChange={setPlanPaymentProofUrl}
                      buttonText={
                        locale === 'ar'
                          ? 'رفع صورة إيصال التحويل'
                          : 'Upload receipt screenshot'
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Terms Acceptance */}
            <div>
              <label
                className={`flex items-start gap-2.5 p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                  touched.acceptedTerms && formErrors.acceptedTerms
                    ? 'bg-red-50/50 border-red-400'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => {
                    markTouched('acceptedTerms');
                    setAcceptedTerms(e.target.checked);
                  }}
                  className="mt-1 w-4 h-4 accent-teal-700"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 inline text-brand-primary me-1" />
                  {locale === 'ar'
                    ? 'أوافق على شروط الاستخدام وسياسة البيع على منصة حاجاتي، وأقر بأن جميع بيانات المتجر صحيحة وأن نشر المنتجات يخضع لمراجعة وموافقة الإدارة.'
                    : 'I accept the HAGATY Terms of Use & Selling Policy and acknowledge that store visibility and product publishing require admin approval.'}
                </span>
              </label>
              {touched.acceptedTerms && formErrors.acceptedTerms && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">
                  {formErrors.acceptedTerms}
                </p>
              )}
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-sm font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="bg-brand-primary hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold px-8 py-3 rounded-2xl text-sm inline-flex items-center gap-2"
            >
              {submitting && <Spinner size="sm" />}
              <span>
                {submitting
                  ? locale === 'ar'
                    ? 'جاري إرسال الطلب...'
                    : 'Submitting...'
                  : locale === 'ar'
                    ? 'إرسال طلب انضمام المتجر'
                    : 'Submit Store Application'}
              </span>
            </button>
          </form>
        )}
      </div>
    </ClientPageShell>
  );
}
