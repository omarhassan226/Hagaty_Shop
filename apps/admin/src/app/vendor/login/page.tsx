'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Store } from 'lucide-react';
import { HagatyBrandMark } from '../../../components/HagatyBrandMark';
import { Spinner } from '../../../components/Spinner';
import {
  fieldBorderClass,
  validateVendorLoginFields,
} from '../../../lib/live-validation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function VendorLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const loginErrors = validateVendorLoginFields({ identifier, password });
  const hasLoginErrors = Object.keys(loginErrors).length > 0;
  const markTouched = (k: string) => setTouched((prev) => ({ ...prev, [k]: true }));
  const showField = (k: keyof typeof loginErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({ identifier: true, password: true });
    if (hasLoginErrors) {
      setError(Object.values(loginErrors)[0] || 'يرجى مراجعة بيانات الدخول');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/vendor/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'بيانات الدخول غير صحيحة');
        return;
      }
      router.push('/vendor/dashboard');
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-slate-50" dir="rtl">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-6">
        <div className="text-center space-y-2 flex flex-col items-center">
          <HagatyBrandMark className="w-14 h-14 drop-shadow-md" />
          <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
            <Store className="w-5 h-5 text-teal-700" />
            <span>بوابة التجار — حاجاتي</span>
          </h1>
          <p className="text-sm text-slate-500">HAGATY Isolated Vendor Portal</p>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              البريد الإلكتروني أو رقم الموبايل
            </label>
            <input
              required
              dir="ltr"
              value={identifier}
              onBlur={() => markTouched('identifier')}
              onChange={(e) => {
                markTouched('identifier');
                setIdentifier(e.target.value);
              }}
              placeholder="vendor@example.com / 010..."
              className={fieldBorderClass(
                Boolean(loginErrors.identifier),
                showField('identifier', identifier),
              )}
            />
            {showField('identifier', identifier) && loginErrors.identifier && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">
                {loginErrors.identifier}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              كلمة المرور
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onBlur={() => markTouched('password')}
              onChange={(e) => {
                markTouched('password');
                setPassword(e.target.value);
              }}
              className={fieldBorderClass(
                Boolean(loginErrors.password),
                showField('password', password),
              )}
            />
            {showField('password', password) && loginErrors.password && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">
                {loginErrors.password}
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold py-2.5 text-sm flex items-center justify-center gap-2"
          >
            {loading && <Spinner size="sm" />}
            <span>{loading ? 'جاري الدخول...' : 'دخول لبوابة التاجر'}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
