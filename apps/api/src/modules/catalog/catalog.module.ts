import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Category, CategorySchema } from '../../schemas/category.schema';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { Bundle, BundleSchema } from '../../schemas/bundle.schema';
import { ContentPage, ContentPageSchema } from '../../schemas/content-page.schema';
import { SlugRedirect, SlugRedirectSchema } from '../../schemas/slug-redirect.schema';
import { StoreSettings, StoreSettingsSchema } from '../../schemas/store-settings.schema';
import { StockAlert, StockAlertSchema } from '../../schemas/stock-alert.schema';
import { ProductReview, ProductReviewSchema } from '../../schemas/product-review.schema';
import { ContactMessage, ContactMessageSchema } from '../../schemas/contact-message.schema';
import {
  NewsletterSubscriber,
  NewsletterSubscriberSchema,
} from '../../schemas/newsletter-subscriber.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Vendor, VendorSchema } from '../../schemas/vendor.schema';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminCatalogController } from './admin-catalog.controller';
import { CatalogService } from './catalog.service';
import { PublicCatalogController } from './public-catalog.controller';

@Module({
  imports: [
    AdminAuthModule,
    MongooseModule.forFeature([
      { name: Category.name, schema: CategorySchema },
      { name: Product.name, schema: ProductSchema },
      { name: Bundle.name, schema: BundleSchema },
      { name: ContentPage.name, schema: ContentPageSchema },
      { name: SlugRedirect.name, schema: SlugRedirectSchema },
      { name: StoreSettings.name, schema: StoreSettingsSchema },
      { name: StockAlert.name, schema: StockAlertSchema },
      { name: ProductReview.name, schema: ProductReviewSchema },
      { name: ContactMessage.name, schema: ContactMessageSchema },
      { name: NewsletterSubscriber.name, schema: NewsletterSubscriberSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Vendor.name, schema: VendorSchema },
    ]),
  ],
  controllers: [PublicCatalogController, AdminCatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
