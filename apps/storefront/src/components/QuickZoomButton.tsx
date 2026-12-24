'use client';

import { ZoomIn } from 'lucide-react';
import { openImageLightbox } from './GlobalImageLightbox';

export function QuickZoomButton({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  return (
    <button
      type="button"
      title="تكبير الصورة / Zoom"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openImageLightbox(src, alt);
      }}
      className="absolute top-2 end-2 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 hover:bg-white text-slate-800 shadow-sm border border-slate-200 flex items-center justify-center transition-transform hover:scale-110"
    >
      <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-primary" />
    </button>
  );
}
