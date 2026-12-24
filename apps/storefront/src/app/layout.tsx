import type { Metadata } from 'next';
import { Cairo } from 'next/font/google';
import { CartProvider } from '../components/CartProvider';
import { CustomerAuthProvider } from '../components/CustomerAuthProvider';
import { WishlistProvider } from '../components/WishlistProvider';
import { AnalyticsPageTracker } from '../components/AnalyticsTracker';
import { SupportChatWidget } from '../components/SupportChatWidget';
import { ScrollToTopProgress } from '../components/ScrollToTopProgress';
import { GlobalLoadingBar } from '../components/Spinner';
import { HagatySplashLoader } from '../components/HagatySplashLoader';
import { GlobalImageLightbox } from '../components/GlobalImageLightbox';
import { ProductDiscoveryProvider } from '../components/ProductDiscoveryProvider';
import { StoreDrawersProvider } from '../components/StoreDrawersProvider';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  display: 'swap',
  variable: '--font-cairo',
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://hagaty.shop').replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'حاجاتي HAGATY',
  title: {
    default: 'حاجاتي HAGATY | متجر منتجات منتقاة وهدايا لمدن القناة',
    template: '%s | حاجاتي HAGATY',
  },
  description:
    'متجر حاجاتي (HAGATY) لمنتجات الجمال والعناية بالشعر، تنظيم البيت والمطبخ، الإكسسوارات وبوكسات الهدايا المختارة بعناية مع الدفع عند الاستلام وفودافون كاش وإنستاباي في الإسماعيلية والسويس وبورسعيد.',
  keywords: [
    'حاجاتي',
    'hagaty',
    'hagaty shop',
    'متجر حاجاتي',
    'بوكس هدايا',
    'تنظيم البيت والمطبخ',
    'العناية بالشعر والجمال',
    'الإسماعيلية',
    'السويس',
    'بورسعيد',
  ],
  openGraph: {
    type: 'website',
    siteName: 'حاجاتي HAGATY',
    locale: 'ar_EG',
    alternateLocale: ['en_US'],
    url: `${SITE_URL}/ar`,
    title: 'حاجاتي HAGATY | متجر منتجات منتقاة وهدايا لمدن القناة',
    description:
      'منتجات عملية منتقاة بعناية وبوكسات هدايا فاخرة بتوصيل سريع للإسماعيلية والسويس وبورسعيد.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'حاجاتي HAGATY | متجر منتجات منتقاة وهدايا لمدن القناة',
    description:
      'منتجات عملية منتقاة بعناية وبوكسات هدايا فاخرة بتوصيل سريع للإسماعيلية والسويس وبورسعيد.',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <CustomerAuthProvider>
          <WishlistProvider>
            <CartProvider>
              <StoreDrawersProvider>
                <ProductDiscoveryProvider>
                  <HagatySplashLoader />
                  <GlobalLoadingBar />
                  <AnalyticsPageTracker />
                  {children}
                  <SupportChatWidget />
                  <ScrollToTopProgress />
                  <GlobalImageLightbox />
                </ProductDiscoveryProvider>
              </StoreDrawersProvider>
            </CartProvider>
          </WishlistProvider>
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
