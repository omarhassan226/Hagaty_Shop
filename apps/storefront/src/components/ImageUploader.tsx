'use client';

import { useState, type ChangeEvent } from 'react';
import { Spinner } from './Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function StoreImageUploader({
  folder,
  value,
  onChange,
  label,
  buttonText,
  rounded = false,
}: {
  folder: 'avatars' | 'orders';
  value: string;
  onChange: (url: string) => void;
  label?: string;
  buttonText?: string;
  rounded?: boolean;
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
      const res = await fetch(`${API_URL}/uploads/image?folder=${folder}`, {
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
      setError('تعذر رفع الصورة، حاول مرة أخرى');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-bold text-slate-700">{label}</label>
      )}
      <div className="flex items-center gap-3">
        {value ? (
          <div
            className={`relative w-14 h-14 overflow-hidden border border-slate-200 bg-slate-50 shrink-0 ${
              rounded ? 'rounded-full' : 'rounded-xl'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="Uploaded" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute top-0 end-0 bg-red-600 text-white w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center"
            >
              ×
            </button>
          </div>
        ) : (
          <div
            className={`w-14 h-14 border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400 shrink-0 ${
              rounded ? 'rounded-full' : 'rounded-xl'
            }`}
          >
            📷
          </div>
        )}

        <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2">
          {uploading && <Spinner size="sm" />}
          <span>{uploading ? 'جاري الرفع...' : buttonText || 'رفع صورة'}</span>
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
