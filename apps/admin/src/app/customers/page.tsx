'use client';

import { useEffect, useState } from 'react';
import type { AdminCustomerProfileDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminCustomersPage() {
  const { locale, t } = useAdminLocale();
  const [customers, setCustomers] = useState<AdminCustomerProfileDto[]>([]);
  const [search, setSearch] = useState('');

  async function load() {
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const res = await adminFetch<AdminCustomerProfileDto[]>(`/admin/customers${qs}`);
    if (res.ok && res.data) setCustomers(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{t.customers}</h1>
            <div className="flex gap-2">
              <input
                placeholder={locale === 'ar' ? 'بحث بالاسم أو الموبايل...' : 'Search name or phone...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
                className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white"
              />
              <button
                onClick={load}
                className="bg-teal-700 text-white px-4 py-1.5 rounded-xl text-sm font-semibold"
              >
                {locale === 'ar' ? 'بحث' : 'Search'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">{locale === 'ar' ? 'العميل' : 'Customer'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المنطقة' : 'Location'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'إجمالي الطلبات' : 'Orders'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'مسلّم / مرتجع' : 'Delivered / Refused'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'إجمالي المشتريات' : 'LTV'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'مخاطر COD' : 'COD Risk'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      {locale === 'ar' ? 'لا يوجد عملاء مسجلون بعد' : 'No customers yet'}
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-xs font-mono text-slate-500">{c.phone}</div>
                      </td>
                      <td className="p-3 text-xs text-slate-700">
                        {c.lastGovernorate} {c.lastArea ? `- ${c.lastArea}` : ''}
                      </td>
                      <td className="p-3 font-bold">{c.stats.totalOrders}</td>
                      <td className="p-3 text-xs">
                        <span className="text-emerald-700 font-bold">{c.stats.deliveredOrders}</span>
                        {' / '}
                        <span className="text-red-600 font-bold">{c.stats.returnedOrders}</span>
                      </td>
                      <td className="p-3 font-bold text-teal-700">
                        {c.stats.totalDeliveredSpend} {t.egp}
                      </td>
                      <td className="p-3">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                            c.codRiskLevel === 'high_risk'
                              ? 'bg-red-100 text-red-700'
                              : c.codRiskLevel === 'watch'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {c.codRiskLevel} ({c.refusalRatePct}%)
                        </span>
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
