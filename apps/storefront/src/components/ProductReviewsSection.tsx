'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, MessageSquarePlus, ShieldCheck, Star } from 'lucide-react';
import type { Locale, ProductReviewsSummaryDto } from '@hagaty/shared-types';
import { useCustomerAuth } from './CustomerAuthProvider';
import { Spinner } from './Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function ProductReviewsSection({
  productId,
  locale,
}: {
  productId: string;
  locale: Locale;
}) {
  const { user } = useCustomerAuth();
  const [summary, setSummary] = useState<ProductReviewsSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      if (!name) setName(user.name);
      if (!email && user.email) setEmail(user.email);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    fetch(`${API_URL}/products/${encodeURIComponent(productId)}/reviews`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data) setSummary(json.data);
      })
      .finally(() => setLoading(false));
  }, [productId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/products/${encodeURIComponent(productId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name,
          customerEmail: email || undefined,
          customerPhone: user?.phone,
          rating,
          comment,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'تعذر حفظ التقييم');
        return;
      }
      if (json.data?.summary) {
        setSummary(json.data.summary);
      }
      setComment('');
      setRating(5);
      setSuccess(true);
    } catch {
      setError(locale === 'ar' ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="reviews"
      className="bg-surface border border-line rounded-3xl p-5 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-ink inline-flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
            <span>
              {locale === 'ar' ? 'تقييمات ومراجعات العملاء الحقيقية' : 'Customer Ratings & Reviews'}
            </span>
          </h2>
          <p className="text-xs text-ink-muted">
            {locale === 'ar'
              ? 'كل التقييمات هنا من عملاء حاجاتي الحقيقيين بشفافية كاملة.'
              : 'All ratings are submitted transparently by real HAGATY shoppers.'}
          </p>
        </div>

        {summary && summary.reviewCount > 0 && (
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5">
            <div className="text-3xl font-bold text-amber-600">{summary.averageRating.toFixed(1)}</div>
            <div>
              <div className="flex items-center gap-0.5 text-amber-500">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(summary.averageRating) ? 'fill-amber-400' : 'text-slate-300'
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs font-bold text-amber-900 mt-0.5">
                {summary.reviewCount} {locale === 'ar' ? 'تقييم' : 'ratings'}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Reviews List & Breakdown */}
        <div className="lg:col-span-3 space-y-4">
          {loading ? (
            <div className="py-8 text-center text-xs text-ink-muted flex items-center justify-center gap-2">
              <Spinner className="w-4 h-4 text-brand-primary" />
              <span>{locale === 'ar' ? 'جاري تحميل التقييمات...' : 'Loading reviews...'}</span>
            </div>
          ) : !summary || summary.reviewCount === 0 ? (
            <div className="border border-dashed border-line rounded-2xl p-8 text-center space-y-1">
              <div className="font-bold text-sm text-ink">
                {locale === 'ar' ? 'كن أول من يقيّم هذا المنتج!' : 'Be the first to review this item!'}
              </div>
              <p className="text-xs text-ink-muted">
                {locale === 'ar'
                  ? 'لا توجد تقييمات حتى الآن — شاركنا تجربتك الصادقة في النموذج.'
                  : 'No reviews yet — share your honest feedback using the form.'}
              </p>
            </div>
          ) : (
            <>
              {/* 5★ -> 1★ Bars */}
              <div className="bg-surface-muted/60 rounded-2xl p-4 space-y-1.5">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = summary.breakdown[star] ?? 0;
                  const pct =
                    summary.reviewCount > 0 ? Math.round((count / summary.reviewCount) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2.5 text-xs">
                      <span className="w-10 font-bold text-ink inline-flex items-center gap-1">
                        <span>{star}</span>
                        <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                      </span>
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-end text-ink-muted font-mono">{count}</span>
                    </div>
                  );
                })}
              </div>

              {/* Individual Reviews */}
              <div className="space-y-3">
                {summary.items.map((rev) => (
                  <div
                    key={rev.id}
                    className="border border-line rounded-2xl p-4 space-y-2 bg-surface"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-ink">{rev.customerName}</span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{locale === 'ar' ? 'مشتري موثّق' : 'Verified Buyer'}</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-ink-muted">
                        {new Date(rev.createdAt).toLocaleDateString(
                          locale === 'ar' ? 'ar-EG' : 'en-US',
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating ? 'fill-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Add Review Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 bg-surface-muted/60 border border-line rounded-2xl p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-sm text-ink inline-flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-brand-primary" />
            <span>{locale === 'ar' ? 'أضف تقييمك للمنتج' : 'Write a Review'}</span>
          </h3>

          <div className="space-y-1">
            <div className="text-xs font-semibold text-ink-muted">
              {locale === 'ar' ? 'تقييمك بالنجوم *' : 'Your Rating *'}
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onMouseEnter={() => setHoverRating(n)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(n)}
                  className="p-0.5 transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= (hoverRating || rating)
                        ? 'text-amber-500 fill-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-amber-700 ms-1">{rating}/5</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {locale === 'ar' ? 'الاسم *' : 'Your Name *'}
            </label>
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={locale === 'ar' ? 'اكتب اسمك' : 'Your name'}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {locale === 'ar' ? 'البريد الإلكتروني / Gmail (اختياري)' : 'Gmail / Email (Optional)'}
            </label>
            <input
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {locale === 'ar' ? 'رأيك في المنتج *' : 'Your Review *'}
            </label>
            <textarea
              required
              minLength={4}
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'احكيلنا عن الخامة والجودة وتجربتك مع المنتج...'
                  : 'Share your thoughts about quality and experience...'
              }
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm"
            />
          </div>

          {error && <p className="text-xs text-rose-600 font-semibold">{error}</p>}
          {success && (
            <p className="text-xs text-emerald-700 font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>{locale === 'ar' ? 'تم نشر تقييمك بنجاح!' : 'Review posted!'}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-brand-primary hover:bg-brand-dark disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2"
          >
            {submitting && <Spinner className="w-4 h-4 text-white" />}
            <span>{locale === 'ar' ? 'نشر التقييم' : 'Submit Review'}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
