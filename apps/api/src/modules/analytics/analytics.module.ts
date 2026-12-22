import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  VisitorSession,
  VisitorSessionSchema,
} from '../../schemas/visitor-session.schema';
import {
  AnalyticsEvent,
  AnalyticsEventSchema,
} from '../../schemas/analytics-event.schema';
import { Expense, ExpenseSchema } from '../../schemas/expense.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { Category, CategorySchema } from '../../schemas/category.schema';
import {
  StoreSettings,
  StoreSettingsSchema,
} from '../../schemas/store-settings.schema';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminAnalyticsController } from './admin-analytics.controller';
import { AnalyticsService } from './analytics.service';
import { PublicAnalyticsController } from './public-analytics.controller';

@Module({
  imports: [
    AdminAuthModule,
    MongooseModule.forFeature([
      { name: VisitorSession.name, schema: VisitorSessionSchema },
      { name: AnalyticsEvent.name, schema: AnalyticsEventSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Category.name, schema: CategorySchema },
      { name: StoreSettings.name, schema: StoreSettingsSchema },
    ]),
  ],
  controllers: [PublicAnalyticsController, AdminAnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
