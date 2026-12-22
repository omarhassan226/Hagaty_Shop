'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, CheckCircle2 } from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { useCustomerAuth } from './CustomerAuthProvider';
import { Spinner } from './Spinner';
import { isValidEgyptPhone } from '../lib/live-validation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function BackInStockAlert({
  productId,
  locale,
}: {
  productId: string;
  locale: Locale;
}) {
  const { user } = useCustomerAuth();
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.phone && !phone) {
      setPhone(user.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const phoneErr =
    phone.trim().length > 0 && !isValidEgyptPhone(phone)
      ? locale === 'ar'
        ? 'أدخل رقم موبايل مصري صحيح (مثال: 01012345678)'
        : 'Enter a valid Egyptian mobile number (e.g. 01012345678)'
      : undefined;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEgyptPhone(phone)) {
      setError(
        locale === 'ar'
          ? 'أدخل رقم موبايل مصري صحيح (مثال: 01012345678)'
          : 'Enter a valid Egyptian mobile number (e.g. 01012345678)',
      );
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/stock-alerts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          phone,
          customerName: user?.name,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || 'تعذر تسجيل التنبيه');
      } else {
        setDone(true);
      }
    } catch {
      setError(locale === 'ar' ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs sm:text-sm text-emerald-800 flex items-center gap-2.5 font-semibold">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
        <span>
          {locale === 'ar'
            ? 'تم تسجيل رقمك بنجاح! هنبلّغك فورًا أول ما المنتج يرجع للمخزون.'
            : 'Registered! We will notify you as soon as this item is back in stock.'}
        </span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2.5"
    >
      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-950">
        <BellRing className="w-4 h-4 text-amber-600 shrink-0" />
        <span>
          {locale === 'ar'
            ? 'المنتج نفذ مؤقتًا — نبّهني أول ما يرجع!'
            : 'Temporarily sold out — Notify me when back!'}
        </span>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          dir="ltr"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="01012345678"
          className={`flex-1 rounded-xl border px-3 py-2 text-sm bg-surface ${
            phoneErr ? 'border-rose-400' : 'border-amber-300'
          }`}
        />
        <button
          type="submit"
          disabled={submitting}
          className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
        >
          {submitting ? <Spinner className="w-3.5 h-3.5 text-white" /> : <BellRing className="w-3.5 h-3.5" />}
          <span>{locale === 'ar' ? 'نبّهني عند التوفر' : 'Notify Me'}</span>
        </button>
      </div>
      {(phoneErr || error) && (
        <div className="text-xs text-rose-600 font-medium">{phoneErr || error}</div>
      )}
    </form>
  );
}
