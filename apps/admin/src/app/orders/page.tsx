'use client';

import { useEffect, useState } from 'react';
import {
  VALID_ORDER_TRANSITIONS,
  type AdminOrderDto,
  type OrderStatus,
} from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

const STATUS_AR: Record<OrderStatus, string> = {
  pending_confirmation: 'بانتظار التأكيد',
  confirmed: 'مؤكد',
  preparing: 'جاري التجهيز',
  ready_for_dispatch: 'جاهز للشحن',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  returned: 'مرتجع / مرفوض',
};

export default function AdminOrdersPage() {
  const { locale, t } = useAdminLocale();
  const [orders, setOrders] = useState<AdminOrderDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminOrderDto | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  async function loadOrders() {
    const qs = new URLSearchParams();
    if (statusFilter !== 'all') qs.set('status', statusFilter);
    if (search.trim()) qs.set('search', search.trim());
    const res = await adminFetch<{ items: AdminOrderDto[] }>(`/admin/orders?${qs.toString()}`);
    if (res.ok && res.data) {
      setOrders(res.data.items);
      if (selected) {
        const refreshed = res.data.items.find((o) => o.id === selected.id);
        if (refreshed) setSelected(refreshed);
      }
    }
  }

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function transitionStatus(order: AdminOrderDto, nextStatus: OrderStatus) {
    let reason: string | undefined;
    if (nextStatus === 'cancelled' || nextStatus === 'returned') {
      reason =
        window.prompt(
          locale === 'ar'
            ? 'أدخل سبب الإلغاء أو الرفض (اختياري):'
            : 'Enter cancellation/return reason (optional):',
        ) ?? undefined;
    }
    setMsg(null);
    const res = await adminFetch<AdminOrderDto>(`/admin/orders/${order.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, reason }),
    });
    if (!res.ok) {
      setMsg(res.error || 'Error');
      return;
    }
    if (res.data) setSelected(res.data);
    await loadOrders();
  }

  async function saveNotes() {
    if (!selected) return;
    const res = await adminFetch<AdminOrderDto>(`/admin/orders/${selected.id}/notes`, {
      method: 'PATCH',
      body: JSON.stringify({ internalNotes: notesDraft }),
    });
    if (res.ok && res.data) {
      setSelected(res.data);
      setMsg(locale === 'ar' ? 'تم حفظ الملاحظة الداخلية' : 'Internal notes saved');
    }
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{t.orders}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <input
                placeholder={locale === 'ar' ? 'بحث برقم الطلب أو الموبايل...' : 'Search order # or phone...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
                className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white"
              >
                <option value="all">{locale === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
                {(Object.keys(STATUS_AR) as OrderStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {locale === 'ar' ? STATUS_AR[st] : st}
                  </option>
                ))}
              </select>
              <button
                onClick={loadOrders}
                className="bg-teal-700 text-white px-4 py-1.5 rounded-xl text-sm font-semibold"
              >
                {locale === 'ar' ? 'تحديث' : 'Refresh'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3 text-start">{locale === 'ar' ? 'رقم الطلب' : 'Order #'}</th>
                    <th className="p-3 text-start">{locale === 'ar' ? 'العميل' : 'Customer'}</th>
                    <th className="p-3 text-start">{locale === 'ar' ? 'المحافظة' : 'City'}</th>
                    <th className="p-3 text-start">{locale === 'ar' ? 'الإجمالي' : 'Total'}</th>
                    <th className="p-3 text-start">{t.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500">
                        {locale === 'ar' ? 'لا توجد طلبات حتى الآن' : 'No orders yet'}
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr
                        key={o.id}
                        onClick={() => {
                          setSelected(o);
                          setNotesDraft(o.internalNotes || '');
                          setMsg(null);
                        }}
                        className={`cursor-pointer hover:bg-teal-50/40 ${
                          selected?.id === o.id ? 'bg-teal-50' : ''
                        }`}
                      >
                        <td className="p-3 font-mono text-xs font-bold text-teal-800">
                          {o.orderNumber}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{o.customer.name}</div>
                          <div className="text-xs text-slate-500 font-mono">{o.customer.phone}</div>
                        </td>
                        <td className="p-3 text-xs text-slate-700">
                          {o.deliveryAddress.governorate} - {o.deliveryAddress.area}
                        </td>
                        <td className="p-3 font-bold">
                          {o.grandTotal} {t.egp}
                        </td>
                        <td className="p-3">
                          <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-semibold">
                            {locale === 'ar' ? STATUS_AR[o.orderStatus] : o.orderStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {selected && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
                <div className="border-b border-slate-100 pb-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-teal-800">
                      {selected.orderNumber}
                    </div>
                    <div className="font-bold text-slate-900 mt-1">{selected.customer.name}</div>
                    <div className="text-xs font-mono text-slate-600">{selected.customer.phone}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      {selected.deliveryAddress.governorate}، {selected.deliveryAddress.area} —{' '}
                      {selected.deliveryAddress.street}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const win = window.open('', '_blank', 'width=760,height=900');
                      if (!win) return;
                      const itemsRows = selected.items
                        .map(
                          (it) =>
                            `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0">${it.nameSnapshotAr}${it.variantLabelSnapshot ? ` (${it.variantLabelSnapshot})` : ''}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center">${it.quantity}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:left">${it.lineTotal} EGP</td></tr>`,
                        )
                        .join('');
                      const giftBlock =
                        selected.giftWrap || selected.giftCardMessage
                          ? `<div style="margin-top:24px;border:2px dashed #d97706;border-radius:16px;padding:20px;background:#fffbeb;text-align:center"><div style="font-size:11px;letter-spacing:2px;color:#b45309;font-weight:700">HAGATY GIFT CARD ✨</div><div style="font-size:16px;font-weight:700;margin-top:8px">${selected.giftRecipientName ? `إلى: ${selected.giftRecipientName}` : 'إلى أغلى الناس'}</div><p style="font-size:14px;margin-top:8px;color:#334155">${selected.giftCardMessage || 'هدية مختارة بعناية من حاجاتي'}</p></div>`
                          : '';
                      win.document.write(
                        `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><title>${selected.orderNumber}</title><style>body{font-family:system-ui,sans-serif;padding:28px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}</style></head><body><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f766e;padding-bottom:12px"><div><h1 style="margin:0;color:#0f766e;font-size:22px">حاجاتي HAGATY</h1><div style="font-size:12px;color:#64748b">فاتورة طلب — الدفع عند الاستلام (COD)</div></div><div style="font-family:monospace;font-weight:700;font-size:15px">${selected.orderNumber}</div></div><div style="margin-top:16px;font-size:13px;line-height:1.8"><b>العميل:</b> ${selected.customer.name} (${selected.customer.phone})<br/><b>العنوان:</b> ${selected.deliveryAddress.governorate} - ${selected.deliveryAddress.area} - ${selected.deliveryAddress.street}</div><table><thead><tr style="background:#f8fafc"><th style="padding:8px;text-align:right">المنتج</th><th style="padding:8px">الكمية</th><th style="padding:8px;text-align:left">الإجمالي</th></tr></thead><tbody>${itemsRows}</tbody></table><div style="margin-top:16px;font-size:14px;text-align:left"><div>المنتجات: ${selected.subtotal} EGP</div>${selected.discountTotal > 0 ? `<div style="color:#047857">الخصم: -${selected.discountTotal} EGP</div>` : ''}<div>الشحن: ${selected.shippingFee} EGP</div><div style="font-size:18px;font-weight:700;color:#0f766e;margin-top:6px">المطلوب عند الاستلام: ${selected.grandTotal} EGP</div></div>${giftBlock}<script>window.onload=function(){window.print();}</script></body></html>`,
                      );
                      win.document.close();
                    }}
                    className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-xl shrink-0"
                  >
                    {locale === 'ar' ? '🖨️ طباعة الفاتورة / الكارت' : '🖨️ Print Slip / Card'}
                  </button>
                </div>

                {(selected.giftWrap || selected.giftCardMessage) && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs space-y-1">
                    <div className="font-bold text-amber-900">
                      🎁 {locale === 'ar' ? 'طلب تغليف هدية + كارت إهداء' : 'Gift Wrap & Card Requested'}
                    </div>
                    {selected.giftRecipientName && (
                      <div className="text-amber-800">
                        {locale === 'ar' ? 'المُهدى إليه:' : 'To:'} <b>{selected.giftRecipientName}</b>
                      </div>
                    )}
                    {selected.giftCardMessage && (
                      <div className="text-slate-700 bg-white/80 rounded-lg p-2 border border-amber-100">
                        “{selected.giftCardMessage}”
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  {selected.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {it.imageSnapshot ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={it.imageSnapshot}
                            alt={it.nameSnapshotAr}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-100 shrink-0" />
                        )}
                        <span className="truncate">
                          {it.nameSnapshotAr}{' '}
                          {it.variantLabelSnapshot ? `(${it.variantLabelSnapshot})` : ''} × {it.quantity}
                        </span>
                      </div>
                      <span className="font-bold shrink-0">{it.lineTotal} {t.egp}</span>
                    </div>
                  ))}
                </div>

                {/* Payment Method & Transfer Receipt Verification */}
                <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-2 border border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      {locale === 'ar' ? 'طريقة الدفع:' : 'Payment Method:'}{' '}
                      <span className="text-teal-700">
                        {selected.paymentMethod === 'vodafone_cash'
                          ? 'فودافون كاش (Vodafone Cash)'
                          : selected.paymentMethod === 'instapay'
                            ? 'إنستاباي (InstaPay)'
                            : locale === 'ar'
                              ? 'الدفع عند الاستلام (COD)'
                              : 'Cash on Delivery (COD)'}
                      </span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        selected.paymentStatus === 'paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {selected.paymentStatus === 'paid'
                        ? locale === 'ar' ? 'مدفوع ✓' : 'Paid ✓'
                        : locale === 'ar' ? 'قيد الانتظار' : 'Pending'}
                    </span>
                  </div>

                  {selected.paymentReference && (
                    <div className="text-slate-600">
                      {locale === 'ar' ? 'مرجع / رقم المحوّل:' : 'Sender Ref:'}{' '}
                      <b dir="ltr" className="font-mono">{selected.paymentReference}</b>
                    </div>
                  )}

                  {selected.paymentProofUrl && (
                    <div className="space-y-1">
                      <div className="font-bold text-slate-700">
                        {locale === 'ar' ? 'صورة إيصال التحويل (اضغط للتكبير):' : 'Transfer Receipt (Click to zoom):'}
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selected.paymentProofUrl}
                        alt="Payment proof"
                        className="w-28 h-28 rounded-xl object-cover border border-slate-300"
                      />
                    </div>
                  )}

                  {selected.paymentStatus !== 'paid' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminFetch<AdminOrderDto>(
                          `/admin/orders/${selected.id}/payment`,
                          {
                            method: 'PATCH',
                            body: JSON.stringify({ paymentStatus: 'paid' }),
                          },
                        );
                        if (res.ok && res.data) {
                          setSelected(res.data);
                          setOrders((prev) =>
                            prev.map((o) => (o.id === res.data!.id ? res.data! : o)),
                          );
                          setMsg(
                            locale === 'ar'
                              ? 'تم تأكيد استلام الدفع وإرسال إشعار للعميل ✓'
                              : 'Payment marked paid & customer notified ✓',
                          );
                        }
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                    >
                      {locale === 'ar' ? '✓ تأكيد استلام التحويل (مدفوع)' : '✓ Confirm Payment Received'}
                    </button>
                  )}
                </div>

                {selected.customerAttachmentUrl && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="text-xs font-bold text-slate-700">
                      {locale === 'ar' ? 'صورة مرفقة من العميل:' : 'Customer Attached Photo:'}
                    </div>
                    <a
                      href={selected.customerAttachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-24 h-24 rounded-xl overflow-hidden border border-slate-200"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selected.customerAttachmentUrl}
                        alt="Customer attachment"
                        className="w-full h-full object-cover"
                      />
                    </a>
                  </div>
                )}

                {/* Unit Economics Box */}
                <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1 border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">
                    {locale === 'ar' ? 'اقتصاديات الطلب (للإدارة فقط)' : 'Order Unit Economics'}
                  </div>
                  <div className="flex justify-between">
                    <span>{locale === 'ar' ? 'المطلوب من العميل (COD):' : 'Customer COD:'}</span>
                    <span className="font-bold">{selected.grandTotal} {t.egp}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{locale === 'ar' ? 'تكلفة البضاعة (COGS):' : 'Product COGS:'}</span>
                    <span>-{selected.totalCogs}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{locale === 'ar' ? 'التغليف + شركة الشحن:' : 'Packaging + Courier:'}</span>
                    <span>-{selected.packagingCost + selected.actualCourierCost}</span>
                  </div>
                  <div className="flex justify-between font-bold text-emerald-700 pt-1 border-t border-slate-200">
                    <span>{locale === 'ar' ? 'المساهمة قبل الإعلان:' : 'Contribution (pre-ads):'}</span>
                    <span>
                      {selected.grandTotal -
                        selected.totalCogs -
                        selected.packagingCost -
                        selected.actualCourierCost}{' '}
                      {t.egp}
                    </span>
                  </div>
                </div>

                {/* Valid Transitions */}
                {VALID_ORDER_TRANSITIONS[selected.orderStatus].length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-700">
                      {locale === 'ar' ? 'تغيير الحالة:' : 'Transition Status:'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {VALID_ORDER_TRANSITIONS[selected.orderStatus].map((nextSt) => (
                        <button
                          key={nextSt}
                          onClick={() => transitionStatus(selected, nextSt)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                            nextSt === 'cancelled' || nextSt === 'returned'
                              ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                              : 'bg-teal-700 text-white hover:bg-teal-800'
                          }`}
                        >
                          {locale === 'ar' ? STATUS_AR[nextSt] : nextSt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Internal Notes */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-700">
                    {locale === 'ar' ? 'ملاحظات داخلية (لا تظهر للعميل)' : 'Internal Notes (Private)'}
                  </label>
                  <textarea
                    rows={2}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl p-2 text-xs"
                  />
                  <button
                    onClick={saveNotes}
                    className="bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
                  >
                    {t.save}
                  </button>
                </div>

                {msg && <p className="text-xs text-teal-700 font-semibold">{msg}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
