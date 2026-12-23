import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProductReviewDocument = HydratedDocument<ProductReview>;

@Schema({ timestamps: true, collection: 'product_reviews' })
export class ProductReview {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  productId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  customerName: string;

  @Prop({ type: String, trim: true, lowercase: true })
  customerEmail?: string;

  @Prop({ type: Number, required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ type: String, required: true, trim: true })
  comment: string;

  @Prop({ type: Boolean, default: false })
  verifiedPurchase: boolean;

  @Prop({ type: String, enum: ['approved', 'hidden'], default: 'approved', index: true })
  status: 'approved' | 'hidden';
}

export const ProductReviewSchema = SchemaFactory.createForClass(ProductReview);
ProductReviewSchema.index({ productId: 1, status: 1, createdAt: -1 });
