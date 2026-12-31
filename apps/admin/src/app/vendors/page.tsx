'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  MessageCircle,
  RefreshCw,
  Search,
  Store,
  Truck,
  X,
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
  const [selectedVendor, setSelectedVendor] = useState<VendorProfileDto | null>(null);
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
                        <td className="px-4 py-3 text-xs space-y-1">
                          {v.activeSubscription ? (
                            <div>
                              <div className="font-bold text-teal-800">{v.activeSubscription.planName.ar}</div>
                              <div className="text-[11px] text-slate-500">
                                حد المنتجات: {v.activeSubscription.maxProductsSnapshot}
                              </div>
                            </div>
                          ) : (
                            <div className="font-bold text-slate-700">
                              المطلوبة: {v.requestedPlanCode || 'early_vendor'}
                            </div>
                          )}
                          {v.planPaymentReference && (
                            <div className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full">
                              <CreditCard className="w-3 h-3" />
                              <span>
                                {v.planPaymentMethod === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}:{' '}
                                {v.planPaymentReference}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                            <button
                              type="button"
                              onClick={() => setSelectedVendor(v)}
                              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-2.5 py-1.5 rounded-lg"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>التفاصيل والإيصال</span>
                            </button>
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

          {/* Vendor Full Details & Payment Receipt Verification Modal */}
          {selectedVendor && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
                      <Store className="w-5 h-5 text-teal-700" />
                      <span>{selectedVendor.storeName.ar}</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      تاريخ التسجيل: {new Date(selectedVendor.createdAt).toLocaleString('ar-EG')} •{' '}
                      <span dir="ltr">@{selectedVendor.slug}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedVendor(null)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                    aria-label="إغلاق"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Payment Verification Box */}
                <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-sm text-amber-950 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-amber-700" />
                      <span>التحقق من الباقة ودفع الاشتراك</span>
                    </h3>
                    <span className="text-xs font-bold bg-white border border-amber-200 px-2.5 py-0.5 rounded-full text-amber-900">
                      الباقة المطلوبة: {selectedVendor.requestedPlanCode || 'early_vendor'}
                    </span>
                  </div>
                  {selectedVendor.planPaymentReference ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white rounded-xl p-3 border border-amber-200 space-y-1">
                        <div className="text-slate-500">طريقة الدفع:</div>
                        <div className="font-extrabold text-slate-900">
                          {selectedVendor.planPaymentMethod === 'instapay'
                            ? 'إنستاباي (InstaPay)'
                            : 'فودافون كاش (Vodafone Cash)'}
                        </div>
                        <div className="text-slate-500 pt-1">رقم عملية التحويل / رقم المحول:</div>
                        <div className="font-mono font-extrabold text-sm text-teal-800" dir="ltr">
                          {selectedVendor.planPaymentReference}
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-3 border border-amber-200 space-y-2">
                        <div className="text-slate-500">صورة إيصال التحويل:</div>
                        {selectedVendor.planPaymentProofUrl ? (
                          <a
                            href={selectedVendor.planPaymentProofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block group"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={selectedVendor.planPaymentProofUrl}
                              alt="إيصال التحويل"
                              className="w-full h-32 object-cover rounded-lg border border-slate-200 group-hover:opacity-90"
                            />
                            <span className="text-[11px] font-bold text-teal-700 inline-flex items-center gap-1 mt-1">
                              <ExternalLink className="w-3 h-3" />
                              <span>فتح الإيصال بحجم كامل</span>
                            </span>
                          </a>
                        ) : (
                          <p className="text-xs text-slate-500">لم يرفع صورة إيصال (راجع رقم العملية على موبايلك).</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-900">
                      باقة مجانية تأسيسية (لا يتطلب تحويل مالي).
                    </p>
                  )}
                </div>

                {/* Owner & Store Full Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1.5">
                    <div className="font-extrabold text-slate-900 mb-1">بيانات صاحب المتجر</div>
                    <div>الاسم: <span className="font-bold">{selectedVendor.ownerName}</span></div>
                    <div>الإيميل: <span className="font-mono" dir="ltr">{selectedVendor.ownerEmail}</span></div>
                    <div>الموبايل: <span className="font-mono font-bold" dir="ltr">{selectedVendor.phone}</span></div>
                    <div>
                      واتساب:{' '}
                      <a
                        href={`https://wa.me/${selectedVendor.whatsappNumber.replace(/[^\d]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span dir="ltr">{selectedVendor.whatsappNumber}</span>
                      </a>
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1.5">
                    <div className="font-extrabold text-slate-900 mb-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-700" />
                      <span>العنوان وسياسة الشحن</span>
                    </div>
                    <div>المحافظة: <span className="font-bold">{EGYPT_GOVERNORATE_LABELS_AR[selectedVendor.governorate]}</span></div>
                    <div>العنوان: <span className="font-semibold">{selectedVendor.address}</span></div>
                    <div className="inline-flex items-center gap-1 text-teal-800 font-bold">
                      <Truck className="w-3.5 h-3.5" />
                      <span>
                        شحن التاجر: {selectedVendor.shippingPolicy.customShippingFee} ج.م (
                        {selectedVendor.shippingPolicy.estimatedDeliveryTextAr})
                      </span>
                    </div>
                    {selectedVendor.shippingPolicy.returnPolicyAr && (
                      <div>الاستبدال: {selectedVendor.shippingPolicy.returnPolicyAr}</div>
                    )}
                  </div>
                </div>

                {/* Documents & Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1.5">
                    <div className="font-extrabold text-slate-900 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-teal-700" />
                      <span>مستندات وروابط التحقق ({selectedVendor.businessDocuments.length})</span>
                    </div>
                    {selectedVendor.businessDocuments.length === 0 ? (
                      <p className="text-slate-500">لم يرفق مستندات إضافية.</p>
                    ) : (
                      selectedVendor.businessDocuments.map((doc, idx) => (
                        <a
                          key={idx}
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-teal-700 font-bold hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{doc.label}</span>
                        </a>
                      ))
                    )}
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1.5">
                    <div className="font-extrabold text-slate-900">إحصائيات المتجر</div>
                    <div>المشاهدات: <span className="font-bold">{selectedVendor.viewsCount}</span></div>
                    <div>ضغطات واتساب: <span className="font-bold text-emerald-700">{selectedVendor.whatsappClicksCount}</span></div>
                    <div>التقييم: <span className="font-bold">{selectedVendor.averageRating.toFixed(1)} ({selectedVendor.reviewCount})</span></div>
                    <div className="text-[11px] text-slate-500">
                      وافق على الشروط ({selectedVendor.acceptedTermsVersion}) في{' '}
                      {new Date(selectedVendor.acceptedTermsAt).toLocaleDateString('ar-EG')}
                    </div>
                  </div>
                </div>

                {/* Quick Decision Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  {selectedVendor.approvalStatus === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActionVendor({ vendor: selectedVendor, action: 'reject' });
                          setSelectedVendor(null);
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        رفض الطلب
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionVendor({ vendor: selectedVendor, action: 'approve' });
                          setSelectedVendor(null);
                        }}
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        تأكيد الدفع وقبول التاجر ✓
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedVendor(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          )}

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
