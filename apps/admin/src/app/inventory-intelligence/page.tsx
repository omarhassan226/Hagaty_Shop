'use client';

import { useEffect, useState } from 'react';
import type { InventoryIntelligenceDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminInventoryIntelligencePage() {
  const { locale, t } = useAdminLocale();
  const [data, setData] = useState<InventoryIntelligenceDto | null>(null);

  useEffect(() => {
    adminFetch<InventoryIntelligenceDto>('/admin/analytics/inventory-intelligence').then(
      (res) => {
        if (res.ok && res.data) setData(res.data);
      },
    );
  }, []);

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <h1 className="text-2xl font-bold text-slate-900">{t.inventoryIntel}</h1>

          {data && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                  <div className="text-xs font-semibold text-slate-500">
                    {locale === 'ar'
                      ? `رأس المال في المخزون (من ${data.inventoryBudgetCapEgp} ج.م)`
                      : `Stock Capital (of ${data.inventoryBudgetCapEgp} EGP Cap)`}
                  </div>
                  <div className="text-3xl font-bold text-teal-700">
                    {data.totalStockCapitalEgp.toLocaleString()} <span className="text-sm">{t.egp}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full"
                      style={{ width: `${Math.min(100, data.budgetUtilizationPct)}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500">{data.budgetUtilizationPct}%</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="text-xs font-semibold text-slate-500">
                    {locale === 'ar' ? 'مخزون منخفض / نفد تمامًا' : 'Low Stock / Out of Stock'}
                  </div>
                  <div className="text-3xl font-bold text-amber-600 mt-2">
                    {data.lowStockCount} / <span className="text-red-600">{data.outOfStockCount}</span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5 text-xs">
                  <div className="font-bold text-slate-700">
                    {locale === 'ar' ? 'توزيع رأس المال حسب القسم' : 'Capital by Category'}
                  </div>
                  {data.byCategory.map((c) => (
                    <div key={c.categoryId} className="flex justify-between">
                      <span>{locale === 'en' && c.nameEn ? c.nameEn : c.nameAr}</span>
                      <b>{c.capitalEgp} {t.egp}</b>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-3 text-start">{locale === 'ar' ? 'المنتج' : 'Product'}</th>
                      <th className="p-3 text-start">{locale === 'ar' ? 'المخزون' : 'Stock'}</th>
                      <th className="p-3 text-start">{locale === 'ar' ? 'قيمة المخزون' : 'Stock Value'}</th>
                      <th className="p-3 text-start">{locale === 'ar' ? 'مبيعات 30 يوم' : '30d Sold'}</th>
                      <th className="p-3 text-start">{locale === 'ar' ? 'أيام التغطية' : 'Days Left'}</th>
                      <th className="p-3 text-start">{locale === 'ar' ? 'مشاهدات 30 يوم' : '30d Views'}</th>
                      <th className="p-3 text-start">{locale === 'ar' ? 'التصنيف' : 'Speed'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((item) => (
                      <tr key={item.productId}>
                        <td className="p-3 font-semibold">
                          {locale === 'en' && item.nameEn ? item.nameEn : item.nameAr}
                          <div className="text-xs font-mono text-slate-400">{item.sku}</div>
                        </td>
                        <td className="p-3 font-bold">{item.stockQuantity}</td>
                        <td className="p-3">{item.stockValueEgp} {t.egp}</td>
                        <td className="p-3 font-bold text-teal-700">{item.unitsSold30d}</td>
                        <td className="p-3 font-mono text-xs">
                          {item.daysOfStockRemaining !== null ? `${item.daysOfStockRemaining}d` : '—'}
                        </td>
                        <td className="p-3">{item.views30d}</td>
                        <td className="p-3">
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                              item.classification === 'fast_mover'
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.classification === 'out_of_stock'
                                  ? 'bg-red-100 text-red-700'
                                  : item.classification === 'steady'
                                    ? 'bg-teal-50 text-teal-700'
                                    : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.classification}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
