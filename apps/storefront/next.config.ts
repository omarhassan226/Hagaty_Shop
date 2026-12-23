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
      { protocol: 'http', hostname: 'localhost', port: '4000', pathname: '/uploads/**' },
    ],
  },
};

export default nextConfig;
