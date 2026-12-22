'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import type { InventoryIntelligenceDto, StockAlertSummaryItemDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminInventoryIntelligencePage() {
  const { locale, t } = useAdminLocale();
  const [data, setData] = useState<InventoryIntelligenceDto | null>(null);
  const [alerts, setAlerts] = useState<StockAlertSummaryItemDto[]>([]);

  useEffect(() => {
    adminFetch<InventoryIntelligenceDto>('/admin/analytics/inventory-intelligence').then(
      (res) => {
        if (res.ok && res.data) setData(res.data);
      },
    );
    adminFetch<StockAlertSummaryItemDto[]>('/admin/stock-alerts/summary').then((res) => {
      if (res.ok && Array.isArray(res.data)) setAlerts(res.data);
    });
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

              {/* Back-in-Stock Customer Demand Alerts */}
              <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-slate-900 text-base inline-flex items-center gap-2">
                    <BellRing className="w-5 h-5 text-amber-600" />
                    <span>
                      {locale === 'ar'
                        ? 'طلبات الانتظار على المنتجات النافذة (Back-in-Stock Demand)'
                        : 'Back-in-Stock Waitlist Demand'}
                    </span>
                  </h2>
                  <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                    {alerts.reduce((sum, a) => sum + a.waitingCount, 0)}{' '}
                    {locale === 'ar' ? 'عميل منتظر' : 'waiting'}
                  </span>
                </div>
                {alerts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {locale === 'ar'
                      ? 'لا توجد طلبات انتظار مسجلة حاليًا على منتجات نافذة.'
                      : 'No active back-in-stock waitlist requests yet.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {alerts.map((a) => (
                      <div
                        key={a.productId}
                        className="flex items-center gap-3 border border-slate-200 rounded-xl p-3 bg-slate-50/70"
                      >
                        {a.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={a.imageUrl}
                            alt={a.nameAr}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-slate-200 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-xs text-slate-900 truncate">
                            {locale === 'en' && a.nameEn ? a.nameEn : a.nameAr}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">{a.sku}</div>
                          <div className="text-xs font-bold text-amber-700 mt-0.5">
                            {a.waitingCount}{' '}
                            {locale === 'ar' ? 'عميل طلب التنبيه' : 'customers waiting'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
