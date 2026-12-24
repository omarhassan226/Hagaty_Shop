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

export const metadata: Metadata = {
  title: {
    default: 'حاجاتي HAGATY | منتجات منتقاة لمدن القناة',
    template: '%s | حاجاتي HAGATY',
  },
  description:
    'متجر حاجاتي لمنتجات الجمال والعناية بالشعر، تنظيم البيت والمطبخ، الإكسسوارات والباقات المختارة بعناية مع الدفع عند الاستلام في الإسماعيلية والسويس وبورسعيد.',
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
