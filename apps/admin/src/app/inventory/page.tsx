'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { pickLocalized, type AdminProductDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface MovementRow {
  _id: string;
  sku: string;
  productNameAr: string;
  quantityChange: number;
  stockAfter: number;
  reason: string;
  referenceId?: string;
  note?: string;
  createdAt: string;
}

export default function AdminInventoryPage() {
  const { locale, t } = useAdminLocale();
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [productId, setProductId] = useState('');
  const [quantityChange, setQuantityChange] = useState('5');
  const [reason, setReason] = useState<'manual_restock' | 'manual_adjustment' | 'damaged'>(
    'manual_restock',
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [pRes, mRes] = await Promise.all([
      adminFetch<{ items: AdminProductDto[] }>('/admin/products?limit=100'),
      adminFetch<MovementRow[]>('/admin/inventory/movements?limit=50'),
    ]);
    if (pRes.ok && pRes.data) {
      setProducts(pRes.data.items);
      if (!productId && pRes.data.items[0]) setProductId(pRes.data.items[0].id);
    }
    if (mRes.ok && mRes.data) setMovements(mRes.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAdjust(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await adminFetch('/admin/inventory/adjustments', {
      method: 'POST',
      body: JSON.stringify({
        productId,
        quantityChange: Number(quantityChange),
        reason,
        note: note || undefined,
      }),
    });
    if (!res.ok) {
      setError(res.error || 'Error');
      return;
    }
    setNote('');
    await load();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <h1 className="text-2xl font-bold text-slate-900">{t.inventory}</h1>

          <form
            onSubmit={handleAdjust}
            className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'المنتج' : 'Product'}
              </label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {pickLocalized(p.name, locale)} ({p.stockQuantity})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'التغيير (+/-)' : 'Qty Change (+/-)'}
              </label>
              <input
                type="number"
                required
                value={quantityChange}
                onChange={(e) => setQuantityChange(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'السبب' : 'Reason'}
              </label>
              <select
                value={reason}
                onChange={(e) =>
                  setReason(e.target.value as 'manual_restock' | 'manual_adjustment' | 'damaged')
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                <option value="manual_restock">{locale === 'ar' ? 'توريد / إعادة شراء' : 'Restock'}</option>
                <option value="manual_adjustment">{locale === 'ar' ? 'تعديل جرد' : 'Stocktake Adjustment'}</option>
                <option value="damaged">{locale === 'ar' ? 'تالف' : 'Damaged'}</option>
              </select>
            </div>
            <button
              type="submit"
              className="bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded-xl text-sm font-semibold"
            >
              {locale === 'ar' ? 'تسجيل الحركة' : 'Record'}
            </button>
            <input
              placeholder={locale === 'ar' ? 'ملاحظة (اختياري)...' : 'Note (optional)...'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="md:col-span-5 border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
            />
            {error && <p className="md:col-span-5 text-xs text-red-600">{error}</p>}
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المنتج' : 'Product'}</th>
                  <th className="p-3 text-start">SKU</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'التغيير' : 'Change'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'الرصيد بعد' : 'After'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'السبب / المرجع' : 'Reason / Ref'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'التاريخ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m._id}>
                    <td className="p-3 font-semibold">{m.productNameAr}</td>
                    <td className="p-3 font-mono text-xs">{m.sku}</td>
                    <td
                      className={`p-3 font-bold ${
                        m.quantityChange > 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="p-3 font-mono">{m.stockAfter}</td>
                    <td className="p-3 text-xs text-slate-600">
                      {m.reason} {m.referenceId ? `(${m.referenceId})` : ''} {m.note ? `— ${m.note}` : ''}
                    </td>
                    <td className="p-3 text-xs text-slate-500 font-mono">
                      {new Date(m.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
