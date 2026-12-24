'use client';

import { useEffect, useRef, useState, type MouseEvent, type WheelEvent } from 'react';

const LIGHTBOX_EVENT = 'hagaty:open-lightbox';

export function openImageLightbox(src: string, alt = '') {
  if (typeof window === 'undefined' || !src) return;
  window.dispatchEvent(
    new CustomEvent(LIGHTBOX_EVENT, { detail: { src, alt } }),
  );
}

export function GlobalImageLightbox() {
  const [image, setImage] = useState<{ src: string; alt: string } | null>(null);
  const [closing, setClosing] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  function resetView() {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }

  function close() {
    setClosing(true);
    window.setTimeout(() => {
      setImage(null);
      setClosing(false);
      resetView();
    }, 210);
  }

  useEffect(() => {
    function onCustomOpen(e: Event) {
      const detail = (e as CustomEvent<{ src?: string; alt?: string }>).detail;
      if (detail?.src) {
        setImage({ src: detail.src, alt: detail.alt ?? '' });
        resetView();
      }
    }

    // Automatically open Lightbox when clicking any standalone <img> (outside <a href>)
    function onDocClick(e: globalThis.MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (!target || target.tagName !== 'IMG') return;
      const img = target as HTMLImageElement;
      if (img.dataset.noLightbox === 'true') return;
      if (img.closest('[data-lightbox-modal="true"]')) return;

      // If image is inside an anchor link (like a product card), let navigation work
      // unless the image explicitly opted in with data-lightbox="true"
      const parentLink = img.closest('a[href]');
      if (parentLink && img.dataset.lightbox !== 'true') return;

      const src = img.currentSrc || img.src;
      if (!src) return;
      e.preventDefault();
      e.stopPropagation();
      setImage({ src, alt: img.alt || '' });
      resetView();
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
      if (e.key === '+' || e.key === '=') setScale((s) => Math.min(4, +(s + 0.5).toFixed(2)));
      if (e.key === '-') {
        setScale((s) => {
          const next = Math.max(1, +(s - 0.5).toFixed(2));
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      }
    }

    window.addEventListener(LIGHTBOX_EVENT, onCustomOpen);
    document.addEventListener('click', onDocClick, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(LIGHTBOX_EVENT, onCustomOpen);
      document.removeEventListener('click', onDocClick, true);
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!image) return null;

  function zoomBy(delta: number) {
    setScale((prev) => {
      const next = Math.min(4, Math.max(1, +(prev + delta).toFixed(2)));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 0.35 : -0.35);
  }

  function handleMouseDown(e: MouseEvent<HTMLDivElement>) {
    if (scale <= 1) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!dragging || scale <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.origX + dx,
      y: dragStartRef.current.origY + dy,
    });
  }

  function handleMouseUp() {
    setDragging(false);
  }

  function handleDoubleClick() {
    if (scale > 1) {
      resetView();
    } else {
      setScale(2.5);
    }
  }

  return (
    <div
      data-lightbox-modal="true"
      onClick={close}
      onWheel={handleWheel}
      className={`${closing ? 'hagaty-backdrop-exit' : 'hagaty-backdrop-enter'} fixed inset-0 z-[200] bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 select-none`}
    >
      {/* Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed top-4 inset-x-4 max-w-2xl mx-auto flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-700 text-white px-4 py-2 rounded-2xl shadow-xl z-10"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => zoomBy(-0.5)}
            disabled={scale <= 1}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 font-bold text-base"
            title="تصغير / Zoom Out"
          >
            −
          </button>
          <span className="text-xs font-mono font-bold min-w-[46px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomBy(0.5)}
            disabled={scale >= 4}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 font-bold text-base"
            title="تكبير / Zoom In"
          >
            +
          </button>
          <button
            type="button"
            onClick={resetView}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold"
          >
            إعادة ضبط / Reset
          </button>
        </div>

        <button
          type="button"
          onClick={close}
          className="w-8 h-8 rounded-lg bg-red-600/80 hover:bg-red-600 font-bold text-base"
          title="إغلاق / Close"
        >
          ×
        </button>
      </div>

      {/* Zoomable / Pannable Image Stage */}
      <div
        onClick={(e) => e.stopPropagation()}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={(e) => {
          if (scale <= 1 || e.touches.length !== 1) return;
          const touch = e.touches[0]!;
          setDragging(true);
          dragStartRef.current = {
            x: touch.clientX,
            y: touch.clientY,
            origX: offset.x,
            origY: offset.y,
          };
        }}
        onTouchMove={(e) => {
          if (!dragging || scale <= 1 || e.touches.length !== 1) return;
          const touch = e.touches[0]!;
          setOffset({
            x: dragStartRef.current.origX + (touch.clientX - dragStartRef.current.x),
            y: dragStartRef.current.origY + (touch.clientY - dragStartRef.current.y),
          });
        }}
        onTouchEnd={() => setDragging(false)}
        onDoubleClick={handleDoubleClick}
        className={`relative max-w-[94vw] max-h-[80vh] overflow-hidden rounded-2xl flex items-center justify-center touch-none ${
          scale > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.src}
          alt={image.alt}
          data-no-lightbox="true"
          draggable={false}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: dragging ? 'none' : 'transform 150ms ease-out',
          }}
          className="max-w-[90vw] max-h-[80vh] object-contain rounded-xl shadow-2xl"
        />
      </div>

      <div className="fixed bottom-4 text-xs text-slate-300 bg-slate-900/75 px-3.5 py-1.5 rounded-full">
        {image.alt ? `${image.alt} • ` : ''}
        اسكرول أو دبل كليك للتكبير حتى 400% واسحب للتحرك داخل التفاصيل
      </div>
    </div>
  );
}
