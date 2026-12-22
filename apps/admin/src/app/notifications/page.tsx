'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { AdminNotificationDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminNotificationsPage() {
  const { locale, t } = useAdminLocale();
  const [items, setItems] = useState<AdminNotificationDto[]>([]);

  async function load() {
    const res = await adminFetch<{ items: AdminNotificationDto[] }>(
      '/admin/notifications?limit=50',
    );
    if (res.ok && res.data) setItems(res.data.items);
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id: string) {
    await adminFetch(`/admin/notifications/${id}/read`, { method: 'PATCH' });
    await load();
  }

  async function markAllRead() {
    await adminFetch('/admin/notifications/read-all', { method: 'PATCH' });
    await load();
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-5 max-w-4xl">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-slate-900">{t.notifications}</h1>
            <button
              onClick={markAllRead}
              className="bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold"
            >
              {locale === 'ar' ? 'تحديد الكل كمقروء' : 'Mark All Read'}
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                {locale === 'ar' ? 'لا توجد إشعارات بعد' : 'No notifications yet'}
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex items-center justify-between gap-4 ${
                    n.isRead ? 'bg-white' : 'bg-teal-50/50'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="font-bold text-sm text-slate-900">{n.title}</div>
                    <div className="text-xs text-slate-600">{n.body}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs shrink-0">
                    {n.type === 'new_order' && (
                      <Link href="/orders" className="text-teal-700 font-bold hover:underline">
                        {locale === 'ar' ? 'عرض الطلب' : 'View Order'}
                      </Link>
                    )}
                    {n.type === 'new_message' && (
                      <Link href="/inbox" className="text-teal-700 font-bold hover:underline">
                        {locale === 'ar' ? 'فتح المحادثة' : 'Open Chat'}
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="text-slate-500 hover:text-slate-800 font-semibold"
                      >
                        {locale === 'ar' ? 'مقروء' : 'Mark read'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
