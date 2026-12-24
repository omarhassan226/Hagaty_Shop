'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { AdminShell } from '../../components/AdminShell';
import { AdminImageUploader } from '../../components/ImageUploader';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface SettingsState {
  storeName: string;
  defaultPackagingCost: number;
  inventoryBudgetCapEgp: number;
  supportHoursAr: string;
  vodafoneCashNumber: string;
  instapayNumber: string;
  instapayHandle: string;
  instapayPaymentLink: string;
  instapayQrImageUrl: string;
  deliveryZones: Array<{
    governorate: string;
    areas: string[];
    customerShippingFee: number;
    estimatedCourierCost: number;
    estimatedDeliveryTextAr: string;
    isActive: boolean;
  }>;
}

function normalizeSettings(raw: Partial<SettingsState>): SettingsState {
  return {
    storeName: raw.storeName ?? 'HAGATY',
    defaultPackagingCost: Number(raw.defaultPackagingCost ?? 15),
    inventoryBudgetCapEgp: Number(raw.inventoryBudgetCapEgp ?? 8000),
    supportHoursAr: raw.supportHoursAr ?? 'يوميًا من 10 صباحًا حتى 10 مساءً',
    vodafoneCashNumber: raw.vodafoneCashNumber ?? '01066035716',
    instapayNumber: raw.instapayNumber ?? '01066035716',
    instapayHandle: raw.instapayHandle ?? '',
    instapayPaymentLink: raw.instapayPaymentLink ?? '',
    instapayQrImageUrl: raw.instapayQrImageUrl ?? '',
    deliveryZones: Array.isArray(raw.deliveryZones) ? raw.deliveryZones : [],
  };
}

export default function AdminSettingsPage() {
  const { locale, t } = useAdminLocale();
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  async function handleSave() {
    if (!settings || saving) return;
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);

    const payload: SettingsState = {
      storeName: settings.storeName,
      defaultPackagingCost: Number(settings.defaultPackagingCost) || 0,
      inventoryBudgetCapEgp: Number(settings.inventoryBudgetCapEgp) || 0,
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
        estimatedDeliveryTextAr: z.estimatedDeliveryTextAr,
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
          ? 'تم حفظ الإعدادات وتحديث البيانات بنجاح'
          : 'Settings saved and reloaded successfully',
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
        <div className="space-y-6 max-w-4xl">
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
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

              <div className="space-y-3">
                <h2 className="font-bold text-sm text-slate-800">
                  {locale === 'ar'
                    ? 'مناطق الشحن المخصصة (التوصيل مفعّل تلقائيًا لجميع الـ 27 محافظة في مصر)'
                    : 'Custom Delivery Zones (All 27 Egyptian Governorates Active Automatically)'}
                </h2>
                {settings.deliveryZones.map((zone, idx) => (
                  <div
                    key={zone.governorate}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="font-bold text-sm self-center">{zone.governorate}</div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        {locale === 'ar' ? 'شحن العميل (ج.م)' : 'Customer Fee (EGP)'}
                      </label>
                      <input
                        type="number"
                        value={zone.customerShippingFee}
                        onChange={(e) => {
                          const next = [...settings.deliveryZones];
                          next[idx] = { ...zone, customerShippingFee: Number(e.target.value) };
                          setSettings({ ...settings, deliveryZones: next });
                        }}
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        {locale === 'ar' ? 'تكلفة الشحن الفعلية (ج.م)' : 'Est. Courier Cost (EGP)'}
                      </label>
                      <input
                        type="number"
                        value={zone.estimatedCourierCost}
                        onChange={(e) => {
                          const next = [...settings.deliveryZones];
                          next[idx] = { ...zone, estimatedCourierCost: Number(e.target.value) };
                          setSettings({ ...settings, deliveryZones: next });
                        }}
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                ))}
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
