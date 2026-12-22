'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Globe,
  Heart,
  LogIn,
  LogOut,
  Menu,
  PackageSearch,
  ShoppingBag,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { useCart } from './CartProvider';
import { useCustomerAuth } from './CustomerAuthProvider';
import { useWishlist } from './WishlistProvider';
import { Spinner } from './Spinner';

export function CartBadgeLink({
  locale,
  switchHref,
}: {
  locale: Locale;
  switchHref?: string;
}) {
  const pathname = usePathname() || `/${locale}`;
  const router = useRouter();
  const { totalCount } = useCart();
  const { user, unreadNotifs, logout } = useCustomerAuth();
  const { wishlist } = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const otherLocale: Locale = locale === 'ar' ? 'en' : 'ar';
  const langHref =
    switchHref ?? pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${otherLocale}`);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      setMenuOpen(false);
      router.push(`/${locale}`);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {/* Desktop Luxury Action Bar */}
      <div className="hidden lg:flex items-center gap-2">
        <Link
          href={`/${locale}/track`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand-primary px-3 py-2 rounded-full border border-line hover:border-brand-primary/40 bg-surface transition-all"
        >
          <PackageSearch className="w-3.5 h-3.5" />
          <span>{locale === 'ar' ? 'تتبع طلبك' : 'Track'}</span>
        </Link>

        <Link
          href={`/${locale}/wishlist`}
          aria-label={locale === 'ar' ? 'المفضلة' : 'Wishlist'}
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-full border border-line hover:border-rose-300 text-ink hover:text-rose-500 bg-surface transition-all"
        >
          <Heart className="w-4 h-4" />
          {wishlist.length > 0 && (
            <span className="absolute -top-1 -end-1 bg-rose-500 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center font-bold shadow-sm">
              {wishlist.length}
            </span>
          )}
        </Link>

        <Link
          href={`/${locale}/notifications`}
          aria-label={locale === 'ar' ? 'الإشعارات' : 'Notifications'}
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-full border border-line hover:border-brand-primary/40 text-ink hover:text-brand-primary bg-surface transition-all"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifs > 0 && (
            <span className="absolute -top-1 -end-1 bg-brand-accent text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center font-bold shadow-sm">
              {unreadNotifs}
            </span>
          )}
        </Link>

        {user ? (
          <>
            <Link
              href={`/${locale}/account`}
              className="inline-flex items-center gap-2 text-xs font-semibold text-ink hover:text-brand-primary px-3 py-1.5 rounded-full border border-line hover:border-brand-primary/40 bg-surface transition-all"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  data-no-lightbox="true"
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <User className="w-3.5 h-3.5 text-brand-primary" />
              )}
              <span>{user.name.split(' ')[0]}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 px-3 py-2 rounded-full border border-red-200/80 transition-all"
            >
              {loggingOut ? <Spinner size="sm" /> : <LogOut className="w-3.5 h-3.5" />}
              <span>{locale === 'ar' ? 'خروج' : 'Logout'}</span>
            </button>
          </>
        ) : (
          <>
            <Link
              href={`/${locale}/login`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-brand-primary px-3.5 py-2 rounded-full border border-line hover:border-brand-primary/40 bg-surface transition-all"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'دخول' : 'Login'}</span>
            </Link>
            <Link
              href={`/${locale}/register`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-brand-primary hover:bg-brand-dark px-3.5 py-2 rounded-full shadow-sm transition-all"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'حساب جديد' : 'Register'}</span>
            </Link>
          </>
        )}

        <Link
          href={langHref}
          className="inline-flex items-center gap-1 text-xs font-bold text-ink-muted hover:text-brand-primary px-2.5 py-2 rounded-full border border-line hover:border-brand-primary/40 bg-surface transition-all"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
        </Link>
      </div>

      {/* Notifications Bell on Mobile */}
      <Link
        href={`/${locale}/notifications`}
        aria-label={locale === 'ar' ? 'الإشعارات' : 'Notifications'}
        className="lg:hidden relative inline-flex items-center justify-center w-9 h-9 rounded-full border border-line text-ink bg-surface"
      >
        <Bell className="w-4 h-4" />
        {unreadNotifs > 0 && (
          <span className="absolute -top-1 -end-1 bg-brand-accent text-white text-[10px] min-w-[17px] h-[17px] px-1 rounded-full inline-flex items-center justify-center font-bold">
            {unreadNotifs}
          </span>
        )}
      </Link>

      {/* Cart Pill (Always Visible) */}
      <Link
        href={`/${locale}/cart`}
        className="relative inline-flex items-center gap-1.5 bg-brand-soft border border-brand-primary/25 hover:border-brand-primary text-brand-dark px-3 py-2 rounded-full text-xs font-bold transition-all"
      >
        <ShoppingBag className="w-4 h-4" />
        <span className="hidden sm:inline">{locale === 'ar' ? 'السلة' : 'Cart'}</span>
        <span className="bg-brand-primary text-white text-[11px] min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center">
          {totalCount}
        </span>
      </Link>

      {/* Mobile Luxury Collapsed Account & Menu Trigger */}
      <div className="lg:hidden relative">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Menu"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-line bg-slate-900 text-white shadow-sm hover:bg-slate-800 transition-all"
        >
          {menuOpen ? (
            <X className="w-4 h-4" />
          ) : user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.name}
              data-no-lightbox="true"
              className="w-9 h-9 rounded-full object-cover"
            />
          ) : (
            <Menu className="w-4 h-4" />
          )}
        </button>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-[2px]"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute end-0 mt-2.5 w-64 z-50 rounded-2xl bg-surface/95 backdrop-blur-md border border-line shadow-2xl p-3 space-y-1.5">
              {user ? (
                <div className="px-3 py-2.5 rounded-xl bg-brand-soft/80 border border-brand-primary/15 mb-1">
                  <div className="text-xs font-bold text-brand-dark">{user.name}</div>
                  <div className="text-[11px] font-mono text-ink-muted">{user.phone}</div>
                </div>
              ) : null}

              {user ? (
                <Link
                  href={`/${locale}/account`}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  <User className="w-4 h-4 text-brand-primary" />
                  <span>{locale === 'ar' ? 'حسابي وطلباتي' : 'My Account & Orders'}</span>
                </Link>
              ) : (
                <>
                  <Link
                    href={`/${locale}/login`}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-ink hover:bg-surface-muted"
                  >
                    <LogIn className="w-4 h-4 text-brand-primary" />
                    <span>{locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
                  </Link>
                  <Link
                    href={`/${locale}/register`}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-primary hover:bg-brand-dark"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{locale === 'ar' ? 'إنشاء حساب جديد' : 'Create Account'}</span>
                  </Link>
                </>
              )}

              <Link
                href={`/${locale}/track`}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                <PackageSearch className="w-4 h-4 text-brand-primary" />
                <span>{locale === 'ar' ? 'تتبع طلبك' : 'Track Order'}</span>
              </Link>

              <Link
                href={langHref}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                <Globe className="w-4 h-4 text-brand-primary" />
                <span>{locale === 'ar' ? 'Switch to English' : 'التبديل للعربية'}</span>
              </Link>

              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 border-t border-line mt-1 pt-2.5"
                >
                  {loggingOut ? <Spinner size="sm" /> : <LogOut className="w-4 h-4" />}
                  <span>{locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
