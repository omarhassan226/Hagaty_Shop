'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bot,
  Boxes,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AdminAiAdvisorResponseDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { Spinner } from '../../components/Spinner';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

const QUICK_QUESTIONS_AR = [
  'اديني ملخص شامل لصافي الربح والمخزون آخر 30 يوم',
  'إيه أكتر منتجات محتاج أعيد شرائها بـ 2000 جنيه؟',
  'إزاي أقلل نسبة المرتجعات وأزود متوسط قيمة الطلب؟',
];

const QUICK_QUESTIONS_EN = [
  'Give me a full 30-day profit & inventory executive summary',
  'Which products should I restock first with a 2,000 EGP budget?',
  'How can I reduce COD returns and increase Average Order Value?',
];

export default function AdminAiAdvisorPage() {
  const { locale, t } = useAdminLocale();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AdminAiAdvisorResponseDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runAdvisor(q?: string) {
    setLoading(true);
    setError(null);
    const res = await adminFetch<AdminAiAdvisorResponseDto>('/admin/ai/advisor', {
      method: 'POST',
      body: JSON.stringify({
        question: (q ?? question).trim(),
        locale,
      }),
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'تعذر تشغيل مستشار الأعمال');
      return;
    }
    setReport(res.data);
  }

  useEffect(() => {
    void runAdvisor('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runAdvisor(question);
  }

  const quickList = locale === 'ar' ? QUICK_QUESTIONS_AR : QUICK_QUESTIONS_EN;

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                  <Bot className="w-4 h-4" />
                  <span>
                    {report?.engine === 'gemini'
                      ? 'Google Gemini 2.5 Flash — Live Store BI'
                      : locale === 'ar'
                        ? 'مستشار الأعمال والمخزون الذكي — HAGATY AI'
                        : 'HAGATY AI Business & Profit Advisor'}
                  </span>
                </div>
                <h1 className="text-2xl font-bold">
                  {locale === 'ar'
                    ? 'مستشار الأرباح والمخزون بالذكاء الاصطناعي'
                    : 'AI Profit, COD Risk & Inventory Advisor'}
                </h1>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'اسأل أي سؤال عن مبيعاتك، أرباحك، المرتجعات، أو إعادة الشراء...'
                    : 'Ask anything about your sales, margins, COD returns, or restocking...'
                }
                className="flex-1 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
              />
              <button
                type="submit"
                disabled={loading}
                className="bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2 shrink-0"
              >
                {loading ? <Spinner size="sm" /> : <Send className="w-4 h-4" />}
                <span>{locale === 'ar' ? 'تحليل الآن' : 'Analyze Now'}</span>
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {quickList.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setQuestion(q);
                    void runAdvisor(q);
                  }}
                  className="text-xs bg-white/10 hover:bg-white/20 text-slate-100 px-3 py-1.5 rounded-full transition-colors"
                >
                  ✨ {q}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-4 text-sm font-semibold">
              {error}
            </div>
          )}

          {report && (
            <>
              {/* Live Metrics Snapshot */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500 font-semibold">
                    {locale === 'ar' ? 'إيراد آخر 30 يوم' : '30d Delivered Revenue'}
                  </div>
                  <div className="text-2xl font-bold text-teal-700 mt-1">
                    {report.metricsSnapshot.revenue30d.toLocaleString()} {t.egp}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500 font-semibold">
                    {locale === 'ar' ? 'صافي الربح التقديري' : 'Est. Net Profit (30d)'}
                  </div>
                  <div
                    className={`text-2xl font-bold mt-1 ${
                      report.metricsSnapshot.estimatedNetProfit30d >= 0
                        ? 'text-emerald-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {report.metricsSnapshot.estimatedNetProfit30d.toLocaleString()} {t.egp}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500 font-semibold">
                    {locale === 'ar' ? 'رأس مال المخزون / السقف' : 'Stock Capital / Cap'}
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {report.metricsSnapshot.stockCapitalEgp.toLocaleString()} /{' '}
                    {report.metricsSnapshot.inventoryBudgetCapEgp.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500 font-semibold">
                    {locale === 'ar' ? 'عملاء في انتظار التوفر' : 'Back-in-Stock Waitlist'}
                  </div>
                  <div className="text-2xl font-bold text-amber-600 mt-1">
                    {report.metricsSnapshot.waitlistCustomersCount}
                  </div>
                </div>
              </div>

              {/* AI Executive Answer */}
              <div className="bg-white rounded-2xl border border-teal-200 p-5 space-y-2 shadow-sm">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-teal-800 bg-teal-50 px-3 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'التحليل التنفيذي الذكي' : 'AI Executive Analysis'}</span>
                </div>
                <p className="text-sm sm:text-base text-slate-800 leading-relaxed pt-1">
                  {report.answer}
                </p>
              </div>

              {/* 3 Actionable Pillars */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3">
                  <h2 className="font-bold text-sm text-amber-900 inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>{locale === 'ar' ? 'تنبيهات الربح والـ COD' : 'Profit & COD Alerts'}</span>
                  </h2>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
                    {report.profitAlerts.map((item, i) => (
                      <li key={i} className="bg-amber-50/70 rounded-xl p-2.5">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white rounded-2xl border border-teal-200 p-5 space-y-3">
                  <h2 className="font-bold text-sm text-teal-900 inline-flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-teal-600" />
                    <span>{locale === 'ar' ? 'خطة المخزون وإعادة الشراء' : 'Restock & Capital Actions'}</span>
                  </h2>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
                    {report.restockActions.map((item, i) => (
                      <li key={i} className="bg-teal-50/70 rounded-xl p-2.5">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-3">
                  <h2 className="font-bold text-sm text-emerald-900 inline-flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    <span>{locale === 'ar' ? 'فرص زيادة المبيعات' : 'Growth & AOV Opportunities'}</span>
                  </h2>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
                    {report.growthIdeas.map((item, i) => (
                      <li key={i} className="bg-emerald-50/70 rounded-xl p-2.5">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
