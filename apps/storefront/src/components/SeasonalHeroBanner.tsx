'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowDownRight,
  Bot,
  CloudRain,
  CreditCard,
  Gift,
  Sparkles,
  Sun,
  Truck,
} from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { HagatyBrandMark } from './HagatyBrandMark';

type SeasonMode = 'winter' | 'summer';

// Deterministic winter rain streaks (silky falling rain)
const RAINDROPS = [
  { left: '4%', height: 42, delay: '0s', duration: '1.5s', opacity: 0.55 },
  { left: '9%', height: 28, delay: '0.7s', duration: '1.8s', opacity: 0.4 },
  { left: '15%', height: 52, delay: '0.2s', duration: '1.35s', opacity: 0.65 },
  { left: '21%', height: 34, delay: '1.1s', duration: '1.7s', opacity: 0.45 },
  { left: '27%', height: 48, delay: '0.45s', duration: '1.45s', opacity: 0.6 },
  { left: '34%', height: 30, delay: '1.3s', duration: '1.9s', opacity: 0.35 },
  { left: '41%', height: 56, delay: '0.15s', duration: '1.3s', opacity: 0.7 },
  { left: '48%', height: 36, delay: '0.9s', duration: '1.65s', opacity: 0.5 },
  { left: '55%', height: 46, delay: '0.35s', duration: '1.5s', opacity: 0.6 },
  { left: '62%', height: 32, delay: '1.4s', duration: '1.85s', opacity: 0.4 },
  { left: '69%', height: 54, delay: '0.55s', duration: '1.4s', opacity: 0.65 },
  { left: '76%', height: 38, delay: '1.05s', duration: '1.75s', opacity: 0.5 },
  { left: '83%', height: 48, delay: '0.25s', duration: '1.45s', opacity: 0.6 },
  { left: '89%', height: 30, delay: '1.2s', duration: '1.8s', opacity: 0.45 },
  { left: '95%', height: 44, delay: '0.65s', duration: '1.55s', opacity: 0.55 },
  { left: '12%', height: 38, delay: '1.6s', duration: '1.6s', opacity: 0.45 },
  { left: '44%', height: 40, delay: '1.8s', duration: '1.5s', opacity: 0.5 },
  { left: '72%', height: 34, delay: '1.5s', duration: '1.7s', opacity: 0.45 },
];

// Glistening glass dew droplets on the winter backdrop
const DEWDROPS = [
  { left: '7%', top: '22%', size: 10, delay: '0s' },
  { left: '16%', top: '72%', size: 14, delay: '1.2s' },
  { left: '29%', top: '16%', size: 8, delay: '2.1s' },
  { left: '39%', top: '80%', size: 12, delay: '0.8s' },
  { left: '53%', top: '26%', size: 9, delay: '1.7s' },
  { left: '66%', top: '76%', size: 15, delay: '0.4s' },
  { left: '78%', top: '19%', size: 11, delay: '2.5s' },
  { left: '88%', top: '64%', size: 13, delay: '1.1s' },
  { left: '93%', top: '30%', size: 8, delay: '1.9s' },
];

const SUMMER_BOKEH = [
  { left: '8%', top: '18%', size: 54, delay: '0s', duration: '6.5s', color: 'rgba(253, 224, 71, 0.25)' },
  { left: '22%', top: '65%', size: 36, delay: '1.4s', duration: '5.8s', color: 'rgba(251, 191, 36, 0.28)' },
  { left: '38%', top: '22%', size: 28, delay: '0.7s', duration: '7.2s', color: 'rgba(94, 234, 212, 0.26)' },
  { left: '56%', top: '70%', size: 62, delay: '2.1s', duration: '6.8s', color: 'rgba(253, 230, 138, 0.22)' },
  { left: '72%', top: '20%', size: 44, delay: '0.5s', duration: '5.5s', color: 'rgba(251, 146, 60, 0.22)' },
  { left: '86%', top: '55%', size: 48, delay: '1.8s', duration: '6.4s', color: 'rgba(45, 212, 191, 0.26)' },
];

function detectDefaultSeason(): SeasonMode {
  const month = new Date().getMonth(); // 0=Jan .. 11=Dec
  return month >= 4 && month <= 9 ? 'summer' : 'winter';
}

