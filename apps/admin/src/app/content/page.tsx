'use client';

import { useEffect, useState } from 'react';
import type { ContentPageDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { AdminAiAutofillBar } from '../../components/AdminAiAutofillBar';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

export default function AdminContentPage() {
  const { locale, t } = useAdminLocale();
  const [pages, setPages] = useState<ContentPageDto[]>([]);
  const [selected, setSelected] = useState<ContentPageDto | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<ContentPageDto[]>('/admin/content').then((r) => {
      if (r.ok && r.data) {
        setPages(r.data);
        if (r.data[0]) setSelected(r.data[0]);
      }
    });
  }, []);

  async function handleSave() {
    if (!selected) return;
    setSavedMsg(null);
    const res = await adminFetch<ContentPageDto>('/admin/content', {
      method: 'PUT',
      body: JSON.stringify({
        slug: selected.slug,
        title: selected.title,
        body: selected.body,
        isPublished: selected.isPublished,
      }),
    });
    if (res.ok && res.data) {
      setPages((prev) => prev.map((p) => (p.slug === res.data!.slug ? res.data! : p)));
      setSavedMsg(locale === 'ar' ? 'تم الحفظ بنجاح' : 'Saved successfully');
    }
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-6 max-w-5xl">
          <h1 className="text-2xl font-bold text-slate-900">{t.content}</h1>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-1">
              {pages.map((p) => (
                <button
                  key={p.slug}
                  onClick={() => {
                    setSelected(p);
                    setSavedMsg(null);
                  }}
                  className={`w-full text-start px-3 py-2 rounded-xl text-sm font-semibold ${
                    selected?.slug === p.slug
                      ? 'bg-teal-50 text-teal-800'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {p.slug}
                </button>
              ))}
            </div>

            {selected && (
              <div className="md:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <AdminAiAutofillBar
                  entityType="content"
                  context={{ slug: selected.slug, currentTitleAr: selected.title.ar }}
                  placeholderAr={`اكتب تعليمات لتوليد أو تحسين صفحة "${selected.slug}" بالعربي والإنجليزي`}
                  placeholderEn={`Instructions to draft or improve the "${selected.slug}" policy page`}
                  onGenerated={(f) => {
                    setSelected((prev) =>
                      prev
                        ? {
                            ...prev,
                            title: {
                              ar: typeof f.titleAr === 'string' && f.titleAr ? f.titleAr : prev.title.ar,
                              en: typeof f.titleEn === 'string' && f.titleEn ? f.titleEn : prev.title.en,
                            },
                            body: {
                              ar: typeof f.bodyAr === 'string' && f.bodyAr ? f.bodyAr : prev.body.ar,
                              en: typeof f.bodyEn === 'string' && f.bodyEn ? f.bodyEn : prev.body.en,
                            },
                          }
                        : prev,
                    );
                  }}
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">العنوان عربي</label>
                    <input
                      value={selected.title.ar}
                      onChange={(e) =>
                        setSelected({ ...selected, title: { ...selected.title, ar: e.target.value } })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">English Title</label>
                    <input
                      dir="ltr"
                      value={selected.title.en ?? ''}
                      onChange={(e) =>
                        setSelected({ ...selected, title: { ...selected.title, en: e.target.value } })
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">المحتوى عربي</label>
                  <textarea
                    rows={5}
                    value={selected.body.ar}
                    onChange={(e) =>
                      setSelected({ ...selected, body: { ...selected.body, ar: e.target.value } })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">English Body</label>
                  <textarea
                    rows={5}
                    dir="ltr"
                    value={selected.body.en ?? ''}
                    onChange={(e) =>
                      setSelected({ ...selected, body: { ...selected.body, en: e.target.value } })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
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
        </div>
      )}
    </AdminShell>
  );
}
