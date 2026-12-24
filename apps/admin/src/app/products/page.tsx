'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  pickLocalized,
  type AdminProductDto,
  type PublicCategoryDto,
} from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminImageUploader } from '../../components/ImageUploader';
import { AdminAiAutofillBar } from '../../components/AdminAiAutofillBar';
import { AdminConfirmModal } from '../../components/AdminConfirmModal';
import { Spinner } from '../../components/Spinner';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';
import { inputBorderClass, validateProductFields } from '../../lib/live-validation';

interface ProductFormState {
  id?: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  sku: string;
  categoryId: string;
  shortDescAr: string;
  shortDescEn: string;
  costPrice: string;
  basePrice: string;
  compareAtPrice: string;
  stockQuantity: string;
  imageUrl: string;
  status: 'draft' | 'published' | 'archived';
  isFeatured: boolean;
}

const EMPTY_FORM: ProductFormState = {
  nameAr: '',
  nameEn: '',
  slug: '',
  sku: '',
  categoryId: '',
  shortDescAr: '',
  shortDescEn: '',
  costPrice: '50',
  basePrice: '120',
  compareAtPrice: '',
  stockQuantity: '4',
  imageUrl: '',
  status: 'published',
  isFeatured: false,
};

export default function AdminProductsPage() {
  const { locale, t } = useAdminLocale();
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [categories, setCategories] = useState<PublicCategoryDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProductDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fieldErrors = validateProductFields(form);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const showErr = (k: keyof typeof fieldErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  async function loadAll() {
    const [pRes, cRes] = await Promise.all([
      adminFetch<{ items: AdminProductDto[] }>('/admin/products?limit=100'),
      adminFetch<PublicCategoryDto[]>('/admin/categories'),
    ]);
    if (pRes.ok && pRes.data) setProducts(pRes.data.items);
    if (cRes.ok && cRes.data) setCategories(cRes.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openCreate() {
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? '' });
    setTouched({});
    setMessage(null);
    setShowForm(true);
  }

  function openEdit(p: AdminProductDto) {
    setForm({
      id: p.id,
      nameAr: p.name.ar,
      nameEn: p.name.en ?? '',
      slug: p.slug,
      sku: p.sku,
      categoryId: p.categoryIds[0] ?? '',
      shortDescAr: p.shortDescription?.ar ?? '',
      shortDescEn: p.shortDescription?.en ?? '',
      costPrice: String(p.costPrice),
      basePrice: String(p.basePrice),
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      stockQuantity: String(p.stockQuantity),
      imageUrl: p.images[0]?.url ?? '',
      status: p.status,
      isFeatured: p.isFeatured,
    });
    setTouched({});
    setMessage(null);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({
      nameAr: true,
      slug: true,
      sku: true,
      costPrice: true,
      basePrice: true,
      compareAtPrice: true,
      stockQuantity: true,
    });
    if (hasFieldErrors) {
      setMessage(locale === 'ar' ? 'يرجى تصحيح الحقول المحددة باللون الأحمر أولًا' : 'Please fix highlighted fields first');
      return;
    }
    setSaving(true);
    setMessage(null);

    const payload = {
      name: { ar: form.nameAr, en: form.nameEn || undefined },
      slug: form.slug,
      sku: form.sku,
      categoryIds: form.categoryId ? [form.categoryId] : [],
      shortDescription: form.shortDescAr
        ? { ar: form.shortDescAr, en: form.shortDescEn || undefined }
        : undefined,
      costPrice: Number(form.costPrice),
      basePrice: Number(form.basePrice),
      compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : undefined,
      stockQuantity: Number(form.stockQuantity),
      images: form.imageUrl
        ? [{ url: form.imageUrl, altAr: form.nameAr, altEn: form.nameEn || form.nameAr }]
        : [],
      status: form.status,
      isFeatured: form.isFeatured,
    };

    const res = form.id
      ? await adminFetch(`/admin/products/${form.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

    setSaving(false);
    if (!res.ok) {
      setMessage(res.error || 'Error saving product');
      return;
    }
    setShowForm(false);
    await loadAll();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    await adminFetch(`/admin/products/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    setDeleteTarget(null);
    await loadAll();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-slate-900">{t.products}</h1>
            <button
              onClick={openCreate}
              className="bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded-xl text-sm font-semibold"
            >
              + {t.add}
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-bold text-lg text-slate-900">
                {form.id ? t.edit : t.add}
              </h2>

              <AdminAiAutofillBar
                entityType="product"
                imageUrl={form.imageUrl}
                context={{
                  nameAr: form.nameAr,
                  nameEn: form.nameEn,
                  costPrice: Number(form.costPrice) || 50,
                }}
                placeholderAr="اكتب فكرة المنتج أو ارفع صورته تحت واضغط تعبئة ذكية (مثال: منظم مكياج أكريليك شفاف)"
                placeholderEn="Describe the product or upload its photo below and click Auto-Fill"
                onGenerated={(f) => {
                  setForm((prev) => ({
                    ...prev,
                    nameAr: typeof f.nameAr === 'string' && f.nameAr ? f.nameAr : prev.nameAr,
                    nameEn: typeof f.nameEn === 'string' && f.nameEn ? f.nameEn : prev.nameEn,
                    slug: typeof f.slug === 'string' && f.slug ? f.slug : prev.slug,
                    sku: typeof f.sku === 'string' && f.sku ? f.sku : prev.sku,
                    shortDescAr:
                      typeof f.shortDescAr === 'string' && f.shortDescAr
                        ? f.shortDescAr
                        : prev.shortDescAr,
                    shortDescEn:
                      typeof f.shortDescEn === 'string' && f.shortDescEn
                        ? f.shortDescEn
                        : prev.shortDescEn,
                    basePrice:
                      typeof f.basePrice === 'number' && f.basePrice > 0
                        ? String(f.basePrice)
                        : prev.basePrice,
                    compareAtPrice:
                      typeof f.compareAtPrice === 'number' && f.compareAtPrice > 0
                        ? String(f.compareAtPrice)
                        : prev.compareAtPrice,
                  }));
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الاسم بالعربية *
                  </label>
                  <input
                    required
                    value={form.nameAr}
                    onBlur={() => setTouched((t) => ({ ...t, nameAr: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, nameAr: true }));
                      setForm({ ...form, nameAr: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.nameAr), showErr('nameAr', form.nameAr))}
                  />
                  {showErr('nameAr', form.nameAr) && fieldErrors.nameAr && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.nameAr}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    English Name
                  </label>
                  <input
                    dir="ltr"
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slug (URL) *
                  </label>
                  <input
                    required
                    dir="ltr"
                    placeholder="satin-bonnet"
                    value={form.slug}
                    onBlur={() => setTouched((t) => ({ ...t, slug: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, slug: true }));
                      setForm({ ...form, slug: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.slug), showErr('slug', form.slug))}
                  />
                  {showErr('slug', form.slug) && fieldErrors.slug && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.slug}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SKU *
                  </label>
                  <input
                    required
                    dir="ltr"
                    placeholder="HGT-BH-003"
                    value={form.sku}
                    onBlur={() => setTouched((t) => ({ ...t, sku: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, sku: true }));
                      setForm({ ...form, sku: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.sku), showErr('sku', form.sku))}
                  />
                  {showErr('sku', form.sku) && fieldErrors.sku && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.sku}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {locale === 'ar' ? 'القسم' : 'Category'}
                  </label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">--</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLocalized(c.name, locale)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.status}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as ProductFormState['status'],
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="published">{t.published}</option>
                    <option value="draft">{t.draft}</option>
                    <option value="archived">{t.archived}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {locale === 'ar' ? 'سعر التكلفة (للإدارة فقط)' : 'Cost Price (Admin Only)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.costPrice}
                    onBlur={() => setTouched((t) => ({ ...t, costPrice: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, costPrice: true }));
                      setForm({ ...form, costPrice: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.costPrice), showErr('costPrice', form.costPrice))}
                  />
                  {showErr('costPrice', form.costPrice) && fieldErrors.costPrice && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.costPrice}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {locale === 'ar' ? 'سعر البيع (ج.م)' : 'Selling Price (EGP)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.basePrice}
                    onBlur={() => setTouched((t) => ({ ...t, basePrice: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, basePrice: true }));
                      setForm({ ...form, basePrice: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.basePrice), showErr('basePrice', form.basePrice))}
                  />
                  {showErr('basePrice', form.basePrice) && fieldErrors.basePrice && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.basePrice}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {locale === 'ar' ? 'السعر قبل الخصم (اختياري)' : 'Compare-at Price (Optional)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.compareAtPrice}
                    onBlur={() => setTouched((t) => ({ ...t, compareAtPrice: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, compareAtPrice: true }));
                      setForm({ ...form, compareAtPrice: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.compareAtPrice), showErr('compareAtPrice', form.compareAtPrice))}
                  />
                  {showErr('compareAtPrice', form.compareAtPrice) && fieldErrors.compareAtPrice && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.compareAtPrice}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {locale === 'ar' ? 'الكمية في المخزون' : 'Stock Quantity'} *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.stockQuantity}
                    onBlur={() => setTouched((t) => ({ ...t, stockQuantity: true }))}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, stockQuantity: true }));
                      setForm({ ...form, stockQuantity: e.target.value });
                    }}
                    className={inputBorderClass(Boolean(fieldErrors.stockQuantity), showErr('stockQuantity', form.stockQuantity))}
                  />
                  {showErr('stockQuantity', form.stockQuantity) && fieldErrors.stockQuantity && (
                    <p className="text-[11px] text-red-600 mt-1 font-semibold">{fieldErrors.stockQuantity}</p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <AdminImageUploader
                    folder="products"
                    value={form.imageUrl}
                    onChange={(url) => setForm({ ...form, imageUrl: url })}
                    label={locale === 'ar' ? 'صورة المنتج الرئيسية (رفع مباشر)' : 'Main Product Image (Direct Upload)'}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    وصف مختصر (عربي)
                  </label>
                  <input
                    value={form.shortDescAr}
                    onChange={(e) => setForm({ ...form, shortDescAr: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Description (EN)
                  </label>
                  <input
                    dir="ltr"
                    value={form.shortDescEn}
                    onChange={(e) => setForm({ ...form, shortDescEn: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                {locale === 'ar' ? 'منتج مميز في الصفحة الرئيسية' : 'Featured on homepage'}
              </label>

              {message && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {message}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-teal-700 hover:bg-teal-800 text-white px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2"
                >
                  {saving && <Spinner size="sm" />}
                  <span>{t.save}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-5 py-2 rounded-xl text-sm font-semibold"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المنتج' : 'Product'}</th>
                  <th className="p-3 text-start">SKU</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'التكلفة' : 'Cost'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'السعر' : 'Price'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الهامش' : 'Margin'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المخزون' : 'Stock'}</th>
                  <th className="p-3 text-start">{t.status}</th>
                  <th className="p-3 text-start"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const margin = p.basePrice - p.costPrice;
                  const marginPct = p.basePrice > 0 ? Math.round((margin / p.basePrice) * 100) : 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="p-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          {p.images[0]?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.images[0].url}
                              alt={p.name.ar}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 shrink-0" />
                          )}
                          <span>{pickLocalized(p.name, locale)}</span>
                        </div>
                      </td>
                      <td className="p-3 font-mono text-xs text-slate-600">{p.sku}</td>
                      <td className="p-3 text-slate-600">{p.costPrice} {t.egp}</td>
                      <td className="p-3 font-bold text-slate-900">{p.basePrice} {t.egp}</td>
                      <td className="p-3 text-emerald-700 font-semibold">
                        +{margin} ({marginPct}%)
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                            p.stockQuantity <= p.lowStockThreshold
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {p.stockQuantity}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {t[p.status]}
                        </span>
                      </td>
                      <td className="p-3 flex gap-2">
                        <button
                          onClick={() => openEdit(p)}
                          className="text-teal-700 hover:underline font-semibold"
                        >
                          {t.edit}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(p)}
                          className="text-red-600 hover:underline font-semibold"
                        >
                          {t.delete}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminConfirmModal
            open={Boolean(deleteTarget)}
            title={locale === 'ar' ? 'تأكيد حذف المنتج' : 'Confirm Delete Product'}
            description={
              locale === 'ar'
                ? `هل أنت متأكد من حذف "${deleteTarget?.name.ar ?? ''}" نهائيًا؟ لا يمكن التراجع عن هذا الإجراء.`
                : `Are you sure you want to permanently delete "${deleteTarget?.name.en || deleteTarget?.name.ar || ''}"?`
            }
            confirmLabel={locale === 'ar' ? 'نعم، احذف المنتج' : 'Delete Product'}
            cancelLabel={locale === 'ar' ? 'إلغاء' : 'Cancel'}
            loading={deleting}
            onConfirm={confirmDelete}
            onCancel={() => setDeleteTarget(null)}
          />
        </div>
      )}
    </AdminShell>
  );
}
