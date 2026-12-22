'use client';

import Link from 'next/link';
import type { Locale } from '@hagaty/shared-types';
import { useCart } from './CartProvider';
import { useCustomerAuth } from './CustomerAuthProvider';

export function CartBadgeLink({ locale }: { locale: Locale }) {
  const { totalCount } = useCart();
  const { user, unreadNotifs } = useCustomerAuth();

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
      <Link
        href={`/${locale}/track`}
        className="text-xs font-semibold text-slate-600 hover:text-brand-primary px-2.5 py-1.5 rounded-xl border border-slate-200"
      >
        {locale === 'ar' ? 'تتبع طلبك' : 'Track'}
      </Link>

      <Link
        href={`/${locale}/notifications`}
        aria-label={locale === 'ar' ? 'الإشعارات' : 'Notifications'}
        className="relative text-xs font-semibold text-slate-700 hover:text-brand-primary px-2.5 py-1.5 rounded-xl border border-slate-200 flex items-center gap-1"
      >
        <span>🔔</span>
        {unreadNotifs > 0 && (
          <span className="bg-amber-500 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center font-bold">
            {unreadNotifs}
          </span>
        )}
      </Link>

      <Link
        href={user ? `/${locale}/account` : `/${locale}/login`}
        className="text-xs font-semibold text-slate-700 hover:text-brand-primary px-2.5 py-1.5 rounded-xl border border-slate-200 flex items-center gap-1.5"
      >
        {user?.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="w-5 h-5 rounded-full object-cover"
          />
        )}
        <span>
          {user
            ? locale === 'ar' ? `حسابي (${user.name.split(' ')[0]})` : user.name.split(' ')[0]
            : locale === 'ar' ? 'دخول' : 'Sign In'}
        </span>
      </Link>

      <Link
        href={`/${locale}/cart`}
        className="relative bg-brand-soft border border-teal-200 hover:border-brand-primary text-brand-dark px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
      >
        <span>{locale === 'ar' ? 'السلة' : 'Cart'}</span>
        <span className="bg-brand-primary text-white text-[11px] min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center">
          {totalCount}
        </span>
      </Link>
    </div>
  );
}
