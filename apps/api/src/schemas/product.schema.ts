import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProductDocument = HydratedDocument<Product>;

@Schema({ _id: false })
export class LocalizedTextSubdoc {
  @Prop({ type: String, required: true, trim: true })
  ar: string;

  @Prop({ type: String, trim: true })
  en?: string;
}

@Schema({ _id: false })
export class ProductImageSubdoc {
  @Prop({ type: String, required: true })
  url: string;

  @Prop({ type: String, default: '' })
  publicId: string;

  @Prop({ type: String, default: '' })
  altAr: string;

  @Prop({ type: String, default: '' })
  altEn: string;

  @Prop({ type: Number, default: 800 })
  width: number;

  @Prop({ type: Number, default: 800 })
  height: number;

  @Prop({ type: Number, default: 0 })
  sortOrder: number;
}

@Schema({ _id: false })
export class ProductSpecSubdoc {
  @Prop({ type: LocalizedTextSubdoc, required: true })
  key: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc, required: true })
  value: LocalizedTextSubdoc;
}

@Schema({ _id: false })
export class PricingTierSubdoc {
  @Prop({ type: Number, required: true, min: 2 })
  minQty: number;

  @Prop({ type: Number, required: true, min: 0 })
  unitPrice: number;
}

@Schema()
export class ProductVariantSubdoc {
  _id?: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  sku: string;

  @Prop({ type: String, required: true, trim: true })
  labelAr: string;

  @Prop({ type: String, trim: true })
  labelEn?: string;

  @Prop({ type: Object, default: {} })
  attributes: Record<string, string>;

  @Prop({ type: Number, min: 0 })
  priceOverride?: number;

  @Prop({ type: Number, min: 0, select: false })
  costPriceOverride?: number;

  @Prop({ type: [PricingTierSubdoc], default: [] })
  pricingTiers?: PricingTierSubdoc[];

  @Prop({ type: Number, required: true, min: 0, default: 0 })
  stockQuantity: number;

  @Prop({ type: String })
  imageUrl?: string;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

@Schema({ timestamps: true, collection: 'products' })
export class Product {
  @Prop({ type: LocalizedTextSubdoc, required: true })
  name: LocalizedTextSubdoc;

  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: String, required: true, unique: true, uppercase: true, trim: true })
  sku: string;

  /** Explicit platform vs vendor ownership — existing platform products default safely to 'platform' */
  @Prop({
    type: String,
    enum: ['platform', 'vendor'],
    default: 'platform',
    index: true,
  })
  ownerType: 'platform' | 'vendor';

  @Prop({ type: Types.ObjectId, ref: 'Vendor', index: true })
  vendorId?: Types.ObjectId;

  @Prop({ type: [Types.ObjectId], ref: 'Category', default: [] })
  categoryIds: Types.ObjectId[];

  @Prop({ type: LocalizedTextSubdoc })
  shortDescription?: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc })
  description?: LocalizedTextSubdoc;

  @Prop({ type: [String], default: [] })
  benefitsAr: string[];

  @Prop({ type: [String], default: [] })
  benefitsEn: string[];

  @Prop({ type: [ProductSpecSubdoc], default: [] })
  specifications: ProductSpecSubdoc[];

  @Prop({ type: [ProductImageSubdoc], default: [] })
  images: ProductImageSubdoc[];

  @Prop({ type: Boolean, default: false })
  hasVariants: boolean;

  @Prop({ type: [ProductVariantSubdoc], default: [] })
  variants: ProductVariantSubdoc[];

  /** Admin-only COGS cost price — NEVER exposed in public storefront responses */
  @Prop({ type: Number, required: true, min: 0, select: false })
  costPrice: number;

  @Prop({ type: Number, required: true, min: 0 })
  basePrice: number;

  @Prop({ type: Number, min: 0 })
  compareAtPrice?: number;

  @Prop({ type: [PricingTierSubdoc], default: [] })
  pricingTiers: PricingTierSubdoc[];

  @Prop({ type: String, enum: ['product', 'variant'], default: 'product' })
  wholesaleScope: 'product' | 'variant';

  @Prop({ type: String, default: 'EGP' })
  currency: string;

  @Prop({ type: Number, required: true, min: 0, default: 0 })
  stockQuantity: number;

  @Prop({ type: Number, min: 0, default: 3 })
  lowStockThreshold: number;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'draft',
  })
  status: 'draft' | 'published' | 'archived';

  @Prop({
    type: String,
    enum: ['approved', 'pending_review', 'rejected'],
    default: 'approved',
    index: true,
  })
  approvalStatus: 'approved' | 'pending_review' | 'rejected';

  @Prop({ type: String, trim: true })
  rejectionReason?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  approvedBy?: Types.ObjectId;

  @Prop({ type: Date })
  approvedAt?: Date;

  /**
   * Zero-downtime revision buffer: when a vendor edits sensitive fields of an already-published
   * product, the approved live version stays visible to customers until Admin approves or rejects.
   */
  @Prop({ type: Boolean, default: false, index: true })
  hasPendingRevision: boolean;

  @Prop({ type: Object })
  pendingRevision?: {
    data: Record<string, unknown>;
    submittedAt: Date;
  };

  @Prop({ type: Boolean, default: false })
  isFeatured: boolean;

  @Prop({ type: Number, default: 0, min: 0, max: 5 })
  averageRating: number;

  @Prop({ type: Number, default: 0, min: 0 })
  reviewCount: number;

  @Prop({ type: Number, default: 0, min: 0 })
  salesCount: number;

  @Prop({ type: Number, default: 0, min: 0 })
  viewCount: number;

  @Prop({ type: LocalizedTextSubdoc })
  badge?: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc })
  seoTitle?: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc })
  seoDescription?: LocalizedTextSubdoc;

  @Prop({ type: Date })
  publishedAt?: Date;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ status: 1, categoryIds: 1, isFeatured: -1, createdAt: -1 });
ProductSchema.index({ status: 1, basePrice: 1 });
ProductSchema.index({ 'variants.sku': 1 }, { sparse: true });
ProductSchema.index(
  {
    'name.ar': 'text',
    'name.en': 'text',
    tags: 'text',
    sku: 'text',
  },
  { default_language: 'none' },
);
