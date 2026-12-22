'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import type { CustomerNotificationDto, Locale } from '@hagaty/shared-types';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function CustomerNotificationsPage() {
  const params = useParams<{ locale: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';

  const {
    user,
    loading,
    notifications,
    refreshNotifications,
    requestOpenChat,
  } = useCustomerAuth();
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    if (searchParams.get('openChat') === '1') {
      requestOpenChat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (user) refreshNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function handleOpen(n: CustomerNotificationDto) {
    if (user && !n.isRead && !n.id.startsWith('live_')) {
      await fetch(`${API_URL}/me/notifications/${n.id}/read`, {
        method: 'PATCH',
        credentials: 'include',
      }).catch(() => {});
      await refreshNotifications();
    }
    if (n.type === 'new_message') {
      requestOpenChat();
      return;
    }
    const target = n.route.startsWith('/') ? `/${locale}${n.route}` : `/${locale}/${n.route}`;
    router.push(target);
  }

  async function handleMarkAll() {
    if (!user) return;
    setMarkingAll(true);
    try {
      await fetch(`${API_URL}/me/notifications/read-all`, {
        method: 'PATCH',
        credentials: 'include',
      });
      await refreshNotifications();
    } finally {
      setMarkingAll(false);
    }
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

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">
            🔔 {locale === 'ar' ? 'إشعاراتي' : 'My Notifications'}
          </h1>
          {user && notifications.length > 0 && (
            <button
              onClick={handleMarkAll}
              disabled={markingAll}
              className="bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              {markingAll && <Spinner size="sm" />}
              <span>{locale === 'ar' ? 'تحديد الكل كمقروء' : 'Mark All Read'}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-10 text-center text-brand-primary">
            <Spinner size="lg" />
          </div>
        ) : !user && notifications.length === 0 ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-8 text-center space-y-4">
            <p className="text-sm text-slate-600">
              {locale === 'ar'
                ? 'سجّل الدخول بحسابك الاختياري لحفظ إشعارات تحديث الطلبات ورسائل الدعم والرجوع إليها في أي وقت.'
                : 'Sign in with your optional account to view saved order updates and support reply notifications.'}
            </p>
            <div className="flex justify-center gap-3">
              <Link
                href={`/${locale}/login`}
                className="bg-brand-primary text-white font-bold px-5 py-2.5 rounded-xl text-sm"
              >
                {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </Link>
              <Link
                href={`/${locale}/register`}
                className="border border-slate-300 text-slate-700 font-semibold px-5 py-2.5 rounded-xl text-sm"
              >
                {locale === 'ar' ? 'إنشاء حساب' : 'Register'}
              </Link>
            </div>
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            {locale === 'ar' ? 'لا توجد إشعارات جديدة حاليًا.' : 'No notifications yet.'}
          </div>
        ) : (
          <div className="bg-surface border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => handleOpen(n)}
                className={`w-full text-start p-4 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 ${
                  n.isRead ? 'bg-white' : 'bg-teal-50/60'
                }`}
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span>{n.type === 'new_message' ? '💬' : '📦'}</span>
                    <span>{n.title}</span>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-brand-primary inline-block" />
                    )}
                  </div>
                  <div className="text-xs text-slate-600">{n.body}</div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {new Date(n.createdAt).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-GB')}
                  </div>
                </div>
                <span className="text-xs font-bold text-brand-primary shrink-0">
                  {locale === 'ar' ? 'فتح ←' : 'Open →'}
                </span>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
