'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { TicketPercent, Trash2 } from 'lucide-react';
import type { AdminCouponDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminAiAutofillBar } from '../../components/AdminAiAutofillBar';
import { Spinner } from '../../components/Spinner';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminCouponsPage() {
  const { locale, t } = useAdminLocale();
  const [coupons, setCoupons] = useState<AdminCouponDto[]>([]);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('10');
  const [minimumOrderValue, setMinimumOrderValue] = useState('200');
  const [usageLimit, setUsageLimit] = useState('100');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await adminFetch<AdminCouponDto[]>('/admin/coupons');
    if (res.ok && res.data) setCoupons(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await adminFetch('/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
        minimumOrderValue: Number(minimumOrderValue),
        usageLimit: Number(usageLimit),
        isActive: true,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Error');
      return;
    }
    setCode('');
    await load();
  }

  async function toggleActive(c: AdminCouponDto) {
    await adminFetch(`/admin/coupons/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    await load();
  }

  async function handleDelete(id: string) {
    await adminFetch(`/admin/coupons/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
            <TicketPercent className="w-6 h-6 text-teal-700" />
            <span>{t.coupons}</span>
          </h1>

          <AdminAiAutofillBar
            entityType="coupon"
            placeholderAr="اكتب فكرة العرض (مثال: خصم افتتاح الصيف لعملاء الإسماعيلية) لاقتراح كود وقيمة آمنة للربح"
            placeholderEn="Describe your campaign (e.g. Summer Canal Cities launch promo) to generate a safe coupon"
            onGenerated={(f) => {
              if (typeof f.code === 'string' && f.code) setCode(f.code.toUpperCase());
              if (f.discountType === 'fixed' || f.discountType === 'percentage') {
                setDiscountType(f.discountType);
              }
              if (typeof f.discountValue === 'number' && f.discountValue > 0) {
                setDiscountValue(String(f.discountValue));
              }
              if (typeof f.minimumOrderValue === 'number' && f.minimumOrderValue >= 0) {
                setMinimumOrderValue(String(f.minimumOrderValue));
              }
              if (typeof f.usageLimit === 'number' && f.usageLimit >= 0) {
                setUsageLimit(String(f.usageLimit));
              }
            }}
          />

          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">Code *</label>
              <input
                required
                dir="ltr"
                placeholder="WELCOME10"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'النوع' : 'Type'}
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                <option value="percentage">{locale === 'ar' ? 'نسبة %' : 'Percent %'}</option>
                <option value="fixed">{locale === 'ar' ? 'مبلغ ثابت ج.م' : 'Fixed EGP'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'القيمة' : 'Value'}
              </label>
              <input
                type="number"
                required
                min="1"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'حد أدنى (ج.م)' : 'Min Order'}
              </label>
              <input
                type="number"
                min="0"
                value={minimumOrderValue}
                onChange={(e) => setMinimumOrderValue(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'حد الاستخدام' : 'Max Uses'}
              </label>
              <input
                type="number"
                min="0"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5"
            >
              {saving && <Spinner size="sm" />}
              <span>+ {t.add}</span>
            </button>
            {error && <p className="sm:col-span-6 text-xs text-red-600">{error}</p>}
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">Code</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الخصم' : 'Discount'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الحد الأدنى' : 'Min Order'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الاستخدام' : 'Used'}</th>
                  <th className="p-3 text-start">{t.status}</th>
                  <th className="p-3 text-start"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      {locale === 'ar' ? 'لا توجد أكواد خصم بعد' : 'No coupons yet'}
                    </td>
                  </tr>
                ) : (
                  coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-mono font-bold text-teal-800">{c.code}</td>
                      <td className="p-3 font-bold">
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}%`
                          : `${c.discountValue} ${t.egp}`}
                      </td>
                      <td className="p-3">{c.minimumOrderValue} {t.egp}</td>
                      <td className="p-3 font-mono text-xs">
                        {c.usageCount} / {c.usageLimit || '∞'}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => toggleActive(c)}
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                            c.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {c.isActive ? t.active : t.inactive}
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="text-red-600 hover:text-red-700 p-1"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
