import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type VendorReviewDocument = HydratedDocument<VendorReview>;

@Schema({ _id: false })
export class VendorReviewFlagSubdoc {
  @Prop({ type: String, required: true, trim: true })
  reason: string;

  @Prop({ type: String, trim: true })
  reportedBy?: string;

  @Prop({ type: Date, required: true, default: () => new Date() })
  reportedAt: Date;
}

@Schema({ timestamps: true, collection: 'vendor_reviews' })
export class VendorReview {
  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true, index: true })
  vendorId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewerUserId?: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  reviewerName: string;

  @Prop({ type: String, required: true, trim: true })
  reviewerPhone: string;

  @Prop({ type: Number, required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ type: String, required: true, trim: true })
  comment: string;

  @Prop({ type: Boolean, default: false })
  verifiedPurchase: boolean;

  @Prop({
    type: String,
    enum: ['published', 'flagged', 'hidden'],
    default: 'published',
    index: true,
  })
  status: 'published' | 'flagged' | 'hidden';

  @Prop({ type: [VendorReviewFlagSubdoc], default: [] })
  flagReports: VendorReviewFlagSubdoc[];
}

export const VendorReviewSchema = SchemaFactory.createForClass(VendorReview);
VendorReviewSchema.index({ vendorId: 1, status: 1, createdAt: -1 });
