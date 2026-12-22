'use client';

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
      className="absolute top-2.5 end-2.5 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-sm border border-slate-200 flex items-center justify-center text-xs transition-transform hover:scale-110"
    >
      🔍
    </button>
  );
}
