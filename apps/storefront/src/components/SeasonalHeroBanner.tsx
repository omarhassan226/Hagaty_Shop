'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowDownRight,
  Bot,
  CreditCard,
  Gift,
  Snowflake,
  Sparkles,
  Sun,
  Truck,
} from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { HagatyBrandMark } from './HagatyBrandMark';

type SeasonMode = 'winter' | 'summer';

// Deterministic particle configs so SSR and client hydration match cleanly
const SNOWFLAKES = [
  { left: '4%', size: 12, delay: '0s', duration: '9s', opacity: 0.7 },
  { left: '11%', size: 8, delay: '2.1s', duration: '11s', opacity: 0.5 },
  { left: '18%', size: 14, delay: '0.8s', duration: '8.5s', opacity: 0.8 },
  { left: '26%', size: 9, delay: '3.4s', duration: '12s', opacity: 0.55 },
  { left: '34%', size: 13, delay: '1.5s', duration: '9.5s', opacity: 0.75 },
  { left: '43%', size: 7, delay: '4.2s', duration: '10.5s', opacity: 0.45 },
  { left: '51%', size: 15, delay: '0.4s', duration: '8.8s', opacity: 0.85 },
  { left: '60%', size: 10, delay: '2.7s', duration: '11.5s', opacity: 0.6 },
  { left: '68%', size: 13, delay: '1.2s', duration: '9.2s', opacity: 0.75 },
  { left: '76%', size: 8, delay: '3.9s', duration: '10.8s', opacity: 0.5 },
  { left: '84%', size: 14, delay: '0.6s', duration: '8.6s', opacity: 0.8 },
  { left: '92%', size: 10, delay: '2.4s', duration: '10.2s', opacity: 0.65 },
  { left: '15%', size: 6, delay: '5.1s', duration: '12.5s', opacity: 0.45 },
  { left: '48%', size: 11, delay: '4.8s', duration: '9.8s', opacity: 0.65 },
  { left: '79%', size: 7, delay: '5.5s', duration: '11.8s', opacity: 0.5 },
];

const SUMMER_BOKEH = [
  { left: '8%', top: '18%', size: 54, delay: '0s', duration: '6.5s', color: 'rgba(253, 224, 71, 0.25)' },
  { left: '22%', top: '65%', size: 36, delay: '1.4s', duration: '5.8s', color: 'rgba(251, 191, 36, 0.28)' },
  { left: '38%', top: '22%', size: 28, delay: '0.7s', duration: '7.2s', color: 'rgba(94, 234, 212, 0.26)' },
  { left: '56%', top: '70%', size: 62, delay: '2.1s', duration: '6.8s', color: 'rgba(253, 230, 138, 0.22)' },
  { left: '72%', top: '20%', size: 44, delay: '0.5s', duration: '5.5s', color: 'rgba(251, 146, 60, 0.22)' },
  { left: '86%', top: '55%', size: 48, delay: '1.8s', duration: '6.4s', color: 'rgba(45, 212, 191, 0.26)' },
  { left: '92%', top: '14%', size: 30, delay: '2.8s', duration: '7s', color: 'rgba(254, 240, 138, 0.3)' },
];

function detectDefaultSeason(): SeasonMode {
  const month = new Date().getMonth(); // 0=Jan .. 11=Dec
  return month >= 4 && month <= 9 ? 'summer' : 'winter';
}

