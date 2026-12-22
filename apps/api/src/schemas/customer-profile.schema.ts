import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CustomerProfileDocument = HydratedDocument<CustomerProfile>;

@Schema({ _id: false })
export class CustomerStatsSubdoc {
  @Prop({ type: Number, default: 0 })
  totalOrders: number;

  @Prop({ type: Number, default: 0 })
  deliveredOrders: number;

  @Prop({ type: Number, default: 0 })
  cancelledOrders: number;

  @Prop({ type: Number, default: 0 })
  returnedOrders: number;

  @Prop({ type: Number, default: 0 })
  totalDeliveredSpend: number;

  @Prop({ type: Date })
  lastOrderAt?: Date;
}

@Schema({ timestamps: true, collection: 'customer_profiles' })
export class CustomerProfile {
  @Prop({ type: String, required: true, unique: true, trim: true })
  phone: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, trim: true, lowercase: true })
  email?: string;

  @Prop({ type: String })
  lastGovernorate?: string;

  @Prop({ type: String })
  lastArea?: string;

  @Prop({ type: CustomerStatsSubdoc, default: () => ({}) })
  stats: CustomerStatsSubdoc;

  @Prop({
    type: String,
    enum: ['normal', 'watch', 'high_risk'],
    default: 'normal',
  })
  codRiskLevel: 'normal' | 'watch' | 'high_risk';

  @Prop({ type: String, default: '' })
  internalNotes: string;
}

export const CustomerProfileSchema = SchemaFactory.createForClass(CustomerProfile);
CustomerProfileSchema.index({ 'stats.totalDeliveredSpend': -1 });
CustomerProfileSchema.index({ codRiskLevel: 1 });
