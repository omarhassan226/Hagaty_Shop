'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import {
  EGYPT_GOVERNORATES,
  EGYPT_GOVERNORATE_LABELS_AR,
  type EgyptGovernorate,
} from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminImageUploader } from '../../components/ImageUploader';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface DeliveryZoneState {
  governorate: EgyptGovernorate;
  areas: string[];
  customerShippingFee: number;
  estimatedCourierCost: number;
  estimatedDeliveryTextAr: string;
  isActive: boolean;
}

interface SettingsState {
  storeName: string;
  defaultPackagingCost: number;
  inventoryBudgetCapEgp: number;
  freeShippingThresholdEgp: number;
  supportHoursAr: string;
  vodafoneCashNumber: string;
  instapayNumber: string;
  instapayHandle: string;
  instapayPaymentLink: string;
  instapayQrImageUrl: string;
  deliveryZones: DeliveryZoneState[];
}

const LOWER_EGYPT_FAST = new Set<string>([
  'Cairo',
  'Giza',
  'Alexandria',
  'Ismailia',
  'Suez',
  'Port Said',
  'Dakahlia',
  'Sharqia',
  'Qalyubia',
  'Gharbia',
  'Monufia',
  'Beheira',
  'Kafr El Sheikh',
  'Damietta',
]);

function mergeAllEgyptZones(existing: Partial<DeliveryZoneState>[] = []): DeliveryZoneState[] {
  const byGov = new Map<string, Partial<DeliveryZoneState>>();
  for (const z of existing) {
    if (z.governorate) byGov.set(z.governorate, z);
  }

  return EGYPT_GOVERNORATES.map((gov) => {
    const saved = byGov.get(gov);
    const isFast = LOWER_EGYPT_FAST.has(gov);
    return {
      governorate: gov,
      areas: Array.isArray(saved?.areas) ? saved.areas : [],
      customerShippingFee:
        saved?.customerShippingFee !== undefined
          ? Number(saved.customerShippingFee)
          : isFast
            ? 55
            : 75,
      estimatedCourierCost:
        saved?.estimatedCourierCost !== undefined
          ? Number(saved.estimatedCourierCost)
          : isFast
            ? 60
            : 80,
      estimatedDeliveryTextAr:
        saved?.estimatedDeliveryTextAr?.trim() ||
        (isFast ? 'خلال 1 إلى 3 أيام عمل' : 'خلال 2 إلى 4 أيام عمل'),
      isActive: saved?.isActive !== undefined ? Boolean(saved.isActive) : true,
    };
  });
}

function normalizeSettings(raw: Partial<SettingsState>): SettingsState {
  return {
    storeName: raw.storeName ?? 'HAGATY',
    defaultPackagingCost: Number(raw.defaultPackagingCost ?? 15),
    inventoryBudgetCapEgp: Number(raw.inventoryBudgetCapEgp ?? 8000),
    freeShippingThresholdEgp: Number(raw.freeShippingThresholdEgp ?? 450),
    supportHoursAr: raw.supportHoursAr ?? 'يوميًا من 10 صباحًا حتى 10 مساءً',
    vodafoneCashNumber: raw.vodafoneCashNumber ?? '01066035716',
    instapayNumber: raw.instapayNumber ?? '01066035716',
    instapayHandle: raw.instapayHandle ?? '',
    instapayPaymentLink: raw.instapayPaymentLink ?? '',
    instapayQrImageUrl: raw.instapayQrImageUrl ?? '',
    deliveryZones: mergeAllEgyptZones(Array.isArray(raw.deliveryZones) ? raw.deliveryZones : []),
  };
}

