'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Package,
  Save,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import {
  EGYPT_GOVERNORATES,
  EGYPT_GOVERNORATE_LABELS_AR,
  type EgyptGovernorate,
  type VendorProfileDto,
} from '@hagaty/shared-types';
import { VendorShell } from '../../../components/VendorShell';
import { adminFetch } from '../../../lib/api';

export default function VendorDashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<VendorProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadMe = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch<{ profile: VendorProfileDto }>('/vendor/auth/me');
    if (res.ok && res.data?.profile) {
      setProfile(res.data.profile);
    } else {
      router.replace('/vendor/login');
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  async function handleSaveStore() {
    if (!profile || saving) return;
    setSaving(true);
    setMsg(null);
    const res = await adminFetch<VendorProfileDto>('/vendor/store', {
      method: 'PATCH',
      body: JSON.stringify({
        storeName: profile.storeName,
        whatsappNumber: profile.whatsappNumber,
        phone: profile.phone,
        governorate: profile.governorate,
        address: profile.address,
        description: profile.description,
        shippingPolicy: {
          customShippingFee: Number(profile.shippingPolicy.customShippingFee) || 0,
          estimatedDeliveryTextAr: profile.shippingPolicy.estimatedDeliveryTextAr,
          returnPolicyAr: profile.shippingPolicy.returnPolicyAr || undefined,
        },
        storeStatus: profile.storeStatus,
      }),
    });
    setSaving(false);
    if (res.ok && res.data) {
      setProfile(res.data);
      setMsg({ ok: true, text: 'تم حفظ بيانات المتجر وسياسة الشحن بنجاح' });
    } else {
      setMsg({ ok: false, text: res.error || 'تعذر حفظ البيانات' });
    }
  }

  if (loading || !profile) {
    return (
      <VendorShell title="لوحة التاجر">
        {() => (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            جاري تحميل بيانات المتجر...
          </div>
        )}
      </VendorShell>
    );
  }

  return (
    <VendorShell
      title={`مرحبًا بك في متجر ${profile.storeName.ar}`}
      subtitle="إدارة ملف المتجر وسياسة الشحن والوصول السريع لمنتجاتك وطلباتك"
    >
      {() => (
        <div className="space-y-6">
          {/* Quick Action Shortcut Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Link
              href="/vendor/products"
              className="group bg-white border border-slate-200 hover:border-teal-500 rounded-2xl p-4 flex items-center gap-3.5 shadow-xs transition-all"
            >
              <span className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 group-hover:bg-teal-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <Package className="w-5 h-5" />
              </span>
              <div>
                <div className="font-extrabold text-sm text-slate-900">إدارة منتجاتي</div>
                <div className="text-[11px] text-slate-500">أضف منتجات وحدد أسعار الجملة والمخزون</div>
              </div>
            </Link>
            <Link
              href="/vendor/orders"
              className="group bg-white border border-slate-200 hover:border-amber-500 rounded-2xl p-4 flex items-center gap-3.5 shadow-xs transition-all"
            >
              <span className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 group-hover:bg-amber-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <ShoppingBag className="w-5 h-5" />
              </span>
              <div>
                <div className="font-extrabold text-sm text-slate-900">طلبات متجري</div>
                <div className="text-[11px] text-slate-500">أكد الطلبات وتابع التوصيل والشحن</div>
              </div>
            </Link>
            <Link
              href="/vendor/finance"
              className="group bg-white border border-slate-200 hover:border-indigo-500 rounded-2xl p-4 flex items-center gap-3.5 shadow-xs transition-all"
            >
              <span className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <BarChart3 className="w-5 h-5" />
              </span>
              <div>
                <div className="font-extrabold text-sm text-slate-900">التحليلات والمحاسبة</div>
                <div className="text-[11px] text-slate-500">المشاهدات، ضغطات واتساب، وكشف الحساب</div>
              </div>
            </Link>
          </div>
        {/* Approval Status Banner */}
        {profile.approvalStatus === 'pending' && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <div className="font-bold">طلبك قيد المراجعة من قِبل إدارة حاجاتي</div>
              <p className="text-xs mt-1">
                يمكنك استكمال بيانات متجرك وسياسة الشحن الآن، وبمجرد اعتماد حسابك ستتمكن من إضافة ونشر منتجاتك.
              </p>
            </div>
          </div>
        )}

        {profile.approvalStatus === 'approved' && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <div className="font-bold">متجرك معتمد بنجاح على منصة حاجاتي ✅</div>
                {profile.activeSubscription && (
                  <div className="text-xs text-emerald-800">
                    الباقة النشطة: {profile.activeSubscription.planName.ar} (حتى {profile.activeSubscription.maxProductsSnapshot} منتج)
                  </div>
                )}
              </div>
            </div>
            <span className="text-xs font-bold bg-white border border-emerald-200 text-emerald-700 px-3 py-1 rounded-full">
              Store: {profile.storeStatus}
            </span>
          </div>
        )}

        {profile.approvalStatus === 'rejected' && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-sm text-rose-900">
              <div className="font-bold">تم رفض طلب انضمام المتجر</div>
              {profile.rejectionReason && <p className="text-xs mt-1">السبب: {profile.rejectionReason}</p>}
            </div>
          </div>
        )}

        {msg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm font-semibold border ${
              msg.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Store Profile & Shipping Editor */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <h2 className="font-bold text-base text-slate-900 inline-flex items-center gap-2">
            <Store className="w-5 h-5 text-teal-700" />
            <span>بيانات المتجر وسياسة الشحن</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">اسم المتجر (عربي)</label>
              <input
                value={profile.storeName.ar}
                onChange={(e) =>
                  setProfile({ ...profile, storeName: { ...profile.storeName, ar: e.target.value } })
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">رقم واتساب العملاء</label>
              <input
                dir="ltr"
                value={profile.whatsappNumber}
                onChange={(e) => setProfile({ ...profile, whatsappNumber: e.target.value })}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">المحافظة</label>
              <select
                value={profile.governorate}
                onChange={(e) =>
                  setProfile({ ...profile, governorate: e.target.value as EgyptGovernorate })
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
              >
                {EGYPT_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {EGYPT_GOVERNORATE_LABELS_AR[g]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">العنوان</label>
              <input
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200">
            <div className="sm:col-span-3 text-xs font-bold text-teal-800 inline-flex items-center gap-1.5">
              <Truck className="w-4 h-4" />
              <span>إعدادات الشحن المستقلة لمتجرك (Vendor-Managed)</span>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">سعر الشحن (ج.م)</label>
              <input
                type="number"
                min={0}
                value={profile.shippingPolicy.customShippingFee}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    shippingPolicy: {
                      ...profile.shippingPolicy,
                      customShippingFee: Number(e.target.value),
                    },
                  })
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">مدة التوصيل</label>
              <input
                value={profile.shippingPolicy.estimatedDeliveryTextAr}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    shippingPolicy: {
                      ...profile.shippingPolicy,
                      estimatedDeliveryTextAr: e.target.value,
                    },
                  })
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">حالة ظهور المتجر</label>
              <select
                disabled={profile.approvalStatus !== 'approved'}
                value={profile.storeStatus}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    storeStatus: e.target.value as VendorProfileDto['storeStatus'],
                  })
                }
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white disabled:opacity-60"
              >
                <option value="draft">مسودة (Draft)</option>
                <option value="active">نشط للعملاء (Active)</option>
                <option value="hidden">مخفي مؤقتًا (Hidden)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500 inline-flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>جميع التعديلات محفوظة في سجل التدقيق (Audit Log)</span>
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveStore}
              className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white font-bold px-5 py-2.5 rounded-xl text-sm disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ بيانات المتجر'}</span>
            </button>
          </div>
        </div>
        </div>
      )}
    </VendorShell>
  );
}
