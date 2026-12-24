import { ImageResponse } from 'next/og';

export const size = {
  width: 192,
  height: 192,
};
export const contentType = 'image/png';

/**
 * Generates a crisp 192x192 PNG favicon (multiple of 48px, 100% compliant with Google Search Favicon guidelines).
 */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 55%, #115e59 100%)',
          borderRadius: 48,
        }}
      >
        <svg
          width="138"
          height="138"
          viewBox="0 0 88 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M32 34V30C32 23.3726 37.3726 18 44 18C50.6274 18 56 23.3726 56 30V34"
            stroke="#ffffff"
            strokeWidth="5"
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
            strokeWidth="4.2"
          />
          <path
            d="M44 41.5L46.1 47.4L52 49.5L46.1 51.6L44 57.5L41.9 51.6L36 49.5L41.9 47.4L44 41.5Z"
            fill="#fbbf24"
          />
          <circle cx="55.5" cy="42.5" r="2.6" fill="#fde68a" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
