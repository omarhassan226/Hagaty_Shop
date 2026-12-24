import type { MetadataRoute } from 'next';
import { apiGet, SITE_URL } from '../lib/api';

interface SitemapData {
  products: Array<{ slug: string; updatedAt?: string }>;
  categories: Array<{ slug: string; updatedAt?: string }>;
  bundles: Array<{ slug: string; updatedAt?: string }>;
  pages: Array<{ slug: string; updatedAt?: string }>;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await apiGet<SitemapData>('/sitemap-data', 300);
  const locales = ['ar', 'en'] as const;
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    const isPrimary = locale === 'ar';

    entries.push({
      url: `${SITE_URL}/${locale}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: isPrimary ? 1.0 : 0.9,
    });

    // High-value interactive shopping pages
    for (const staticPath of ['/build-bundle', '/ai-concierge', '/finder', '/contact']) {
      entries.push({
        url: `${SITE_URL}/${locale}${staticPath}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: isPrimary ? 0.85 : 0.75,
      });
    }

    for (const c of data?.categories ?? []) {
      entries.push({
        url: `${SITE_URL}/${locale}/category/${c.slug}`,
        lastModified: c.updatedAt ? new Date(c.updatedAt) : new Date(),
        changeFrequency: 'daily',
        priority: isPrimary ? 0.9 : 0.8,
      });
    }
    for (const p of data?.products ?? []) {
      entries.push({
        url: `${SITE_URL}/${locale}/products/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: 'daily',
        priority: isPrimary ? 0.9 : 0.8,
      });
    }
    for (const b of data?.bundles ?? []) {
      entries.push({
        url: `${SITE_URL}/${locale}/gifts/${b.slug}`,
        lastModified: b.updatedAt ? new Date(b.updatedAt) : new Date(),
        changeFrequency: 'weekly',
        priority: isPrimary ? 0.85 : 0.75,
      });
    }
    for (const pg of data?.pages ?? []) {
      entries.push({
        url: `${SITE_URL}/${locale}/pages/${pg.slug}`,
        lastModified: pg.updatedAt ? new Date(pg.updatedAt) : new Date(),
        changeFrequency: 'monthly',
        priority: 0.3,
      });
    }
  }

  return entries;
}
