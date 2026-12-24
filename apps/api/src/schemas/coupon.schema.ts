import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CouponDocument = HydratedDocument<Coupon>;

@Schema({ timestamps: true, collection: 'coupons' })
export class Coupon {
  @Prop({ type: String, required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop({ type: String, required: true, enum: ['fixed', 'percentage'] })
  discountType: 'fixed' | 'percentage';

  @Prop({ type: Number, required: true, min: 1 })
  discountValue: number;

  @Prop({ type: Number, default: 0, min: 0 })
  minimumOrderValue: number;

  @Prop({ type: Number, default: 0, min: 0 })
  usageLimit: number; // 0 = unlimited

  @Prop({ type: Number, default: 0, min: 0 })
  usageCount: number;

  @Prop({ type: Date })
  expiresAt?: Date;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: Boolean, default: true })
  requiresShareUnlock: boolean;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);
CouponSchema.index({ isActive: 1, expiresAt: 1 });
