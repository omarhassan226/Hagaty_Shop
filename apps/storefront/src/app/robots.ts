import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return {
    rules: {
      userAgent: '*',
      allow: ['/ar', '/en'],
      disallow: [
        '/ar/cart',
        '/ar/checkout',
        '/ar/track',
        '/ar/account',
        '/ar/search',
        '/en/cart',
        '/en/checkout',
        '/en/track',
        '/en/account',
        '/en/search',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
