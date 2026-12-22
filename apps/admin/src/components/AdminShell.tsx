'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { AuthAdminProfile } from '@hagaty/shared-types';
import { adminFetch } from '../lib/api';
import { useAdminLocale } from '../lib/i18n';

export function AdminShell({
  children,
}: {
  children: (user: AuthAdminProfile) => React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale, toggleLocale, t } = useAdminLocale();
  const [user, setUser] = useState<AuthAdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    adminFetch<{ user: AuthAdminProfile }>('/admin/auth/me').then((res) => {
      if (!active) return;
      if (res.ok && res.data?.user) {
        setUser(res.data.user);
      } else {
        router.replace('/login');
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    await adminFetch('/admin/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  if (loading || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center text-slate-600 text-sm">
        {t.loading}
      </main>
    );
  }

  const navItems = [
    { href: '/', label: t.overview },
    { href: '/analytics', label: t.analytics },
    { href: '/finance', label: t.finance },
    { href: '/inventory-intelligence', label: t.inventoryIntel },
    { href: '/orders', label: t.orders },
    { href: '/customers', label: t.customers },
    { href: '/inventory', label: t.inventory },
    { href: '/products', label: t.products },
    { href: '/categories', label: t.categories },
    { href: '/bundles', label: t.bundles },
    { href: '/content', label: t.content },
    { href: '/settings', label: t.settings },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100">
      <aside className="w-full md:w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <span className="font-bold text-base text-teal-400">{t.brand}</span>
          <button
            onClick={toggleLocale}
            className="text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700"
          >
            {t.switchLang}
          </button>
        </div>

        <nav className="p-3 flex-1 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2 text-xs">
          <div className="font-semibold text-white">{user.name}</div>
          <div className="text-slate-400 font-mono">{user.role}</div>
          <div className="flex items-center justify-between pt-2">
            <a
              href={`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/${locale}`}
              target="_blank"
              rel="noreferrer"
              className="text-teal-400 hover:underline"
            >
              {locale === 'ar' ? 'فتح المتجر ↗' : 'Open Store ↗'}
            </a>
            <button
              onClick={handleLogout}
              className="text-red-400 hover:text-red-300 font-semibold"
            >
              {t.logout}
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 overflow-x-auto">{children(user)}</main>
    </div>
  );
}
