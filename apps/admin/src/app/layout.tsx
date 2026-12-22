import type { Metadata } from 'next';
import { Cairo } from 'next/font/google';
import { AdminLocaleProvider } from '../lib/i18n';
import { GlobalLoadingBar } from '../components/Spinner';
import { GlobalImageLightbox } from '../components/GlobalImageLightbox';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  display: 'swap',
  variable: '--font-cairo',
});

export const metadata: Metadata = {
  title: 'لوحة تحكم حاجاتي | HAGATY Owner BI',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="font-sans antialiased min-h-screen">
        <AdminLocaleProvider>
          <GlobalLoadingBar />
          {children}
          <GlobalImageLightbox />
        </AdminLocaleProvider>
      </body>
    </html>
  );
}
