import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  EGYPT_GOVERNORATES,
  type EgyptGovernorate,
  type VendorApprovalStatus,
  type VendorShippingMode,
  type VendorStoreStatus,
} from '@hagaty/shared-types';

export type VendorDocument = HydratedDocument<Vendor>;

@Schema({ _id: false })
export class VendorLocalizedNameSubdoc {
  @Prop({ type: String, required: true, trim: true })
  ar: string;

  @Prop({ type: String, trim: true })
  en?: string;
}

@Schema({ _id: false })
export class VendorDocumentSubdoc {
  @Prop({ type: String, required: true, trim: true })
  label: string;

  @Prop({ type: String, required: true, trim: true })
  url: string;

  @Prop({ type: Date, default: () => new Date() })
  uploadedAt: Date;
}

@Schema({ _id: false })
export class VendorShippingPolicySubdoc {
  @Prop({
    type: String,
    enum: ['vendor_managed', 'platform_managed'],
    default: 'vendor_managed',
  })
  mode: VendorShippingMode;

  @Prop({ type: Number, min: 0, default: 55 })
  customShippingFee: number;

  @Prop({ type: String, trim: true, default: 'خلال 1 إلى 3 أيام عمل' })
  estimatedDeliveryTextAr: string;

  @Prop({ type: String, trim: true })
  returnPolicyAr?: string;
}

@Schema({ timestamps: true, collection: 'vendors' })
export class Vendor {
  /** Strictly 1 vendor profile per user account */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: VendorLocalizedNameSubdoc, required: true })
  storeName: VendorLocalizedNameSubdoc;

  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: String, required: true, trim: true })
  phone: string;

  @Prop({ type: String, required: true, trim: true })
  whatsappNumber: string;

  @Prop({ type: String, required: true, enum: [...EGYPT_GOVERNORATES] })
  governorate: EgyptGovernorate;

  @Prop({ type: String, required: true, trim: true })
  address: string;

  @Prop({ type: String, trim: true })
  logoUrl?: string;

  @Prop({ type: String, trim: true })
  bannerUrl?: string;

  @Prop({ type: VendorLocalizedNameSubdoc })
  description?: VendorLocalizedNameSubdoc;

  @Prop({ type: [VendorDocumentSubdoc], default: [] })
  businessDocuments: VendorDocumentSubdoc[];

  @Prop({ type: VendorShippingPolicySubdoc, default: () => ({}) })
  shippingPolicy: VendorShippingPolicySubdoc;

  @Prop({ type: String, default: 'early_vendor' })
  requestedPlanCode?: string;

  @Prop({ type: String, enum: ['vodafone_cash', 'instapay'] })
  planPaymentMethod?: 'vodafone_cash' | 'instapay';

  @Prop({ type: String, trim: true })
  planPaymentReference?: string;

  @Prop({ type: String, trim: true })
  planPaymentProofUrl?: string;

  @Prop({
    type: String,
    enum: ['pending', 'approved', 'rejected', 'suspended'],
    default: 'pending',
    index: true,
  })
  approvalStatus: VendorApprovalStatus;

  @Prop({
    type: String,
    enum: ['draft', 'active', 'hidden'],
    default: 'draft',
    index: true,
  })
  storeStatus: VendorStoreStatus;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  approvedBy?: Types.ObjectId;

  @Prop({ type: String, trim: true })
  approvedByName?: string;

  @Prop({ type: Date })
  approvedAt?: Date;

  @Prop({ type: String, trim: true })
  rejectionReason?: string;

  @Prop({ type: String, trim: true })
  suspensionReason?: string;

  @Prop({ type: Date, required: true, default: () => new Date() })
  acceptedTermsAt: Date;

  @Prop({ type: String, required: true, default: 'v1.0-2026' })
  acceptedTermsVersion: string;

  /** Separate from subscriptions — defaults to 0% at launch, configurable per vendor later */
  @Prop({ type: Number, min: 0, max: 100 })
  commissionRateOverride?: number;

  @Prop({ type: Number, default: 0, min: 0, max: 5 })
  averageRating: number;

  @Prop({ type: Number, default: 0, min: 0 })
  reviewCount: number;

  @Prop({ type: Number, default: 0, min: 0 })
  viewsCount: number;

  @Prop({ type: Number, default: 0, min: 0 })
  whatsappClicksCount: number;
}

export const VendorSchema = SchemaFactory.createForClass(Vendor);
VendorSchema.index({ approvalStatus: 1, storeStatus: 1, createdAt: -1 });