export function SeasonalHeroBanner({ locale }: { locale: Locale }) {
  const [season, setSeason] = useState<SeasonMode>('winter');

  useEffect(() => {
    setSeason(detectDefaultSeason());
  }, []);

  const isWinter = season === 'winter';
  const ArrowIcon = locale === 'ar' ? ArrowDownLeft : ArrowDownRight;

  const marqueeItems =
    locale === 'ar'
      ? [
          '✨ منتجات منتقاة بعناية وجودة مضمونة',
          '🚚 توصيل سريع للإسماعيلية • السويس • بورسعيد',
          '🎁 خصم تلقائي حتى 15% عند تصميم بوكس هديتك',
          '💳 الدفع عند الاستلام أو فودافون كاش وإنستاباي',
          '🤖 مستشار حاجاتي AI يرشحلك بالصورة والميزانية',
          '🔄 استبدال سهل ومرن خلال 48 ساعة',
        ]
      : [
          '✨ Handpicked Quality Products',
          '🚚 Fast Delivery to Ismailia • Suez • Port Said',
          '🎁 Up to 15% Off Custom Gift Boxes',
          '💳 Cash on Delivery, Vodafone Cash & InstaPay',
          '🤖 HAGATY AI Visual & Gift Concierge',
          '🔄 Hassle-Free 48h Exchange',
        ];

  return (
    <>
      <section
        className={`relative overflow-hidden transition-colors duration-700 ${
          isWinter
            ? 'bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white'
            : 'bg-gradient-to-br from-teal-900 via-teal-700 to-amber-600/90 text-white'
        }`}
      >
        {/* Ambient Moving Aurora Orbs */}
        <div
          aria-hidden="true"
          className={`hagaty-aurora absolute -top-24 -start-20 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
            isWinter ? 'bg-teal-500/25' : 'bg-amber-300/35'
          }`}
        />
        <div
          aria-hidden="true"
          className={`hagaty-aurora absolute -bottom-24 -end-16 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
            isWinter ? 'bg-cyan-400/15' : 'bg-teal-300/25'
          }`}
          style={{ animationDelay: '2.5s' }}
        />

        {/* Seasonal Live Particles: Winter Snowflakes vs Summer Sun Bokeh */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          {isWinter
            ? SNOWFLAKES.map((flake, i) => (
                <span
                  key={i}
                  className="hagaty-snowflake text-cyan-100/80"
                  style={{
                    left: flake.left,
                    animationDelay: flake.delay,
                    animationDuration: flake.duration,
                    opacity: flake.opacity,
                  }}
                >
                  <Snowflake style={{ width: flake.size, height: flake.size }} />
                </span>
              ))
            : SUMMER_BOKEH.map((orb, i) => (
                <span
                  key={i}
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
              ))}
        </div>

        {/* Hero Content */}
        <div className="hagaty-container relative z-10 py-10 sm:py-14 lg:py-16">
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
                    <Snowflake className="w-3.5 h-3.5 text-cyan-300 animate-spin" style={{ animationDuration: '9s' }} />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-300 animate-spin" style={{ animationDuration: '12s' }} />
                  )}
                  <span>
                    {isWinter
                      ? locale === 'ar'
                        ? 'أجواء الشتاء الدافئ • تشكيلة مميزة'
                        : 'Cozy Winter Vibes • Curated Picks'
                      : locale === 'ar'
                        ? 'انتعاش الصيف • عروض مدن القناة'
                        : 'Golden Summer Breeze • Canal Offers'}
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
                    <Snowflake className="w-3 h-3 text-cyan-600" />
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

              {/* Crisp, Balanced Luxury Headline (not oversized!) */}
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

              <p className="text-sm sm:text-base text-slate-200/90 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                {locale === 'ar'
                  ? 'جمال وعناية بالشعر، تنظيم البيت، إكسسوارات وبوكسات هدايا فاخرة — بتوصيل سريع للإسماعيلية والسويس وبورسعيد.'
                  : 'Beauty, hair care, home organization & luxury gift boxes — delivered fast across Ismailia, Suez & Port Said.'}
              </p>

              {/* High-Converting Action Buttons */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                <a
                  href="#featured-products"
                  className="inline-flex items-center gap-2 bg-white text-slate-900 hover:bg-amber-300 font-extrabold text-sm px-5 py-3 rounded-2xl shadow-lg hover:shadow-xl transition-all hover:-translate-y-0.5"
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

            {/* Interactive Floating Showcase Cards */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3 relative">
              <Link
                href={`/${locale}/ai-concierge`}
                className="hagaty-float col-span-2 bg-white/10 hover:bg-white/15 backdrop-blur-xl border border-white/20 rounded-3xl p-4 flex items-center gap-3.5 transition-colors shadow-xl"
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

              <div className="hagaty-float-delayed bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-3.5 space-y-1.5 shadow-lg">
                <span className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </span>
                <div className="font-bold text-xs sm:text-sm text-white">
                  {locale === 'ar' ? 'شحن سريع للقناة' : 'Fast Canal Delivery'}
                </div>
                <div className="text-[11px] text-slate-200/80">
                  {locale === 'ar' ? 'خلال 24 – 48 ساعة فقط' : 'Within 24 – 48 hours'}
                </div>
              </div>

              <div
                className="hagaty-float bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-3.5 space-y-1.5 shadow-lg"
                style={{ animationDelay: '0.6s' }}
              >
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
