'use client';

import { useEffect, useState } from 'react';
import type {
  ConversionFunnelDto,
  LiveVisitorsDto,
  ProductAnalyticsRowDto,
  SearchAnalyticsDto,
  TrafficSourceRowDto,
} from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminAnalyticsPage() {
  const { locale, t } = useAdminLocale();
  const [live, setLive] = useState<LiveVisitorsDto | null>(null);
  const [funnel, setFunnel] = useState<ConversionFunnelDto | null>(null);
  const [products, setProducts] = useState<ProductAnalyticsRowDto[]>([]);
  const [search, setSearch] = useState<SearchAnalyticsDto | null>(null);
  const [traffic, setTraffic] = useState<TrafficSourceRowDto[]>([]);

  async function loadAll() {
    const [lRes, fRes, pRes, sRes, tRes] = await Promise.all([
      adminFetch<LiveVisitorsDto>('/admin/analytics/live-visitors'),
      adminFetch<ConversionFunnelDto>('/admin/analytics/funnel'),
      adminFetch<ProductAnalyticsRowDto[]>('/admin/analytics/products'),
      adminFetch<SearchAnalyticsDto>('/admin/analytics/search'),
      adminFetch<TrafficSourceRowDto[]>('/admin/analytics/traffic'),
    ]);
    if (lRes.ok && lRes.data) setLive(lRes.data);
    if (fRes.ok && fRes.data) setFunnel(fRes.data);
    if (pRes.ok && pRes.data) setProducts(pRes.data);
    if (sRes.ok && sRes.data) setSearch(sRes.data);
    if (tRes.ok && tRes.data) setTraffic(tRes.data);
  }

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(() => {
      adminFetch<LiveVisitorsDto>('/admin/analytics/live-visitors').then((r) => {
        if (r.ok && r.data) setLive(r.data);
      });
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const maxStep = Math.max(1, ...(funnel?.steps.map((s) => s.count) ?? [1]));

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t.analytics}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {locale === 'ar'
                  ? 'تحليلات آخر 30 يومًا + الزوار المتواجدون الآن (مجهولو الهوية)'
                  : 'Last 30 days behavior analytics + real-time anonymous visitors'}
              </p>
            </div>
            <button
              onClick={loadAll}
              className="bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-semibold"
            >
              {locale === 'ar' ? 'تحديث البيانات' : 'Refresh'}
            </button>
          </div>

          {/* Live Visitors */}
          <div className="bg-white rounded-2xl border border-teal-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                <h2 className="font-bold text-slate-900">
                  {locale === 'ar' ? 'الزوار المتواجدون الآن' : 'Live Active Visitors'}
                </h2>
                <span className="text-2xl font-bold text-teal-700">
                  {live?.activeCount ?? 0}
                </span>
              </div>
              <span className="text-xs text-slate-500">
                {live?.privacyNotice}
              </span>
            </div>

            {live && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-slate-50 rounded-xl p-3">
                  <div className="font-bold text-slate-700 mb-1.5">
                    {locale === 'ar' ? 'الأجهزة' : 'Devices'}
                  </div>
                  <div className="flex gap-3 text-slate-600">
                    <span>Mobile: <b>{live.byDevice.mobile}</b></span>
                    <span>Desktop: <b>{live.byDevice.desktop}</b></span>
                    <span>Tablet: <b>{live.byDevice.tablet}</b></span>
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <div className="font-bold text-slate-700 mb-1.5">
                    {locale === 'ar' ? 'الصفحات النشطة حاليًا' : 'Active Pages'}
                  </div>
                  {live.byPage.length === 0 ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    live.byPage.slice(0, 3).map((p) => (
                      <div key={p.path} className="flex justify-between font-mono">
                        <span className="truncate">{p.path}</span>
                        <b>{p.count}</b>
                      </div>
                    ))
                  )}
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <div className="font-bold text-slate-700 mb-1.5">
                    {locale === 'ar' ? 'مصادر الزيارات الحية' : 'Live Sources'}
                  </div>
                  {live.bySource.length === 0 ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    live.bySource.slice(0, 3).map((s) => (
                      <div key={s.source} className="flex justify-between">
                        <span>{s.source}</span>
                        <b>{s.count}</b>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Conversion Funnel & Abandoned Carts */}
          {funnel && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900">
                  {locale === 'ar' ? 'مسار التحويل (Conversion Funnel)' : 'Conversion Funnel'}
                </h2>
                <div className="space-y-2.5">
                  {funnel.steps.map((step) => (
                    <div key={step.key} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{locale === 'ar' ? step.labelAr : step.labelEn}</span>
                        <span>
                          {step.count} ({step.conversionFromPrevPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full"
                          style={{ width: `${Math.max(2, Math.round((step.count / maxStep) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900">
                  {locale === 'ar' ? 'السلات المتروكة (Cart Abandonment)' : 'Abandoned Carts'}
                </h2>
                <div className="text-3xl font-bold text-amber-600">
                  {funnel.abandonedCarts.sessionsCount}
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <div>
                    {locale === 'ar' ? 'معدل ترك السلة:' : 'Abandonment Rate:'}{' '}
                    <b>{funnel.abandonedCarts.abandonmentRatePct}%</b>
                  </div>
                  <div>
                    {locale === 'ar' ? 'قيمة تقديرية غير مكتملة:' : 'Est. Unfinished Value:'}{' '}
                    <b>{funnel.abandonedCarts.estimatedValueEgp} {t.egp}</b>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Product Analytics */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <div className="p-4 border-b border-slate-100 font-bold text-slate-900">
              {locale === 'ar' ? 'الأكثر مشاهدة وأداء المنتجات' : 'Most Viewed & Product Performance'}
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المنتج' : 'Product'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المشاهدات' : 'Views'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'إضافة للسلة' : 'ATC'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'نسبة السلة' : 'ATC %'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'مطلوب / مسلّم' : 'Ord / Del'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'التحويل' : 'Conv %'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.productId}>
                    <td className="p-3 font-semibold">
                      {locale === 'en' && p.nameEn ? p.nameEn : p.nameAr}
                      {p.highInterestLowConversion && (
                        <span className="ms-2 text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                          {locale === 'ar' ? 'اهتمام عالي / تحويل منخفض' : 'High Views / Low Conv'}
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-bold">{p.views}</td>
                    <td className="p-3">{p.addToCarts}</td>
                    <td className="p-3">{p.atcRatePct}%</td>
                    <td className="p-3">{p.unitsOrdered} / {p.unitsDelivered}</td>
                    <td className="p-3 font-bold text-teal-700">{p.conversionRatePct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Search Intelligence & Traffic UTM */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="font-bold text-slate-900">
                {locale === 'ar' ? 'ذكاء البحث (الأكثر بحثًا والبحث بلا نتائج)' : 'Search Intelligence'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="font-bold text-slate-700 mb-2">
                    {locale === 'ar' ? 'أكثر الكلمات بحثًا' : 'Top Searches'}
                  </div>
                  {(search?.topSearches ?? []).length === 0 ? (
                    <p className="text-slate-400">—</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {search!.topSearches.slice(0, 8).map((s) => (
                        <li key={s.query} className="flex justify-between bg-slate-50 px-2.5 py-1.5 rounded-lg">
                          <span>{s.query}</span>
                          <b>{s.count}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <div className="font-bold text-amber-700 mb-2">
                    {locale === 'ar' ? 'بحث بدون نتائج (فرص منتجات جديدة!)' : 'Zero-Result Searches'}
                  </div>
                  {(search?.zeroResultSearches ?? []).length === 0 ? (
                    <p className="text-slate-400">—</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {search!.zeroResultSearches.slice(0, 8).map((s) => (
                        <li key={s.query} className="flex justify-between bg-amber-50 px-2.5 py-1.5 rounded-lg text-amber-900">
                          <span>{s.query}</span>
                          <b>{s.count}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 overflow-x-auto">
              <h2 className="font-bold text-slate-900">
                {locale === 'ar' ? 'مصادر الزيارات وحملات UTM' : 'Traffic Sources & UTM Campaigns'}
              </h2>
              <table className="w-full text-xs">
                <thead className="text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 text-start">Source / Campaign</th>
                    <th className="py-2 text-start">Sessions</th>
                    <th className="py-2 text-start">Delivered</th>
                    <th className="py-2 text-start">Ads</th>
                    <th className="py-2 text-start">ROAS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {traffic.map((row) => (
                    <tr key={`${row.source}-${row.campaign}`}>
                      <td className="py-2 font-semibold">
                        {row.source} <span className="text-slate-400">/ {row.campaign}</span>
                      </td>
                      <td className="py-2">{row.sessions}</td>
                      <td className="py-2 font-bold text-emerald-700">{row.ordersDelivered}</td>
                      <td className="py-2">{row.adSpend}</td>
                      <td className="py-2 font-bold">{row.roas !== null ? `${row.roas}x` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
