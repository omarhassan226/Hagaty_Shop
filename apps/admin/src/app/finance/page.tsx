'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { ExpenseDto, ProfitLossReportDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch, API_URL } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminFinancePage() {
  const { locale, t } = useAdminLocale();
  const [pnl, setPnl] = useState<ProfitLossReportDto | null>(null);
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<ExpenseDto['category']>('ads');
  const [amount, setAmount] = useState('');
  const [utmSource, setUtmSource] = useState('instagram');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [pRes, eRes] = await Promise.all([
      adminFetch<ProfitLossReportDto>('/admin/analytics/profit-loss'),
      adminFetch<ExpenseDto[]>('/admin/expenses'),
    ]);
    if (pRes.ok && pRes.data) setPnl(pRes.data);
    if (eRes.ok && eRes.data) setExpenses(eRes.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddExpense(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await adminFetch('/admin/expenses', {
      method: 'POST',
      body: JSON.stringify({
        date,
        category,
        amount: Number(amount),
        utmSource: category === 'ads' ? utmSource : undefined,
        utmCampaign: category === 'ads' && utmCampaign ? utmCampaign : undefined,
        note,
      }),
    });
    if (!res.ok) {
      setError(res.error || 'Error');
      return;
    }
    setAmount('');
    setNote('');
    await load();
  }

  async function handleDelete(id: string) {
    await adminFetch(`/admin/expenses/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t.finance}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {locale === 'ar'
                  ? 'تقرير الأرباح الحقيقية واقتصاديات الطلب الواحد (المبيعات الإجمالية ≠ الربح)'
                  : 'True Unit Economics & Profit/Loss (Gross Sales ≠ Net Profit)'}
              </p>
            </div>
            <a
              href={`${API_URL}/admin/analytics/profit-loss?format=csv`}
              target="_blank"
              rel="noreferrer"
              className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-semibold"
            >
              {locale === 'ar' ? 'تصدير CSV' : 'Export CSV'}
            </a>
          </div>

          {pnl && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-3 text-sm">
                <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
                  {locale === 'ar' ? 'قائمة الأرباح والخسائر (آخر 30 يومًا)' : 'P&L Waterfall (Last 30 Days)'}
                </h2>
                <div className="flex justify-between text-slate-500">
                  <span>{locale === 'ar' ? 'إجمالي قيمة الطلبات المسجلة (Gross)' : 'Gross Order Value'}</span>
                  <span>{pnl.grossOrderValue} {t.egp} ({pnl.ordersCreatedCount})</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900">
                  <span>{locale === 'ar' ? 'الإيراد المحصّل من الطلبات المسلّمة' : 'Delivered Revenue'}</span>
                  <span>{pnl.deliveredRevenue} {t.egp} ({pnl.ordersDeliveredCount})</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>(-) {locale === 'ar' ? 'تكلفة البضاعة (COGS)' : 'Product COGS'}</span>
                  <span>-{pnl.totalCogs}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>(-) {locale === 'ar' ? 'التغليف والتجهيز' : 'Packaging & Prep'}</span>
                  <span>-{pnl.totalPackagingCost}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>(-) {locale === 'ar' ? 'مساهمة الشحن يتحملها المتجر' : 'Merchant Shipping Subsidy'}</span>
                  <span>-{pnl.merchantShippingSubsidy}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>(-) {locale === 'ar' ? 'خسائر شحن المرتجعات / رفض الاستلام' : 'Refused COD Shipping Loss'}</span>
                  <span>-{pnl.returnedShippingLoss}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>(-) {locale === 'ar' ? 'مصروفات الإعلانات' : 'Marketing / Ad Spend'}</span>
                  <span>-{pnl.adSpend}</span>
                </div>
                <div className="flex justify-between font-bold text-teal-800 bg-teal-50 px-3 py-2 rounded-xl">
                  <span>(=) {locale === 'ar' ? 'المساهمة المتبقية (Contribution Margin)' : 'Contribution Margin'}</span>
                  <span>{pnl.contributionMargin} {t.egp}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>(-) {locale === 'ar' ? 'مصروفات تشغيلية وثابتة' : 'Fixed Operating Expenses'}</span>
                  <span>-{pnl.fixedOperatingExpenses}</span>
                </div>
                <div
                  className={`flex justify-between text-base font-bold px-3 py-2.5 rounded-xl ${
                    pnl.netProfit >= 0
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-red-50 text-red-800'
                  }`}
                >
                  <span>(=) {locale === 'ar' ? 'صافي الربح (Net Profit)' : 'Net Profit'}</span>
                  <span>{pnl.netProfit} {t.egp}</span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                  <div className="text-xs text-slate-500 font-semibold">
                    {locale === 'ar' ? 'متوسط المساهمة لكل طلب مسلّم' : 'Contribution / Delivered Order'}
                  </div>
                  <div className="text-3xl font-bold text-teal-700">
                    {pnl.contributionPerDeliveredOrder} <span className="text-sm">{t.egp}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    AOV: <b>{pnl.aovDelivered} {t.egp}</b> • CAC: <b>{pnl.adCostPerDeliveredOrder} {t.egp}</b>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                  <div className="text-xs text-slate-500 font-semibold">
                    {locale === 'ar' ? 'نسبة رفض الاستلام (COD Refusal)' : 'COD Refusal Rate'}
                  </div>
                  <div className={`text-3xl font-bold ${pnl.refusalRatePct > 15 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {pnl.refusalRatePct}%
                  </div>
                  <div className="text-xs text-slate-500">
                    {locale === 'ar'
                      ? `مسلّم: ${pnl.ordersDeliveredCount} • مرتجع: ${pnl.ordersReturnedCount} • ملغي: ${pnl.ordersCancelledCount}`
                      : `Delivered: ${pnl.ordersDeliveredCount} • Returned: ${pnl.ordersReturnedCount}`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Add Expense Form */}
          <form
            onSubmit={handleAddExpense}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="font-bold text-slate-900 text-sm">
              {locale === 'ar' ? 'تسجيل مصروف إعلاني أو تشغيلي' : 'Log Ad Spend or Operating Expense'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseDto['category'])}
                className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                <option value="ads">{locale === 'ar' ? 'إعلانات (Ads)' : 'Ads'}</option>
                <option value="tools_hosting">{locale === 'ar' ? 'استضافة وأدوات' : 'Hosting & Tools'}</option>
                <option value="samples">{locale === 'ar' ? 'عينات ومشاوير' : 'Samples'}</option>
                <option value="packaging_bulk">{locale === 'ar' ? 'خامات تغليف' : 'Packaging Bulk'}</option>
                <option value="shipping_loss">{locale === 'ar' ? 'خسائر شحن إضافية' : 'Extra Shipping Loss'}</option>
                <option value="other_fixed">{locale === 'ar' ? 'مصروف ثابت آخر' : 'Other Fixed'}</option>
              </select>
              <input
                type="number"
                required
                min="1"
                placeholder={locale === 'ar' ? 'المبلغ (ج.م)' : 'Amount (EGP)'}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="utm_source (e.g. instagram)"
                value={utmSource}
                onChange={(e) => setUtmSource(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="utm_campaign"
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl px-4 py-2 text-sm font-semibold"
              >
                + {t.add}
              </button>
            </div>
            <input
              placeholder={locale === 'ar' ? 'ملاحظة (مثال: حملة فيديو بونيه الستان)...' : 'Note...'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
          </form>

          {/* Expenses Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 text-start">{locale === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'النوع' : 'Category'}</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'المبلغ' : 'Amount'}</th>
                  <th className="p-3 text-start">UTM</th>
                  <th className="p-3 text-start">{locale === 'ar' ? 'ملاحظة' : 'Note'}</th>
                  <th className="p-3 text-start"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="p-3 font-mono text-xs">{exp.date}</td>
                    <td className="p-3 font-semibold">{exp.category}</td>
                    <td className="p-3 font-bold text-red-700">{exp.amount} {t.egp}</td>
                    <td className="p-3 text-xs font-mono text-slate-500">
                      {exp.utmSource || '—'} {exp.utmCampaign ? `/ ${exp.utmCampaign}` : ''}
                    </td>
                    <td className="p-3 text-xs text-slate-600">{exp.note}</td>
                    <td className="p-3">
                      <button
                        onClick={() => handleDelete(exp.id)}
                        className="text-xs text-red-600 hover:underline font-semibold"
                      >
                        {t.delete}
                      </button>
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
