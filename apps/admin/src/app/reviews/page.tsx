'use client';

import { useEffect, useState } from 'react';
import { Mail, ShieldCheck, Star, Trash2 } from 'lucide-react';
import type { ContactMessageDto, ProductReviewDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminConfirmModal } from '../../components/AdminConfirmModal';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminReviewsContactPage() {
  const { locale } = useAdminLocale();
  const [reviews, setReviews] = useState<ProductReviewDto[]>([]);
  const [messages, setMessages] = useState<ContactMessageDto[]>([]);
  const [tab, setTab] = useState<'reviews' | 'contact'>('reviews');
  const [deleteTarget, setDeleteTarget] = useState<ProductReviewDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadAll() {
    const [rRes, cRes] = await Promise.all([
      adminFetch<ProductReviewDto[]>('/admin/reviews'),
      adminFetch<ContactMessageDto[]>('/admin/contact-messages'),
    ]);
    if (rRes.ok && Array.isArray(rRes.data)) setReviews(rRes.data);
    if (cRes.ok && Array.isArray(cRes.data)) setMessages(cRes.data);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function confirmDeleteReview() {
    if (!deleteTarget) return;
    setDeleting(true);
    await adminFetch(`/admin/reviews/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    setDeleteTarget(null);
    await loadAll();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
              <Star className="w-6 h-6 text-amber-500" />
              <span>
                {locale === 'ar' ? 'التقييمات ورسائل تواصل معنا' : 'Reviews & Contact Messages'}
              </span>
            </h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('reviews')}
                className={`px-4 py-2 rounded-xl text-xs font-bold border ${
                  tab === 'reviews'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {locale === 'ar' ? `تقييمات العملاء (${reviews.length})` : `Reviews (${reviews.length})`}
              </button>
              <button
                type="button"
                onClick={() => setTab('contact')}
                className={`px-4 py-2 rounded-xl text-xs font-bold border ${
                  tab === 'contact'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {locale === 'ar'
                  ? `رسائل تواصل معنا (${messages.length})`
                  : `Contact Messages (${messages.length})`}
              </button>
            </div>
          </div>

          {tab === 'reviews' ? (
            <div className="space-y-3">
              {reviews.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                  {locale === 'ar' ? 'لا توجد تقييمات حتى الآن.' : 'No reviews yet.'}
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{rev.customerName}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          {rev.rating}/5
                        </span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{locale === 'ar' ? 'مشتري موثّق' : 'Verified'}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700">{rev.comment}</p>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {new Date(rev.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rev)}
                      className="text-rose-500 hover:text-rose-700 p-2 rounded-xl hover:bg-rose-50"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                  {locale === 'ar' ? 'لا توجد رسائل تواصل حتى الآن.' : 'No contact messages yet.'}
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm text-slate-900 inline-flex items-center gap-2">
                        <Mail className="w-4 h-4 text-teal-700" />
                        <span>{m.subject}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {new Date(m.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                      <span><b>{m.name}</b></span>
                      {m.phone && <span className="font-mono">{m.phone}</span>}
                      {m.email && <span className="font-mono text-teal-700">{m.email}</span>}
                      {m.emailUpdatesOptIn && (
                        <span className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded-full font-bold">
                          Gmail Updates ✓
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3">{m.message}</p>
                  </div>
                ))
              )}
            </div>
          )}
          <AdminConfirmModal
            open={Boolean(deleteTarget)}
            title={locale === 'ar' ? 'تأكيد حذف التقييم' : 'Confirm Delete Review'}
            description={
              locale === 'ar'
                ? `هل أنت متأكد من حذف تقييم "${deleteTarget?.customerName ?? ''}"؟`
                : `Are you sure you want to delete the review by "${deleteTarget?.customerName ?? ''}"?`
            }
            confirmLabel={locale === 'ar' ? 'نعم، احذف التقييم' : 'Delete Review'}
            cancelLabel={locale === 'ar' ? 'إلغاء' : 'Cancel'}
            loading={deleting}
            onConfirm={confirmDeleteReview}
            onCancel={() => setDeleteTarget(null)}
          />
        </div>
      )}
    </AdminShell>
  );
}
