import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type VendorSubscriptionDocument = HydratedDocument<VendorSubscription>;

@Schema({ _id: false })
export class SubPlanNameSnapshot {
  @Prop({ type: String, required: true })
  ar: string;

  @Prop({ type: String })
  en?: string;
}

@Schema({ timestamps: true, collection: 'vendor_subscriptions' })
export class VendorSubscription {
  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true, index: true })
  vendorId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'SubscriptionPlan', required: true })
  planId: Types.ObjectId;

  @Prop({ type: String, required: true })
  planCodeSnapshot: string;

  @Prop({ type: SubPlanNameSnapshot, required: true })
  planNameSnapshot: SubPlanNameSnapshot;

  @Prop({ type: Number, required: true, min: 0 })
  priceEgpSnapshot: number;

  @Prop({ type: Number, required: true, min: 1 })
  maxProductsSnapshot: number;

  @Prop({
    type: String,
    required: true,
    enum: ['active', 'expired', 'cancelled', 'pending_payment'],
    default: 'active',
    index: true,
  })
  status: 'active' | 'expired' | 'cancelled' | 'pending_payment';

  @Prop({ type: Date, required: true })
  startDate: Date;

  @Prop({ type: Date, required: true, index: true })
  endDate: Date;

  @Prop({ type: Date })
  renewedAt?: Date;

  @Prop({ type: String, trim: true })
  paymentReference?: string;

  @Prop({ type: String, trim: true })
  invoiceNumber?: string;
}

export const VendorSubscriptionSchema = SchemaFactory.createForClass(VendorSubscription);
VendorSubscriptionSchema.index({ vendorId: 1, status: 1, endDate: -1 });
