'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, RefreshCw, XCircle } from 'lucide-react';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface PendingProductItem {
  id: string;
  name: { ar: string; en?: string };
  sku: string;
  basePrice: number;
  stockQuantity: number;
  pricingTiers: Array<{ minQty: number; unitPrice: number }>;
  images: Array<{ url: string }>;
  approvalStatus: string;
  hasPendingRevision: boolean;
  pendingRevision?: { data: Record<string, unknown>; submittedAt: string };
  vendorStoreName: string;
  vendorSlug: string;
  updatedAt: string;
}

export default function AdminProductApprovalsPage() {
  const { locale } = useAdminLocale();
  const [items, setItems] = useState<PendingProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState<PendingProductItem | null>(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch<PendingProductItem[]>('/admin/product-approvals');
    if (res.ok && Array.isArray(res.data)) setItems(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  async function handleApprove(item: PendingProductItem) {
    setBusyId(item.id);
    setFeedback(null);
    const res = await adminFetch(`/admin/products/${item.id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'approve' }),
    });
    setBusyId(null);
    if (res.ok) {
      setFeedback(
        item.hasPendingRevision
          ? `تم اعتماد التعديلات الجديدة على «${item.name.ar}» وتحديث النسخة المنشورة`
          : `تم اعتماد ونشر المنتج «${item.name.ar}» بنجاح`,
      );
      await loadQueue();
    } else {
      setFeedback(res.error || 'تعذر تنفيذ الاعتماد');
    }
  }

  async function handleReject() {
    if (!rejectTarget || !reason.trim()) return;
    setBusyId(rejectTarget.id);
    const res = await adminFetch(`/admin/products/${rejectTarget.id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'reject', reason: reason.trim() }),
    });
    setBusyId(null);
    if (res.ok) {
      setRejectTarget(null);
      setReason('');
      setFeedback('تم رفض التعديل/المنتج مع الحفاظ على النسخة المعتمدة القديمة وتوثيق السبب في Audit Log.');
      await loadQueue();
    }
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
                <ClipboardCheck className="w-6 h-6 text-teal-700" />
                <span>{locale === 'ar' ? 'مراجعة واعتماد منتجات التجار' : 'Vendor Product Approvals'}</span>
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {locale === 'ar'
                  ? 'منتجات التجار الجديدة وتعديلات الأسعار/الصور المعلقة — النسخة المنشورة تظل ظاهرة للعملاء أثناء المراجعة.'
                  : 'Pending new vendor products and sensitive revisions — live approved versions remain visible during review.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 px-3 py-2 rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>

          {feedback && (
            <div className="bg-teal-50 border border-teal-200 text-teal-900 rounded-xl px-4 py-3 text-sm font-semibold">
              {feedback}
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-400 text-sm">
              جاري تحميل قائمة المراجعة...
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 text-sm">
              لا توجد منتجات أو تعديلات بانتظار المراجعة حاليًا 🎉
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row gap-4 items-start justify-between"
                >
                  <div className="flex gap-4 items-start">
                    {item.images[0]?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.images[0].url}
                        alt={item.name.ar}
                        className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-slate-100 shrink-0" />
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{item.name.ar}</span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            item.hasPendingRevision
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.hasPendingRevision ? 'تعديل معلق على منتج منشور' : 'منتج جديد للمراجعة'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        المتجر: <strong className="text-teal-800">{item.vendorStoreName}</strong> • SKU:{' '}
                        <span className="font-mono">{item.sku}</span>
                      </div>
                      <div className="text-xs text-slate-700">
                        سعر القطاعي: <strong>{item.basePrice} ج.م</strong> • المخزون: <strong>{item.stockQuantity}</strong>
                      </div>
                      {item.pricingTiers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.pricingTiers.map((t) => (
                            <span
                              key={t.minQty}
                              className="text-[11px] bg-teal-50 border border-teal-200 text-teal-800 px-2 py-0.5 rounded-full font-semibold"
                            >
                              جملة {t.minQty}+ قطعة = {t.unitPrice} ج.م
                            </span>
                          ))}
                        </div>
                      )}
                      {item.hasPendingRevision && item.pendingRevision?.data && (
                        <div className="mt-2 p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-950 font-mono" dir="ltr">
                          Pending Changes: {JSON.stringify(item.pendingRevision.data)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleApprove(item)}
                      className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>اعتماد</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => setRejectTarget(item)}
                      className="inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl disabled:opacity-60"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {rejectTarget && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <h2 className="font-bold text-base text-slate-900">
                  رفض: {rejectTarget.name.ar}
                </h2>
                <textarea
                  rows={3}
                  required
                  placeholder="اكتب سبب الرفض بوضوح للتاجر..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(null);
                      setReason('');
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={!reason.trim() || busyId === rejectTarget.id}
                    onClick={() => void handleReject()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    تأكيد الرفض
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
