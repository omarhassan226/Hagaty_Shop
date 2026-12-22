'use client';

import { useState } from 'react';
import { Bot, Sparkles } from 'lucide-react';
import type { AdminAiAutofillResponseDto, AdminAiEntityType } from '@hagaty/shared-types';
import { adminFetch } from '../lib/api';
import { useAdminLocale } from '../lib/i18n';
import { Spinner } from './Spinner';

export function AdminAiAutofillBar({
  entityType,
  imageUrl,
  context,
  placeholderAr,
  placeholderEn,
  onGenerated,
}: {
  entityType: AdminAiEntityType;
  imageUrl?: string;
  context?: Record<string, unknown>;
  placeholderAr: string;
  placeholderEn: string;
  onGenerated: (fields: Record<string, unknown>, meta: AdminAiAutofillResponseDto) => void;
}) {
  const { locale } = useAdminLocale();
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    setNote(null);
    const res = await adminFetch<AdminAiAutofillResponseDto>('/admin/ai/autofill', {
      method: 'POST',
      body: JSON.stringify({
        entityType,
        prompt: prompt.trim(),
        locale,
        imageUrl: imageUrl || undefined,
        context,
      }),
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(
        res.error ||
          (locale === 'ar' ? 'تعذر توليد البيانات بالذكاء الاصطناعي' : 'AI generation failed'),
      );
      return;
    }
    onGenerated(res.data.fields, res.data);
    setNote(res.data.notes || null);
  }

  return (
    <div className="rounded-2xl bg-gradient-to-r from-slate-950 via-teal-950 to-slate-900 text-white p-3.5 sm:p-4 space-y-2.5 border border-teal-800/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
          <Bot className="w-4 h-4" />
          <span>
            {locale === 'ar'
              ? 'مساعد Gemini AI — تعبئة تلقائية بضغطة زر'
              : 'Gemini AI Assistant — 1-Click Auto-Fill'}
          </span>
        </div>
        {imageUrl && (
          <span className="text-[11px] bg-teal-500/20 text-teal-200 px-2 py-0.5 rounded-full font-semibold">
            {locale === 'ar' ? '✨ سيحلل الصورة المرفوعة تلقائيًا' : '✨ Will analyze uploaded photo'}
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={locale === 'ar' ? placeholderAr : placeholderEn}
          className="flex-1 rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
        />
        <button
          type="button"
          disabled={loading}
          onClick={handleGenerate}
          className="bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
        >
          {loading ? <Spinner size="sm" /> : <Sparkles className="w-4 h-4" />}
          <span>
            {loading
              ? locale === 'ar' ? 'جاري التوليد...' : 'Generating...'
              : locale === 'ar' ? 'تعبئة ذكية بالـ AI' : 'Auto-Fill with AI'}
          </span>
        </button>
      </div>

      {note && <p className="text-[11px] text-emerald-300 font-medium">{note}</p>}
      {error && <p className="text-[11px] text-rose-300 font-medium">{error}</p>}
    </div>
  );
}
