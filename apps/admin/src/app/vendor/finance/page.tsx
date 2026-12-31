'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BarChart3,
  Eye,
  MessageCircle,
  Package,
  Receipt,
  ShoppingBag,
  Star,
  Wallet,
} from 'lucide-react';
import type { VendorAnalyticsDto, VendorFinanceSummaryDto } from '@hagaty/shared-types';
import { adminFetch } from '../../../lib/api';

const ENTRY_TYPE_AR: Record<string, string> = {
  subscription_fee: 'اشتراك باقة',
  order_commission: 'عمولة طلب',
  payout_settlement: 'تحويل مستحقات',
  refund_adjustment: 'تسوية مرتجع',
};

const LEDGER_STATUS_AR: Record<string, string> = {
  pending: 'معلق',
  paid: 'مدفوع',
  settled: 'مُسوّى',
  refunded: 'مسترد',
};

export default function VendorFinanceAndAnalyticsPage() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<VendorAnalyticsDto | null>(null);
  const [finance, setFinance] = useState<VendorFinanceSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [aRes, fRes] = await Promise.all([
        adminFetch<VendorAnalyticsDto>('/vendor/analytics'),
        adminFetch<VendorFinanceSummaryDto>('/vendor/finance'),
      ]);
      if (!aRes.ok && (aRes.error?.includes('401') || aRes.error?.includes('تسجيل الدخول'))) {
        router.replace('/vendor/login');
        return;
      }
      if (aRes.ok && aRes.data) setAnalytics(aRes.data);
      if (fRes.ok && fRes.data) setFinance(fRes.data);
      setLoading(false);
    }
    void load();
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="bg-slate-950 text-white h-16 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/vendor/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white"
          >
            <ArrowRight className="w-4 h-4" />
            <span>لوحة التاجر</span>
          </Link>
          <span className="text-slate-600">/</span>
          <h1 className="font-bold text-sm sm:text-base">التحليلات والمحاسبة</h1>
        </div>
        <Link
          href="/vendor/orders"
          className="text-xs font-bold bg-amber-600 hover:bg-amber-500 px-3 py-1.5 rounded-lg transition-colors"
        >
          طلباتي
        </Link>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            جاري تحميل البيانات...
          </div>
        ) : (
          <>
            {/* Analytics KPIs */}
            {analytics && (
              <section className="space-y-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2 text-base">
                  <BarChart3 className="w-5 h-5 text-teal-700" />
                  <span>أداء المتجر والزيارات</span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                    <div className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-teal-600" />
                      <span>مشاهدات المتجر</span>
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900">
                      {analytics.viewsCount}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                    <div className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ضغطات واتساب</span>
                    </div>
                    <div className="text-2xl font-extrabold text-emerald-700">
                      {analytics.whatsappClicksCount}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                    <div className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                      <span>إجمالي الطلبات</span>
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900">
                      {analytics.ordersCount}
                      <span className="text-xs font-medium text-slate-500 ms-1">
                        ({analytics.deliveredOrdersCount} مكتمل)
                      </span>
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                    <div className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-amber-500" />
                      <span>تقييم المتجر</span>
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900">
                      {analytics.averageRating.toFixed(1)}
                      <span className="text-xs font-medium text-slate-500 ms-1">
                        ({analytics.reviewCount})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top Products */}
                {analytics.topProducts.length > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <Package className="w-4 h-4 text-teal-700" />
                      <span>المنتجات الأكثر اهتمامًا ومبيعًا</span>
                    </h3>
                    <div className="divide-y divide-slate-100 text-xs">
                      {analytics.topProducts.map((p) => (
                        <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">{p.nameAr}</span>
                          <div className="flex items-center gap-4 text-slate-600">
                            <span>المشاهدات: {p.viewCount}</span>
                            <span className="text-teal-700 font-bold">المبيعات: {p.salesCount}</span>
                            <span>المخزون: {p.stockQuantity}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Separate Subscriptions vs Commission Accounting */}
            {finance && (
              <section className="space-y-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2 text-base">
                  <Wallet className="w-5 h-5 text-teal-700" />
                  <span>كشف الحساب والفواتير (الاشتراكات والعمولات منفصلة)</span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">الاشتراكات المدفوعة</div>
                    <div className="text-lg font-extrabold text-teal-700 mt-1">
                      {finance.subscriptionTotalPaidEgp} ج.م
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">عمولات الطلبات</div>
                    <div className="text-lg font-extrabold text-slate-900 mt-1">
                      {finance.commissionTotalEgp} ج.م
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">مستحقات تم تحويلها</div>
                    <div className="text-lg font-extrabold text-emerald-700 mt-1">
                      {finance.payoutsSettledEgp} ج.م
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">تسويات ومرتجعات</div>
                    <div className="text-lg font-extrabold text-rose-700 mt-1">
                      {finance.refundAdjustmentsEgp} ج.م
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-teal-700" />
                    <span>سجل القيود والفواتير</span>
                  </h3>
                  {finance.entries.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      لا توجد فواتير أو قيود مالية مسجلة حتى الآن.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-right">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="py-2 px-3">رقم الفاتورة</th>
                            <th className="py-2 px-3">النوع</th>
                            <th className="py-2 px-3">الوصف</th>
                            <th className="py-2 px-3">المبلغ</th>
                            <th className="py-2 px-3">الحالة</th>
                            <th className="py-2 px-3">التاريخ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {finance.entries.map((entry) => (
                            <tr key={entry.id}>
                              <td className="py-2.5 px-3 font-mono font-bold">
                                {entry.invoiceNumber || '—'}
                              </td>
                              <td className="py-2.5 px-3">
                                {ENTRY_TYPE_AR[entry.entryType] || entry.entryType}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">{entry.descriptionAr}</td>
                              <td className="py-2.5 px-3 font-bold text-slate-900">
                                {entry.amountEgp} ج.م
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                                  {LEDGER_STATUS_AR[entry.status] || entry.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-500">
                                {new Date(entry.createdAt).toLocaleDateString('ar-EG')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