export function SeasonalHeroBanner({ locale }: { locale: Locale }) {
  const sectionRef = useRef<HTMLElement>(null);
  const followerRef = useRef<HTMLDivElement>(null);
  const targetPos = useRef({ x: 0, y: 0, initialized: false });
  const currentPos = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);

  const [season, setSeason] = useState<SeasonMode>('winter');
  const [perkIndex, setPerkIndex] = useState(0);

  useEffect(() => {
    setSeason(detectDefaultSeason());
  }, []);

  // Zero-lag GPU-accelerated requestAnimationFrame lerp loop for the Sun / Misty Halo
  useEffect(() => {
    const section = sectionRef.current;
    const follower = followerRef.current;
    if (!section || !follower) return;

    const initPos = () => {
      const rect = section.getBoundingClientRect();
      if (!targetPos.current.initialized && rect.width > 0) {
        const startX = rect.width * 0.78;
        const startY = rect.height * 0.28;
        targetPos.current = { x: startX, y: startY, initialized: true };
        currentPos.current = { x: startX, y: startY };
        follower.style.transform = `translate3d(${startX}px, ${startY}px, 0) translate(-50%, -50%)`;
      }
    };

    initPos();

    const tick = () => {
      const dx = targetPos.current.x - currentPos.current.x;
      const dy = targetPos.current.y - currentPos.current.y;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        currentPos.current.x += dx * 0.14;
        currentPos.current.y += dy * 0.14;
        follower.style.transform = `translate3d(${currentPos.current.x.toFixed(1)}px, ${currentPos.current.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafIdRef.current) window.cancelAnimationFrame(rafIdRef.current);
    };
  }, [season]);

  function handlePointerMove(e: React.PointerEvent<HTMLElement>) {
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    targetPos.current = {
      x: Math.max(24, Math.min(rect.width - 24, e.clientX - rect.left)),
      y: Math.max(24, Math.min(rect.height - 24, e.clientY - rect.top)),
      initialized: true,
    };
  }

  const rotatingPerks =
    locale === 'ar'
      ? [
          'توصيل سريع لجميع محافظات مصر لحد باب البيت',
          'بوكس هدايا مخصص بخصم تلقائي حتى 15%',
          'الدفع عند الاستلام أو عبر إنستاباي وفودافون كاش',
        ]
      : [
          'Fast nationwide delivery across all of Egypt',
          'Custom Gift Box with up to 15% auto-discount',
          'Pay via COD, InstaPay, or Vodafone Cash',
        ];

  useEffect(() => {
    const id = window.setInterval(() => {
      setPerkIndex((prev) => (prev + 1) % rotatingPerks.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [rotatingPerks.length]);

  const isWinter = season === 'winter';
  const ArrowIcon = locale === 'ar' ? ArrowDownLeft : ArrowDownRight;

  const marqueeItems =
    locale === 'ar'
      ? [
          '✨ منتجات منتقاة بعناية وجودة مضمونة',
          '🚚 توصيل سريع لجميع محافظات مصر',
          '🎁 خصم تلقائي حتى 15% عند تصميم بوكس هديتك',
          '💳 الدفع عند الاستلام أو فودافون كاش وإنستاباي',
          '🤖 مستشار حاجاتي AI يرشحلك بالصورة والميزانية',
          '🔄 استبدال سهل ومرن خلال 48 ساعة',
        ]
      : [
          '✨ Handpicked Quality Products',
          '🚚 Fast Delivery Across All Egyptian Governorates',
          '🎁 Up to 15% Off Custom Gift Boxes',
          '💳 Cash on Delivery, Vodafone Cash & InstaPay',
          '🤖 HAGATY AI Visual & Gift Concierge',
          '🔄 Hassle-Free 48h Exchange',
        ];

  return (
    <>
      <section
        ref={sectionRef}
        onPointerMove={handlePointerMove}
        className={`relative overflow-hidden min-h-[420px] sm:min-h-[480px] lg:min-h-[540px] flex items-center transition-colors duration-700 ${
          isWinter
            ? 'bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white'
            : 'bg-gradient-to-br from-teal-900 via-teal-700 to-amber-600/90 text-white'
        }`}
      >
        {/* Zero-Lag GPU Mouse-Following Spotlight (Winter) / Golden Sun (Summer) */}
        <div
          ref={followerRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 will-change-transform"
        >
          {isWinter ? (
            <div
              className="w-72 h-72 rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(45, 212, 191, 0.24) 0%, rgba(56, 189, 248, 0.12) 50%, transparent 75%)',
              }}
            />
          ) : (
            <div className="relative w-72 h-72 flex items-center justify-center">
              {/* Outer warm golden lens flare */}
              <div
                className="absolute inset-0 rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(254, 240, 138, 0.42) 0%, rgba(251, 191, 36, 0.22) 45%, rgba(245, 158, 11, 0) 75%)',
                }}
              />
              {/* Glowing Sun Core + Rotating Sunbeams */}
              <div className="relative w-24 h-24 flex items-center justify-center">
                <div
                  className="hagaty-sun-rays absolute inset-0 rounded-full opacity-55"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(254, 240, 138, 0.65) 0deg 10deg, transparent 10deg 30deg)',
                    maskImage: 'radial-gradient(circle, transparent 36%, black 42%, transparent 72%)',
                    WebkitMaskImage:
                      'radial-gradient(circle, transparent 36%, black 42%, transparent 72%)',
                  }}
                />
                <div
                  className="w-12 h-12 rounded-full shadow-[0_0_45px_14px_rgba(253,224,71,0.55)]"
                  style={{
                    background:
                      'radial-gradient(circle at 35% 35%, #fffbeb 0%, #fde047 50%, #f59e0b 100%)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Ambient Moving Aurora Orb */}
        <div
          aria-hidden="true"
          className={`hagaty-aurora absolute -top-24 -start-20 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
            isWinter ? 'bg-teal-500/20' : 'bg-amber-300/30'
          }`}
        />

        {/* Seasonal Live Particles: Winter Rain + Dewdrops vs Summer Bokeh */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          {isWinter ? (
            <>
              {RAINDROPS.map((drop, i) => (
                <span
                  key={`rain-${i}`}
                  className="hagaty-raindrop"
                  style={{
                    left: drop.left,
                    height: `${drop.height}px`,
                    animationDelay: drop.delay,
                    animationDuration: drop.duration,
                    opacity: drop.opacity,
                  }}
                />
              ))}
              {DEWDROPS.map((dew, i) => (
                <span
                  key={`dew-${i}`}
                  className="hagaty-dewdrop"
                  style={{
                    left: dew.left,
                    top: dew.top,
                    width: `${dew.size}px`,
                    height: `${dew.size}px`,
                    animationDelay: dew.delay,
                  }}
                />
              ))}
            </>
          ) : (
            SUMMER_BOKEH.map((orb, i) => (
              <span
                key={`bokeh-${i}`}
                className="hagaty-bokeh blur-sm"
                style={{
                  left: orb.left,
                  top: orb.top,
                  width: orb.size,
                  height: orb.size,
                  background: orb.color,
                  animationDelay: orb.delay,
                  animationDuration: orb.duration,
                }}
              />
            ))
          )}
        </div>

        {/* Hero Content */}
        <div className="hagaty-container relative z-10 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Main Copy & Actions */}
            <div className="lg:col-span-7 space-y-5 text-center lg:text-start">
              {/* Top Row: Seasonal Badge + Interactive Winter/Summer Switcher */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full border backdrop-blur-md ${
                    isWinter
                      ? 'bg-cyan-400/15 border-cyan-300/30 text-cyan-100'
                      : 'bg-amber-300/20 border-amber-200/40 text-amber-100'
                  }`}
                >
                  {isWinter ? (
                    <CloudRain className="w-3.5 h-3.5 text-cyan-300" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-300 animate-spin" style={{ animationDuration: '12s' }} />
                  )}
                  <span>
                    {isWinter
                      ? locale === 'ar'
                        ? 'أجواء الشتاء والمطر الدافئ • تشكيلة مميزة'
                        : 'Cozy Rainy Winter • Curated Picks'
                      : locale === 'ar'
                        ? 'شمس الصيف • حرّك الماوس واستمتع بالأجواء'
                        : 'Golden Summer • Move your mouse to guide the sun'}
                  </span>
                </span>

                {/* Interactive Season Toggle Pill */}
                <div className="inline-flex items-center bg-black/25 backdrop-blur-md border border-white/15 rounded-full p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSeason('winter')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all ${
                      isWinter
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <CloudRain className="w-3 h-3 text-cyan-600" />
                    <span>{locale === 'ar' ? 'شتاء' : 'Winter'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeason('summer')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all ${
                      !isWinter
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Sun className="w-3 h-3" />
                    <span>{locale === 'ar' ? 'صيف' : 'Summer'}</span>
                  </button>
                </div>
              </div>

              {/* Crisp, Balanced Luxury Headline */}
              <h1 className="text-2xl sm:text-4xl font-extrabold leading-snug tracking-tight">
                {locale === 'ar' ? (
                  <>
                    تفاصيل صغيرة تفرق في يومك،{' '}
                    <span
                      className={`bg-clip-text text-transparent bg-gradient-to-l ${
                        isWinter
                          ? 'from-teal-300 via-cyan-200 to-amber-300'
                          : 'from-amber-200 via-yellow-100 to-teal-200'
                      }`}
                    >
                      مختارة لك بعناية
                    </span>
                  </>
                ) : (
                  <>
                    Everyday Essentials,{' '}
                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-teal-200 via-amber-200 to-yellow-100">
                      Curated with Luxury
                    </span>
                  </>
                )}
              </h1>

              {/* Rotating Live Perk Ticker Pill */}
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 backdrop-blur-md rounded-full px-4 py-1.5 text-xs sm:text-sm text-teal-50 font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <span key={perkIndex} className="hagaty-fade-in-up">
                  {rotatingPerks[perkIndex]}
                </span>
              </div>

              {/* High-Converting Action Buttons with Glossy Shine Sweep */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                <a
                  href="#featured-products"
                  className="hagaty-btn-shine inline-flex items-center gap-2 bg-white text-slate-900 hover:bg-amber-300 font-extrabold text-sm px-6 py-3 rounded-2xl shadow-lg hover:shadow-xl transition-all hover:-translate-y-0.5"
                >
                  <span>{locale === 'ar' ? 'تسوّق المختارات الآن' : 'Shop Featured'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </a>
                <Link
                  href={`/${locale}/build-bundle`}
                  className="inline-flex items-center gap-2 bg-white/12 hover:bg-white/20 border border-white/25 backdrop-blur-md text-white font-bold text-sm px-5 py-3 rounded-2xl transition-all hover:-translate-y-0.5"
                >
                  <Gift className="w-4 h-4 text-amber-300" />
                  <span>{locale === 'ar' ? 'صمّم بوكس هديتك (-15%)' : 'Build Gift Box (-15%)'}</span>
                </Link>
              </div>
            </div>

            {/* Stationary Luxury Glass Cards (Fixed & Rock-Solid) */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3 relative">
              <Link
                href={`/${locale}/ai-concierge`}
                className="col-span-2 bg-white/10 hover:bg-white/15 backdrop-blur-xl border border-white/20 rounded-3xl p-4 flex items-center gap-3.5 transition-colors shadow-xl"
              >
                <HagatyBrandMark className="w-12 h-12 drop-shadow-md" />
                <div className="flex-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                    <Bot className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'تجربة حصرية بالذكاء الاصطناعي' : 'AI Powered'}</span>
                  </div>
                  <div className="font-extrabold text-sm sm:text-base text-white truncate">
                    {locale === 'ar' ? 'مستشار حاجاتي الذكي' : 'HAGATY AI Stylist'}
                  </div>
                  <div className="text-xs text-slate-200/80 truncate">
                    {locale === 'ar' ? 'ارفع صورة أو اكتب ميزانيتك ويرشحلك فورًا' : 'Upload a photo or share your budget'}
                  </div>
                </div>
              </Link>

              <div className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-3.5 space-y-1.5 shadow-lg">
                <span className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </span>
                <div className="font-bold text-xs sm:text-sm text-white">
                  {locale === 'ar' ? 'شحن لكل المحافظات' : 'Nationwide Shipping'}
                </div>
                <div className="text-[11px] text-slate-200/80">
                  {locale === 'ar' ? 'توصيل سريع لكل مصر' : 'All 27 Egyptian governorates'}
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-3.5 space-y-1.5 shadow-lg">
                <span className="w-8 h-8 rounded-xl bg-teal-400/20 text-teal-200 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </span>
                <div className="font-bold text-xs sm:text-sm text-white">
                  {locale === 'ar' ? 'دفع مرن وآمن' : 'Flexible Payments'}
                </div>
                <div className="text-[11px] text-slate-200/80">
                  {locale === 'ar' ? 'كاش • فودافون • إنستاباي' : 'COD • Vodafone • InstaPay'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Infinite Smooth Luxury Marquee Strip */}
      <div className="hagaty-marquee-wrap bg-slate-950 text-teal-100 border-y border-teal-900/60 py-2.5 overflow-hidden select-none">
        <div className="hagaty-marquee-track items-center gap-8 text-xs sm:text-sm font-semibold">
          {[...marqueeItems, ...marqueeItems].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-2 whitespace-nowrap px-4">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
