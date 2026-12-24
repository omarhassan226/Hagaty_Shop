import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isValidLocale } from '../../lib/api';

export const metadata: Metadata = {
  title: {
    default: 'حاجاتي HAGATY | منتجات منتقاة لجميع محافظات مصر',
    template: '%s | حاجاتي HAGATY',
  },
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  return (
    <div dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale} className="flex-1 flex flex-col">
      {children}
    </div>
  );
}
