'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Package,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { AdminProductDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminConfirmModal } from '../../components/AdminConfirmModal';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface EmailOverview {
  provider: {
    provider: 'resend' | 'smtp' | 'unconfigured';
    configured: boolean;
    from: string;
    siteUrl: string;
    hintAr: string;
  };
  stats: {
    activeSubscribers: number;
    totalSubscribers: number;
    campaignsSent: number;
  };
  subscribers: Array<{
    id: string;
    email: string;
    source: string;
    isActive: boolean;
    emailsReceivedCount: number;
    lastEmailedAt?: string;
    createdAt: string;
  }>;
  logs: Array<{
    id: string;
    type: string;
    subject: string;
    previewText: string;
    recipientCount: number;
    sentCount: number;
    failedCount: number;
    provider: string;
    status: string;
    errorSample?: string;
    createdAt: string;
  }>;
}

export default function AdminEmailMarketingPage() {
  const { locale } = useAdminLocale();
  const [overview, setOverview] = useState<EmailOverview | null>(null);
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Test email state
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);

  // Campaign composer state
  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [message, setMessage] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // Quick product broadcast
  const [quickProductId, setQuickProductId] = useState('');
  const [sendingProduct, setSendingProduct] = useState(false);

  // Feedback & delete confirmation
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; email: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [ovRes, prodRes] = await Promise.all([
      adminFetch<EmailOverview>('/admin/email/overview'),
      adminFetch<{ items: AdminProductDto[] }>('/admin/products?limit=100'),
    ]);
    if (ovRes.ok && ovRes.data) setOverview(ovRes.data);
    if (prodRes.ok && prodRes.data?.items) {
      setProducts(prodRes.data.items.filter((p) => p.status === 'published'));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSendTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testEmail.trim() || testing) return;
    setTesting(true);
    setFeedback(null);
    const res = await adminFetch<{ sent: boolean; provider: string }>('/admin/email/test', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail.trim() }),
    });
    if (res.ok) {
      setFeedback({
        ok: true,
        text:
          locale === 'ar'
            ? `تم إرسال إيميل تجريبي بنجاح إلى ${testEmail.trim()}!`
            : `Test email sent successfully to ${testEmail.trim()}!`,
      });
      await loadAll();
    } else {
      setFeedback({
        ok: false,
        text: res.error || (locale === 'ar' ? 'فشل إرسال الإيميل التجريبي' : 'Test email failed'),
      });
    }
    setTesting(false);
  }

  async function handleSendCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !headline.trim() || !message.trim() || sendingCampaign) return;
    setSendingCampaign(true);
    setFeedback(null);

    const res = await adminFetch<{ sentCount: number; recipientCount: number; status: string; errorSample?: string }>(
      '/admin/email/campaigns/send',
      {
        method: 'POST',
        body: JSON.stringify({
          subject: subject.trim(),
          headline: headline.trim(),
          message: message.trim(),
          couponCode: couponCode.trim() || undefined,
          ctaLabel: ctaLabel.trim() || undefined,
          ctaUrl: ctaUrl.trim() || undefined,
          productIds: selectedProductIds,
        }),
      },
    );

    if (res.ok && res.data) {
      setFeedback({
        ok: res.data.status === 'completed' || res.data.status === 'partial',
        text:
          res.data.status === 'skipped'
            ? res.data.errorSample || 'تم تسجيل الحملة (تأكد من تفعيل مزود الإيميل ووجود مشتركين).'
            : locale === 'ar'
              ? `تم إرسال الحملة بنجاح إلى ${res.data.sentCount} من أصل ${res.data.recipientCount} مشترك.`
              : `Campaign sent to ${res.data.sentCount}/${res.data.recipientCount} subscribers.`,
      });
      setSubject('');
      setHeadline('');
      setMessage('');
      setCouponCode('');
      setSelectedProductIds([]);
      await loadAll();
    } else {
      setFeedback({
        ok: false,
        text: res.error || (locale === 'ar' ? 'تعذر إرسال الحملة' : 'Failed to send campaign'),
      });
    }
    setSendingCampaign(false);
  }

  async function handleQuickNotifyProduct() {
    if (!quickProductId || sendingProduct) return;
    setSendingProduct(true);
    setFeedback(null);
    const res = await adminFetch<{ sentCount: number; recipientCount: number; status: string; errorSample?: string }>(
      `/admin/email/notify-product/${quickProductId}`,
      { method: 'POST' },
    );
    if (res.ok && res.data) {
      setFeedback({
        ok: res.data.status === 'completed' || res.data.status === 'partial',
        text:
          res.data.status === 'skipped'
            ? res.data.errorSample || 'لم يتم الإرسال (تحقق من إعدادات الإيميل والمشتركين).'
            : locale === 'ar'
              ? `تم إرسال إشعار المنتج الجديد إلى ${res.data.sentCount} من ${res.data.recipientCount} مشترك!`
              : `Product drop email sent to ${res.data.sentCount}/${res.data.recipientCount} subscribers!`,
      });
      await loadAll();
    } else {
      setFeedback({
        ok: false,
        text: res.error || 'تعذر إرسال إشعار المنتج',
      });
    }
    setSendingProduct(false);
  }

  async function handleToggleSubscriber(id: string) {
    const res = await adminFetch(`/admin/email/subscribers/${id}/toggle`, { method: 'PATCH' });
    if (res.ok) await loadAll();
  }

  async function confirmDeleteSubscriber() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await adminFetch(`/admin/email/subscribers/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (res.ok) {
      setDeleteTarget(null);
      await loadAll();
    }
  }

  function toggleProductPick(id: string) {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : prev.length < 8 ? [...prev, id] : prev,
    );
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
                <Mail className="w-6 h-6 text-teal-700" />
                <span>{locale === 'ar' ? 'النشرة البريدية وإشعارات المنتجات الجديدة' : 'Email Marketing & Product Drops'}</span>
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {locale === 'ar'
                  ? 'إرسال تلقائي للمشتركين فور نشر أي منتج أو باقة جديدة + حملات تسويقية فاخرة مع كروت منتجات وكوبونات خصم.'
                  : 'Automatic emails on every new published product or bundle + rich custom email campaigns.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-teal-600 text-slate-700 px-3 py-2 rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-xl p-3.5 text-sm font-semibold flex items-center gap-2 border ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Provider Status + Test Email */}
          {overview && (
            <div
              className={`rounded-2xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                overview.provider.configured
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      overview.provider.configured ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>
                    {overview.provider.configured
                      ? `مزود الإيميل نشط (${overview.provider.provider.toUpperCase()})`
                      : 'مزود الإيميل غير مفعّل بعد في .env'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{overview.provider.hintAr}</p>
                <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                  From: {overview.provider.from}
                </div>
              </div>

              <form onSubmit={handleSendTest} className="flex items-center gap-2 shrink-0">
                <input
                  type="email"
                  required
                  dir="ltr"
                  placeholder="your@gmail.com"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="border border-slate-300 bg-white rounded-xl px-3 py-2 text-xs w-52"
                />
                <button
                  type="submit"
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl disabled:opacity-60"
                >
                  {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{locale === 'ar' ? 'إرسال تجريبي' : 'Send Test'}</span>
                </button>
              </form>
            </div>
          )}

          {/* KPI Stats */}
          {overview && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-teal-700" />
                  <span>{locale === 'ar' ? 'المشتركون النشطون' : 'Active Subscribers'}</span>
                </div>
                <div className="text-2xl font-extrabold text-teal-800 mt-1">
                  {overview.stats.activeSubscribers}
                  <span className="text-xs font-normal text-slate-400 ms-1.5">
                    / {overview.stats.totalSubscribers}
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Send className="w-4 h-4 text-amber-600" />
                  <span>{locale === 'ar' ? 'إجمالي الإرسالات الناجحة' : 'Successful Campaigns'}</span>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {overview.stats.campaignsSent}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>{locale === 'ar' ? 'الإشعار التلقائي عند النشر' : 'Auto New-Product Alerts'}</span>
                </div>
                <div className="text-sm font-bold text-emerald-700 mt-2">
                  {locale === 'ar' ? 'مفعّل تلقائيًا لكل منتج أو باقة جديدة ✓' : 'Active on Publish ✓'}
                </div>
              </div>
            </div>
          )}

          {/* Quick 1-Click Product Drop Broadcast */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900 inline-flex items-center gap-2">
              <Package className="w-4 h-4 text-teal-700" />
              <span>
                {locale === 'ar'
                  ? 'إرسال إشعار فوري بمنتج معيّن لكل المشتركين'
                  : 'Broadcast a Specific Product to All Subscribers'}
              </span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={quickProductId}
                onChange={(e) => setQuickProductId(e.target.value)}
                className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
              >
                <option value="">
                  {locale === 'ar' ? 'اختر منتجًا منشورًا لإرسال إشعاره...' : 'Select a published product...'}
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name.ar} — {p.basePrice} ج.م
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!quickProductId || sendingProduct}
                onClick={handleQuickNotifyProduct}
                className="inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-bold px-5 py-2.5 rounded-xl"
              >
                {sendingProduct ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{locale === 'ar' ? 'إرسال إشعار المنتج الآن' : 'Broadcast Product'}</span>
              </button>
            </div>
          </div>

          {/* Rich Custom Campaign Composer */}
          <form onSubmit={handleSendCampaign} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-base text-slate-900 inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{locale === 'ar' ? 'إنشاء وإرسال حملة بريدية احترافية' : 'Compose Luxury Email Campaign'}</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {locale === 'ar' ? 'عنوان الإيميل (Subject) *' : 'Email Subject *'}
                </label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: تشكيلة جديدة وصلت حاجاتي + خصم 15% ✨"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {locale === 'ar' ? 'العنوان الرئيسي داخل الرسالة *' : 'Headline *'}
                </label>
                <input
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="مثال: منتجات جديدة اخترناها لك بعناية!"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {locale === 'ar' ? 'نص الرسالة *' : 'Message Body *'}
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب تفاصيل العرض أو المنتجات الجديدة..."
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {locale === 'ar' ? 'كود خصم مميز (اختياري)' : 'Coupon Code (Optional)'}
                </label>
                <input
                  dir="ltr"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="HAGATY15"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {locale === 'ar' ? 'نص الزر (اختياري)' : 'CTA Button Label'}
                </label>
                <input
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="تصفح العروض الآن"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {locale === 'ar' ? 'رابط الزر (اختياري)' : 'CTA Link'}
                </label>
                <input
                  dir="ltr"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  placeholder="https://hagaty.shop/ar"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            {/* Embed Products inside Email */}
            {products.length > 0 && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {locale === 'ar'
                    ? `تضمين منتجات داخل الإيميل (اخترت ${selectedProductIds.length} / 8)`
                    : `Embed Products in Email (${selectedProductIds.length} / 8 selected)`}
                </label>
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  {products.map((p) => {
                    const active = selectedProductIds.includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => toggleProductPick(p.id)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-semibold transition-colors ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600'
                        }`}
                      >
                        {p.name.ar} ({p.basePrice} ج.م)
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={sendingCampaign}
              className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold text-sm px-6 py-2.5 rounded-xl"
            >
              {sendingCampaign ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>
                {sendingCampaign
                  ? locale === 'ar'
                    ? 'جاري الإرسال...'
                    : 'Sending...'
                  : locale === 'ar'
                    ? 'إرسال الحملة لكل المشتركين النشطين'
                    : 'Send Campaign to All Active Subscribers'}
              </span>
            </button>
          </form>

          {/* Subscribers List */}
          {overview && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 font-bold text-sm text-slate-900">
                {locale === 'ar' ? `قائمة المشتركين (${overview.subscribers.length})` : `Subscribers (${overview.subscribers.length})`}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="text-start px-4 py-3">الإيميل</th>
                      <th className="text-start px-4 py-3">المصدر</th>
                      <th className="text-start px-4 py-3">الرسائل المستلمة</th>
                      <th className="text-start px-4 py-3">الحالة</th>
                      <th className="text-end px-4 py-3">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.subscribers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-xs">
                          لا يوجد مشتركين في النشرة البريدية حتى الآن.
                        </td>
                      </tr>
                    ) : (
                      overview.subscribers.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                            {s.email}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{s.source}</td>
                          <td className="px-4 py-3 text-xs font-bold">{s.emailsReceivedCount}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                s.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {s.isActive ? 'نشط' : 'موقوف'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-end">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleToggleSubscriber(s.id)}
                                className="text-xs font-semibold text-teal-700 hover:underline"
                              >
                                {s.isActive ? 'إيقاف' : 'تفعيل'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ id: s.id, email: s.email })}
                                className="text-rose-600 hover:text-rose-800 p-1"
                                title="حذف المشترك"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Campaign Logs */}
          {overview && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 font-bold text-sm text-slate-900">
                {locale === 'ar' ? 'سجل الإرسالات والحملات الأخيرة' : 'Recent Email Delivery Logs'}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="text-start px-4 py-3">النوع</th>
                      <th className="text-start px-4 py-3">العنوان</th>
                      <th className="text-start px-4 py-3">النتيجة</th>
                      <th className="text-start px-4 py-3">المزود</th>
                      <th className="text-start px-4 py-3">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.logs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-xs">
                          لا يوجد سجل إرسالات بعد.
                        </td>
                      </tr>
                    ) : (
                      overview.logs.map((l) => (
                        <tr key={l.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-xs font-bold text-slate-700">{l.type}</td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-semibold text-slate-900">{l.subject}</div>
                            {l.errorSample && (
                              <div className="text-[11px] text-rose-600 mt-0.5 line-clamp-1">{l.errorSample}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-mono">
                            {l.sentCount}/{l.recipientCount}
                          </td>
                          <td className="px-4 py-3 text-xs uppercase text-slate-500">{l.provider}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                l.status === 'completed'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : l.status === 'partial'
                                    ? 'bg-amber-100 text-amber-800'
                                    : l.status === 'skipped'
                                      ? 'bg-slate-200 text-slate-600'
                                      : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {l.status}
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

          <AdminConfirmModal
            open={Boolean(deleteTarget)}
            title={locale === 'ar' ? 'حذف مشترك من النشرة البريدية' : 'Delete Subscriber'}
            description={
              deleteTarget
                ? locale === 'ar'
                  ? `هل أنت متأكد من حذف (${deleteTarget.email}) نهائيًا؟`
                  : `Are you sure you want to permanently remove ${deleteTarget.email}?`
                : ''
            }
            confirmLabel={locale === 'ar' ? 'تأكيد الحذف' : 'Delete'}
            cancelLabel={locale === 'ar' ? 'إلغاء' : 'Cancel'}
            loading={deleting}
            onConfirm={confirmDeleteSubscriber}
            onCancel={() => setDeleteTarget(null)}
          />
        </div>
      )}
    </AdminShell>
  );
}
