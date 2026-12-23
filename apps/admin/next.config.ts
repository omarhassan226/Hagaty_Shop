import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@hagaty/shared-types'],
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'api.hagaty.shop' },
      { protocol: 'https', hostname: '**.hagaty.shop' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
