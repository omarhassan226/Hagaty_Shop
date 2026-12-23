import type {
  ContentPageDto,
  Locale,
  PublicBundleDto,
  PublicCategoryDto,
  PublicProductDto,
} from '@hagaty/shared-types';

const SERVER_API_URL =
  process.env.INTERNAL_API_URL ||
  `http://127.0.0.1:${process.env.API_PORT || '4000'}/api/v1`;

export const API_URL =
  typeof window === 'undefined'
    ? SERVER_API_URL
    : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export function isValidLocale(val: string): val is Locale {
  return val === 'ar' || val === 'en';
}

export async function apiGet<T>(
  path: string,
  revalidate = 60,
): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      next: { revalidate },
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.success) return null;
    return json.data as T;
  } catch {
    return null;
  }
}

export const getPublicCategories = () =>
  apiGet<PublicCategoryDto[]>('/categories', 60);

export const getPublicCategoryBySlug = (slug: string) =>
  apiGet<{ category?: PublicCategoryDto; redirectToSlug?: string }>(
    `/categories/${encodeURIComponent(slug)}`,
    60,
  );

export const getPublicProducts = (params = '') =>
  apiGet<{
    items: PublicProductDto[];
    counts?: { all: number; inStock: number; soldOut: number };
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/products${params ? `?${params}` : ''}`, 30);

export const getPublicProductBySlug = (slug: string) =>
  apiGet<{
    product?: PublicProductDto;
    relatedProducts?: PublicProductDto[];
    redirectToSlug?: string;
  }>(`/products/${encodeURIComponent(slug)}`, 30);

export const searchPublicProducts = (q: string, extraParams = '') =>
  apiGet<{
    items: PublicProductDto[];
    counts?: { all: number; inStock: number; soldOut: number };
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/search?q=${encodeURIComponent(q)}${extraParams ? `&${extraParams}` : ''}`, 0);

export const getPublicBundles = () => apiGet<PublicBundleDto[]>('/bundles', 60);

export const getPublicBundleBySlug = (slug: string) =>
  apiGet<{ bundle?: PublicBundleDto; redirectToSlug?: string }>(
    `/bundles/${encodeURIComponent(slug)}`,
    60,
  );

export const getPublicContentPage = (slug: string) =>
  apiGet<ContentPageDto>(`/pages/${encodeURIComponent(slug)}`, 300);

export function buildAlternates(pathWithoutLocale: string) {
  const clean = pathWithoutLocale.startsWith('/')
    ? pathWithoutLocale
    : `/${pathWithoutLocale}`;
  const suffix = clean === '/' ? '' : clean;
  return {
    canonical: `${SITE_URL}/ar${suffix}`,
    languages: {
      ar: `${SITE_URL}/ar${suffix}`,
      en: `${SITE_URL}/en${suffix}`,
      'x-default': `${SITE_URL}/ar${suffix}`,
    },
  };
}
