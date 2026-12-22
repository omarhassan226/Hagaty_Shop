'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ShoppingBag, Truck } from 'lucide-react';
import {
  pickLocalized,
  type Locale,
  type ValidatedCartLineDto,
} from '@hagaty/shared-types';
import { useCart } from '../../../components/CartProvider';
import { ClientPageShell } from '../../../components/ClientPageShell';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function CartPage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { items, updateQuantity, removeItem } = useCart();
  const [validated, setValidated] = useState<{
    items: ValidatedCartLineDto[];
    subtotal: number;
    allAvailable: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (items.length === 0) {
      setValidated(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`${API_URL}/cart/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map((i) => ({
          itemType: i.itemType,
          productId: i.productId,
          variantId: i.variantId,
          bundleId: i.bundleId,
          quantity: i.quantity,
        })),
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success) setValidated(json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [items]);

  const subtotal =
    validated?.subtotal ??
    items.reduce((s, i) => s + i.unitPriceHint * i.quantity, 0);

  return (
    <ClientPageShell locale={locale}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-ink inline-flex items-center gap-2">
          <ShoppingBag className="w-6 h-6 text-brand-primary" />
          <span>{locale === 'ar' ? 'سلة التسوق' : 'Shopping Cart'}</span>
        </h1>

        {items.length > 0 && (() => {
          const threshold = 450;
          const remaining = Math.max(0, threshold - subtotal);
          const pct = Math.min(100, Math.round((subtotal / threshold) * 100));
          return (
            <div className="bg-brand-soft border border-brand-primary/25 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-brand-dark">
                <Truck className="w-4 h-4 text-brand-primary shrink-0" />
                <span>
                  {remaining === 0
                    ? locale === 'ar'
                      ? 'مبروك! حصلت على شحن مجاني لطلبك'
                      : 'Congrats! You unlocked FREE shipping!'
                    : locale === 'ar'
                      ? `أضف منتجات بقيمة ${remaining} ج.م فقط للحصول على شحن مجاني`
                      : `Add ${remaining} EGP more to unlock FREE shipping`}
                </span>
              </div>
              <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-primary rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })()}

        {items.length === 0 ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-10 text-center space-y-4">
            <p className="text-slate-600">
              {locale === 'ar' ? 'السلة فارغة حاليًا.' : 'Your cart is currently empty.'}
            </p>
            <Link
              href={`/${locale}`}
              className="inline-block bg-brand-primary text-white font-semibold px-6 py-2.5 rounded-xl text-sm"
            >
              {locale === 'ar' ? 'تصفح المنتجات' : 'Browse Products'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {items.map((item, idx) => {
                const serverLine = validated?.items[idx];
                const title = serverLine
                  ? pickLocalized(serverLine.name, locale)
                  : locale === 'en' && item.nameEn
                    ? item.nameEn
                    : item.nameAr;
                const price = serverLine?.unitPrice ?? item.unitPriceHint;
                return (
                  <div
                    key={item.key}
                    className="bg-surface border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      {(serverLine?.imageUrl || item.imageUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={serverLine?.imageUrl || item.imageUrl}
                          alt={title}
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400 shrink-0">
                          HAGATY
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="font-bold text-slate-900 text-sm sm:text-base">
                          {title}
                        </div>
                        {item.variantLabel && (
                          <div className="text-xs text-slate-500">{item.variantLabel}</div>
                        )}
                        <div className="text-sm font-bold text-brand-primary">
                          {price} {locale === 'ar' ? 'ج.م' : 'EGP'}
                        </div>
                        {serverLine && !serverLine.isAvailable && (
                          <div className="text-xs text-red-600 font-semibold">
                            {locale === 'ar'
                              ? `المتاح حاليًا: ${serverLine.availableStock} فقط`
                              : `Only ${serverLine.availableStock} left in stock`}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden">
                        <button
                          onClick={() => updateQuantity(item.key, item.quantity - 1)}
                          className="px-3 py-1 text-sm font-bold hover:bg-slate-100"
                        >
                          −
                        </button>
                        <span className="px-3 py-1 text-sm font-bold">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          className="px-3 py-1 text-sm font-bold hover:bg-slate-100"
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.key)}
                        className="text-xs text-red-600 hover:underline font-semibold"
                      >
                        {locale === 'ar' ? 'حذف' : 'Remove'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-surface border border-slate-200 rounded-2xl p-5 space-y-4 h-fit">
              <h2 className="font-bold text-slate-900">
                {locale === 'ar' ? 'ملخص الطلب' : 'Order Summary'}
              </h2>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">
                  {locale === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}
                </span>
                <span className="font-bold text-slate-900">
                  {loading ? '...' : `${subtotal} ${locale === 'ar' ? 'ج.م' : 'EGP'}`}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {locale === 'ar'
                  ? 'رسوم الشحن تُحسب بدقة في الخطوة التالية حسب محافظتك (الإسماعيلية، السويس، بورسعيد).'
                  : 'Delivery fee is calculated at checkout for Canal cities (Ismailia, Suez, Port Said).'}
              </p>
              <Link
                href={`/${locale}/checkout`}
                className="block text-center bg-brand-primary hover:bg-brand-dark text-white font-bold py-3 rounded-xl text-sm transition-colors"
              >
                {locale === 'ar' ? 'إتمام الطلب (الدفع عند الاستلام)' : 'Proceed to COD Checkout'}
              </Link>
            </div>
          </div>
        )}
      </div>
    </ClientPageShell>
  );
}
