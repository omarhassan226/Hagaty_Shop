import { ImageResponse } from 'next/og';

export const alt = 'حاجاتي HAGATY — متجر منتجات منتقاة وهدايا في مصر';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

/**
 * Generates a luxury 1200x630 OpenGraph social preview card for Google, WhatsApp, Facebook & X.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #020617 0%, #115e59 55%, #0f766e 100%)',
          color: '#ffffff',
          padding: 60,
          gap: 28,
        }}
      >
        <div
          style={{
            width: 150,
            height: 150,
            borderRadius: 40,
            background: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 55%, #115e59 100%)',
            border: '3px solid rgba(255,255,255,0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
          }}
        >
          <svg
            width="104"
            height="104"
            viewBox="0 0 88 88"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M32 34V30C32 23.3726 37.3726 18 44 18C50.6274 18 56 23.3726 56 30V34"
              stroke="#ffffff"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <rect
              x="24"
              y="34"
              width="40"
              height="34"
              rx="10"
              fill="rgba(255,255,255,0.16)"
              stroke="#ffffff"
              strokeWidth="4"
            />
            <path
              d="M44 41.5L46.1 47.4L52 49.5L46.1 51.6L44 57.5L41.9 51.6L36 49.5L41.9 47.4L44 41.5Z"
              fill="#fbbf24"
            />
            <circle cx="55.5" cy="42.5" r="2.5" fill="#fde68a" />
          </svg>
        </div>

        <div
          style={{
            fontSize: 72,
            fontWeight: 900,
            letterSpacing: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <span>HAGATY</span>
        </div>

        <div
          style={{
            fontSize: 30,
            color: '#ccfbf1',
            fontWeight: 600,
          }}
        >
          Curated Lifestyle, Beauty & Luxury Gift Boxes • Egypt
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            background: 'rgba(255,255,255,0.12)',
            border: '1px solid rgba(255,255,255,0.22)',
            borderRadius: 999,
            padding: '12px 28px',
            fontSize: 22,
            color: '#fde68a',
            fontWeight: 700,
          }}
        >
          <span>hagaty.shop</span>
          <span>•</span>
          <span>COD • Vodafone Cash • InstaPay</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
