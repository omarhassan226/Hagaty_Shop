'use client';

import { useState, type ChangeEvent } from 'react';
import { API_URL } from '../lib/api';
import { Spinner } from './Spinner';

export function AdminImageUploader({
  folder,
  value,
  onChange,
  label,
}: {
  folder: 'products' | 'categories' | 'bundles';
  value: string;
  onChange: (url: string) => void;
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${API_URL}/admin/uploads/image?folder=${folder}`, {
        method: 'POST',
        credentials: 'include',
        body: form,
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'فشل رفع الصورة');
        return;
      }
      onChange(json.data.url);
    } catch {
      setError('تعذر الاتصال بالخادم أثناء الرفع');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-semibold text-slate-700">{label}</label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="Preview" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute top-0.5 end-0.5 bg-red-600 text-white w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center"
            >
              ×
            </button>
          </div>
        ) : (
          <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[11px] text-slate-400 shrink-0">
            صورة
          </div>
        )}

        <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2">
          {uploading && <Spinner size="sm" />}
          <span>{uploading ? 'جاري الرفع...' : 'رفع صورة من جهازك'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFile}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
