import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { LocalizedTextSubdoc, ProductImageSubdoc } from './product.schema';

export type BundleDocument = HydratedDocument<Bundle>;

@Schema({ _id: false })
export class BundleItemSubdoc {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  variantId?: Types.ObjectId;

  @Prop({ type: Number, required: true, min: 1, default: 1 })
  quantity: number;
}

@Schema({ timestamps: true, collection: 'bundles' })
export class Bundle {
  @Prop({ type: LocalizedTextSubdoc, required: true })
  name: LocalizedTextSubdoc;

  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: LocalizedTextSubdoc })
  description?: LocalizedTextSubdoc;

  @Prop({ type: [BundleItemSubdoc], default: [] })
  items: BundleItemSubdoc[];

  @Prop({ type: Number, required: true, min: 0 })
  bundlePrice: number;

  @Prop({ type: Number, min: 0 })
  compareAtPrice?: number;

  @Prop({ type: Number, min: 0 })
  packagingCostOverride?: number;

  @Prop({ type: ProductImageSubdoc })
  image?: ProductImageSubdoc;

  @Prop({
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'draft',
  })
  status: 'draft' | 'published' | 'archived';

  @Prop({ type: String, enum: ['derived', 'fixed'], default: 'derived' })
  stockPolicy: 'derived' | 'fixed';

  @Prop({ type: Number, min: 0, default: 0 })
  fixedStockQuantity: number;

  @Prop({ type: LocalizedTextSubdoc })
  seoTitle?: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc })
  seoDescription?: LocalizedTextSubdoc;
}

export const BundleSchema = SchemaFactory.createForClass(Bundle);
BundleSchema.index({ status: 1, createdAt: -1 });
