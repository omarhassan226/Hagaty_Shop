'use client';

import Link from 'next/link';
import type { Locale } from '@hagaty/shared-types';
import { useCart } from './CartProvider';

export function CartBadgeLink({ locale }: { locale: Locale }) {
  const { totalCount } = useCart();
  return (
    <div className="flex items-center gap-2">
      <Link
        href={`/${locale}/track`}
        className="text-xs font-semibold text-slate-600 hover:text-brand-primary px-2.5 py-1.5 rounded-xl border border-slate-200"
      >
        {locale === 'ar' ? 'تتبع طلبك' : 'Track Order'}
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
