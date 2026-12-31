import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { User, UserSchema } from '../../schemas/user.schema';
import { Vendor, VendorSchema } from '../../schemas/vendor.schema';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { VendorOrder, VendorOrderSchema } from '../../schemas/vendor-order.schema';
import {
  InventoryMovement,
  InventoryMovementSchema,
} from '../../schemas/inventory-movement.schema';
import {
  RefreshSession,
  RefreshSessionSchema,
} from '../../schemas/refresh-session.schema';
import {
  SubscriptionPlan,
  SubscriptionPlanSchema,
} from '../../schemas/subscription-plan.schema';
import {
  VendorSubscription,
  VendorSubscriptionSchema,
} from '../../schemas/vendor-subscription.schema';
import { AuditLog, AuditLogSchema } from '../../schemas/audit-log.schema';
import { VendorAuthGuard } from './vendor-auth.guard';
import { VendorsService } from './vendors.service';
import { VendorProductsService } from './vendor-products.service';
import { VendorOrdersService } from './vendor-orders.service';
import { VendorAuthController } from './vendor-auth.controller';
import { VendorsController } from './vendors.controller';

@Module({
  imports: [
    JwtModule.register({}),
    AdminAuthModule,
    RealtimeModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Vendor.name, schema: VendorSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Order.name, schema: OrderSchema },
      { name: VendorOrder.name, schema: VendorOrderSchema },
      { name: InventoryMovement.name, schema: InventoryMovementSchema },
      { name: RefreshSession.name, schema: RefreshSessionSchema },
      { name: SubscriptionPlan.name, schema: SubscriptionPlanSchema },
      { name: VendorSubscription.name, schema: VendorSubscriptionSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
    ]),
  ],
  controllers: [VendorAuthController, VendorsController],
  providers: [VendorAuthGuard, VendorsService, VendorProductsService, VendorOrdersService],
  exports: [VendorAuthGuard, VendorsService, VendorProductsService, VendorOrdersService],
})
export class VendorsModule {}
