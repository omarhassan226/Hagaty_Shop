import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { Bundle, BundleSchema } from '../../schemas/bundle.schema';
import { StoreSettings, StoreSettingsSchema } from '../../schemas/store-settings.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { Vendor, VendorSchema } from '../../schemas/vendor.schema';
import { VendorOrder, VendorOrderSchema } from '../../schemas/vendor-order.schema';
import {
  CustomerProfile,
  CustomerProfileSchema,
} from '../../schemas/customer-profile.schema';
import {
  InventoryMovement,
  InventoryMovementSchema,
} from '../../schemas/inventory-movement.schema';
import { AuditLog, AuditLogSchema } from '../../schemas/audit-log.schema';
import { Coupon, CouponSchema } from '../../schemas/coupon.schema';
import {
  ReferralInvite,
  ReferralInviteSchema,
} from '../../schemas/referral-invite.schema';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { AdminOrdersController } from './admin-orders.controller';
import { OrdersService } from './orders.service';
import { PublicOrdersController } from './public-orders.controller';

@Module({
  imports: [
    AdminAuthModule,
    RealtimeModule,
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Bundle.name, schema: BundleSchema },
      { name: StoreSettings.name, schema: StoreSettingsSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Vendor.name, schema: VendorSchema },
      { name: VendorOrder.name, schema: VendorOrderSchema },
      { name: CustomerProfile.name, schema: CustomerProfileSchema },
      { name: InventoryMovement.name, schema: InventoryMovementSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: Coupon.name, schema: CouponSchema },
      { name: ReferralInvite.name, schema: ReferralInviteSchema },
    ]),
  ],
  controllers: [PublicOrdersController, AdminOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
