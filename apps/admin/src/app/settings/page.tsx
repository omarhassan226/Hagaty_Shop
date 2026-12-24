'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '../../components/AdminShell';
import { AdminImageUploader } from '../../components/ImageUploader';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

interface SettingsState {
  storeName: string;
  defaultPackagingCost: number;
  inventoryBudgetCapEgp: number;
  supportHoursAr: string;
  vodafoneCashNumber?: string;
  instapayNumber?: string;
  instapayHandle?: string;
  instapayPaymentLink?: string;
  instapayQrImageUrl?: string;
  deliveryZones: Array<{
    governorate: 'Ismailia' | 'Suez' | 'Port Said';
    areas: string[];
    customerShippingFee: number;
    estimatedCourierCost: number;
    estimatedDeliveryTextAr: string;
    isActive: boolean;
  }>;
}

export default function AdminSettingsPage() {
  const { locale, t } = useAdminLocale();
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<SettingsState>('/admin/settings').then((r) => {
      if (r.ok && r.data) setSettings(r.data);
    });
  }, []);

  async function handleSave() {
    if (!settings) return;
    setSavedMsg(null);
    const res = await adminFetch<SettingsState>('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setSavedMsg(locale === 'ar' ? 'تم تحديث الإعدادات' : 'Settings updated');
    }
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-4xl">
          <h1 className="text-2xl font-bold text-slate-900">{t.settings}</h1>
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
                  {locale === 'ar' ? 'مناطق الشحن لمدن القناة' : 'Canal Cities Delivery Zones'}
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
                      value={settings.vodafoneCashNumber ?? '01066035716'}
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
                      value={settings.instapayNumber ?? '01066035716'}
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
                      value={settings.instapayHandle ?? ''}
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
                      value={settings.instapayPaymentLink ?? ''}
                      onChange={(e) =>
                        setSettings({ ...settings, instapayPaymentLink: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
                <AdminImageUploader
                  folder="products"
                  value={settings.instapayQrImageUrl ?? ''}
                  onChange={(url) => setSettings({ ...settings, instapayQrImageUrl: url })}
                  label={
                    locale === 'ar'
                      ? 'صورة باركود (QR) إنستاباي الرسمي من التطبيق (اختياري — يُعرض للعميل للمسح الفوري)'
                      : 'Official InstaPay QR Code Screenshot (Optional)'
                  }
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleSave}
                  className="bg-teal-700 hover:bg-teal-800 text-white px-5 py-2 rounded-xl text-sm font-semibold"
                >
                  {t.save}
                </button>
                {savedMsg && <span className="text-sm text-emerald-700 font-semibold">{savedMsg}</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
