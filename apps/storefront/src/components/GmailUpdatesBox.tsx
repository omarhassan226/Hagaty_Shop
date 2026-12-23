'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { Spinner } from './Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function GmailUpdatesBox({ locale }: { locale: Locale }) {
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!agreed) {
      setError(
        locale === 'ar'
          ? 'يرجى تفعيل خيار استلام التحديثات أولًا'
          : 'Please check the box to receive Gmail updates',
      );
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'footer' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'يرجى إدخال Gmail صحيح');
        return;
      }
      setDone(true);
      setEmail('');
    } catch {
      setError(locale === 'ar' ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="inline-flex items-center gap-1.5 font-bold text-white">
        <Mail className="w-4 h-4 text-teal-400" />
        <span>
          {locale === 'ar' ? 'تحديثات وعروض حاجاتي على Gmail' : 'HAGATY Gmail Updates'}
        </span>
      </div>

      {done ? (
        <div className="bg-emerald-950/70 border border-emerald-700 text-emerald-300 rounded-xl p-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {locale === 'ar'
              ? 'تم تسجيل بريدك بنجاح! ستصلك أحدث العروض والمنتجات.'
              : 'Subscribed! You will receive our latest drops & offers.'}
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-1.5">
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="yourname@gmail.com"
              className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={submitting}
              className="bg-brand-primary hover:bg-teal-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {submitting && <Spinner className="w-3.5 h-3.5 text-white" />}
              <span>{locale === 'ar' ? 'اشتراك' : 'Join'}</span>
            </button>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="rounded"
            />
            <span>
              {locale === 'ar'
                ? 'أرسل لي التحديثات والعروض الجديدة على Gmail'
                : 'Send updates and exclusive offers to my Gmail'}
            </span>
          </label>
          {error && <p className="text-[11px] text-rose-400">{error}</p>}
        </form>
      )}
    </div>
  );
}
