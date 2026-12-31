'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Flag, Plus, Receipt, ShieldAlert, XCircle } from 'lucide-react';
import type { VendorLedgerEntryDto, VendorProfileDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import {
  fieldBorderClass,
  validateLedgerEntryFields,
} from '../../lib/live-validation';

interface FlaggedReviewItem {
  id: string;
  vendorId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  status: string;
  flagReports: Array<{ reason: string; reportedAt: string }>;
  createdAt: string;
}

export default function MarketplaceFinanceAdminPage() {
  return (
    <AdminShell>
      {() => <MarketplaceFinanceContent />}
    </AdminShell>
  );
}

function MarketplaceFinanceContent() {
  const [vendors, setVendors] = useState<VendorProfileDto[]>([]);
  const [ledger, setLedger] = useState<VendorLedgerEntryDto[]>([]);
  const [flagged, setFlagged] = useState<FlaggedReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [vendorId, setVendorId] = useState('');
  const [entryType, setEntryType] = useState<
    'subscription_fee' | 'order_commission' | 'payout_settlement' | 'refund_adjustment'
  >('subscription_fee');
  const [status, setStatus] = useState<'pending' | 'paid' | 'settled' | 'refunded'>('paid');
  const [amountEgp, setAmountEgp] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const ledgerErrors = validateLedgerEntryFields({ amountEgp, descriptionAr });
  const hasLedgerErrors = Object.keys(ledgerErrors).length > 0;
  const markTouched = (k: string) => setTouched((prev) => ({ ...prev, [k]: true }));
  const showField = (k: keyof typeof ledgerErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  async function loadAll() {
    setLoading(true);
    const [vRes, lRes, fRes] = await Promise.all([
      adminFetch<{ items: VendorProfileDto[] } | VendorProfileDto[]>('/admin/vendors'),
      adminFetch<VendorLedgerEntryDto[]>('/admin/marketplace/ledger'),
      adminFetch<FlaggedReviewItem[]>('/admin/marketplace/flagged-reviews'),
    ]);
    if (vRes.ok && vRes.data) {
      const list = Array.isArray(vRes.data)
        ? vRes.data
        : Array.isArray(vRes.data.items)
          ? vRes.data.items
          : [];
      setVendors(list);
      if (!vendorId && list[0]) setVendorId(list[0].id);
    }
    if (lRes.ok && Array.isArray(lRes.data)) setLedger(lRes.data);
    if (fRes.ok && Array.isArray(fRes.data)) setFlagged(fRes.data);
    setLoading(false);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateEntry(e: FormEvent) {
    e.preventDefault();
    setTouched({ amountEgp: true, descriptionAr: true });
    if (!vendorId || hasLedgerErrors) {
      setFeedback(Object.values(ledgerErrors)[0] || 'يرجى استكمال الحقول المطلوبة');
      return;
    }
    setSaving(true);
    setFeedback(null);
    const res = await adminFetch<VendorLedgerEntryDto>('/admin/marketplace/ledger', {
      method: 'POST',
      body: JSON.stringify({
        vendorId,
        entryType,
        status,
        amountEgp: Number(amountEgp),
        descriptionAr: descriptionAr.trim(),
        paymentReference: paymentReference.trim() || undefined,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر تسجيل القيد');
      return;
    }
    setAmountEgp('');
    setDescriptionAr('');
    setPaymentReference('');
    setFeedback(`تم إصدار القيد/الفاتورة بنجاح (${res.data?.invoiceNumber || ''})`);
    await loadAll();
  }

  async function handleModerate(id: string, action: 'approve' | 'hide') {
    const res = await adminFetch(`/admin/marketplace/reviews/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      setFeedback(action === 'approve' ? 'تم إعادة نشر التقييم.' : 'تم إخفاء التقييم المخالف.');
      await loadAll();
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          محاسبة التجار وفواتير الاشتراكات والتقييمات
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          سجل منفصل لاشتراكات التجار والعمولات والتحويلات + مراجعة التقييمات المُبلغ عنها.
        </p>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs font-bold">
          {feedback}
        </div>
      )}

      {/* Record Ledger Entry / Subscription Invoice */}
      <form
        noValidate
        onSubmit={handleCreateEntry}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Plus className="w-4 h-4 text-teal-700" />
          <span>تسجيل فاتورة اشتراك / عمولة / تسوية مستحقات</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">التاجر</label>
            <select
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.storeName.ar}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">نوع القيد</label>
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as typeof entryType)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
            >
              <option value="subscription_fee">اشتراك باقة (Subscription)</option>
              <option value="order_commission">عمولة طلب (Commission)</option>
              <option value="payout_settlement">تحويل مستحقات (Payout)</option>
              <option value="refund_adjustment">تسوية مرتجع (Refund)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">الحالة</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
            >
              <option value="paid">مدفوع</option>
              <option value="pending">معلق</option>
              <option value="settled">مُسوّى</option>
              <option value="refunded">مسترد</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">المبلغ (ج.م)</label>
            <input
              type="number"
              required
              value={amountEgp}
              onBlur={() => markTouched('amountEgp')}
              onChange={(e) => {
                markTouched('amountEgp');
                setAmountEgp(e.target.value);
              }}
              placeholder="مثال: 250"
              className={fieldBorderClass(
                Boolean(ledgerErrors.amountEgp),
                showField('amountEgp', amountEgp),
                'w-full border rounded-xl px-3 py-2 text-xs focus:outline-none transition-colors',
              )}
            />
            {showField('amountEgp', amountEgp) && ledgerErrors.amountEgp && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">
                {ledgerErrors.amountEgp}
              </p>
            )}
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">الوصف</label>
            <input
              required
              value={descriptionAr}
              onBlur={() => markTouched('descriptionAr')}
              onChange={(e) => {
                markTouched('descriptionAr');
                setDescriptionAr(e.target.value);
              }}
              placeholder="مثال: اشتراك الباقة الاحترافية - شهر يناير"
              className={fieldBorderClass(
                Boolean(ledgerErrors.descriptionAr),
                showField('descriptionAr', descriptionAr),
                'w-full border rounded-xl px-3 py-2 text-xs focus:outline-none transition-colors',
              )}
            />
            {showField('descriptionAr', descriptionAr) && ledgerErrors.descriptionAr && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">
                {ledgerErrors.descriptionAr}
              </p>
            )}
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">مرجع التحويل (اختياري)</label>
            <input
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="رقم عملية إنستاباي / فودافون كاش"
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving || vendors.length === 0}
          className="bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl"
        >
          {saving ? 'جاري التسجيل...' : 'تسجيل وإصدار فاتورة'}
        </button>
      </form>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Receipt className="w-4 h-4 text-teal-700" />
          <span>سجل القيود المالية ({ledger.length})</span>
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">جاري التحميل...</p>
        ) : ledger.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد قيود مالية مسجلة بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="py-2 px-3">الفاتورة</th>
                  <th className="py-2 px-3">التاجر</th>
                  <th className="py-2 px-3">النوع</th>
                  <th className="py-2 px-3">الوصف</th>
                  <th className="py-2 px-3">المبلغ</th>
                  <th className="py-2 px-3">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 px-3 font-mono font-bold">{e.invoiceNumber || '—'}</td>
                    <td className="py-2 px-3 font-bold">{e.vendorStoreName || e.vendorId}</td>
                    <td className="py-2 px-3">{e.entryType}</td>
                    <td className="py-2 px-3">{e.descriptionAr}</td>
                    <td className="py-2 px-3 font-bold">{e.amountEgp} ج.م</td>
                    <td className="py-2 px-3">{e.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Flagged Vendor Reviews Moderation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-600" />
          <span>التقييمات المُبلغ عنها ({flagged.length})</span>
        </h2>
        {flagged.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد تقييمات مخالفة بانتظار المراجعة.</p>
        ) : (
          <div className="space-y-3">
            {flagged.map((r) => (
              <div
                key={r.id}
                className="border border-rose-200 bg-rose-50/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-bold text-slate-900">
                    {r.reviewerName} — ⭐ {r.rating}/5{' '}
                    {r.verifiedPurchase && (
                      <span className="text-emerald-700">(شراء موثق ✓)</span>
                    )}
                  </div>
                  <p className="text-slate-700">{r.comment}</p>
                  {r.flagReports.map((f, idx) => (
                    <div key={idx} className="text-[11px] text-rose-700 inline-flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      <span>سبب البلاغ: {f.reason}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleModerate(r.id, 'approve')}
                    className="inline-flex items-center gap-1 bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>إعادة نشر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleModerate(r.id, 'hide')}
                    className="inline-flex items-center gap-1 bg-rose-600 text-white px-3 py-1.5 rounded-lg font-bold"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>إخفاء نهائي</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
