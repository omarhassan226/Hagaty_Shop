'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Flag, MessageCircle, Star } from 'lucide-react';
import type { Locale, PublicVendorReviewDto } from '@hagaty/shared-types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function VendorWhatsappButton({
  slug,
  href,
  label,
}: {
  slug: string;
  href: string;
  label: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        void fetch(`${API_URL}/stores/${encodeURIComponent(slug)}/whatsapp-click`, {
          method: 'POST',
        }).catch(() => {});
      }}
      className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm px-5 py-2.5 rounded-2xl shadow-lg shrink-0 transition-colors"
    >
      <MessageCircle className="w-4 h-4" />
      <span>{label}</span>
    </a>
  );
}

export function VendorStoreReviewsSection({
  slug,
  locale,
}: {
  slug: string;
  locale: Locale;
}) {
  const [reviews, setReviews] = useState<PublicVendorReviewDto[]>([]);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerPhone, setReviewerPhone] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadReviews() {
    try {
      const res = await fetch(`${API_URL}/stores/${encodeURIComponent(slug)}/reviews`);
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setReviews(json.data);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch(`${API_URL}/stores/${encodeURIComponent(slug)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerName,
          reviewerPhone,
          rating,
          comment,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setMsg({
          type: 'err',
          text: json?.error?.message || (locale === 'ar' ? 'تعذر إرسال التقييم' : 'Failed to submit review'),
        });
      } else {
        setReviewerName('');
        setReviewerPhone('');
        setComment('');
        setMsg({
          type: 'ok',
          text: locale === 'ar' ? 'شكرًا لك! تم إضافة تقييمك بنجاح.' : 'Thank you! Your review has been published.',
        });
        await loadReviews();
      }
    } catch {
      setMsg({ type: 'err', text: locale === 'ar' ? 'تعذر الاتصال بالخادم' : 'Network error' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReport(reviewId: string) {
    const reason = window.prompt(
      locale === 'ar' ? 'اكتب سبب الإبلاغ عن هذا التقييم:' : 'Enter reason for reporting this review:',
    );
    if (!reason || reason.trim().length < 5) return;
    await fetch(`${API_URL}/stores/reviews/${reviewId}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    setMsg({
      type: 'ok',
      text: locale === 'ar' ? 'تم استلام البلاغ وسيتم مراجعته من الإدارة.' : 'Report submitted for moderation.',
    });
    await loadReviews();
  }

  return (
    <section className="space-y-5 pt-4 border-t border-line">
      <h2 className="text-lg font-bold text-ink flex items-center gap-2">
        <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
        <span>
          {locale === 'ar' ? `تقييمات المتجر (${reviews.length})` : `Store Reviews (${reviews.length})`}
        </span>
      </h2>

      {msg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-surface border border-line rounded-2xl p-5 space-y-3 h-fit"
        >
          <h3 className="font-bold text-sm text-ink">
            {locale === 'ar' ? 'أضف تقييمك للتاجر' : 'Write a Store Review'}
          </h3>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className="p-1"
                aria-label={`${n} stars`}
              >
                <Star
                  className={`w-5 h-5 ${
                    n <= rating ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
          </div>
          <input
            required
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            placeholder={locale === 'ar' ? 'اسمك' : 'Your name'}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
          />
          <input
            required
            dir="ltr"
            value={reviewerPhone}
            onChange={(e) => setReviewerPhone(e.target.value)}
            placeholder="01012345678"
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
          />
          <textarea
            required
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={locale === 'ar' ? 'شارك تجربتك مع هذا المتجر...' : 'Share your experience...'}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-brand-primary hover:bg-brand-dark disabled:opacity-50 text-white font-bold text-xs py-2.5 rounded-xl"
          >
            {submitting
              ? locale === 'ar' ? 'جاري الإرسال...' : 'Submitting...'
              : locale === 'ar' ? 'نشر التقييم' : 'Submit Review'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {reviews.length === 0 ? (
            <div className="bg-surface border border-line rounded-2xl p-8 text-center text-xs text-ink-muted">
              {locale === 'ar' ? 'لا توجد تقييمات لهذا المتجر بعد. كن أول من يقيّمه!' : 'No reviews yet.'}
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-surface border border-line rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-ink">{rev.reviewerName}</span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{locale === 'ar' ? 'شراء موثّق' : 'Verified Purchase'}</span>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleReport(rev.id)}
                    title={locale === 'ar' ? 'الإبلاغ عن تقييم مخالف' : 'Report review'}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        n <= rev.rating ? 'text-amber-500 fill-amber-400' : 'text-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
