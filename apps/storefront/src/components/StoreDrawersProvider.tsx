'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Gift,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { CustomerNotificationDto, Locale } from '@hagaty/shared-types';
import { useCart } from './CartProvider';
import { useWishlist } from './WishlistProvider';
import { useCustomerAuth } from './CustomerAuthProvider';
import { Spinner } from './Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const FREE_SHIPPING_THRESHOLD = 450;

type ActiveDrawer = null | 'cart' | 'wishlist' | 'notifications';

interface StoreDrawersContextValue {
  openCartDrawer: (locale: Locale) => void;
  openWishlistDrawer: (locale: Locale) => void;
  openNotificationsDrawer: (locale: Locale) => void;
  closeDrawer: () => void;
}

const StoreDrawersContext = createContext<StoreDrawersContextValue>({
  openCartDrawer: () => {},
  openWishlistDrawer: () => {},
  openNotificationsDrawer: () => {},
  closeDrawer: () => {},
});

export function useStoreDrawers() {
  return useContext(StoreDrawersContext);
}

export function StoreDrawersProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { items, totalCount, updateQuantity, removeItem, addItem } = useCart();
  const { wishlist, toggleWishlist } = useWishlist();
  const { user, notifications, refreshNotifications, requestOpenChat } = useCustomerAuth();

  const [active, setActive] = useState<ActiveDrawer>(null);
  const [closing, setClosing] = useState(false);
  const [locale, setLocale] = useState<Locale>('ar');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close drawer automatically on route navigation
  useEffect(() => {
    setActive(null);
    setClosing(false);
  }, [pathname]);

  function closeDrawer() {
    if (!active || closing) return;
    setClosing(true);
    window.setTimeout(() => {
      setActive(null);
      setClosing(false);
    }, 240);
  }

  // Lock body scroll while drawer is open
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, closing]);

  function openCartDrawer(loc: Locale) {
    setClosing(false);
    setLocale(loc);
    setActive('cart');
  }

  function openWishlistDrawer(loc: Locale) {
    setClosing(false);
    setLocale(loc);
    setActive('wishlist');
  }

  function openNotificationsDrawer(loc: Locale) {
    setClosing(false);
    setLocale(loc);
    setActive('notifications');
    if (user) {
      void refreshNotifications();
    }
  }

  async function handleOpenNotif(n: CustomerNotificationDto) {
    if (user && !n.isRead && !n.id.startsWith('live_')) {
      await fetch(`${API_URL}/me/notifications/${n.id}/read`, {
        method: 'PATCH',
        credentials: 'include',
      }).catch(() => {});
      void refreshNotifications();
    }
    closeDrawer();
    if (n.type === 'new_message') {
      requestOpenChat();
      return;
    }
    const target = n.route.startsWith('/') ? `/${locale}${n.route}` : `/${locale}/${n.route}`;
    router.push(target);
  }

  const cartSubtotal = items.reduce((s, i) => s + i.unitPriceHint * i.quantity, 0);
  const tierPct = totalCount >= 4 ? 15 : totalCount >= 3 ? 10 : 0;
  const estBoxDiscount = Math.round((cartSubtotal * tierPct) / 100);
  const netSubtotal = Math.max(0, cartSubtotal - estBoxDiscount);
  const remainingForFreeShip = Math.max(0, FREE_SHIPPING_THRESHOLD - netSubtotal);
  const freeShipPct = Math.min(100, Math.round((netSubtotal / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <StoreDrawersContext.Provider
      value={{
        openCartDrawer,
        openWishlistDrawer,
        openNotificationsDrawer,
        closeDrawer,
      }}
    >
      {children}

      {mounted && active && createPortal(
        <div
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          className={`${closing ? 'hagaty-backdrop-exit' : 'hagaty-backdrop-enter'} fixed inset-0 z-[999] flex justify-end bg-slate-950/50 backdrop-blur-[3px]`}
          onClick={closeDrawer}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className={`${closing ? 'hagaty-drawer-end-exit' : 'hagaty-drawer-end-enter'} h-full w-full max-w-md bg-surface shadow-2xl border-s border-line flex flex-col`}
          >
            {/* ==================== CART DRAWER ==================== */}
            {active === 'cart' && (
              <>
                <div className="px-5 py-4 border-b border-line flex items-center justify-between bg-surface">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-brand-soft text-brand-primary flex items-center justify-center">
                      <ShoppingBag className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="font-bold text-base text-ink">
                        {locale === 'ar' ? 'سلة المشتريات' : 'Shopping Cart'}
                      </h2>
                      <p className="text-[11px] text-ink-muted">
                        {totalCount} {locale === 'ar' ? 'قطعة في السلة' : 'items in cart'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    aria-label="Close"
                    className="w-9 h-9 rounded-full border border-line hover:bg-surface-muted flex items-center justify-center text-ink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress Incentives */}
                {items.length > 0 && (
                  <div className="px-5 py-3 bg-surface-muted/70 border-b border-line space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-ink">
                        <Truck className="w-3.5 h-3.5 text-brand-primary" />
                        {remainingForFreeShip === 0 ? (
                          <span className="text-emerald-700 font-bold">
                            {locale === 'ar'
                              ? '🎉 مبروك! حصلت على شحن مجاني!'
                              : '🎉 Free shipping across Egypt unlocked!'}
                          </span>
                        ) : (
                          <span>
                            {locale === 'ar'
                              ? `أضف بـ ${remainingForFreeShip} ج.م للشحن المجاني`
                              : `Add ${remainingForFreeShip} EGP for FREE shipping`}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[11px] text-brand-primary">{freeShipPct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brand-primary to-emerald-500 transition-all duration-300"
                        style={{ width: `${freeShipPct}%` }}
                      />
                    </div>
                    {tierPct > 0 ? (
                      <div className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1.5 w-full">
                        <Gift className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          {locale === 'ar'
                            ? `تم فتح خصم البوكس التلقائي ${tierPct}% (-${estBoxDiscount} ج.م)!`
                            : `Auto Box Discount ${tierPct}% unlocked (-${estBoxDiscount} EGP)!`}
                        </span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-ink-muted">
                        {locale === 'ar'
                          ? `✨ أضف ${3 - totalCount} قطعة إضافية لفتح خصم البوكس التلقائي 10%!`
                          : `✨ Add ${3 - totalCount} more item(s) to unlock 10% auto box discount!`}
                      </div>
                    )}
                  </div>
                )}

                {/* Items List */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {items.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-12">
                      <div className="w-16 h-16 rounded-3xl bg-surface-muted flex items-center justify-center text-slate-400">
                        <ShoppingBag className="w-8 h-8" />
                      </div>
                      <div className="font-bold text-ink">
                        {locale === 'ar' ? 'السلة فارغة حاليًا' : 'Your cart is empty'}
                      </div>
                      <p className="text-xs text-ink-muted max-w-xs">
                        {locale === 'ar'
                          ? 'تصفح منتجاتنا المختارة بعناية أو صمّم بوكس هديتك بخصم حتى 15%.'
                          : 'Browse our curated catalog or build your own discounted gift box.'}
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 pt-2">
                        <Link
                          href={`/${locale}/search`}
                          onClick={closeDrawer}
                          className="bg-brand-primary text-white text-xs font-bold px-4 py-2.5 rounded-xl"
                        >
                          {locale === 'ar' ? 'تصفح كل المنتجات' : 'Shop All'}
                        </Link>
                        <Link
                          href={`/${locale}/build-bundle`}
                          onClick={closeDrawer}
                          className="bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold px-4 py-2.5 rounded-xl"
                        >
                          {locale === 'ar' ? 'صمّم بوكس هديتك' : 'Build Gift Box'}
                        </Link>
                      </div>
                    </div>
                  ) : (
                    items.map((item) => (
                      <div
                        key={item.key}
                        className="flex gap-3 p-3 rounded-2xl border border-line bg-surface hover:border-brand-primary/40 transition-colors"
                      >
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.nameAr}
                            className="w-16 h-16 rounded-xl object-cover border border-line shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold text-xs sm:text-sm text-ink line-clamp-2">
                              {locale === 'en' && item.nameEn ? item.nameEn : item.nameAr}
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(item.key)}
                              className="text-slate-400 hover:text-rose-600 p-0.5 shrink-0"
                              aria-label="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {item.variantLabel && (
                            <div className="text-[11px] text-ink-muted">{item.variantLabel}</div>
                          )}
                          <div className="flex items-center justify-between pt-1">
                            <div className="inline-flex items-center gap-1.5 bg-surface-muted rounded-xl p-1 border border-line">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.key, item.quantity - 1)}
                                className="w-6 h-6 rounded-lg bg-surface hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-bold w-5 text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.key, item.quantity + 1)}
                                className="w-6 h-6 rounded-lg bg-brand-primary text-white flex items-center justify-center"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="font-bold text-sm text-brand-primary">
                              {item.unitPriceHint * item.quantity}{' '}
                              <span className="text-[11px]">{locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Sticky Cart Footer */}
                {items.length > 0 && (
                  <div className="p-5 border-t border-line bg-surface space-y-3">
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between text-ink-muted text-xs">
                        <span>{locale === 'ar' ? 'قيمة المنتجات' : 'Subtotal'}</span>
                        <span>{cartSubtotal} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                      </div>
                      {estBoxDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-bold text-xs">
                          <span>{locale === 'ar' ? `خصم البوكس (${tierPct}%)` : `Box Discount (${tierPct}%)`}</span>
                          <span>-{estBoxDiscount} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-base text-ink pt-1">
                        <span>{locale === 'ar' ? 'الإجمالي التقديري' : 'Estimated Total'}</span>
                        <span className="text-brand-primary">
                          {netSubtotal} {locale === 'ar' ? 'ج.م' : 'EGP'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <Link
                        href={`/${locale}/checkout`}
                        onClick={closeDrawer}
                        className="w-full bg-brand-primary hover:bg-brand-dark text-white font-bold py-3 rounded-2xl text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                      >
                        <span>{locale === 'ar' ? 'إتمام الطلب الآن (الدفع عند الاستلام)' : 'Proceed to Checkout (COD)'}</span>
                        {locale === 'ar' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                      </Link>
                      <Link
                        href={`/${locale}/cart`}
                        onClick={closeDrawer}
                        className="w-full border border-line hover:border-brand-primary text-ink font-bold py-2.5 rounded-2xl text-xs text-center transition-colors"
                      >
                        {locale === 'ar' ? 'عرض صفحة السلة الكاملة' : 'View Full Cart Page'}
                      </Link>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== WISHLIST DRAWER ==================== */}
            {active === 'wishlist' && (
              <>
                <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center">
                      <Heart className="w-5 h-5 fill-current" />
                    </span>
                    <div>
                      <h2 className="font-bold text-base text-ink">
                        {locale === 'ar' ? 'المنتجات المفضلة' : 'Saved Wishlist'}
                      </h2>
                      <p className="text-[11px] text-ink-muted">
                        {wishlist.length} {locale === 'ar' ? 'منتج محفوظ' : 'saved items'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="w-9 h-9 rounded-full border border-line hover:bg-surface-muted flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {wishlist.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-2 py-12">
                      <Heart className="w-10 h-10 text-slate-300" />
                      <div className="font-bold text-sm text-ink">
                        {locale === 'ar' ? 'قائمة المفضلة فارغة' : 'No saved items yet'}
                      </div>
                      <p className="text-xs text-ink-muted">
                        {locale === 'ar'
                          ? 'اضغط على أيقونة القلب على أي منتج لحفظه هنا والرجوع له بسهولة.'
                          : 'Tap the heart icon on any product to save it here.'}
                      </p>
                    </div>
                  ) : (
                    wishlist.map((p) => (
                      <div
                        key={p.id}
                        className="flex gap-3 p-3 rounded-2xl border border-line bg-surface"
                      >
                        {p.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.imageUrl}
                            alt={p.nameAr}
                            className="w-16 h-16 rounded-xl object-cover border border-line shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <Link
                            href={`/${locale}/products/${p.slug}`}
                            onClick={closeDrawer}
                            className="font-bold text-xs sm:text-sm text-ink hover:text-brand-primary line-clamp-2 block"
                          >
                            {locale === 'en' && p.nameEn ? p.nameEn : p.nameAr}
                          </Link>
                          <div className="text-sm font-bold text-brand-primary">
                            {p.basePrice} {locale === 'ar' ? 'ج.م' : 'EGP'}
                          </div>
                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              disabled={!p.inStock}
                              onClick={() => {
                                addItem({
                                  itemType: 'product',
                                  productId: p.id,
                                  quantity: 1,
                                  nameAr: p.nameAr,
                                  nameEn: p.nameEn,
                                  unitPriceHint: p.basePrice,
                                  imageUrl: p.imageUrl,
                                });
                                setActive('cart');
                              }}
                              className="flex-1 bg-brand-primary hover:bg-brand-dark disabled:opacity-40 text-white text-[11px] font-bold py-1.5 px-2.5 rounded-xl inline-flex items-center justify-center gap-1"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{locale === 'ar' ? 'انقل للسلة' : 'Move to Cart'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleWishlist(p)}
                              className="p-1.5 rounded-xl border border-line text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-5 border-t border-line bg-surface">
                  <Link
                    href={`/${locale}/wishlist`}
                    onClick={closeDrawer}
                    className="block w-full border border-line hover:border-brand-primary text-ink font-bold py-2.5 rounded-2xl text-xs text-center"
                  >
                    {locale === 'ar' ? 'عرض صفحة المفضلة الكاملة' : 'Open Full Wishlist Page'}
                  </Link>
                </div>
              </>
            )}

            {/* ==================== NOTIFICATIONS DRAWER ==================== */}
            {active === 'notifications' && (
              <>
                <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <Bell className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="font-bold text-base text-ink">
                        {locale === 'ar' ? 'إشعارات حاجاتي' : 'Notifications'}
                      </h2>
                      <p className="text-[11px] text-ink-muted">
                        {locale === 'ar' ? 'تحديثات الطلبات والرسائل الفورية' : 'Live order & chat alerts'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="w-9 h-9 rounded-full border border-line hover:bg-surface-muted flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
                  {!user ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-12">
                      <Sparkles className="w-10 h-10 text-brand-primary" />
                      <div className="font-bold text-sm text-ink">
                        {locale === 'ar'
                          ? 'سجّل دخولك لمتابعة إشعارات طلباتك لحظيًا'
                          : 'Sign in to receive live order & chat alerts'}
                      </div>
                      <Link
                        href={`/${locale}/login`}
                        onClick={closeDrawer}
                        className="bg-brand-primary text-white text-xs font-bold px-5 py-2.5 rounded-xl"
                      >
                        {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                      </Link>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="py-12 text-center text-xs text-ink-muted">
                      {locale === 'ar' ? 'لا توجد إشعارات جديدة حاليًا.' : 'No notifications yet.'}
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void handleOpenNotif(n)}
                        className={`w-full text-start block p-3.5 rounded-2xl border transition-colors ${
                          n.isRead
                            ? 'bg-surface border-line hover:border-brand-primary/40'
                            : 'bg-brand-soft/60 border-brand-primary/30 hover:border-brand-primary'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-ink">{n.title}</span>
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-brand-primary shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-ink-muted mt-1 leading-relaxed">{n.body}</p>
                      </button>
                    ))
                  )}
                </div>

                <div className="p-5 border-t border-line bg-surface">
                  <Link
                    href={`/${locale}/notifications`}
                    onClick={closeDrawer}
                    className="block w-full border border-line hover:border-brand-primary text-ink font-bold py-2.5 rounded-2xl text-xs text-center"
                  >
                    {locale === 'ar' ? 'عرض كل الإشعارات' : 'View All Notifications'}
                  </Link>
                </div>
              </>
            )}
          </aside>
        </div>,
        document.body,
      )}
    </StoreDrawersContext.Provider>
  );
}
