'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import type { Locale, OrderStatus, PublicOrderTrackDto } from '@hagaty/shared-types';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

const STATUS_LABELS: Record<OrderStatus, { ar: string; en: string }> = {
  pending_confirmation: { ar: 'بانتظار التأكيد', en: 'Pending Confirmation' },
  confirmed: { ar: 'تم التأكيد', en: 'Confirmed' },
  preparing: { ar: 'جاري التجهيز', en: 'Preparing' },
  ready_for_dispatch: { ar: 'جاهز للشحن', en: 'Ready for Dispatch' },
  out_for_delivery: { ar: 'خرج للتوصيل', en: 'Out for Delivery' },
  delivered: { ar: 'تم التسليم', en: 'Delivered' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
  returned: { ar: 'مرتجع / تعذر التسليم', en: 'Returned / Failed Delivery' },
};

export default function TrackOrderPage() {
  const params = useParams<{ locale: string }>();
  const searchParams = useSearchParams();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') ?? '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<PublicOrderTrackDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function lookup(payload: { orderNumber: string; phone?: string; token?: string }) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/orders/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setOrder(null);
        setError(json?.error?.message || 'لم يتم العثور على الطلب');
        return;
      }
      setOrder(json.data);
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const qOrder = searchParams.get('order');
    const qToken = searchParams.get('token');
    if (qOrder && qToken) {
      lookup({ orderNumber: qOrder, token: qToken });
    }
  }, [searchParams]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    lookup({ orderNumber, phone });
  }

  return (
    <div className="flex-1 flex flex-col">
      <header className="bg-surface border-b border-slate-200 px-4 h-16 flex items-center justify-between">
        <Link href={`/${locale}`} className="text-xl font-bold text-brand-primary">
          {locale === 'ar' ? 'حاجاتي HAGATY' : 'HAGATY'}
        </Link>
        <Link href={`/${locale}`} className="text-sm font-semibold text-slate-600">
          {locale === 'ar' ? 'العودة للمتجر' : 'Back to Store'}
        </Link>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-10 space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {locale === 'ar' ? 'تتبع حالة طلبك' : 'Track Your Order'}
        </h1>

        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">
                {locale === 'ar' ? 'رقم الطلب *' : 'Order Number *'}
              </label>
              <input
                required
                dir="ltr"
                placeholder="HGT-2612-XXXXX"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {locale === 'ar' ? 'رقم الموبايل المستخدم في الطلب *' : 'Checkout Phone Number *'}
              </label>
              <input
                required
                dir="ltr"
                placeholder="01012345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-brand-primary hover:bg-brand-dark text-white font-bold px-6 py-2.5 rounded-xl text-sm flex items-center gap-2"
          >
            {loading && <Spinner size="sm" />}
            <span>
              {loading
                ? locale === 'ar' ? 'جاري البحث...' : 'Checking...'
                : locale === 'ar' ? 'عرض حالة الطلب' : 'Check Status'}
            </span>
          </button>
          {error && <p className="text-sm text-red-600 font-semibold">{error}</p>}
        </form>

        {order && (
          <div className="bg-surface border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs text-slate-500">{order.orderNumber}</div>
                <div className="font-bold text-lg text-slate-900">{order.customerName}</div>
              </div>
              <span className="bg-brand-soft text-brand-dark border border-teal-200 px-3.5 py-1.5 rounded-full text-xs font-bold">
                {STATUS_LABELS[order.orderStatus][locale]}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">
                {locale === 'ar' ? 'سجل التحديثات' : 'Status Timeline'}
              </div>
              <ul className="space-y-2">
                {order.statusHistory.map((h, i) => (
                  <li key={i} className="text-xs bg-slate-50 rounded-xl p-3 flex justify-between">
                    <span className="font-semibold text-slate-800">
                      {STATUS_LABELS[h.status][locale]} {h.note ? `— ${h.note}` : ''}
                    </span>
                    <span className="text-slate-500 font-mono">
                      {new Date(h.changedAt).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-GB')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-4 text-sm space-y-2">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.imageSnapshot ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageSnapshot}
                        alt={item.nameAr}
                        className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-slate-100 shrink-0" />
                    )}
                    <span className="truncate">
                      {locale === 'en' && item.nameEn ? item.nameEn : item.nameAr} × {item.quantity}
                    </span>
                  </div>
                  <span className="font-semibold shrink-0">{item.lineTotal} EGP</span>
                </div>
              ))}
              {order.customerAttachmentUrl && (
                <div className="pt-2">
                  <div className="text-xs font-bold text-slate-600 mb-1">
                    {locale === 'ar' ? 'الصورة المرفقة بالطلب:' : 'Attached Order Photo:'}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.customerAttachmentUrl}
                    alt="Order attachment"
                    className="w-20 h-20 rounded-xl object-cover border border-slate-200"
                  />
                </div>
              )}
              <div className="flex justify-between font-bold text-brand-primary pt-2 border-t border-slate-100">
                <span>{locale === 'ar' ? 'الإجمالي (الدفع عند الاستلام)' : 'Grand Total (COD)'}</span>
                <span>{order.grandTotal} EGP</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
