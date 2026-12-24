'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  pickLocalized,
  type AdminProductDto,
  type PublicBundleDto,
} from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminImageUploader } from '../../components/ImageUploader';
import { AdminAiAutofillBar } from '../../components/AdminAiAutofillBar';
import { AdminConfirmModal } from '../../components/AdminConfirmModal';
import { Spinner } from '../../components/Spinner';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminBundlesPage() {
  const { locale, t } = useAdminLocale();
  const [bundles, setBundles] = useState<PublicBundleDto[]>([]);
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PublicBundleDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [descAr, setDescAr] = useState('');
  const [descEn, setDescEn] = useState('');
  const [bundlePrice, setBundlePrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    const [bRes, pRes] = await Promise.all([
      adminFetch<PublicBundleDto[]>('/admin/bundles'),
      adminFetch<{ items: AdminProductDto[] }>('/admin/products?limit=100'),
    ]);
    if (bRes.ok && bRes.data) setBundles(bRes.data);
    if (pRes.ok && pRes.data) setProducts(pRes.data.items);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function toggleProduct(id: string) {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const selectedProducts = products.filter((p) => selectedProductIds.includes(p.id));
  const itemsSumPrice = selectedProducts.reduce((s, p) => s + p.basePrice, 0);

  function startEditBundle(b: PublicBundleDto) {
    setEditingId(b.id);
    setNameAr(b.name.ar);
    setNameEn(b.name.en ?? '');
    setSlug(b.slug);
    setDescAr(b.description?.ar ?? '');
    setDescEn(b.description?.en ?? '');
    setBundlePrice(String(b.bundlePrice));
    setCompareAtPrice(b.compareAtPrice ? String(b.compareAtPrice) : '');
    setImageUrl(b.image?.url ?? '');
    setSelectedProductIds(b.items.map((i) => i.productId));
    setShowForm(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (selectedProductIds.length === 0) {
      setError(locale === 'ar' ? 'اختر منتجًا واحدًا على الأقل للباقة' : 'Select at least 1 product');
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      name: { ar: nameAr, en: nameEn || undefined },
      slug,
      description: descAr ? { ar: descAr, en: descEn || undefined } : undefined,
      items: selectedProductIds.map((productId) => ({ productId, quantity: 1 })),
      bundlePrice: Number(bundlePrice),
      compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
      image: imageUrl ? { url: imageUrl, altAr: nameAr } : undefined,
      status: 'published',
      stockPolicy: 'derived',
    };
    const res = editingId
      ? await adminFetch(`/admin/bundles/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/admin/bundles', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Error saving bundle');
      return;
    }
    setShowForm(false);
    setEditingId(null);
    setNameAr('');
    setNameEn('');
    setSlug('');
    setDescAr('');
    setDescEn('');
    setBundlePrice('');
    setCompareAtPrice('');
    setImageUrl('');
    setSelectedProductIds([]);
    await loadAll();
  }

  async function confirmDeleteBundle() {
    if (!deleteTarget) return;
    setDeleting(true);
    await adminFetch(`/admin/bundles/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    setDeleteTarget(null);
    await loadAll();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-slate-900">{t.bundles}</h1>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded-xl text-sm font-semibold"
            >
              {showForm ? (locale === 'ar' ? 'إغلاق' : 'Close') : `+ ${t.add}`}
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={handleCreate}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <AdminAiAutofillBar
                entityType="bundle"
                imageUrl={imageUrl}
                context={{
                  itemsSumPrice,
                  selectedProductNames: selectedProducts.map((p) => p.name.ar),
                }}
                placeholderAr="اكتب فكرة الباقة بعد اختيار منتجاتها (مثال: بوكس دلع العيد للبنات) لتوليد الاسم والسعر والوصف"
                placeholderEn="Enter bundle theme after picking products to auto-generate title, price & copy"
                onGenerated={(f) => {
                  if (typeof f.nameAr === 'string' && f.nameAr) setNameAr(f.nameAr);
                  if (typeof f.nameEn === 'string' && f.nameEn) setNameEn(f.nameEn);
                  if (typeof f.slug === 'string' && f.slug) setSlug(f.slug);
                  if (typeof f.descriptionAr === 'string' && f.descriptionAr) setDescAr(f.descriptionAr);
                  if (typeof f.descriptionEn === 'string' && f.descriptionEn) setDescEn(f.descriptionEn);
                  if (typeof f.bundlePrice === 'number' && f.bundlePrice > 0) {
                    setBundlePrice(String(f.bundlePrice));
                  }
                  if (typeof f.compareAtPrice === 'number' && f.compareAtPrice > 0) {
                    setCompareAtPrice(String(f.compareAtPrice));
                  }
                }}
              />

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  {locale === 'ar'
                    ? `اختر المنتجات داخل الباقة (مجموع أسعارها: ${itemsSumPrice} ج.م):`
                    : `Select Products in Bundle (Sum: ${itemsSumPrice} EGP):`}
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2 border border-slate-200 rounded-xl bg-slate-50">
                  {products.map((p) => {
                    const active = selectedProductIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProduct(p.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600'
                        }`}
                      >
                        {pickLocalized(p.name, locale)} ({p.basePrice} {t.egp})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">اسم الباقة عربي *</label>
                  <input
                    required
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">English Name</label>
                  <input
                    dir="ltr"
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Slug *</label>
                  <input
                    required
                    dir="ltr"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'سعر الباقة (ج.م) *' : 'Bundle Price (EGP) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={bundlePrice}
                    onChange={(e) => setBundlePrice(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'السعر قبل الخصم' : 'Compare At Price'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={compareAtPrice}
                    onChange={(e) => setCompareAtPrice(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <textarea
                  rows={2}
                  value={descAr}
                  onChange={(e) => setDescAr(e.target.value)}
                  placeholder="وصف الباقة بالعربي"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  dir="ltr"
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  placeholder="English bundle description"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <AdminImageUploader
                folder="bundles"
                value={imageUrl}
                onChange={setImageUrl}
                label={locale === 'ar' ? 'صورة الباقة (اختياري)' : 'Bundle Image (Optional)'}
              />

              {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

              <button
                type="submit"
                disabled={saving}
                className="bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2"
              >
                {saving && <Spinner size="sm" />}
                <span>{t.save}</span>
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bundles.map((b) => (
              <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-slate-900">{pickLocalized(b.name, locale)}</h2>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-semibold">
                    {t[b.status]}
                  </span>
                </div>
                <p className="text-sm text-slate-600">{pickLocalized(b.description, locale)}</p>
                <div className="flex items-center gap-4 pt-2 text-sm">
                  <span className="font-bold text-teal-700">
                    {b.bundlePrice} {t.egp}
                  </span>
                  {b.compareAtPrice && (
                    <span className="line-through text-slate-400">
                      {b.compareAtPrice} {t.egp}
                    </span>
                  )}
                  <span className="text-xs text-slate-600">
                    {locale === 'ar' ? `المتاح من المخزون: ${b.availableStock}` : `Derived stock: ${b.availableStock}`}
                  </span>
                </div>
                <div className="flex items-center gap-3 pt-2 border-t border-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() => startEditBundle(b)}
                    className="text-teal-700 hover:underline font-bold"
                  >
                    {t.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(b)}
                    className="text-red-600 hover:underline font-bold"
                  >
                    {t.delete}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <AdminConfirmModal
            open={Boolean(deleteTarget)}
            title={locale === 'ar' ? 'تأكيد حذف الباقة' : 'Confirm Delete Bundle'}
            description={
              locale === 'ar'
                ? `هل أنت متأكد من حذف باقة "${deleteTarget?.name.ar ?? ''}" نهائيًا؟`
                : `Are you sure you want to delete bundle "${deleteTarget?.name.en || deleteTarget?.name.ar || ''}"?`
            }
            confirmLabel={locale === 'ar' ? 'نعم، احذف الباقة' : 'Delete Bundle'}
            cancelLabel={locale === 'ar' ? 'إلغاء' : 'Cancel'}
            loading={deleting}
            onConfirm={confirmDeleteBundle}
            onCancel={() => setDeleteTarget(null)}
          />
        </div>
      )}
    </AdminShell>
  );
}
