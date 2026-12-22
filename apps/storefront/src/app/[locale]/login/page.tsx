'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { Locale } from '@hagaty/shared-types';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function CustomerLoginPage() {
  const params = useParams<{ locale: string }>();
  const router = useRouter();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { refreshAuth } = useCustomerAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'فشل تسجيل الدخول');
        return;
      }
      await refreshAuth();
      router.push(`/${locale}/account`);
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex-1 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-surface border border-slate-200 rounded-3xl p-8 space-y-6 shadow-sm">
        <div className="text-center space-y-1">
          <Link href={`/${locale}`} className="text-xl font-bold text-brand-primary">
            حاجاتي HAGATY
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 pt-2">
            {locale === 'ar' ? 'تسجيل دخول العميل' : 'Customer Sign In'}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === 'ar'
              ? 'حسابك اختياري تمامًا — لمتابعة طلباتك وإشعاراتك وعناوينك المحفوظة'
              : 'Optional account — track all orders, live notifications & saved addresses'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {locale === 'ar' ? 'رقم الموبايل أو البريد الإلكتروني' : 'Mobile Number or Email'}
            </label>
            <input
              required
              dir="ltr"
              placeholder="01012345678"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {locale === 'ar' ? 'كلمة المرور' : 'Password'}
            </label>
            <input
              required
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-primary hover:bg-brand-dark disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"
          >
            {loading && <Spinner size="sm" />}
            <span>{locale === 'ar' ? 'دخول' : 'Sign In'}</span>
          </button>
        </form>

        <div className="text-center text-xs text-slate-600 space-y-2">
          <div>
            {locale === 'ar' ? 'ليس لديك حساب؟ ' : "Don't have an account? "}
            <Link href={`/${locale}/register`} className="text-brand-primary font-bold hover:underline">
              {locale === 'ar' ? 'إنشاء حساب اختياري' : 'Create Optional Account'}
            </Link>
          </div>
          <div>
            <Link href={`/${locale}`} className="text-slate-500 hover:underline">
              {locale === 'ar' ? 'المتابعة كزائر ←' : 'Continue as Guest →'}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
