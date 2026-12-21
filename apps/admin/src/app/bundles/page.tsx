'use client';

import { useEffect, useState } from 'react';
import { pickLocalized, type PublicBundleDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminBundlesPage() {
  const { locale, t } = useAdminLocale();
  const [bundles, setBundles] = useState<PublicBundleDto[]>([]);

  useEffect(() => {
    adminFetch<PublicBundleDto[]>('/admin/bundles').then((r) => {
      if (r.ok && r.data) setBundles(r.data);
    });
  }, []);

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <h1 className="text-2xl font-bold text-slate-900">{t.bundles}</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bundles.map((b) => (
              <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-slate-900">{pickLocalized(b.name, locale)}</h2>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-semibold">
                    {t[b.status]}
                  </span>
                </div>
                <p className="text-sm text-slate-600">{pickLocalized(b.description, locale)}</p>
                <div className="flex items-center gap-4 pt-2 text-sm">
                  <span className="font-bold text-teal-700">
                    {b.bundlePrice} {t.egp}
                  </span>
                  {b.compareAtPrice && (
                    <span className="line-through text-slate-400">
                      {b.compareAtPrice} {t.egp}
                    </span>
                  )}
                  <span className="text-xs text-slate-600">
                    {locale === 'ar' ? `المتاح من المخزون: ${b.availableStock}` : `Derived stock: ${b.availableStock}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
