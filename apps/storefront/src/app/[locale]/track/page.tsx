'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Package, Search, Truck } from 'lucide-react';
import type { Locale, OrderStatus, PublicOrderTrackDto } from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

interface MyOrderSummary {
  id: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  governorate: string;
  area: string;
  itemsCount: number;
  thumbnailUrl?: string;
  grandTotal: number;
  currency: string;
  createdAt: string;
}

const STATUS_LABELS: Record<OrderStatus, { ar: string; en: string }> = {
  pending_confirmation: { ar: 'بانتظار التأكيد', en: 'Pending Confirmation' },
  confirmed: { ar: 'تم التأكيد', en: 'Confirmed' },
  preparing: { ar: 'جاري التجهيز', en: 'Preparing' },
  ready_for_dispatch: { ar: 'جاهز للشحن', en: 'Ready for Dispatch' },
  out_for_delivery: { ar: 'خرج للتوصيل', en: 'Out for Delivery' },
  delivered: { ar: 'تم التسليم', en: 'Delivered' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
  returned: { ar: 'مرتجع / تعذر التسليم', en: 'Returned / Failed Delivery' },
};

export default function TrackOrderPage() {
  const params = useParams<{ locale: string }>();
  const searchParams = useSearchParams();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { user } = useCustomerAuth();
  const detailsRef = useRef<HTMLDivElement>(null);

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') ?? '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<PublicOrderTrackDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // All logged-in customer orders + instant search & filter
  const [myOrders, setMyOrders] = useState<MyOrderSummary[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'delivered' | 'cancelled'>('all');

  async function lookup(
    payload: { orderNumber: string; phone?: string; token?: string },
    scrollToDetails = false,
  ) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/orders/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setOrder(null);
        setError(json?.error?.message || 'لم يتم العثور على الطلب');
        return;
      }
      setOrder(json.data);
      if (scrollToDetails) {
        window.setTimeout(() => {
          detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }

  // Load all customer orders automatically when logged in
  useEffect(() => {
    if (!user) {
      setMyOrders([]);
      return;
    }
    let active = true;
    setOrdersLoading(true);
    fetch(`${API_URL}/me/orders`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.success && Array.isArray(json.data)) {
          setMyOrders(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setOrdersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (user?.phone && !phone) {
      setPhone(user.phone);
    }
    const qOrder = searchParams.get('order');
    const qToken = searchParams.get('token');
    if (qOrder && qToken) {
      lookup({ orderNumber: qOrder, token: qToken });
    } else if (qOrder && user?.phone) {
      lookup({ orderNumber: qOrder, phone: user.phone });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user?.phone]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    lookup({ orderNumber, phone }, true);
  }

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myOrders.filter((item) => {
      if (statusFilter === 'active') {
        if (['delivered', 'cancelled', 'returned'].includes(item.orderStatus)) return false;
      } else if (statusFilter === 'delivered') {
        if (item.orderStatus !== 'delivered') return false;
      } else if (statusFilter === 'cancelled') {
        if (!['cancelled', 'returned'].includes(item.orderStatus)) return false;
      }

      if (!q) return true;
      const statusText = `${STATUS_LABELS[item.orderStatus].ar} ${STATUS_LABELS[item.orderStatus].en}`.toLowerCase();
      return (
        item.orderNumber.toLowerCase().includes(q) ||
        item.governorate.toLowerCase().includes(q) ||
        item.area.toLowerCase().includes(q) ||
        statusText.includes(q)
      );
    });
  }, [myOrders, searchQuery, statusFilter]);

  return (
    <ClientPageShell locale={locale}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-ink inline-flex items-center gap-2">
          <Truck className="w-6 h-6 text-brand-primary" />
          <span>{locale === 'ar' ? 'تتبع حالة طلبك' : 'Track Your Order'}</span>
        </h1>

        {/* Search by Order Code & Phone */}
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <div className="text-xs font-bold text-slate-600">
            {locale === 'ar'
              ? 'ابحث برقم الطلب ورقم الموبايل:'
              : 'Look up any order by number & phone:'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">
                {locale === 'ar' ? 'رقم الطلب *' : 'Order Number *'}
              </label>
              <input
                required
                dir="ltr"
                placeholder="HGT-2612-XXXXX"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {locale === 'ar' ? 'رقم الموبايل المستخدم في الطلب *' : 'Checkout Phone Number *'}
              </label>
              <input
                required
                dir="ltr"
                placeholder="01012345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-brand-primary hover:bg-brand-dark text-white font-bold px-6 py-2.5 rounded-xl text-sm flex items-center gap-2"
          >
            {loading && <Spinner size="sm" />}
            <span>
              {loading
                ? locale === 'ar' ? 'جاري البحث...' : 'Checking...'
                : locale === 'ar' ? 'عرض حالة الطلب' : 'Check Status'}
            </span>
          </button>
          {error && <p className="text-sm text-red-600 font-semibold">{error}</p>}
        </form>

        {/* Selected Order Live Timeline Details */}
        {order && (
          <div
            ref={detailsRef}
            className="scroll-mt-24 bg-surface border-2 border-teal-200 rounded-2xl p-6 space-y-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-mono text-slate-500">{order.orderNumber}</div>
                <div className="font-bold text-lg text-slate-900">{order.customerName}</div>
              </div>
              <span className="bg-brand-soft text-brand-dark border border-teal-200 px-3.5 py-1.5 rounded-full text-xs font-bold">
                {STATUS_LABELS[order.orderStatus][locale]}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">
                {locale === 'ar' ? 'سجل التحديثات' : 'Status Timeline'}
              </div>
              <ul className="space-y-2">
                {order.statusHistory.map((h, i) => (
                  <li key={i} className="text-xs bg-slate-50 rounded-xl p-3 flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {STATUS_LABELS[h.status][locale]} {h.note ? `— ${h.note}` : ''}
                    </span>
                    <span className="text-slate-500 font-mono">
                      {new Date(h.changedAt).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-GB')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-4 text-sm space-y-2">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.imageSnapshot ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageSnapshot}
                        alt={item.nameAr}
                        className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-slate-100 shrink-0" />
                    )}
                    <span className="truncate">
                      {locale === 'en' && item.nameEn ? item.nameEn : item.nameAr} × {item.quantity}
                    </span>
                  </div>
                  <span className="font-semibold shrink-0">{item.lineTotal} EGP</span>
                </div>
              ))}
              {order.customerAttachmentUrl && (
                <div className="pt-2">
                  <div className="text-xs font-bold text-slate-600 mb-1">
                    {locale === 'ar' ? 'الصورة المرفقة بالطلب:' : 'Attached Order Photo:'}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.customerAttachmentUrl}
                    alt="Order attachment"
                    className="w-20 h-20 rounded-xl object-cover border border-slate-200"
                  />
                </div>
              )}
              <div className="flex justify-between font-bold text-brand-primary pt-2 border-t border-slate-100">
                <span>{locale === 'ar' ? 'الإجمالي النهائي' : 'Grand Total'}</span>
                <span>{order.grandTotal} EGP</span>
              </div>
              {order.vendorOrders && order.vendorOrders.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    {locale === 'ar' ? 'حالة شحنات التجار المستقلة:' : 'Independent Vendor Shipments:'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {order.vendorOrders.map((vo) => (
                      <div
                        key={vo.subOrderNumber}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{vo.vendorStoreName}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                            {STATUS_LABELS[vo.status][locale]}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                          #{vo.subOrderNumber}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {locale === 'ar'
                            ? `${vo.itemsCount} قطعة • الشحن: ${vo.shippingFee} ج.م • الإجمالي: ${vo.totalAmount} ج.م`
                            : `${vo.itemsCount} pcs • Shipping: ${vo.shippingFee} EGP • Total: ${vo.totalAmount} EGP`}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* All Logged-in Customer Orders with Live Search & Filters */}
        {user ? (
          <div className="bg-surface border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-base text-slate-900 inline-flex items-center gap-2">
                <Package className="w-5 h-5 text-brand-primary" />
                <span>
                  {locale === 'ar'
                    ? `جميع طلباتك (${myOrders.length})`
                    : `All Your Orders (${myOrders.length})`}
                </span>
              </h2>

              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    locale === 'ar'
                      ? 'ابحث برقم الطلب أو المنطقة أو الحالة...'
                      : 'Search by order #, area, or status...'
                  }
                  className="w-full border border-slate-300 rounded-xl ps-9 pe-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
                />
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap gap-2 text-xs">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'active', ar: 'قيد التنفيذ / الشحن', en: 'In Progress' },
                  { id: 'delivered', ar: 'تم التسليم', en: 'Delivered' },
                  { id: 'cancelled', ar: 'ملغي / مرتجع', en: 'Cancelled / Returned' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full font-bold border transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-brand-primary text-white border-brand-primary'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-brand-primary'
                  }`}
                >
                  {tab[locale]}
                </button>
              ))}
            </div>

            {ordersLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-slate-500 text-sm">
                <Spinner size="sm" />
                <span>{locale === 'ar' ? 'جاري تحميل طلباتك...' : 'Loading your orders...'}</span>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-sm">
                {myOrders.length === 0
                  ? locale === 'ar'
                    ? 'لم تقم بأي طلبات بعد.'
                    : 'You have not placed any orders yet.'
                  : locale === 'ar'
                    ? 'لا توجد طلبات مطابقة للبحث.'
                    : 'No orders match your search.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredOrders.map((item) => {
                  const isSelected = order?.orderNumber === item.orderNumber;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-3 transition-all ${
                        isSelected
                          ? 'border-brand-primary bg-brand-soft/40 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-teal-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.thumbnailUrl}
                            alt={item.orderNumber}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand-primary flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-mono text-xs font-bold text-slate-900 truncate" dir="ltr">
                            {item.orderNumber}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {item.governorate} • {item.area} • {item.itemsCount}{' '}
                            {locale === 'ar' ? 'قطعة' : 'items'}
                          </div>
                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="text-xs font-extrabold text-brand-primary">
                              {item.grandTotal} {locale === 'ar' ? 'ج.م' : 'EGP'}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              {STATUS_LABELS[item.orderStatus][locale]}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setOrderNumber(item.orderNumber);
                          if (user.phone) setPhone(user.phone);
                          lookup({ orderNumber: item.orderNumber, phone: user.phone }, true);
                        }}
                        className="shrink-0 bg-brand-soft hover:bg-brand-primary text-brand-dark hover:text-white border border-teal-200 text-xs font-bold px-3 py-2 rounded-xl transition-colors"
                      >
                        {locale === 'ar' ? 'تتبع' : 'Track'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-brand-soft/60 border border-teal-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-slate-700 font-medium">
              {locale === 'ar'
                ? 'سجّل دخولك لعرض كل طلباتك السابقة والبحث فيها بسهولة بدون إدخال الكود كل مرة.'
                : 'Log in to view and search all your orders without entering codes each time.'}
            </span>
            <Link
              href={`/${locale}/login`}
              className="bg-brand-primary hover:bg-brand-dark text-white font-bold px-4 py-2 rounded-xl text-xs"
            >
              {locale === 'ar' ? 'تسجيل الدخول' : 'Log In'}
            </Link>
          </div>
        )}
      </div>
    </ClientPageShell>
  );
}
