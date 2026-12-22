import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Category, CategorySchema } from '../../schemas/category.schema';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { StoreSettings, StoreSettingsSchema } from '../../schemas/store-settings.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Expense, ExpenseSchema } from '../../schemas/expense.schema';
import { StockAlert, StockAlertSchema } from '../../schemas/stock-alert.schema';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AdminAiController } from './admin-ai.controller';
import { AdminAiService } from './admin-ai.service';

@Module({
  imports: [
    AdminAuthModule,
    MongooseModule.forFeature([
      { name: Category.name, schema: CategorySchema },
      { name: Product.name, schema: ProductSchema },
      { name: StoreSettings.name, schema: StoreSettingsSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: StockAlert.name, schema: StockAlertSchema },
    ]),
  ],
  controllers: [AiController, AdminAiController],
  providers: [AiService, AdminAiService],
  exports: [AiService, AdminAiService],
})
export class AiModule {}
