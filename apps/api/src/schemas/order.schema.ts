import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  EGYPT_GOVERNORATES,
  type EgyptGovernorate,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '@hagaty/shared-types';

export type OrderDocument = HydratedDocument<Order>;

@Schema({ _id: false })
export class OrderCustomerSubdoc {
  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  phone: string;

  @Prop({ type: String, trim: true, lowercase: true })
  email?: string;
}

@Schema({ _id: false })
export class OrderAddressSubdoc {
  @Prop({ type: String, required: true, enum: [...EGYPT_GOVERNORATES] })
  governorate: EgyptGovernorate;

  @Prop({ type: String, required: true, trim: true })
  area: string;

  @Prop({ type: String, required: true, trim: true })
  street: string;

  @Prop({ type: String, trim: true })
  building?: string;

  @Prop({ type: String, trim: true })
  floor?: string;

  @Prop({ type: String, trim: true })
  apartment?: string;

  @Prop({ type: String, trim: true })
  landmark?: string;

  @Prop({ type: String, trim: true })
  deliveryNotes?: string;
}

@Schema({ _id: false })
export class OrderLineItemSubdoc {
  @Prop({ type: String, required: true, enum: ['product', 'bundle'] })
  itemType: 'product' | 'bundle';

  @Prop({ type: Types.ObjectId, ref: 'Product' })
  productId?: Types.ObjectId;

  @Prop({ type: String })
  variantId?: string;

  @Prop({ type: Types.ObjectId, ref: 'Bundle' })
  bundleId?: Types.ObjectId;

  @Prop({ type: String, required: true })
  sku: string;

  @Prop({ type: String, required: true })
  nameSnapshotAr: string;

  @Prop({ type: String })
  nameSnapshotEn?: string;

  @Prop({ type: String })
  variantLabelSnapshot?: string;

  @Prop({ type: String })
  imageSnapshot?: string;

  @Prop({ type: Number, required: true, min: 0 })
  unitPriceSnapshot: number;

  /** Admin-only immutable COGS snapshot at purchase time */
  @Prop({ type: Number, required: true, min: 0 })
  unitCostSnapshot: number;

  @Prop({ type: Number, required: true, min: 1 })
  quantity: number;

  @Prop({ type: Number, required: true, min: 0 })
  lineTotal: number;

  @Prop({ type: Number, required: true, min: 0 })
  lineCostTotal: number;

  @Prop({ type: String, enum: ['platform', 'vendor'], default: 'platform' })
  ownerType?: 'platform' | 'vendor';

  @Prop({ type: Types.ObjectId, ref: 'Vendor' })
  vendorId?: Types.ObjectId;

  @Prop({ type: String })
  vendorStoreNameSnapshot?: string;

  @Prop({ type: Number, min: 2 })
  appliedTierMinQty?: number;
}

@Schema({ _id: false })
export class OrderStatusHistorySubdoc {
  @Prop({ type: String, required: true })
  status: OrderStatus;

  @Prop({ type: String })
  note?: string;

  @Prop({ type: String })
  reason?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  changedBy?: Types.ObjectId;

  @Prop({ type: Date, required: true, default: () => new Date() })
  changedAt: Date;
}

@Schema({ _id: false })
export class OrderAttributionSubdoc {
  @Prop({ type: String })
  utmSource?: string;

  @Prop({ type: String })
  utmMedium?: string;

  @Prop({ type: String })
  utmCampaign?: string;

  @Prop({ type: String })
  utmContent?: string;

  @Prop({ type: String })
  utmTerm?: string;

  @Prop({ type: String })
  referrerDomain?: string;

  @Prop({ type: String })
  landingPage?: string;
}

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({ type: String, required: true, unique: true })
  orderNumber: string;

  @Prop({ type: String, required: true, select: false })
  trackingTokenHash: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'CustomerProfile', index: true })
  customerProfileId?: Types.ObjectId;

  @Prop({ type: OrderCustomerSubdoc, required: true })
  customer: OrderCustomerSubdoc;

  @Prop({ type: OrderAddressSubdoc, required: true })
  deliveryAddress: OrderAddressSubdoc;

  @Prop({ type: [OrderLineItemSubdoc], required: true })
  items: OrderLineItemSubdoc[];

  @Prop({ type: Number, required: true, min: 0 })
  subtotal: number;

  @Prop({ type: Number, required: true, min: 0, default: 0 })
  bundleDiscount: number;

  @Prop({ type: Number, required: true, min: 0, default: 0 })
  discountTotal: number;

  @Prop({ type: String })
  couponCode?: string;

  @Prop({ type: Boolean, default: false })
  giftWrap: boolean;

  @Prop({ type: String, trim: true })
  giftRecipientName?: string;

  @Prop({ type: String, trim: true })
  giftCardMessage?: string;

  @Prop({ type: String, enum: ['rose_gold', 'emerald', 'midnight'] })
  giftCardTheme?: 'rose_gold' | 'emerald' | 'midnight';

  @Prop({ type: Boolean, default: false })
  emailUpdatesOptIn: boolean;

  @Prop({ type: Number, required: true, min: 0 })
  shippingFee: number;

  @Prop({ type: Number, required: true, min: 0 })
  actualCourierCost: number;

  @Prop({ type: Number, required: true, min: 0 })
  packagingCost: number;

  @Prop({ type: Number, required: true, min: 0 })
  grandTotal: number;

  @Prop({ type: Number, required: true, min: 0 })
  totalCogs: number;

  @Prop({ type: String, default: 'EGP' })
  currency: string;

  @Prop({ type: String, enum: ['cod', 'vodafone_cash', 'instapay'], default: 'cod' })
  paymentMethod: PaymentMethod;

  @Prop({
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending',
  })
  paymentStatus: PaymentStatus;

  @Prop({ type: String, trim: true })
  paymentProofUrl?: string;

  @Prop({ type: String, trim: true })
  paymentReference?: string;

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
  orderStatus: OrderStatus;

  @Prop({ type: [OrderStatusHistorySubdoc], default: [] })
  statusHistory: OrderStatusHistorySubdoc[];

  @Prop({ type: String })
  cancellationOrReturnReason?: string;

  @Prop({ type: String })
  customerNotes?: string;

  @Prop({ type: String })
  customerAttachmentUrl?: string;

  @Prop({ type: String, default: '' })
  internalNotes: string;

  @Prop({ type: String })
  visitorSessionId?: string;

  @Prop({ type: OrderAttributionSubdoc })
  attribution?: OrderAttributionSubdoc;

  @Prop({ type: String, enum: ['website', 'admin', 'whatsapp'], default: 'website' })
  source: 'website' | 'admin' | 'whatsapp';

  @Prop({ type: String, unique: true, sparse: true })
  idempotencyKey?: string;

  @Prop({ type: Boolean, default: false })
  isMultiVendor?: boolean;

  @Prop({ type: Number, default: 0, min: 0 })
  vendorOrdersCount?: number;

  @Prop({ type: Object })
  shippingSnapshot?: {
    mode: 'vendor_managed' | 'platform_managed';
    totalShippingFee: number;
    breakdown: Array<{
      ownerType: 'platform' | 'vendor';
      vendorId?: string;
      vendorStoreName: string;
      shippingFee: number;
      estimatedDeliveryTextAr: string;
      responsibility: 'platform' | 'vendor';
    }>;
  };

  @Prop({ type: Date })
  deliveredAt?: Date;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ 'customer.phone': 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, createdAt: -1 });
OrderSchema.index({ deliveredAt: -1 });
OrderSchema.index({ 'attribution.utmCampaign': 1, orderStatus: 1 });
