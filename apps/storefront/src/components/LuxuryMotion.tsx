'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

/**
 * Luxury scroll-triggered reveal wrapper using IntersectionObserver.
 * Gently fades and glides elements upward as the user scrolls, with staggered delay support.
 */
export function ScrollReveal({
  children,
  delayMs = 0,
  className = '',
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === 'undefined' ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.06 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
        visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-[0.985]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Luxury lazy-loading image with a pearl-teal shimmer placeholder that dissolves smoothly
 * once loaded, plus optional desktop second-image crossfade on card hover.
 */
export function LuxuryLazyImage({
  src,
  alt,
  hoverSrc,
  hoverAlt,
  sizes,
}: {
  src: string;
  alt: string;
  hoverSrc?: string;
  hoverAlt?: string;
  sizes: string;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 hagaty-shimmer z-[1] pointer-events-none"
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        loading="lazy"
        sizes={sizes}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`object-cover hagaty-img-zoom ${
          loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
        } ${
          hoverSrc
            ? 'lg:group-hover:opacity-0 group-hover:scale-105'
            : 'group-hover:scale-110'
        }`}
      />
      {hoverSrc && (
        <Image
          src={hoverSrc}
          alt={hoverAlt || alt}
          fill
          loading="lazy"
          sizes={sizes}
          className="hidden lg:block object-cover hagaty-img-zoom opacity-0 lg:group-hover:opacity-100 lg:group-hover:scale-110"
        />
      )}
    </>
  );
}
