import { notFound } from 'next/navigation';
import { MapPin, MessageCircle, Store, Truck } from 'lucide-react';
import {
  EGYPT_GOVERNORATE_LABELS_AR,
  pickLocalized,
  type EgyptGovernorate,
  type Locale,
  type PublicProductDto,
} from '@hagaty/shared-types';
import { apiGet, getPublicCategories } from '../../../../lib/api';
import { StoreFooter, StoreHeader } from '../../../../components/StoreChrome';
import { ProductCard } from '../../../../components/ProductCard';

interface PublicStoreResponse {
  store: {
    id: string;
    storeName: { ar: string; en?: string };
    slug: string;
    governorate: EgyptGovernorate;
    logoUrl?: string;
    bannerUrl?: string;
    description?: { ar: string; en?: string };
    address: string;
    whatsappNumber: string;
    shippingFee: number;
    estimatedDeliveryTextAr: string;
    returnPolicyAr?: string;
  };
  products: PublicProductDto[];
}

export default async function PublicVendorStorePage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const [categoriesData, storeData] = await Promise.all([
    getPublicCategories(),
    apiGet<PublicStoreResponse>(`/stores/${encodeURIComponent(slug)}`, 30),
  ]);

  if (!storeData?.store) {
    notFound();
  }

  const { store, products } = storeData;
  const storeTitle = pickLocalized(store.storeName, locale);
  const waDigits = store.whatsappNumber.replace(/[^\d]/g, '');
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    locale === 'ar'
      ? `أهلاً ${store.storeName.ar}، أتواصل معكم عبر منصة حاجاتي بخصوص منتجاتكم.`
      : `Hello ${storeTitle}, contacting you via HAGATY Marketplace.`,
  )}`;

  return (
    <div className="flex-1 flex flex-col">
      <StoreHeader locale={locale} categories={categoriesData ?? []} currentPath={`/stores/${slug}`} />

      <main className="hagaty-container hagaty-page space-y-8">
        {/* Store Header Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {store.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={store.logoUrl}
                alt={storeTitle}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white/25 bg-white"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-teal-600/30 border border-white/20 flex items-center justify-center">
                <Store className="w-8 h-8 text-amber-300" />
              </div>
            )}
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold">{storeTitle}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-teal-100">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {locale === 'ar' ? EGYPT_GOVERNORATE_LABELS_AR[store.governorate] : store.governorate}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-teal-300" />
                  <span>
                    {locale === 'ar'
                      ? `شحن المتجر: ${store.shippingFee} ج.م (${store.estimatedDeliveryTextAr})`
                      : `Store Shipping: ${store.shippingFee} EGP`}
                  </span>
                </span>
              </div>
              {store.description && (
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl pt-1">
                  {pickLocalized(store.description, locale)}
                </p>
              )}
            </div>
          </div>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm px-5 py-2.5 rounded-2xl shadow-lg shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{locale === 'ar' ? 'تواصل مع التاجر (واتساب)' : 'Chat on WhatsApp'}</span>
          </a>
        </section>

        {/* Store Products Grid */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-ink">
            {locale === 'ar' ? `منتجات ${storeTitle} (${products.length})` : `Products by ${storeTitle} (${products.length})`}
          </h2>
          {products.length === 0 ? (
            <div className="bg-surface border border-line rounded-2xl p-10 text-center text-sm text-ink-muted">
              {locale === 'ar' ? 'لا توجد منتجات منشورة لهذا المتجر حاليًا.' : 'No published products yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {products.map((product, idx) => (
                <ProductCard key={product.id} product={product} locale={locale} index={idx} />
              ))}
            </div>
          )}
        </section>
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
