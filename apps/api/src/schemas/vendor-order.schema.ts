import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { OrderStatus } from '@hagaty/shared-types';
import {
  OrderAddressSubdoc,
  OrderLineItemSubdoc,
  OrderStatusHistorySubdoc,
} from './order.schema';

export type VendorOrderDocument = HydratedDocument<VendorOrder>;

/**
 * Minimal customer info exposed to the vendor solely for order fulfillment
 * (Data Minimization policy: no customer email, no CRM stats, no other vendors' items).
 */
@Schema({ _id: false })
export class VendorOrderCustomerSubdoc {
  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  phone: string;
}

@Schema({ timestamps: true, collection: 'vendor_orders' })
export class VendorOrder {
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true, index: true })
  parentOrderId: Types.ObjectId;

  @Prop({ type: String, required: true, index: true })
  parentOrderNumber: string;

  @Prop({ type: String, required: true, unique: true })
  subOrderNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true, index: true })
  vendorId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  vendorStoreNameSnapshot: string;

  @Prop({ type: VendorOrderCustomerSubdoc, required: true })
  customerSnapshot: VendorOrderCustomerSubdoc;

  @Prop({ type: OrderAddressSubdoc, required: true })
  deliveryAddressSnapshot: OrderAddressSubdoc;

  @Prop({ type: [OrderLineItemSubdoc], required: true })
  items: OrderLineItemSubdoc[];

  @Prop({ type: Number, required: true, min: 0 })
  subtotal: number;

  @Prop({ type: Number, required: true, min: 0 })
  shippingFee: number;

  @Prop({ type: String, enum: ['vendor', 'platform'], default: 'vendor' })
  shippingResponsibility: 'vendor' | 'platform';

  @Prop({ type: String, default: 'خلال 1-3 أيام عمل' })
  estimatedDeliveryTextAr: string;

  @Prop({ type: Number, required: true, min: 0 })
  totalAmount: number;

  @Prop({
    type: String,
    enum: [
      'pending_confirmation',
      'confirmed',
      'preparing',
      'ready_for_dispatch',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'returned',
    ],
    default: 'pending_confirmation',
  })
  status: OrderStatus;

  @Prop({ type: [OrderStatusHistorySubdoc], default: [] })
  statusHistory: OrderStatusHistorySubdoc[];

  @Prop({ type: String })
  cancellationOrReturnReason?: string;

  /**
   * Idempotency guard so stock for this sub-order can NEVER be restored twice
   * (whether cancelled by vendor or via parent order cancellation by admin).
   */
  @Prop({ type: Boolean, default: false })
  stockRestored: boolean;

  @Prop({ type: Date })
  deliveredAt?: Date;
}

export const VendorOrderSchema = SchemaFactory.createForClass(VendorOrder);
VendorOrderSchema.index({ vendorId: 1, createdAt: -1 });
VendorOrderSchema.index({ vendorId: 1, status: 1 });
VendorOrderSchema.index({ parentOrderId: 1, vendorId: 1 });
