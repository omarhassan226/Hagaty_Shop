'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { useStoreDrawers } from './StoreDrawersProvider';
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
  const { openCartDrawer, openWishlistDrawer, openNotificationsDrawer } = useStoreDrawers();

  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const otherLocale: Locale = locale === 'ar' ? 'en' : 'ar';
  const langHref =
    switchHref ?? pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${otherLocale}`);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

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

        {/* Wishlist Slide-Over Drawer Trigger */}
        <button
          type="button"
          onClick={() => openWishlistDrawer(locale)}
          aria-label={locale === 'ar' ? 'المفضلة' : 'Wishlist'}
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-full border border-line hover:border-rose-300 text-ink hover:text-rose-500 bg-surface transition-all"
        >
          <Heart className="w-4 h-4" />
          {wishlist.length > 0 && (
            <span className="absolute -top-1 -end-1 bg-rose-500 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center font-bold shadow-sm">
              {wishlist.length}
            </span>
          )}
        </button>

        {/* Notifications Slide-Over Drawer Trigger */}
        <button
          type="button"
          onClick={() => openNotificationsDrawer(locale)}
          aria-label={locale === 'ar' ? 'الإشعارات' : 'Notifications'}
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-full border border-line hover:border-brand-primary/40 text-ink hover:text-brand-primary bg-surface transition-all"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifs > 0 && (
            <span className="absolute -top-1 -end-1 bg-brand-accent text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center font-bold shadow-sm">
              {unreadNotifs}
            </span>
          )}
        </button>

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

      {/* Mobile Notifications Drawer Trigger */}
      <button
        type="button"
        onClick={() => openNotificationsDrawer(locale)}
        aria-label={locale === 'ar' ? 'الإشعارات' : 'Notifications'}
        className="lg:hidden relative inline-flex items-center justify-center w-9 h-9 rounded-full border border-line text-ink bg-surface"
      >
        <Bell className="w-4 h-4" />
        {unreadNotifs > 0 && (
          <span className="absolute -top-1 -end-1 bg-brand-accent text-white text-[10px] min-w-[17px] h-[17px] px-1 rounded-full inline-flex items-center justify-center font-bold">
            {unreadNotifs}
          </span>
        )}
      </button>

      {/* Cart Pill — Opens Full-Height Slide-Over Cart Drawer */}
      <button
        type="button"
        onClick={() => openCartDrawer(locale)}
        className="relative inline-flex items-center gap-1.5 bg-brand-soft border border-brand-primary/25 hover:border-brand-primary text-brand-dark px-3 py-2 rounded-full text-xs font-bold transition-all"
      >
        <ShoppingBag className="w-4 h-4" />
        <span className="hidden sm:inline">{locale === 'ar' ? 'السلة' : 'Cart'}</span>
        <span className="bg-brand-primary text-white text-[11px] min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center">
          {totalCount}
        </span>
      </button>

      {/* Mobile Luxury Full-Height Account Side Drawer Trigger */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Account Menu"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-line bg-slate-900 text-white shadow-sm hover:bg-slate-800 transition-all"
        >
          {user?.avatarUrl ? (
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

        {mounted && menuOpen && createPortal(
          <div
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="hagaty-backdrop-enter fixed inset-0 z-[999] flex justify-end bg-slate-950/50 backdrop-blur-[3px]"
            onClick={() => setMenuOpen(false)}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="hagaty-drawer-end-enter h-full w-full max-w-xs bg-surface shadow-2xl border-s border-line flex flex-col"
            >
              <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                <span className="font-bold text-base text-ink">
                  {locale === 'ar' ? 'حسابي والقائمة' : 'Account & Menu'}
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="w-9 h-9 rounded-full border border-line flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {user ? (
                  <div className="px-3.5 py-3 rounded-2xl bg-brand-soft/80 border border-brand-primary/15 mb-2">
                    <div className="text-sm font-bold text-brand-dark">{user.name}</div>
                    <div className="text-xs font-mono text-ink-muted mt-0.5">{user.phone}</div>
                  </div>
                ) : null}

                {user ? (
                  <Link
                    href={`/${locale}/account`}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold text-ink hover:bg-surface-muted"
                  >
                    <User className="w-4 h-4 text-brand-primary" />
                    <span>{locale === 'ar' ? 'حسابي وطلباتي' : 'My Account & Orders'}</span>
                  </Link>
                ) : (
                  <>
                    <Link
                      href={`/${locale}/login`}
                      className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold text-ink border border-line hover:bg-surface-muted"
                    >
                      <LogIn className="w-4 h-4 text-brand-primary" />
                      <span>{locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
                    </Link>
                    <Link
                      href={`/${locale}/register`}
                      className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-white bg-brand-primary hover:bg-brand-dark"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{locale === 'ar' ? 'إنشاء حساب جديد' : 'Create Account'}</span>
                    </Link>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openWishlistDrawer(locale);
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-semibold text-ink hover:bg-surface-muted"
                >
                  <span className="inline-flex items-center gap-3">
                    <Heart className="w-4 h-4 text-rose-500" />
                    <span>{locale === 'ar' ? 'المفضلة' : 'Wishlist'}</span>
                  </span>
                  {wishlist.length > 0 && (
                    <span className="bg-rose-500 text-white text-[11px] px-2 py-0.5 rounded-full font-bold">
                      {wishlist.length}
                    </span>
                  )}
                </button>

                <Link
                  href={`/${locale}/track`}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold text-ink hover:bg-surface-muted"
                >
                  <PackageSearch className="w-4 h-4 text-brand-primary" />
                  <span>{locale === 'ar' ? 'تتبع طلبك' : 'Track Order'}</span>
                </Link>

                <Link
                  href={langHref}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold text-ink hover:bg-surface-muted"
                >
                  <Globe className="w-4 h-4 text-brand-primary" />
                  <span>{locale === 'ar' ? 'Switch to English' : 'التبديل للعربية'}</span>
                </Link>
              </div>

              {user && (
                <div className="p-4 border-t border-line">
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200"
                  >
                    {loggingOut ? <Spinner size="sm" /> : <LogOut className="w-4 h-4" />}
                    <span>{locale === 'ar' ? 'تسجيل الخروج' : 'Logout'}</span>
                  </button>
                </div>
              )}
            </aside>
          </div>,
          document.body,
        )}
      </div>
    </div>
  );
}
