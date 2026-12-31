'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { Locale } from '@hagaty/shared-types';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { StoreImageUploader } from '../../../components/ImageUploader';
import { Spinner } from '../../../components/Spinner';
import { fieldBorderClass, validateRegisterFields } from '../../../lib/live-validation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function CustomerRegisterPage() {
  const params = useParams<{ locale: string }>();
  const router = useRouter();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { refreshAuth } = useCustomerAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const regErrors = validateRegisterFields({ name, phone, email, password });
  const showReg = (k: keyof typeof regErrors, val: string) =>
    Boolean(touched[k] || val.trim().length > 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({ name: true, phone: true, email: true, password: true });
    if (Object.keys(regErrors).length > 0) {
      setError(locale === 'ar' ? 'يرجى تصحيح الحقول المحددة باللون الأحمر' : 'Please fix highlighted fields');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name,
          phone,
          email: email || undefined,
          avatarUrl: avatarUrl || undefined,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'تعذر إنشاء الحساب');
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
            {locale === 'ar' ? 'إنشاء حساب جديد (اختياري)' : 'Create Optional Account'}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === 'ar'
              ? 'سيتم ربط جميع طلباتك السابقة بنفس رقم الموبايل تلقائيًا'
              : 'All past orders using your phone number will link automatically'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <StoreImageUploader
            folder="avatars"
            rounded
            value={avatarUrl}
            onChange={setAvatarUrl}
            label={locale === 'ar' ? 'صورة شخصية (اختياري)' : 'Profile Photo (Optional)'}
            buttonText={locale === 'ar' ? 'اختر صورة' : 'Upload Photo'}
          />
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {locale === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
            </label>
            <input
              required
              value={name}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              onChange={(e) => {
                setTouched((t) => ({ ...t, name: true }));
                setName(e.target.value);
              }}
              className={fieldBorderClass(Boolean(regErrors.name), showReg('name', name))}
            />
            {showReg('name', name) && regErrors.name && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">{regErrors.name}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {locale === 'ar' ? 'رقم الموبايل المصري *' : 'Egyptian Mobile *'}
            </label>
            <input
              required
              dir="ltr"
              placeholder="01012345678"
              value={phone}
              onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
              onChange={(e) => {
                setTouched((t) => ({ ...t, phone: true }));
                setPhone(e.target.value);
              }}
              className={fieldBorderClass(Boolean(regErrors.phone), showReg('phone', phone))}
            />
            {showReg('phone', phone) && regErrors.phone && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">{regErrors.phone}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {locale === 'ar' ? 'البريد الإلكتروني (اختياري)' : 'Email (Optional)'}
            </label>
            <input
              type="email"
              dir="ltr"
              value={email}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              onChange={(e) => {
                setTouched((t) => ({ ...t, email: true }));
                setEmail(e.target.value);
              }}
              className={fieldBorderClass(Boolean(regErrors.email), showReg('email', email))}
            />
            {showReg('email', email) && regErrors.email && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">{regErrors.email}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {locale === 'ar' ? 'كلمة المرور (6 أحرف على الأقل) *' : 'Password (min 6 chars) *'}
            </label>
            <input
              required
              type="password"
              minLength={6}
              dir="ltr"
              value={password}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              onChange={(e) => {
                setTouched((t) => ({ ...t, password: true }));
                setPassword(e.target.value);
              }}
              className={fieldBorderClass(Boolean(regErrors.password), showReg('password', password))}
            />
            {showReg('password', password) && regErrors.password && (
              <p className="text-[11px] text-red-600 mt-1 font-semibold">{regErrors.password}</p>
            )}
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
            <span>{locale === 'ar' ? 'إنشاء الحساب' : 'Create Account'}</span>
          </button>
        </form>

        <div className="text-center text-xs text-slate-600">
          {locale === 'ar' ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
          <Link href={`/${locale}/login`} className="text-brand-primary font-bold hover:underline">
            {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
          </Link>
        </div>

        <div className="border-t border-slate-200 pt-4 text-center space-y-2">
          <p className="text-xs font-bold text-slate-700">
            {locale === 'ar' ? 'تريد البيع كتاجر على حاجاتي؟' : 'Want to sell as a Vendor on HAGATY?'}
          </p>
          <div className="flex items-center justify-center gap-2 text-xs">
            <Link
              href={`/${locale}/sell-with-us`}
              className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition-colors"
            >
              {locale === 'ar' ? 'سجّل متجرك الآن' : 'Register Your Store'}
            </Link>
            <a
              href={`${(process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001').replace(/\/$/, '')}/vendor/login`}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors"
            >
              {locale === 'ar' ? 'دخول بوابة التجار' : 'Vendor Login'}
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
