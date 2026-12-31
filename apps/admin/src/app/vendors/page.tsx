'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Store,
  XCircle,
} from 'lucide-react';
import {
  EGYPT_GOVERNORATE_LABELS_AR,
  type VendorProfileDto,
} from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface AdminVendorsResponse {
  counts: {
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
  items: VendorProfileDto[];
}

export default function AdminVendorsPage() {
  const { locale } = useAdminLocale();
  const [data, setData] = useState<AdminVendorsResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionVendor, setActionVendor] = useState<{
    vendor: VendorProfileDto;
    action: 'approve' | 'reject' | 'suspend' | 'reactivate';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadVendors = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    const res = await adminFetch<AdminVendorsResponse>(`/admin/vendors?${params.toString()}`);
    if (res.ok && res.data) setData(res.data);
    setLoading(false);
  }, [statusFilter, search]);

  useEffect(() => {
    void loadVendors();
  }, [loadVendors]);

  async function submitDecision() {
    if (!actionVendor || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    const res = await adminFetch(`/admin/vendors/${actionVendor.vendor.id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({
        action: actionVendor.action,
        reason: reason.trim() || undefined,
      }),
    });
    setSubmitting(false);
    if (res.ok) {
      setActionVendor(null);
      setReason('');
      setFeedback(
        locale === 'ar'
          ? 'تم تنفيذ القرار وتسجيله في Audit Log بنجاح'
          : 'Decision applied and recorded in Audit Log',
      );
      await loadVendors();
    } else {
      setFeedback(res.error || 'تعذر تنفيذ القرار');
    }
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
                <Store className="w-6 h-6 text-teal-700" />
                <span>{locale === 'ar' ? 'إدارة التجار وطلبات الانضمام' : 'Vendors & Onboarding'}</span>
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {locale === 'ar'
                  ? 'مراجعة طلبات التجار، قبول/رفض/إيقاف الحسابات مع إلغاء فوري للجلسات وتوثيق في Audit Log.'
                  : 'Review vendor applications, approve/reject/suspend with immediate session revocation & audit logs.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadVendors()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 px-3 py-2 rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>

          {feedback && (
            <div className="bg-teal-50 border border-teal-200 text-teal-900 rounded-xl px-4 py-3 text-sm font-semibold">
              {feedback}
            </div>
          )}

          {/* Status Filter Cards */}
          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'pending', label: 'قيد المراجعة', count: data.counts.pending, color: 'text-amber-700 bg-amber-50 border-amber-200' },
                { key: 'approved', label: 'معتمدون', count: data.counts.approved, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { key: 'rejected', label: 'مرفوضون', count: data.counts.rejected, color: 'text-rose-700 bg-rose-50 border-rose-200' },
                { key: 'suspended', label: 'موقوفون', count: data.counts.suspended, color: 'text-slate-700 bg-slate-100 border-slate-300' },
              ].map((card) => (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setStatusFilter(statusFilter === card.key ? 'all' : card.key)}
                  className={`rounded-2xl border p-4 text-start transition-all ${card.color} ${
                    statusFilter === card.key ? 'ring-2 ring-teal-600' : ''
                  }`}
                >
                  <div className="text-xs font-bold">{card.label}</div>
                  <div className="text-2xl font-extrabold mt-1">{card.count}</div>
                </button>
              ))}
            </div>
          )}

          {/* Search */}
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === 'ar' ? 'ابحث باسم المتجر أو رقم الموبايل...' : 'Search by store name or phone...'}
              className="w-full bg-white border border-slate-300 rounded-xl ps-9 pe-3 py-2 text-sm"
            />
          </div>

          {/* Vendors Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="text-start px-4 py-3">المتجر وصاحبه</th>
                    <th className="text-start px-4 py-3">المحافظة والشحن</th>
                    <th className="text-start px-4 py-3">الحالة</th>
                    <th className="text-start px-4 py-3">الباقة</th>
                    <th className="text-end px-4 py-3">قرار الإدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!data || data.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-slate-400 text-xs">
                        {loading ? 'جاري التحميل...' : 'لا يوجد تجار في هذا القسم حتى الآن.'}
                      </td>
                    </tr>
                  ) : (
                    data.items.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{v.storeName.ar}</div>
                          <div className="text-xs text-slate-500">
                            {v.ownerName} • <span dir="ltr">{v.phone}</span>
                          </div>
                          {v.rejectionReason && (
                            <div className="text-[11px] text-rose-600 mt-0.5">سبب الرفض: {v.rejectionReason}</div>
                          )}
                          {v.suspensionReason && (
                            <div className="text-[11px] text-rose-600 mt-0.5">سبب الإيقاف: {v.suspensionReason}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-semibold">{EGYPT_GOVERNORATE_LABELS_AR[v.governorate]}</div>
                          <div className="text-slate-500">
                            شحن التاجر: {v.shippingPolicy.customShippingFee} ج.م
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-bold px-2.5 py-1 rounded-full ${
                              v.approvalStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : v.approvalStatus === 'pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {v.approvalStatus === 'pending' && <Clock className="w-3 h-3" />}
                            {v.approvalStatus === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                            {v.approvalStatus === 'rejected' && <XCircle className="w-3 h-3" />}
                            {v.approvalStatus === 'suspended' && <Ban className="w-3 h-3" />}
                            <span>{v.approvalStatus}</span>
                          </span>
                          <div className="text-[11px] text-slate-400 mt-1">Store: {v.storeStatus}</div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {v.activeSubscription ? (
                            <div>
                              <div className="font-bold text-teal-800">{v.activeSubscription.planName.ar}</div>
                              <div className="text-[11px] text-slate-500">
                                حد المنتجات: {v.activeSubscription.maxProductsSnapshot}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            {v.approvalStatus === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setActionVendor({ vendor: v, action: 'approve' })}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                                >
                                  قبول
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActionVendor({ vendor: v, action: 'reject' })}
                                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                                >
                                  رفض
                                </button>
                              </>
                            )}
                            {v.approvalStatus === 'approved' && (
                              <button
                                type="button"
                                onClick={() => setActionVendor({ vendor: v, action: 'suspend' })}
                                className="bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold px-3 py-1.5 rounded-lg"
                              >
                                إيقاف مؤقت
                              </button>
                            )}
                            {(v.approvalStatus === 'suspended' || v.approvalStatus === 'rejected') && (
                              <button
                                type="button"
                                onClick={() => setActionVendor({ vendor: v, action: 'reactivate' })}
                                className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                              >
                                إعادة تفعيل
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Decision Confirmation Modal */}
          {actionVendor && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <h2 className="font-bold text-lg text-slate-900">
                  تأكيد قرار: {actionVendor.action} — {actionVendor.vendor.storeName.ar}
                </h2>
                {(actionVendor.action === 'reject' || actionVendor.action === 'suspend') && (
                  <div>
                    <label className="block text-xs font-bold mb-1 text-slate-700">
                      السبب (إجباري — يُسجَّل في Audit Log ويُرسل للتاجر) *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
                    />
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActionVendor(null);
                      setReason('');
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={submitDecision}
                    className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold disabled:opacity-60"
                  >
                    {submitting ? 'جاري التنفيذ...' : 'تأكيد القرار'}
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