export default function AdminSettingsPage() {
  const { locale, t } = useAdminLocale();
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Delivery zones filter & bulk-price tools
  const [zoneSearch, setZoneSearch] = useState('');
  const [bulkScope, setBulkScope] = useState<'all' | 'lower' | 'upper'>('all');
  const [bulkCustomerFee, setBulkCustomerFee] = useState('55');
  const [bulkCourierCost, setBulkCourierCost] = useState('60');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const r = await adminFetch<Partial<SettingsState>>('/admin/settings');
    if (r.ok && r.data) {
      setSettings(normalizeSettings(r.data));
    } else if (!r.ok) {
      setErrorMsg(r.error || (locale === 'ar' ? 'تعذر تحميل الإعدادات' : 'Failed to load settings'));
    }
    setLoading(false);
  }, [locale]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const visibleZones = useMemo(() => {
    if (!settings) return [];
    const q = zoneSearch.trim().toLowerCase();
    return settings.deliveryZones
      .map((zone, idx) => ({ zone, idx }))
      .filter(({ zone }) => {
        if (!q) return true;
        const ar = EGYPT_GOVERNORATE_LABELS_AR[zone.governorate] ?? '';
        return (
          zone.governorate.toLowerCase().includes(q) ||
          ar.toLowerCase().includes(q)
        );
      });
  }, [settings, zoneSearch]);

  function applyBulkShipping() {
    if (!settings) return;
    const cust = Math.max(0, Number(bulkCustomerFee) || 0);
    const cour = Math.max(0, Number(bulkCourierCost) || 0);
    const next = settings.deliveryZones.map((z) => {
      const isFast = LOWER_EGYPT_FAST.has(z.governorate);
      const matches =
        bulkScope === 'all' ||
        (bulkScope === 'lower' && isFast) ||
        (bulkScope === 'upper' && !isFast);
      return matches
        ? { ...z, customerShippingFee: cust, estimatedCourierCost: cour }
        : z;
    });
    setSettings({ ...settings, deliveryZones: next });
  }

  async function handleSave() {
    if (!settings || saving) return;
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);

    const payload: SettingsState = {
      storeName: settings.storeName,
      defaultPackagingCost: Number(settings.defaultPackagingCost) || 0,
      inventoryBudgetCapEgp: Number(settings.inventoryBudgetCapEgp) || 0,
      freeShippingThresholdEgp: Number(settings.freeShippingThresholdEgp) || 0,
      supportHoursAr: settings.supportHoursAr,
      vodafoneCashNumber: settings.vodafoneCashNumber.trim(),
      instapayNumber: settings.instapayNumber.trim(),
      instapayHandle: settings.instapayHandle.trim(),
      instapayPaymentLink: settings.instapayPaymentLink.trim(),
      instapayQrImageUrl: settings.instapayQrImageUrl.trim(),
      deliveryZones: settings.deliveryZones.map((z) => ({
        governorate: z.governorate,
        areas: z.areas,
        customerShippingFee: Number(z.customerShippingFee) || 0,
        estimatedCourierCost: Number(z.estimatedCourierCost) || 0,
        estimatedDeliveryTextAr: z.estimatedDeliveryTextAr.trim() || 'خلال 1 إلى 3 أيام عمل',
        isActive: z.isActive,
      })),
    };

    const res = await adminFetch<Partial<SettingsState>>('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      setSettings(normalizeSettings(res.data));
      await loadSettings();
      setSavedMsg(
        locale === 'ar'
          ? 'تم حفظ الإعدادات وتحديث جميع المحافظات بنجاح'
          : 'Settings and all 27 governorates saved successfully',
      );
    } else {
      setErrorMsg(
        res.error || (locale === 'ar' ? 'تعذر حفظ الإعدادات، يرجى المحاولة مرة أخرى' : 'Failed to save settings'),
      );
    }
    setSaving(false);
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{t.settings}</h1>
            <button
              type="button"
              onClick={() => void loadSettings()}
              disabled={loading || saving}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-700 bg-white border border-slate-200 px-3 py-2 rounded-xl disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'تحديث البيانات' : 'Reload'}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3.5 text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading && !settings && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{locale === 'ar' ? 'جاري تحميل الإعدادات...' : 'Loading settings...'}</span>
            </div>
          )}

          {settings && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              {/* General Store Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'اسم المتجر' : 'Store Name'}
                  </label>
                  <input
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'حد الشحن المجاني (ج.م)' : 'Free Shipping Threshold (EGP)'}
                  </label>
                  <input
                    type="number"
                    value={settings.freeShippingThresholdEgp}
                    onChange={(e) =>
                      setSettings({ ...settings, freeShippingThresholdEgp: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'تكلفة التغليف للطلب (ج.م)' : 'Packaging Cost / Order (EGP)'}
                  </label>
                  <input
                    type="number"
                    value={settings.defaultPackagingCost}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultPackagingCost: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'سقف ميزانية المخزون (ج.م)' : 'Inventory Budget Cap (EGP)'}
                  </label>
                  <input
                    type="number"
                    value={settings.inventoryBudgetCapEgp}
                    onChange={(e) =>
                      setSettings({ ...settings, inventoryBudgetCapEgp: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* All 27 Egyptian Governorates Delivery Zones */}
              <div className="space-y-4 pt-4 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-sm text-slate-900 inline-flex items-center gap-2">
                      <Truck className="w-4 h-4 text-teal-700" />
                      <span>
                        {locale === 'ar'
                          ? `أسعار ومناطق الشحن — جميع محافظات مصر (${settings.deliveryZones.length} محافظة)`
                          : `Nationwide Shipping Zones (${settings.deliveryZones.length} Egyptian Governorates)`}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {locale === 'ar'
                        ? 'عدّل سعر الشحن لأي محافظة أو استخدم التسعير الجماعي السريع أدناه ثم اضغط حفظ.'
                        : 'Customize shipping fees per governorate or use the quick bulk pricing bar below.'}
                    </p>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                    <input
                      value={zoneSearch}
                      onChange={(e) => setZoneSearch(e.target.value)}
                      placeholder={locale === 'ar' ? 'ابحث عن محافظة...' : 'Search governorate...'}
                      className="w-full border border-slate-300 rounded-xl ps-9 pe-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Quick Bulk Pricing Bar */}
                <div className="bg-teal-50/70 border border-teal-200 rounded-2xl p-3.5 flex flex-wrap items-end gap-3">
                  <div className="min-w-[170px] flex-1">
                    <label className="block text-[11px] font-bold text-teal-900 mb-1">
                      {locale === 'ar' ? 'تطبيق جماعي على:' : 'Bulk Apply To:'}
                    </label>
                    <select
                      value={bulkScope}
                      onChange={(e) => setBulkScope(e.target.value as 'all' | 'lower' | 'upper')}
                      className="w-full bg-white border border-teal-200 rounded-xl px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="all">
                        {locale === 'ar' ? 'كل الـ 27 محافظة' : 'All 27 Governorates'}
                      </option>
                      <option value="lower">
                        {locale === 'ar' ? 'القاهرة والجيزة والدلتا والقناة والإسكندرية (14)' : 'Cairo, Giza, Alex, Delta & Canal (14)'}
                      </option>
                      <option value="upper">
                        {locale === 'ar' ? 'الصعيد والمحافظات الحدودية (13)' : 'Upper Egypt & Frontier (13)'}
                      </option>
                    </select>
                  </div>
                  <div className="w-32">
                    <label className="block text-[11px] font-bold text-teal-900 mb-1">
                      {locale === 'ar' ? 'شحن العميل' : 'Customer Fee'}
                    </label>
                    <input
                      type="number"
                      value={bulkCustomerFee}
                      onChange={(e) => setBulkCustomerFee(e.target.value)}
                      className="w-full bg-white border border-teal-200 rounded-xl px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="w-32">
                    <label className="block text-[11px] font-bold text-teal-900 mb-1">
                      {locale === 'ar' ? 'تكلفة الشحن' : 'Courier Cost'}
                    </label>
                    <input
                      type="number"
                      value={bulkCourierCost}
                      onChange={(e) => setBulkCourierCost(e.target.value)}
                      className="w-full bg-white border border-teal-200 rounded-xl px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyBulkShipping}
                    className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold px-4 py-2 rounded-xl"
                  >
                    {locale === 'ar' ? 'تطبيق السعر' : 'Apply Bulk'}
                  </button>
                </div>

                {/* Scrollable 27-Governorate Grid */}
                <div className="max-h-[420px] overflow-y-auto space-y-2 pe-1">
                  {visibleZones.map(({ zone, idx }) => (
                    <div
                      key={zone.governorate}
                      className={`grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl border items-center ${
                        zone.isActive
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-slate-100/70 border-slate-200 opacity-65'
                      }`}
                    >
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={zone.isActive}
                          onChange={(e) => {
                            const next = [...settings.deliveryZones];
                            next[idx] = { ...zone, isActive: e.target.checked };
                            setSettings({ ...settings, deliveryZones: next });
                          }}
                          className="w-4 h-4 accent-teal-700 rounded"
                        />
                        <div>
                          <div className="font-bold text-sm text-slate-900">
                            {EGYPT_GOVERNORATE_LABELS_AR[zone.governorate]}
                          </div>
                          <div className="text-[11px] text-slate-500">{zone.governorate}</div>
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-600 mb-0.5">
                          {locale === 'ar' ? 'شحن العميل (ج.م)' : 'Customer Fee'}
                        </label>
                        <input
                          type="number"
                          value={zone.customerShippingFee}
                          onChange={(e) => {
                            const next = [...settings.deliveryZones];
                            next[idx] = { ...zone, customerShippingFee: Number(e.target.value) };
                            setSettings({ ...settings, deliveryZones: next });
                          }}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-600 mb-0.5">
                          {locale === 'ar' ? 'التكلفة الفعلية' : 'Courier Cost'}
                        </label>
                        <input
                          type="number"
                          value={zone.estimatedCourierCost}
                          onChange={(e) => {
                            const next = [...settings.deliveryZones];
                            next[idx] = { ...zone, estimatedCourierCost: Number(e.target.value) };
                            setSettings({ ...settings, deliveryZones: next });
                          }}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] text-slate-600 mb-0.5">
                          {locale === 'ar' ? 'مدة التوصيل المتوقعة' : 'Est. Delivery Text'}
                        </label>
                        <input
                          value={zone.estimatedDeliveryTextAr}
                          onChange={(e) => {
                            const next = [...settings.deliveryZones];
                            next[idx] = { ...zone, estimatedDeliveryTextAr: e.target.value };
                            setSettings({ ...settings, deliveryZones: next });
                          }}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Settings: Vodafone Cash & InstaPay */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <h2 className="font-bold text-sm text-slate-900">
                  {locale === 'ar'
                    ? 'إعدادات الدفع (فودافون كاش وإنستاباي)'
                    : 'Payment Settings (Vodafone Cash & InstaPay)'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'رقم فودافون كاش' : 'Vodafone Cash Number'}
                    </label>
                    <input
                      dir="ltr"
                      value={settings.vodafoneCashNumber}
                      onChange={(e) =>
                        setSettings({ ...settings, vodafoneCashNumber: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'رقم إنستاباي (InstaPay)' : 'InstaPay Mobile Number'}
                    </label>
                    <input
                      dir="ltr"
                      value={settings.instapayNumber}
                      onChange={(e) =>
                        setSettings({ ...settings, instapayNumber: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'عنوان إنستاباي (IPA - مثال: name@instapay)' : 'InstaPay IPA Handle'}
                    </label>
                    <input
                      dir="ltr"
                      placeholder="name@instapay"
                      value={settings.instapayHandle}
                      onChange={(e) =>
                        setSettings({ ...settings, instapayHandle: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar'
                        ? 'رابط الدفع الرسمي من تطبيق إنستاباي (ipn.eg/...)'
                        : 'Official InstaPay Payment Link (ipn.eg/...)'}
                    </label>
                    <input
                      dir="ltr"
                      placeholder="https://ipn.eg/S/..."
                      value={settings.instapayPaymentLink}
                      onChange={(e) =>
                        setSettings({ ...settings, instapayPaymentLink: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
                <AdminImageUploader
                  folder="products"
                  value={settings.instapayQrImageUrl}
                  onChange={(url) => setSettings({ ...settings, instapayQrImageUrl: url })}
                  label={
                    locale === 'ar'
                      ? 'صورة باركود (QR) إنستاباي الرسمي من التطبيق (اختياري — يُعرض للعميل للمسح الفوري)'
                      : 'Official InstaPay QR Code Screenshot (Optional)'
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{saving ? (locale === 'ar' ? 'جاري الحفظ...' : 'Saving...') : t.save}</span>
                </button>
                {savedMsg && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{savedMsg}</span>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
