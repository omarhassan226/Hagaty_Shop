import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { pickLocalized, type Locale } from '@hagaty/shared-types';
import {
  buildAlternates,
  getPublicCategories,
  getPublicContentPage,
} from '../../../../lib/api';
import { StoreFooter, StoreHeader } from '../../../../components/StoreChrome';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = await getPublicContentPage(slug);
  if (!page) return { title: 'HAGATY' };
  return {
    title: pickLocalized(page.seoTitle ?? page.title, locale),
    description: pickLocalized(page.seoDescription, locale),
    alternates: buildAlternates(`/pages/${page.slug}`),
  };
}

export default async function PolicyContentPage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const [page, categories] = await Promise.all([
    getPublicContentPage(slug),
    getPublicCategories(),
  ]);

  if (!page) {
    notFound();
  }

  return (
    <div className="flex-1 flex flex-col">
      <StoreHeader
        locale={locale}
        categories={categories ?? []}
        currentPath={`/pages/${page.slug}`}
      />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-10">
        <article className="bg-surface border border-slate-200 rounded-3xl p-6 sm:p-10 space-y-4">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {pickLocalized(page.title, locale)}
          </h1>
          <div className="text-slate-700 leading-8 whitespace-pre-line text-sm sm:text-base">
            {pickLocalized(page.body, locale)}
          </div>
        </article>
      </main>
      <StoreFooter locale={locale} />
    </div>
  );
}
