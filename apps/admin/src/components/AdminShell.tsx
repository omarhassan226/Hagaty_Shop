'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import {
  BarChart3,
  Bell,
  Bot,
  Boxes,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderTree,
  Gift,
  Globe,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  TicketPercent,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { AdminNotificationDto, AuthAdminProfile } from '@hagaty/shared-types';
import { adminFetch } from '../lib/api';
import { useAdminLocale } from '../lib/i18n';
import { HagatyBrandMark } from './HagatyBrandMark';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';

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
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [liveToast, setLiveToast] = useState<AdminNotificationDto | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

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

  useEffect(() => {
    if (!user) return;
    adminFetch<{ items: AdminNotificationDto[]; unreadCount: number }>(
      '/admin/notifications?limit=20',
    ).then((res) => {
      if (res.ok && res.data) setUnreadNotifs(res.data.unreadCount);
    });

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (payload: { notification?: AdminNotificationDto }) => {
      if (!payload?.notification) return;
      setUnreadNotifs((c) => c + 1);
      setLiveToast(payload.notification);
      window.setTimeout(() => setLiveToast(null), 6000);
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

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
    { href: '/', label: t.overview, Icon: LayoutDashboard },
    {
      href: '/ai-advisor',
      label: locale === 'ar' ? 'مستشار AI للأرباح' : 'AI Business Advisor',
      Icon: Bot,
    },
    { href: '/analytics', label: t.analytics, Icon: BarChart3 },
    { href: '/finance', label: t.finance, Icon: Wallet },
    { href: '/inventory-intelligence', label: t.inventoryIntel, Icon: Boxes },
    { href: '/orders', label: t.orders, Icon: ShoppingCart },
    { href: '/inbox', label: t.inbox, Icon: MessageSquare },
    {
      href: '/reviews',
      label: locale === 'ar' ? 'التقييمات والتواصل' : 'Reviews & Contact',
      Icon: Star,
    },
    {
      href: '/email-marketing',
      label: locale === 'ar' ? 'النشرة البريدية والإيميلات' : 'Email Marketing',
      Icon: Mail,
    },
    { href: '/notifications', label: t.notifications, Icon: Bell, badge: unreadNotifs },
    {
      href: '/vendors',
      label: locale === 'ar' ? 'إدارة التجار (Marketplace)' : 'Vendors & Onboarding',
      Icon: Store,
    },
    {
      href: '/product-approvals',
      label: locale === 'ar' ? 'مراجعة منتجات التجار' : 'Product Approvals',
      Icon: ClipboardList,
    },
    {
      href: '/marketplace-finance',
      label: locale === 'ar' ? 'محاسبة وتقييمات التجار' : 'Marketplace Finance',
      Icon: Wallet,
    },
    { href: '/customers', label: t.customers, Icon: Users },
    { href: '/inventory', label: t.inventory, Icon: ClipboardList },
    { href: '/products', label: t.products, Icon: Package },
    { href: '/categories', label: t.categories, Icon: FolderTree },
    { href: '/bundles', label: t.bundles, Icon: Gift },
    { href: '/coupons', label: t.coupons, Icon: TicketPercent },
    { href: '/content', label: t.content, Icon: FileText },
    { href: '/settings', label: t.settings, Icon: Settings },
  ];

  const sidebarContent = (
    <>
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <span className="inline-flex items-center gap-2.5 font-bold text-base text-teal-400">
          <HagatyBrandMark className="w-8 h-8" />
          <span>{t.brand}</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleLocale}
            className="inline-flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.switchLang}</span>
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-slate-400 hover:text-white p-1"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <nav className="p-3 flex-1 space-y-1 overflow-y-auto">
        {navItems.map(({ href, label, Icon, badge }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-4 h-4 opacity-90" />
                <span>{label}</span>
              </span>
              {badge && badge > 0 ? (
                <span className="bg-amber-500 text-white text-[11px] px-2 py-0.5 rounded-full font-bold">
                  {badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2 text-xs shrink-0">
        <div className="font-semibold text-white">{user.name}</div>
        <div className="text-slate-400 font-mono">{user.role}</div>
        <div className="flex items-center justify-between pt-2">
          <a
            href={`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/${locale}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-teal-400 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'فتح المتجر' : 'Open Store'}</span>
          </a>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.logout}</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100">
      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-slate-950 text-white px-4 flex items-center justify-between border-b border-slate-800">
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Menu className="w-4 h-4" />
          <span>{locale === 'ar' ? 'القائمة' : 'Menu'}</span>
        </button>
        <span className="font-bold text-sm text-teal-400 truncate inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.brand}</span>
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/notifications"
            className="relative p-1.5 rounded-lg bg-slate-800 inline-flex items-center"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs > 0 && (
              <span className="ms-1 bg-amber-500 text-white text-[10px] px-1.5 rounded-full font-bold">
                {unreadNotifs}
              </span>
            )}
          </Link>
          <button
            onClick={handleLogout}
            aria-label={t.logout}
            className="p-1.5 rounded-lg bg-red-950/60 text-red-400"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] bg-slate-950 text-slate-100 flex flex-col h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-slate-950 text-slate-100 flex-col shrink-0 md:sticky md:top-0 md:h-screen">
        {sidebarContent}
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-x-hidden relative">
        {liveToast && (
          <div className="fixed top-16 md:top-4 end-3 sm:end-4 z-50 bg-slate-950 text-white border border-teal-500 rounded-2xl shadow-xl p-4 max-w-[calc(100vw-1.5rem)] sm:max-w-sm">
            <div className="inline-flex items-center gap-1.5 font-bold text-sm text-teal-300">
              <Bell className="w-4 h-4" />
              <span>{liveToast.title}</span>
            </div>
            <div className="text-xs text-slate-200 mt-1">{liveToast.body}</div>
          </div>
        )}
        {children(user)}
      </main>
    </div>
  );
}
