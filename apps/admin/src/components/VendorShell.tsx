'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  ShoppingBag,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import type { VendorProfileDto } from '@hagaty/shared-types';
import { adminFetch } from '../lib/api';
import { HagatyBrandMark } from './HagatyBrandMark';

const STOREFRONT_URL = (
  process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000'
).replace(/\/$/, '');

const NAV_ITEMS = [
  { href: '/vendor/dashboard', label: 'نظرة عامة والمتجر', Icon: LayoutDashboard },
  { href: '/vendor/products', label: 'إدارة منتجاتي', Icon: Package },
  { href: '/vendor/orders', label: 'طلبات متجري', Icon: ShoppingBag },
  { href: '/vendor/finance', label: 'التحليلات والمحاسبة', Icon: BarChart3 },
] as const;

export function VendorShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: (profile: VendorProfileDto, reloadProfile: () => Promise<void>) => ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<VendorProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    const res = await adminFetch<VendorProfileDto>('/vendor/store');
    if (!res.ok || !res.data) {
      router.replace('/vendor/login');
      return;
    }
    setProfile(res.data);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await adminFetch('/vendor/auth/logout', { method: 'POST' });
    router.replace('/vendor/login');
  }

  if (loading || !profile) {
    return (
      <main
        className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-500 text-sm"
        dir="rtl"
      >
        <HagatyBrandMark className="w-12 h-12 animate-pulse" />
        <span className="font-semibold">جاري تحميل بوابة التاجر...</span>
      </main>
    );
  }

  const statusBadge =
    profile.approvalStatus === 'approved'
      ? {
          text: 'متجر معتمد ✓',
          cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          Icon: CheckCircle2,
        }
      : profile.approvalStatus === 'pending'
        ? {
            text: 'قيد المراجعة',
            cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
            Icon: Clock,
          }
        : {
            text: 'مرفوض / موقوف',
            cls: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
            Icon: XCircle,
          };

  const sidebarBody = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="inline-flex items-center gap-2.5 font-extrabold text-base text-white">
          <HagatyBrandMark className="w-8 h-8" />
          <span>بوابة التاجر</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden text-slate-400 hover:text-white p-1"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Store Identity Card */}
      <div className="p-4 border-b border-slate-800/80 space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600/20 border border-teal-500/30 flex items-center justify-center shrink-0">
            <Store className="w-5 h-5 text-teal-400" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-white truncate">{profile.storeName.ar}</div>
            <div className="text-[11px] text-slate-400 truncate" dir="ltr">
              @{profile.slug}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusBadge.cls}`}
          >
            <statusBadge.Icon className="w-3 h-3" />
            <span>{statusBadge.text}</span>
          </span>
          {profile.activeSubscription && (
            <span className="text-[10px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded-full truncate">
              {profile.activeSubscription.planName.ar}
            </span>
          )}
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                active
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer Actions */}
      <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
        {profile.approvalStatus === 'approved' && (
          <a
            href={`${STOREFRONT_URL}/ar/stores/${profile.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 text-xs font-bold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>عرض متجري في الموقع</span>
          </a>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-700/90 text-slate-300 hover:text-white border border-slate-800 text-xs font-bold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex" dir="rtl">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-slate-950 text-slate-100 flex-col sticky top-0 h-screen shrink-0 border-l border-slate-800">
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-slate-950 text-slate-100 h-full shadow-2xl z-10">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 h-16 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[11px] text-slate-500 truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pathname !== '/vendor/products' && profile.approvalStatus === 'approved' && (
              <Link
                href="/vendor/products"
                className="inline-flex items-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة منتج</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {children(profile, loadProfile)}
        </main>
      </div>
    </div>
  );
}
