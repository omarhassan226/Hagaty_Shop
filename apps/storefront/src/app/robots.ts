import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://hagaty.shop').replace(/\/$/, '');
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/ar', '/en'],
      disallow: [
        '/ar/cart',
        '/ar/checkout',
        '/ar/track',
        '/ar/account',
        '/ar/search',
        '/ar/login',
        '/ar/register',
        '/en/cart',
        '/en/checkout',
        '/en/track',
        '/en/account',
        '/en/search',
        '/en/login',
        '/en/register',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
