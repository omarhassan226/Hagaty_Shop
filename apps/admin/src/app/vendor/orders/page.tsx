'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, MapPin, Package, Phone, Truck, XCircle } from 'lucide-react';
import {
  EGYPT_GOVERNORATE_LABELS_AR,
  type OrderStatus,
  type VendorOrderDto,
} from '@hagaty/shared-types';
import { adminFetch } from '../../../lib/api';

const STATUS_AR: Record<OrderStatus, string> = {
  pending_confirmation: 'بانتظار التأكيد',
  confirmed: 'مؤكد',
  preparing: 'جاري التجهيز',
  ready_for_dispatch: 'جاهز للشحن',
  out_for_delivery: 'مع المندوب',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  returned: 'مرتجع',
};

const NEXT_ACTIONS: Partial<Record<OrderStatus, Array<{ status: OrderStatus; label: string; style: string }>>> = {
  pending_confirmation: [
    { status: 'confirmed', label: 'تأكيد الطلب', style: 'bg-teal-700 text-white hover:bg-teal-800' },
    { status: 'cancelled', label: 'إلغاء الطلب', style: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100' },
  ],
  confirmed: [
    { status: 'preparing', label: 'بدء التجهيز', style: 'bg-teal-700 text-white hover:bg-teal-800' },
    { status: 'cancelled', label: 'إلغاء الطلب', style: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100' },
  ],
  preparing: [
    { status: 'ready_for_dispatch', label: 'جاهز للشحن', style: 'bg-teal-700 text-white hover:bg-teal-800' },
    { status: 'cancelled', label: 'إلغاء', style: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100' },
  ],
  ready_for_dispatch: [
    { status: 'out_for_delivery', label: 'تسليم للمندوب', style: 'bg-amber-600 text-white hover:bg-amber-700' },
  ],
  out_for_delivery: [
    { status: 'delivered', label: 'تم التسليم للعميل', style: 'bg-emerald-600 text-white hover:bg-emerald-700' },
    { status: 'returned', label: 'تسجيل مرتجع', style: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100' },
  ],
};

export default function VendorOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<VendorOrderDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function load(filter = statusFilter) {
    setLoading(true);
    const qs = filter && filter !== 'all' ? `?status=${encodeURIComponent(filter)}` : '';
    const res = await adminFetch<VendorOrderDto[]>(`/vendor/orders${qs}`);
    if (!res.ok) {
      if (res.error?.includes('401') || res.error?.includes('تسجيل الدخول')) {
        router.replace('/vendor/login');
        return;
      }
      setFeedback({ type: 'err', text: res.error || 'تعذر تحميل الطلبات' });
    } else {
      setOrders(res.data ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    let reason: string | undefined;
    if (nextStatus === 'cancelled' || nextStatus === 'returned') {
      const entered = window.prompt('اكتب سبب الإلغاء أو الإرجاع (سيتم استرجاع المخزون تلقائيًا):');
      if (!entered || !entered.trim()) return;
      reason = entered.trim();
    }

    setBusyId(orderId);
    setFeedback(null);
    const res = await adminFetch<VendorOrderDto>(`/vendor/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, reason }),
    });
    setBusyId(null);

    if (!res.ok || !res.data) {
      setFeedback({ type: 'err', text: res.error || 'تعذر تحديث حالة الطلب' });
      return;
    }

    setFeedback({
      type: 'ok',
      text: `تم تحديث حالة الطلب #${res.data.subOrderNumber} إلى "${STATUS_AR[res.data.status]}" بنجاح.`,
    });
    await load(statusFilter);
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="bg-slate-950 text-white h-16 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/vendor/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white"
          >
            <ArrowRight className="w-4 h-4" />
            <span>لوحة التاجر</span>
          </Link>
          <span className="text-slate-600">/</span>
          <h1 className="font-bold text-sm sm:text-base">طلبات متجري</h1>
        </div>
        <Link
          href="/vendor/products"
          className="text-xs font-bold bg-teal-700 hover:bg-teal-600 px-3 py-1.5 rounded-lg transition-colors"
        >
          إدارة منتجاتي
        </Link>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', 'الكل'],
                ['pending_confirmation', 'جديد'],
                ['confirmed', 'مؤكد'],
                ['preparing', 'تجهيز'],
                ['out_for_delivery', 'مع المندوب'],
                ['delivered', 'مكتمل'],
                ['cancelled', 'ملغي'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  statusFilter === val
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            جاري تحميل الطلبات...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">لا توجد طلبات في هذا القسم حاليًا</p>
            <p className="text-xs text-slate-500">ستظهر هنا جميع طلبات العملاء الخاصة بمنتجات متجرك فور وصولها.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const actions = NEXT_ACTIONS[order.status] ?? [];
              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-slate-900">
                          #{order.subOrderNumber}
                        </span>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                          {STATUS_AR[order.status]}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        الطلب الرئيسي: {order.parentOrderNumber} •{' '}
                        {new Date(order.createdAt).toLocaleString('ar-EG')}
                      </p>
                    </div>
                    <div className="text-end">
                      <div className="text-sm font-extrabold text-teal-800">
                        {order.totalAmount.toLocaleString()} ج.م
                      </div>
                      <div className="text-[11px] text-slate-500">
                        المنتجات: {order.subtotal} ج.م + الشحن: {order.shippingFee} ج.م
                      </div>
                    </div>
                  </div>

                  {/* Minimal Customer Fulfillment Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3 text-xs">
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900">{order.customer.name}</div>
                      <a
                        href={`tel:${order.customer.phone}`}
                        className="inline-flex items-center gap-1.5 text-teal-700 font-semibold hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span dir="ltr">{order.customer.phone}</span>
                      </a>
                    </div>
                    <div className="space-y-1 text-slate-700">
                      <div className="inline-flex items-center gap-1 font-bold text-slate-900">
                        <MapPin className="w-3.5 h-3.5 text-teal-700" />
                        <span>
                          {EGYPT_GOVERNORATE_LABELS_AR[order.deliveryAddress.governorate]} —{' '}
                          {order.deliveryAddress.area}
                        </span>
                      </div>
                      <p className="text-slate-600">{order.deliveryAddress.street}</p>
                      {order.deliveryAddress.deliveryNotes && (
                        <p className="text-amber-700">ملاحظة: {order.deliveryAddress.deliveryNotes}</p>
                      )}
                    </div>
                  </div>

                  {/* Vendor's Own Items Only */}
                  <div className="space-y-2">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${item.sku}-${idx}`}
                        className="flex items-center justify-between text-xs border border-slate-100 rounded-xl px-3 py-2"
                      >
                        <div>
                          <span className="font-bold text-slate-900">{item.nameSnapshotAr}</span>
                          {item.variantLabelSnapshot && (
                            <span className="text-slate-500"> ({item.variantLabelSnapshot})</span>
                          )}
                          {item.appliedTierMinQty && (
                            <span className="ms-2 inline-block text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">
                              سعر جملة ({item.appliedTierMinQty}+)
                            </span>
                          )}
                          <div className="text-[11px] text-slate-500">
                            الكمية: {item.quantity} × {item.unitPriceSnapshot} ج.م
                          </div>
                        </div>
                        <div className="font-bold text-slate-900">{item.lineTotal} ج.م</div>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Truck className="w-3.5 h-3.5 text-teal-700" />
                      <span>الشحن على مسؤولية التاجر ({order.estimatedDeliveryTextAr})</span>
                    </div>
                    {actions.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {actions.map((act) => (
                          <button
                            key={act.status}
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => void handleStatusChange(order.id, act.status)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${act.style}`}
                          >
                            {busyId === order.id ? 'جاري التحديث...' : act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
