'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Package, Plus, Trash2 } from 'lucide-react';
import { HagatyBrandMark } from '../../../components/HagatyBrandMark';
import { adminFetch } from '../../../lib/api';
import {
  fieldBorderClass,
  validateVendorProductFields,
} from '../../../lib/live-validation';

interface VendorProductRow {
  id: string;
  name: { ar: string; en?: string };
  sku: string;
  basePrice: number;
  pricingTiers: Array<{ minQty: number; unitPrice: number }>;
  stockQuantity: number;
  status: string;
  approvalStatus: string;
  hasPendingRevision: boolean;
  rejectionReason?: string;
  images: Array<{ url: string }>;
}

export default function VendorProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<VendorProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Create form
  const [nameAr, setNameAr] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('10');
  const [imageUrl, setImageUrl] = useState('');
  const [shortDescAr, setShortDescAr] = useState('');
  const [tiers, setTiers] = useState<Array<{ minQty: string; unitPrice: string }>>([
    { minQty: '6', unitPrice: '' },
    { minQty: '12', unitPrice: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const prodErrors = validateVendorProductFields({
    nameAr,
    basePrice,
    stockQuantity,
    imageUrl,
  });
  const hasProdErrors = Object.keys(prodErrors).length > 0;
  const markTouched = (k: string) => setTouched((prev) => ({ ...prev, [k]: true }));
  const showField = (k: keyof typeof prodErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch<VendorProductRow[]>('/vendor/products');
    if (res.ok && Array.isArray(res.data)) {
      setProducts(res.data);
    } else if (!res.ok && res.error?.includes('401')) {
      router.replace('/vendor/login');
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setTouched({ nameAr: true, basePrice: true, stockQuantity: true, imageUrl: true });
    if (hasProdErrors) {
      setMsg({ ok: false, text: Object.values(prodErrors)[0] || 'يرجى مراجعة الحقول المطلوبة' });
      return;
    }
    setSubmitting(true);
    setMsg(null);

    const parsedTiers = tiers
      .filter((t) => Number(t.minQty) >= 2 && Number(t.unitPrice) > 0)
      .map((t) => ({ minQty: Number(t.minQty), unitPrice: Number(t.unitPrice) }));

    const res = await adminFetch('/vendor/products', {
      method: 'POST',
      body: JSON.stringify({
        name: { ar: nameAr.trim() },
        shortDescription: shortDescAr.trim() ? { ar: shortDescAr.trim() } : undefined,
        images: [{ url: imageUrl.trim() }],
        basePrice: Number(basePrice),
        pricingTiers: parsedTiers,
        stockQuantity: Number(stockQuantity) || 0,
      }),
    });

    setSubmitting(false);
    if (res.ok) {
      setNameAr('');
      setBasePrice('');
      setImageUrl('');
      setShortDescAr('');
      setMsg({
        ok: true,
        text: 'تم إرسال المنتج للمراجعة! سيظهر للعملاء فور اعتماد إدارة حاجاتي.',
      });
      await loadProducts();
    } else {
      setMsg({ ok: false, text: res.error || 'تعذر إضافة المنتج' });
    }
  }

  async function handleInstantStock(id: string, nextStock: number) {
    setMsg(null);
    const res = await adminFetch(`/vendor/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQuantity: Math.max(0, nextStock) }),
    });
    if (res.ok) {
      setMsg({ ok: true, text: 'تم تحديث المخزون فورًا بدون إيقاف المنتج!' });
      await loadProducts();
    } else {
      setMsg({ ok: false, text: res.error || 'تعذر تحديث المخزون' });
    }
  }

  async function handleArchive(id: string) {
    const res = await adminFetch(`/vendor/products/${id}`, { method: 'DELETE' });
    if (res.ok) await loadProducts();
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="bg-slate-950 text-white h-16 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2.5 font-bold">
          <HagatyBrandMark className="w-8 h-8" />
          <span>منتجاتي (جملة وقطاعي)</span>
        </div>
        <Link
          href="/vendor/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-800 hover:bg-teal-700 px-3 py-1.5 rounded-lg"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة للوحة التاجر</span>
        </Link>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
        {msg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm font-semibold border ${
              msg.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Create Vendor Product Form with Tiered Wholesale Pricing */}
        <form
          noValidate
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-bold text-base text-slate-900 inline-flex items-center gap-2">
            <Plus className="w-5 h-5 text-teal-700" />
            <span>إضافة منتج جديد (قطاعي + شرائح الجملة)</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">اسم المنتج *</label>
              <input
                required
                value={nameAr}
                onBlur={() => markTouched('nameAr')}
                onChange={(e) => {
                  markTouched('nameAr');
                  setNameAr(e.target.value);
                }}
                className={fieldBorderClass(
                  Boolean(prodErrors.nameAr),
                  showField('nameAr', nameAr),
                  'w-full border rounded-xl px-3 py-2 text-sm focus:outline-none transition-colors',
                )}
              />
              {showField('nameAr', nameAr) && prodErrors.nameAr && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">{prodErrors.nameAr}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">سعر القطاعي (ج.م) *</label>
              <input
                required
                type="number"
                min={1}
                value={basePrice}
                onBlur={() => markTouched('basePrice')}
                onChange={(e) => {
                  markTouched('basePrice');
                  setBasePrice(e.target.value);
                }}
                className={fieldBorderClass(
                  Boolean(prodErrors.basePrice),
                  showField('basePrice', basePrice),
                  'w-full border rounded-xl px-3 py-2 text-sm focus:outline-none transition-colors',
                )}
              />
              {showField('basePrice', basePrice) && prodErrors.basePrice && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">
                  {prodErrors.basePrice}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الكمية بالمخزون *</label>
              <input
                required
                type="number"
                min={0}
                value={stockQuantity}
                onBlur={() => markTouched('stockQuantity')}
                onChange={(e) => {
                  markTouched('stockQuantity');
                  setStockQuantity(e.target.value);
                }}
                className={fieldBorderClass(
                  Boolean(prodErrors.stockQuantity),
                  Boolean(touched.stockQuantity),
                  'w-full border rounded-xl px-3 py-2 text-sm focus:outline-none transition-colors',
                )}
              />
              {touched.stockQuantity && prodErrors.stockQuantity && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">
                  {prodErrors.stockQuantity}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">رابط صورة المنتج *</label>
              <input
                required
                type="url"
                dir="ltr"
                placeholder="https://..."
                value={imageUrl}
                onBlur={() => markTouched('imageUrl')}
                onChange={(e) => {
                  markTouched('imageUrl');
                  setImageUrl(e.target.value);
                }}
                className={fieldBorderClass(
                  Boolean(prodErrors.imageUrl),
                  showField('imageUrl', imageUrl),
                  'w-full border rounded-xl px-3 py-2 text-sm focus:outline-none transition-colors',
                )}
              />
              {showField('imageUrl', imageUrl) && prodErrors.imageUrl && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">
                  {prodErrors.imageUrl}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">وصف مختصر</label>
              <input
                value={shortDescAr}
                onChange={(e) => setShortDescAr(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Tiered Wholesale Pricing Rows */}
          <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-900">
                شرائح أسعار الجملة (اختياري — مثال: 6+ قطعة بـ 220 ج.م، 12+ بـ 190 ج.م)
              </span>
              <button
                type="button"
                onClick={() => setTiers((prev) => [...prev, { minQty: '', unitPrice: '' }])}
                className="text-xs font-bold text-teal-700 hover:underline"
              >
                + إضافة شريحة
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tiers.map((tier, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    placeholder="أقل كمية (مثال 12)"
                    value={tier.minQty}
                    onChange={(e) => {
                      const next = [...tiers];
                      next[i] = { ...tier, minQty: e.target.value };
                      setTiers(next);
                    }}
                    className="w-1/2 bg-white border border-teal-200 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="سعر القطعة (ج.م)"
                    value={tier.unitPrice}
                    onChange={(e) => {
                      const next = [...tiers];
                      next[i] = { ...tier, unitPrice: e.target.value };
                      setTiers(next);
                    }}
                    className="w-1/2 bg-white border border-teal-200 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm px-6 py-2.5 rounded-xl disabled:opacity-60"
          >
            {submitting ? 'جاري الإرسال...' : 'إرسال المنتج للمراجعة والاعتماد'}
          </button>
        </form>

        {/* Vendor Products List */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 font-bold text-sm text-slate-900 inline-flex items-center gap-2">
            <Package className="w-4 h-4 text-teal-700" />
            <span>قائمة منتجاتك ({products.length})</span>
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">جاري التحميل...</div>
          ) : products.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">لم تقم بإضافة أي منتجات بعد.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {products.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {p.images[0]?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.images[0].url}
                        alt={p.name.ar}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-slate-100" />
                    )}
                    <div>
                      <div className="font-bold text-sm text-slate-900">{p.name.ar}</div>
                      <div className="text-xs text-slate-500">
                        قطاعي: <strong>{p.basePrice} ج.م</strong>
                        {p.pricingTiers.length > 0 && (
                          <span className="ms-2 text-teal-700 font-semibold">
                            • جملة تبدأ من {p.pricingTiers[0]?.unitPrice} ج.م ({p.pricingTiers[0]?.minQty}+)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            p.approvalStatus === 'approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : p.approvalStatus === 'pending_review'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {p.approvalStatus}
                        </span>
                        {p.hasPendingRevision && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                            تعديل قيد المراجعة (النسخة المعتمدة لا تزال ظاهرة)
                          </span>
                        )}
                      </div>
                      {p.rejectionReason && (
                        <div className="text-[11px] text-rose-600 mt-0.5">
                          ملاحظة الإدارة: {p.rejectionReason}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">المخزون:</span>
                    <input
                      type="number"
                      min={0}
                      defaultValue={p.stockQuantity}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val !== p.stockQuantity) void handleInstantStock(p.id, val);
                      }}
                      className="w-20 border border-slate-300 rounded-lg px-2 py-1 text-xs text-center"
                    />
                    <button
                      type="button"
                      onClick={() => void handleArchive(p.id)}
                      className="text-rose-600 hover:text-rose-800 p-1.5"
                      title="أرشفة المنتج"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
