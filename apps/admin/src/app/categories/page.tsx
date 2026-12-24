'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { pickLocalized, type PublicCategoryDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminImageUploader } from '../../components/ImageUploader';
import { AdminAiAutofillBar } from '../../components/AdminAiAutofillBar';
import { AdminConfirmModal } from '../../components/AdminConfirmModal';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';
import { inputBorderClass, validateCategoryFields } from '../../lib/live-validation';

export default function AdminCategoriesPage() {
  const { locale, t } = useAdminLocale();
  const [categories, setCategories] = useState<PublicCategoryDto[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PublicCategoryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const catErrors = validateCategoryFields({ nameAr, slug, sortOrder });
  const showCatErr = (k: keyof typeof catErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  async function load() {
    const res = await adminFetch<PublicCategoryDto[]>('/admin/categories');
    if (res.ok && res.data) setCategories(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  function startEdit(c: PublicCategoryDto) {
    setEditingId(c.id);
    setNameAr(c.name.ar);
    setNameEn(c.name.en ?? '');
    setSlug(c.slug);
    setImageUrl(c.imageUrl ?? '');
    setSortOrder(String(c.sortOrder));
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setNameAr('');
    setNameEn('');
    setSlug('');
    setImageUrl('');
    setSortOrder('1');
    setTouched({});
    setError(null);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: { ar: nameAr, en: nameEn || undefined },
      slug,
      imageUrl: imageUrl || undefined,
      sortOrder: Number(sortOrder),
      isActive: true,
    };
    const res = editingId
      ? await adminFetch(`/admin/categories/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await adminFetch('/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    if (!res.ok) {
      setError(res.error || 'Error');
      return;
    }
    resetForm();
    await load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    await adminFetch(`/admin/categories/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    setDeleteTarget(null);
    await load();
  }

  async function toggleActive(c: PublicCategoryDto) {
    await adminFetch(`/admin/categories/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    await load();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <h1 className="text-2xl font-bold text-slate-900">{t.categories}</h1>

          <AdminAiAutofillBar
            entityType="category"
            imageUrl={imageUrl}
            context={{ nameAr, nameEn }}
            placeholderAr="اكتب فكرة القسم (مثال: مستلزمات العناية بالبشرة والشعر) ليولّد الاسم العربي والإنجليزي والـ Slug"
            placeholderEn="Enter category idea (e.g. Hair & Beauty Care) to auto-fill bilingual fields"
            onGenerated={(f) => {
              if (typeof f.nameAr === 'string' && f.nameAr) setNameAr(f.nameAr);
              if (typeof f.nameEn === 'string' && f.nameEn) setNameEn(f.nameEn);
              if (typeof f.slug === 'string' && f.slug) setSlug(f.slug);
            }}
          />

          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم عربي *</label>
              <input
                required
                value={nameAr}
                onBlur={() => setTouched((t) => ({ ...t, nameAr: true }))}
                onChange={(e) => {
                  setTouched((t) => ({ ...t, nameAr: true }));
                  setNameAr(e.target.value);
                }}
                className={inputBorderClass(Boolean(catErrors.nameAr), showCatErr('nameAr', nameAr))}
              />
              {showCatErr('nameAr', nameAr) && catErrors.nameAr && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">{catErrors.nameAr}</p>
              )}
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
                onBlur={() => setTouched((t) => ({ ...t, slug: true }))}
                onChange={(e) => {
                  setTouched((t) => ({ ...t, slug: true }));
                  setSlug(e.target.value);
                }}
                className={inputBorderClass(Boolean(catErrors.slug), showCatErr('slug', slug))}
              />
              {showCatErr('slug', slug) && catErrors.slug && (
                <p className="text-[11px] text-red-600 mt-1 font-semibold">{catErrors.slug}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'الترتيب' : 'Order'}
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded-xl text-sm font-semibold"
              >
                {editingId ? t.save : `+ ${t.add}`}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="border border-slate-300 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600"
                >
                  {locale === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              )}
            </div>
            <div className="md:col-span-5">
              <AdminImageUploader
                folder="categories"
                value={imageUrl}
                onChange={setImageUrl}
                label={locale === 'ar' ? 'صورة القسم (اختياري)' : 'Category Image (Optional)'}
              />
            </div>
            {error && <p className="md:col-span-5 text-xs text-red-600">{error}</p>}
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الترتيب' : 'Order'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الاسم' : 'Name'}</th>
                  <th className="p-3 text-start">Slug</th>
                  <th className="p-3 text-start">{t.status}</th>
                  <th className="p-3 text-start"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-mono">{c.sortOrder}</td>
                    <td className="p-3 font-semibold">
                      <div className="flex items-center gap-2.5">
                        {c.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={c.imageUrl}
                            alt={c.name.ar}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-100 shrink-0" />
                        )}
                        <span>{pickLocalized(c.name, locale)}</span>
                      </div>
                    </td>
                    <td className="p-3 font-mono text-xs text-slate-600">{c.slug}</td>
                    <td className="p-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-md font-semibold ${
                          c.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {c.isActive ? t.active : t.inactive}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => startEdit(c)}
                          className="text-teal-700 hover:underline font-semibold text-xs"
                        >
                          {t.edit}
                        </button>
                        <button
                          onClick={() => toggleActive(c)}
                          className="text-slate-600 hover:underline font-semibold text-xs"
                        >
                          {c.isActive
                            ? locale === 'ar' ? 'تعطيل' : 'Disable'
                            : locale === 'ar' ? 'تفعيل' : 'Enable'}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(c)}
                          className="text-red-600 hover:underline font-semibold text-xs"
                        >
                          {t.delete}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <AdminConfirmModal
            open={Boolean(deleteTarget)}
            title={locale === 'ar' ? 'تأكيد حذف القسم' : 'Confirm Delete Category'}
            description={
              locale === 'ar'
                ? `هل أنت متأكد من حذف قسم "${deleteTarget?.name.ar ?? ''}"؟`
                : `Are you sure you want to delete category "${deleteTarget?.name.en || deleteTarget?.name.ar || ''}"?`
            }
            confirmLabel={locale === 'ar' ? 'نعم، احذف القسم' : 'Delete Category'}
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
